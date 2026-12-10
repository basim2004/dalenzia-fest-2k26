import fs from 'node:fs';
import { festivalStore } from '../src/admin/data/festivalStore.js';
import {
  resolveCompetitionTaxonomy,
  validateParticipantRegistration
} from '../src/admin/data/scoringEngine.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  const mockCloudProgrammes = new Map();
  const mockCloudAllocs = new Map();

  globalThis.__DALENZIA_ISOLATED_TEST__ = true;
  globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
    async syncCompetition(docId, data) {
      mockCloudProgrammes.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true };
    },
    async fetchCompetitions() {
      return Array.from(mockCloudProgrammes.values());
    },
    async saveAllocation(alloc) {
      mockCloudAllocs.set(alloc.id, JSON.parse(JSON.stringify(alloc)));
      return { success: true, id: alloc.id };
    },
    async deleteAllocation(id) {
      mockCloudAllocs.delete(id);
      return { success: true };
    }
  };

  festivalStore.data = festivalStore.loadData();
  const students = festivalStore.getStudents();
  const subJrStu = students.find(s => s.classCategory === 'Sub Junior' && s.teamId === 'team-1');
  const jrStu = students.find(s => s.classCategory === 'Junior' && s.teamId === 'team-1');
  const srStu = students.find(s => s.classCategory === 'Senior' && s.teamId === 'team-1');
  const srStuDy = students.find(s => s.classCategory === 'Senior' && s.teamId === 'team-2');
  assert(subJrStu && jrStu && srStu && srStuDy, 'Students from all 3 age categories exist');

  // Verify Modal JSX conditional logic guarantees
  const modalSrc = fs.readFileSync(new URL('../src/components/UnifiedCompetitionFormModal.jsx', import.meta.url), 'utf8');
  assert(modalSrc.includes('<option value="STUDENTS">STUDENTS</option>'), 'Modal Category dropdown has STUDENTS');
  assert(modalSrc.includes('<option value="GENERAL">GENERAL</option>'), 'Modal Category dropdown has GENERAL');
  assert(modalSrc.includes('<option value="Sub Junior">SUB JUNIOR</option>'), 'Modal Student Age Category has SUB JUNIOR');
  assert(modalSrc.includes('<option value="Junior">JUNIOR</option>'), 'Modal Student Age Category has JUNIOR');
  assert(modalSrc.includes('<option value="Senior">SENIOR</option>'), 'Modal Student Age Category has SENIOR');
  assert(modalSrc.includes('isGeneralCategory ?'), 'Modal conditionally hides Student Age Category when GENERAL is selected');

  // Test 1: STUDENTS without valid studentAgeCategory is rejected cleanly
  let missingAgeErr = null;
  try {
    await festivalStore.addCompetition({
      title: 'Missing Age Check',
      classification: 'Stage',
      competitionCategory: 'STUDENTS',
      studentAgeCategory: ''
    }, { role: 'MAIN_ADMIN', name: 'Tester' });
  } catch (err) {
    missingAgeErr = err;
  }
  assert(missingAgeErr && missingAgeErr.message.includes('Student Age Category'), 'STUDENTS competition requires age category');

  // Test 2: STUDENTS + SUB JUNIOR -> only Sub Junior students can be enrolled
  const cSubRes = await festivalStore.addCompetition({
    title: 'Qiraat Special Test',
    classification: 'Stage',
    competitionCategory: 'STUDENTS',
    studentAgeCategory: 'Sub Junior',
    type: 'Individual'
  }, { role: 'CONVENER', name: 'Tester' });
  const cSub = cSubRes.competition;
  assert(cSub.competitionCategory === 'STUDENTS' && cSub.studentAgeCategory === 'Sub Junior' && cSub.classification === 'Stage', 'STUDENTS + SUB JUNIOR saved accurately');
  assert(validateParticipantRegistration({ student: subJrStu, competition: cSub }).allowed === true, 'Sub Junior student allowed in STUDENTS + SUB JUNIOR');
  assert(validateParticipantRegistration({ student: jrStu, competition: cSub }).allowed === false, 'Junior student blocked from STUDENTS + SUB JUNIOR');
  assert(validateParticipantRegistration({ student: srStu, competition: cSub }).allowed === false, 'Senior student blocked from STUDENTS + SUB JUNIOR');

  // Test 3: STUDENTS + JUNIOR -> only Junior students can be enrolled
  const cJrRes = await festivalStore.addCompetition({
    title: 'Story Writing Junior Test',
    classification: 'Off Stage',
    competitionCategory: 'STUDENTS',
    studentAgeCategory: 'Junior',
    type: 'Individual'
  }, { role: 'MAIN_ADMIN', name: 'Tester' });
  const cJr = cJrRes.competition;
  assert(cJr.competitionCategory === 'STUDENTS' && cJr.studentAgeCategory === 'Junior' && cJr.classification === 'Off Stage', 'STUDENTS + JUNIOR saved accurately');
  assert(validateParticipantRegistration({ student: jrStu, competition: cJr }).allowed === true, 'Junior student allowed in STUDENTS + JUNIOR');
  assert(validateParticipantRegistration({ student: subJrStu, competition: cJr }).allowed === false, 'Sub Junior student blocked from STUDENTS + JUNIOR');
  assert(validateParticipantRegistration({ student: srStu, competition: cJr }).allowed === false, 'Senior student blocked from STUDENTS + JUNIOR');

  // Test 4: STUDENTS + SENIOR -> only Senior students can be enrolled
  const cSrRes = await festivalStore.addCompetition({
    title: 'Arabic Debate Senior Test',
    classification: 'Stage',
    competitionCategory: 'STUDENTS',
    studentAgeCategory: 'Senior',
    type: 'Individual'
  }, { role: 'CONVENER', name: 'Tester' });
  const cSr = cSrRes.competition;
  assert(cSr.competitionCategory === 'STUDENTS' && cSr.studentAgeCategory === 'Senior', 'STUDENTS + SENIOR saved accurately');
  assert(validateParticipantRegistration({ student: srStu, competition: cSr }).allowed === true, 'Senior student allowed in STUDENTS + SENIOR');
  assert(validateParticipantRegistration({ student: subJrStu, competition: cSr }).allowed === false, 'Sub Junior student blocked from STUDENTS + SENIOR');
  assert(validateParticipantRegistration({ student: jrStu, competition: cSr }).allowed === false, 'Junior student blocked from STUDENTS + SENIOR');

  // Test 5 & 6: GENERAL -> studentAgeCategory is null & all three age categories allowed without altering student profile categories
  const cGenRes = await festivalStore.addCompetition({
    title: 'Open Poster General Test',
    classification: 'Off Stage',
    competitionCategory: 'GENERAL',
    studentAgeCategory: null,
    type: 'Group',
    requiredMembers: 4,
    maxEntriesPerTeam: 2
  }, { role: 'MAIN_ADMIN', name: 'Tester' });
  const cGen = cGenRes.competition;
  assert(cGen.competitionCategory === 'GENERAL' && cGen.studentAgeCategory === null && cGen.category === 'General', 'GENERAL saves null studentAgeCategory');
  assert(validateParticipantRegistration({ student: subJrStu, competition: cGen }).allowed === true, 'GENERAL allows Sub Junior');
  assert(validateParticipantRegistration({ student: jrStu, competition: cGen }).allowed === true, 'GENERAL allows Junior');
  assert(validateParticipantRegistration({ student: srStu, competition: cGen }).allowed === true, 'GENERAL allows Senior');
  assert(validateParticipantRegistration({ student: srStuDy, competition: cGen }).allowed === true, 'GENERAL allows HIKMORA Senior');
  assert(subJrStu.classCategory === 'Sub Junior' && jrStu.classCategory === 'Junior' && srStu.classCategory === 'Senior', 'Student profile categories remain unchanged');

  // Test 7: Changing ON STAGE <-> OFF STAGE leaves category and studentAgeCategory untouched
  const cSrOff = (await festivalStore.updateCompetition(cSr.id, { classification: 'Off Stage' }, { role: 'MAIN_ADMIN', name: 'Tester' })).competition;
  assert(cSrOff.classification === 'Off Stage', 'STUDENTS competition classification changed to Off Stage');
  assert(cSrOff.competitionCategory === 'STUDENTS' && cSrOff.studentAgeCategory === 'Senior', 'Changing ON STAGE -> OFF STAGE preserved STUDENTS + Senior');

  const cGenOn = (await festivalStore.updateCompetition(cGen.id, { classification: 'Stage' }, { role: 'CONVENER', name: 'Tester' })).competition;
  assert(cGenOn.classification === 'Stage', 'GENERAL competition classification changed to Stage');
  assert(cGenOn.competitionCategory === 'GENERAL' && cGenOn.studentAgeCategory === null, 'Changing OFF STAGE -> ON STAGE preserved GENERAL + null studentAgeCategory');

  // Test 8: Save, Edit (Junior -> Senior, and existing competition ID preservation), Refresh & verify persistence
  const editedJr = (await festivalStore.updateCompetition(cJr.id, {
    competitionCategory: 'STUDENTS',
    studentAgeCategory: 'Senior',
    classification: 'Stage'
  }, { role: 'MAIN_ADMIN', name: 'Tester' })).competition;
  assert(editedJr.id === cJr.id && editedJr.competitionCategory === 'STUDENTS' && editedJr.studentAgeCategory === 'Senior', 'Edit updated age category while preserving competition ID');

  // Clear local memory copy & simulate refresh from Firebase cloud docs
  festivalStore.data.programmeAssignments = festivalStore.data.programmeAssignments.filter(c => ![cSub.id, cJr.id, cSr.id, cGen.id].includes(c.id));
  await festivalStore.refreshCompetitionsFromFirebase();
  const restoredJr = festivalStore.getCompetitionById(cJr.id);
  const restoredGen = festivalStore.getCompetitionById(cGen.id);
  assert(restoredJr && restoredJr.competitionCategory === 'STUDENTS' && restoredJr.studentAgeCategory === 'Senior' && restoredJr.classification === 'Stage', 'STUDENTS edit persisted across Firebase refresh');
  assert(restoredGen && restoredGen.competitionCategory === 'GENERAL' && restoredGen.studentAgeCategory === null && restoredGen.classification === 'Stage', 'GENERAL null age category & classification persisted across Firebase refresh');

  // Also check existing Charter records map cleanly via resolveCompetitionTaxonomy
  const subStg1 = festivalStore.getCompetitionById('PRG-SUB-STG-01');
  const gen1 = festivalStore.getCompetitionById('PRG-GEN-01');
  assert(resolveCompetitionTaxonomy(subStg1).competitionCategory === 'STUDENTS' && resolveCompetitionTaxonomy(subStg1).studentAgeCategory === 'Sub Junior', 'Existing Charter item resolves STUDENTS + Sub Junior');
  assert(resolveCompetitionTaxonomy(gen1).competitionCategory === 'GENERAL' && resolveCompetitionTaxonomy(gen1).studentAgeCategory === null, 'Existing Charter General item resolves GENERAL + null');

  console.log('ALL 8 CONDITIONAL COMPETITION CATEGORY TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
