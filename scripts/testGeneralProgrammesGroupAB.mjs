import assert from 'node:assert/strict';
import {
  OFFICIAL_GENERAL_TEAMS,
  OFFICIAL_GENERAL_PROGRAMME_TYPES,
  flattenOfficialGeneralEnrollments
} from '../src/admin/data/officialGeneralTeamEnrollments.js';
import { validateParticipantRegistration, calculateCompetitionResults } from '../src/admin/data/scoringEngine.js';
import { festivalStore } from '../src/admin/data/festivalStore.js';

// 1. Verify Team order & metadata
assert.equal(OFFICIAL_GENERAL_TEAMS[0].name, 'NAJMOVA');
assert.equal(OFFICIAL_GENERAL_TEAMS[0].leader, 'NOUFAL');
assert.equal(OFFICIAL_GENERAL_TEAMS[1].name, 'HIKMORA');
assert.equal(OFFICIAL_GENERAL_TEAMS[1].leader, 'IRFAN');

// 2. Verify exact row count: 2 teams x (10 group items x 2 + 4 individual items x 3) = 64
const flattened = flattenOfficialGeneralEnrollments('all');
assert.equal(flattened.length, 64, `Expected 64 total official General entries, got ${flattened.length}`);
assert.equal(Object.keys(OFFICIAL_GENERAL_PROGRAMME_TYPES).length, 14, 'Expected 14 General programmes (3 Off Stage + 11 On Stage)');

// 3. Populate local allocations from official flattened roster & rebuild in-memory snapshot (no unauthenticated Firestore writes)
festivalStore.data.studentProgrammeAllocations = flattened.map((row, idx) => {
  const stu = (festivalStore.data.registeredStudents || []).find((s) => s.id === row.studentId);
  assert.ok(stu, `Student ${row.studentId} must exist in official Student Registry`);
  return {
    id: `ALLOC-GEN-TEST-${idx}`,
    studentId: row.studentId,
    studentName: stu.name,
    chestNo: stu.chestNo,
    teamId: row.teamId,
    teamName: row.teamName,
    programmeId: row.programmeId,
    entryIndex: row.entryIndex,
    groupLabel: row.groupLabel,
    displayLabel: row.displayLabel,
    isGroupLeaderOnly: row.isGroupLeaderOnly,
    category: 'General',
    createdAt: new Date().toISOString()
  };
});
festivalStore._rebuildProgrammeParticipantsFromAllocations(festivalStore.data);

const snaps = festivalStore.getGeneralTeamWiseSnapshot();
const najmova = snaps.find((t) => t.name === 'NAJMOVA');
const hikmora = snaps.find((t) => t.name === 'HIKMORA');
assert.ok(najmova && hikmora, 'Both NAJMOVA and HIKMORA snapshots must exist');

assert.equal(najmova.offStage.length, 3, 'NAJMOVA must have 3 Off Stage General programmes');
assert.equal(najmova.onStage.length, 11, 'NAJMOVA must have 11 On Stage General programmes');
assert.equal(hikmora.offStage.length, 3, 'HIKMORA must have 3 Off Stage General programmes');
assert.equal(hikmora.onStage.length, 11, 'HIKMORA must have 11 On Stage General programmes');

// Spot-check exact Group A & Group B separation and exact supplied spellings
const checkGroup = (teamSnap, progId, expectedA, expectedB) => {
  const p = teamSnap.programmes.find((x) => x.id === progId);
  assert.ok(p, `${teamSnap.name} missing ${progId}`);
  assert.equal(p.isGroup, true, `${progId} must be Group`);
  assert.equal(p.groupEntries.length, 2, `${teamSnap.name} ${progId} must have Group A & Group B`);
  assert.equal(p.groupEntries[0].groupLabel, 'Group A');
  assert.equal(p.groupEntries[0].leaderName, expectedA);
  assert.equal(p.groupEntries[1].groupLabel, 'Group B');
  assert.equal(p.groupEntries[1].leaderName, expectedB);
};

// NAJMOVA spot checks
checkGroup(najmova, 'PRG-GEN-01', 'Noufal', 'Rizwan');
checkGroup(najmova, 'PRG-GEN-12', 'Noufa', 'Rizwan');
checkGroup(najmova, 'PRG-GEN-02', 'Noufal', 'Rifaee');
checkGroup(najmova, 'PRG-GEN-14', 'Aflah Tirur & Anshid', 'Sayyid Dilbar & Yaseen');

// HIKMORA spot checks
checkGroup(hikmora, 'PRG-GEN-01', 'Hashim', 'Irfan Edayoor');
checkGroup(hikmora, 'PRG-GEN-12', 'Irfan Edayoor', 'Sahal');
checkGroup(hikmora, 'PRG-GEN-09', 'Athif', 'Hisain Shinaf');
checkGroup(hikmora, 'PRG-GEN-14', 'Sinan Edakkara & Abdul Haq', 'Rayyan Razi & Aflah A. K.');

