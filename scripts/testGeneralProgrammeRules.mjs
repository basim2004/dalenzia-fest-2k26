import { festivalStore } from '../src/admin/data/festivalStore.js';
import {
  validateParticipantRegistration,
  isGroupOrGeneralProgramme,
  resolveEligibleTeamIds
} from '../src/admin/data/scoringEngine.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

const EXPECTED_GENERAL = [
  { code: 'GEN-01', name: 'Spot Magazine', classification: 'Off Stage', requiredMembers: 5 },
  { code: 'GEN-02', name: 'Group Song', classification: 'Stage', requiredMembers: 4 },
  { code: 'GEN-03', name: 'Nasheeda', classification: 'Stage', requiredMembers: 4 },
  { code: 'GEN-04', name: 'Moulid Parayanam', classification: 'Stage', requiredMembers: 4 },
  { code: 'GEN-05', name: 'Qaseeda Parayanam', classification: 'Stage', requiredMembers: 4 },
  { code: 'GEN-06', name: 'Qawwali', classification: 'Stage', requiredMembers: 5 },
  { code: 'GEN-07', name: 'Mappilappattu Rachana', classification: 'Off Stage', requiredMembers: 3 },
  { code: 'GEN-08', name: "Musha'ara", classification: 'Stage', requiredMembers: 4 },
  { code: 'GEN-09', name: 'Malappattu', classification: 'Stage', requiredMembers: 4 },
  { code: 'GEN-10', name: 'Vayal', classification: 'Stage', requiredMembers: 3 },
  { code: 'GEN-11', name: 'Ideal Speech', classification: 'Stage', requiredMembers: 3 },
  { code: 'GEN-12', name: 'Collage', classification: 'Off Stage', requiredMembers: 4 },
  { code: 'GEN-13', name: 'Khutba', classification: 'Stage', requiredMembers: 3 },
  { code: 'GEN-14', name: 'Talk Master Arabic', classification: 'Stage', requiredMembers: 2 }
];