// Individual spot checks
const najIdeal = najmova.programmes.find((x) => x.id === 'PRG-GEN-11');
assert.deepEqual(
  najIdeal.teamParticipants.map((p) => p.name).sort(),
  ['Binyamin', 'Hassan', 'Sulthan'].sort()
);

const hikKhutuba = hikmora.programmes.find((x) => x.id === 'PRG-GEN-13');
assert.deepEqual(
  hikKhutuba.teamParticipants.map((p) => p.name).sort(),
  ['Aslam Sha', 'Husain Shinaf', 'Irfan Edayoor'].sort()
);

// Verify validateParticipantRegistration explicitly ALLOWS Group B (2nd entry per team) and blocks 3rd
const spotMag = festivalStore.data.programmeAssignments.find((c) => c.id === 'PRG-GEN-01');
const spotMagOnlyGroupA = {
  ...spotMag,
  participants: spotMag.participants.filter((p) => p.teamId === 'team-1' && p.entryIndex === 1),
  generalEntries: spotMag.generalEntries.filter((g) => g.teamId === 'team-1' && g.entryIndex === 1)
};
const rizwan = festivalStore.data.registeredStudents.find((s) => s.id === 'STU-1014');
const allowB = validateParticipantRegistration({
  student: rizwan,
  competition: spotMagOnlyGroupA,
  allCompetitions: festivalStore.data.programmeAssignments,
  scoringConfig: festivalStore.getScoringConfig(),
  isGroupLeaderOnly: true
});
assert.equal(allowB.allowed, true, `Group B must be allowed by validateParticipantRegistration! Got: ${allowB.reason}`);

const thirdNajmova = festivalStore.data.registeredStudents.find((s) => s.id === 'STU-1003');
const blockThird = validateParticipantRegistration({
  student: thirdNajmova,
  competition: spotMag,
  allCompetitions: festivalStore.data.programmeAssignments,
  scoringConfig: festivalStore.getScoringConfig(),
  isGroupLeaderOnly: true
});
assert.equal(blockThird.allowed, false, '3rd Group entry for same team must be blocked');

// Verify General Individual item awards General/Group points (15 / 10 / 5), while regular Students Individual stays 5 / 3 / 1
const genIndComp = {
  id: 'PRG-GEN-10',
  competitionId: 'PRG-GEN-10',
  code: 'GEN-10',
  title: 'Vayal',
  category: 'General',
  type: 'Individual',
  maxMarks: 100
};
const genIndRes = calculateCompetitionResults({
  competition: genIndComp,
  scores: [
    { studentId: 'STU-1001', name: 'Noufal', teamId: 'team-1', teamName: 'NAJMOVA', totalScore: 95 },
    { studentId: 'STU-1008', name: 'Irfan Edayoor', teamId: 'team-2', teamName: 'HIKMORA', totalScore: 88 },
    { studentId: 'STU-1003', name: 'Binyamin', teamId: 'team-1', teamName: 'NAJMOVA', totalScore: 80 }
  ],
  scoringConfig: festivalStore.getScoringConfig(),
  teams: festivalStore.data.teams,
  registeredStudents: festivalStore.data.registeredStudents
});
assert.equal(genIndRes.entries[0].positionPoints, 15, 'General Individual 1st place must award 15 pts');
assert.equal(genIndRes.entries[1].positionPoints, 10, 'General Individual 2nd place must award 10 pts');
assert.equal(genIndRes.entries[2].positionPoints, 5, 'General Individual 3rd place must award 5 pts');

const stuIndComp = {
  id: 'PRG-SUB-STG-01',
  competitionId: 'PRG-SUB-STG-01',
  code: 'SUB-STG-01',
  title: 'Tarteel',
  category: 'Sub Junior',
  type: 'Individual',
  maxMarks: 100
};
const stuIndRes = calculateCompetitionResults({
  competition: stuIndComp,
  scores: [
    { studentId: 'STU-1030', name: 'Student 1', teamId: 'team-1', teamName: 'NAJMOVA', totalScore: 95 },
    { studentId: 'STU-1031', name: 'Student 2', teamId: 'team-2', teamName: 'HIKMORA', totalScore: 88 },
    { studentId: 'STU-1032', name: 'Student 3', teamId: 'team-1', teamName: 'NAJMOVA', totalScore: 80 }
  ],
  scoringConfig: festivalStore.getScoringConfig(),
  teams: festivalStore.data.teams,
  registeredStudents: festivalStore.data.registeredStudents
});
assert.equal(stuIndRes.entries[0].positionPoints, 5, 'Students Individual 1st place must stay 5 pts');
assert.equal(stuIndRes.entries[1].positionPoints, 3, 'Students Individual 2nd place must stay 3 pts');
assert.equal(stuIndRes.entries[2].positionPoints, 1, 'Students Individual 3rd place must stay 1 pt');

console.log('ALL GENERAL PROGRAMMES GROUP A & B + 15/10/5 GENERAL INDIVIDUAL SCORING TESTS PASSED!');
process.exit(0);