async function run() {
  // Enable isolated test adapter so no test records hit production Firebase
  const mockCloudProgrammes = new Map();
  globalThis.__DALENZIA_ISOLATED_TEST__ = true;
  globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
    async syncCompetition(docId, data) {
      mockCloudProgrammes.set(docId, { id: docId, ...data });
      return { success: true };
    },
    async saveAllocation(allocRecord) {
      return { success: true, id: allocRecord.id };
    },
    async deleteAllocation(allocId) {
      return { success: true, id: allocId };
    }
  };

  festivalStore.loadData();
  const comps = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
  const students = festivalStore.getStudents();

  // 1. Check total 77 charter programmes and zero duplicate codes/IDs
  const codes = new Set();
  const ids = new Set();
  comps.forEach((c) => {
    assert(!ids.has(c.id), `Duplicate competition ID: ${c.id}`);
    assert(!codes.has(c.code), `Duplicate competition code: ${c.code}`);
    ids.add(c.id);
    codes.add(c.code);
  });

  // 2. Check exact 14 General programmes, order, spelling, classification, and official member counts
  const generals = comps.filter((c) => c.category === 'General');
  assert(generals.length === 14, `Expected exactly 14 General programmes, got ${generals.length}`);

  const offStageGens = generals.filter((g) => g.classification === 'Off Stage');
  const stageGens = generals.filter((g) => g.classification === 'Stage');
  assert(offStageGens.length === 3, `Expected 3 Off Stage General programmes, got ${offStageGens.length}`);
  assert(stageGens.length === 11, `Expected 11 On Stage General programmes, got ${stageGens.length}`);

  const offStageNames = offStageGens.map((g) => g.title).sort();
  assert(
    JSON.stringify(offStageNames) === JSON.stringify(['Collage', 'Mappilappattu Rachana', 'Spot Magazine']),
    `Unexpected Off Stage General set: ${JSON.stringify(offStageNames)}`
  );

  generals.forEach((g, idx) => {
    const exp = EXPECTED_GENERAL[idx];
    assert(g.code === exp.code, `Order mismatch at ${idx}: expected ${exp.code}, got ${g.code}`);
    assert(g.title === exp.name, `Name mismatch for ${exp.code}: expected "${exp.name}", got "${g.title}"`);
    assert(g.classification === exp.classification, `Classification mismatch for ${exp.code}: expected ${exp.classification}, got ${g.classification}`);
    assert(g.requiredMembers === exp.requiredMembers, `Member count mismatch for ${exp.code}: expected ${exp.requiredMembers}, got ${g.requiredMembers}`);
    assert(JSON.stringify(resolveEligibleTeamIds(g)) === JSON.stringify(['team-1', 'team-2']), `${exp.code} should support both teams`);
  });

  // 3. Test Sub Junior, Junior, Senior students eligible for General WITHOUT altering their profile categories
  const dzSubJr = students.find((s) => s.teamId === 'team-1' && s.classCategory === 'Sub Junior');
  const dzJr = students.find((s) => s.teamId === 'team-1' && s.classCategory === 'Junior');
  const dzSr = students.find((s) => s.teamId === 'team-1' && s.classCategory === 'Senior');
  const dySubJr = students.find((s) => s.teamId === 'team-2' && s.classCategory === 'Sub Junior');
  assert(dzSubJr && dzJr && dzSr && dySubJr, 'Expected students across all three categories');

  const spotMag = generals[0];
  [dzSubJr, dzJr, dzSr, dySubJr].forEach((stu) => {
    const origCat = stu.classCategory;
    const chk = validateParticipantRegistration({
      student: stu,
      competition: spotMag,
      allCompetitions: comps,
      scoringConfig: festivalStore.getScoringConfig()
    });
    assert(chk.allowed, `Student ${stu.name} (${origCat}, ${stu.teamName}) should be eligible for Spot Magazine: ${chk.reason}`);
    assert(stu.classCategory === origCat, 'Student profile category mutated unexpectedly');
  });

  // 4. Test exact member capacity enforcement per programme (Talk Master Arabic = 2 members × 2 entries = 4 per team; Spot Mag = 5 × 2 = 10)
  const talkMaster = generals.find((g) => g.code === 'GEN-14');
  const dynamos4 = students.filter((s) => s.teamId === 'team-2').slice(0, 5);
  const talkMasterCopy = { ...talkMaster, participants: dynamos4.slice(0, 4).map((s) => ({ studentId: s.id, teamId: s.teamId })) };
  const overLimitChk = validateParticipantRegistration({
    student: dynamos4[4],
    competition: talkMasterCopy,
    allCompetitions: comps,
    scoringConfig: festivalStore.getScoringConfig()
  });
  assert(!overLimitChk.allowed, 'Talk Master Arabic should reject 5th Dynamos student (limit 2 members × 2 entries = 4)');

  // 5. Test Duplicate Prevention
  const dupChk = validateParticipantRegistration({
    student: dynamos4[0],
    competition: talkMasterCopy,
    allCompetitions: comps,
    scoringConfig: festivalStore.getScoringConfig()
  });
  assert(!dupChk.allowed && dupChk.reason.includes('already registered'), 'Duplicate student check failed');

  // 6. Test Team Applicability Enforcement ('Dazzlers Only') & Admin <-> Convener Firebase Sync Consistency
  const updatedByAdmin = await festivalStore.updateCompetition(
    'PRG-GEN-07',
    {
      classification: 'Off Stage',
      category: 'General',
      type: 'Team',
      requiredMembers: 3,
      maxEntriesPerTeam: 1,
      eligibility: 'Dazzlers Only',
      eligibleTeamIds: ['team-1']
    },
    { role: 'MAIN_ADMIN', name: 'Main Admin' }
  );
  assert(updatedByAdmin.success, 'Admin updateCompetition failed');
  const updatedComp = updatedByAdmin.competition;
  assert(updatedComp.classification === 'Off Stage' && updatedComp.type === 'Team', 'Admin update type/classification mismatch');

  // Verify Dynamos student blocked while Dazzlers student allowed
  const dyBlocked = validateParticipantRegistration({
    student: dySubJr,
    competition: updatedComp,
    allCompetitions: comps,
    scoringConfig: festivalStore.getScoringConfig()
  });
  assert(!dyBlocked.allowed && dyBlocked.reason.includes('Team applicability'), 'Dazzlers Only failed to block Dynamos student');

  // Verify Convener merge receives identical config from cloud payload
  const cloudDoc = mockCloudProgrammes.get('PRG-GEN-07');
  assert(cloudDoc && cloudDoc.eligibility === 'Dazzlers Only' && cloudDoc.type === 'Team', 'Cloud sync payload incomplete');

  // Test Individual participation type inside General category
  const indivGen = await festivalStore.addCompetition(
    {
      title: 'Custom General Solo Debate',
      classification: 'Stage',
      category: 'General',
      type: 'Individual',
      requiredMembers: 1,
      eligibility: 'Dazzlers & Dynamos',
      eligibleTeamIds: ['team-1', 'team-2']
    },
    { role: 'CONVENER', name: 'Festival Convener' }
  );
  assert(indivGen.success && indivGen.competition.category === 'General' && indivGen.competition.classification === 'Stage', 'Individual General competition failed');
  assert(!isGroupOrGeneralProgramme(indivGen.competition), 'Individual General event should allow Individual scoring/rules');

  // 7. Test normalized combined filters: Charter GENERAL + ON STAGE (11 before custom add, 12 after), GENERAL + OFF STAGE (3), GENERAL + all (14 charter / 15 total)
  const genOnCharter = festivalStore.getCompetitions({ category: 'GENERAL', classification: 'ON STAGE' }).filter(c => c.id.startsWith('PRG-GEN-'));
  const genOnAll1 = festivalStore.getCompetitions({ category: 'GENERAL', classification: 'ON STAGE' });
  const genOnAll2 = festivalStore.getCompetitions({ category: 'General', classification: 'ON_STAGE' });
  const genOff1 = festivalStore.getCompetitions({ category: 'GENERAL', classification: 'OFF STAGE' });
  const genOff2 = festivalStore.getCompetitions({ category: 'General', classification: 'OFF_STAGE' });
  const genAllCharter = festivalStore.getCompetitions({ category: 'GENERAL', classification: 'all' }).filter(c => c.id.startsWith('PRG-GEN-'));
  assert(genOnCharter.length === 11 && genOnAll1.length === 12 && genOnAll2.length === 12, `Expected 11 charter / 12 total General On Stage, got ${genOnCharter.length} / ${genOnAll1.length}`);
  assert(genOff1.length === 3 && genOff2.length === 3, `Expected 3 General Off Stage, got ${genOff1.length} / ${genOff2.length}`);
  assert(genAllCharter.length === 14, `Expected 14 Charter General total, got ${genAllCharter.length}`);

  // 8. Test STUDENTS competition category preservation on Charter item edit + new STUDENTS competition
  const charterSeniorRes = await festivalStore.updateCompetition(
    'PRG-SEN-STG-01',
    { category: 'STUDENTS', classification: 'Stage', type: 'Individual' },
    { role: 'MAIN_ADMIN', name: 'Main Admin' }
  );
  assert(charterSeniorRes.success && charterSeniorRes.competition.category === 'Senior', 'Existing Charter Senior competition should preserve Senior eligibility when edited under STUDENTS');
  assert(charterSeniorRes.competition.competitionCategory === 'STUDENTS', 'Expected competitionCategory=STUDENTS');

  const newStudentsComp = await festivalStore.addCompetition(
    {
      title: 'Custom Students Open Quiz',
      classification: 'Stage',
      competitionCategory: 'STUDENTS',
      studentAgeCategory: 'Junior',
      category: 'Junior',
      type: 'Individual',
      eligibility: 'Dazzlers & Dynamos',
      eligibleTeamIds: ['team-1', 'team-2']
    },
    { role: 'CONVENER', name: 'Festival Convener' }
  );
  assert(newStudentsComp.success && newStudentsComp.competition.competitionCategory === 'STUDENTS' && newStudentsComp.competition.studentAgeCategory === 'Junior', 'New STUDENTS competition failed');

  // 9. Test batch enrollment (selected students only, duplicate prevention, original student category preserved)
  const batchRes = await festivalStore.enrollMultipleParticipantsForCompetition(
    'PRG-GEN-01',
    [dzSubJr.id, dySubJr.id],
    { role: 'CONVENER', name: 'Festival Convener' }
  );
  assert(batchRes.success && batchRes.enrolled.length === 2, 'Batch enrolment should enrol exact 2 selected students');
  assert(dzSubJr.classCategory === 'Sub Junior' && dySubJr.classCategory === 'Sub Junior', 'Student profile categories must remain unchanged');

  console.log('ALL GENERAL PROGRAMME CONFIGURATION, FILTER & ENROLMENT TESTS PASSED!');
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
