import assert from 'node:assert/strict';

globalThis.__DALENZIA_ISOLATED_TEST__ = true;
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};
globalThis.window = {
  localStorage: globalThis.localStorage,
  location: { hash: '' },
  atob: globalThis.atob,
  btoa: globalThis.btoa,
  dispatchEvent: () => {},
  addEventListener: () => {}
};
globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
  saveAllocation: async (alloc) => ({ success: true, id: alloc?.id }),
  deleteAllocation: async () => ({ success: true }),
  fetchAllocations: async () => ({ success: true, allocations: [] }),
  syncCompetition: async () => ({ success: true }),
  syncTeam: async () => ({ success: true })
};

const { festivalStore } = await import('../src/admin/data/festivalStore.js');
const {
  isGroupOrGeneralProgramme,
  isTalkMasterArabicProgramme,
  isEligibleChampionCompetition
} = await import('../src/admin/data/scoringEngine.js');
const { OFFICIAL_GENERAL_TEAMS } = await import('../src/admin/data/officialGeneralTeamEnrollments.js');

console.log('1. Verifying Official Team Definitions (HIKMORA Crimson & NAJMOVA Gold)...');
assert.equal(OFFICIAL_GENERAL_TEAMS.length, 2);
assert.equal(OFFICIAL_GENERAL_TEAMS[0].name, 'HIKMORA');
assert.equal(OFFICIAL_GENERAL_TEAMS[0].arabicName, 'حكمة');
assert.equal(OFFICIAL_GENERAL_TEAMS[0].leader, 'IRFAN');
assert.equal(OFFICIAL_GENERAL_TEAMS[0].colorHex, '#A91F35');
assert.equal(OFFICIAL_GENERAL_TEAMS[1].name, 'NAJMOVA');
assert.equal(OFFICIAL_GENERAL_TEAMS[1].arabicName, 'نجم');
assert.equal(OFFICIAL_GENERAL_TEAMS[1].leader, 'NOUFAL');
assert.equal(OFFICIAL_GENERAL_TEAMS[1].colorHex, '#E6A916');

console.log('2. Testing General Individual vs Group vs Talk Master Arabic classification...');
const genComps = festivalStore.getCompetitions().filter(c => c.category === 'General');
assert.equal(genComps.length, 14, 'Must have all 14 General Programmes');

const individualIds = ['PRG-GEN-07', 'PRG-GEN-10', 'PRG-GEN-11', 'PRG-GEN-13'];
for (const id of individualIds) {
  const c = genComps.find(x => x.id === id);
  assert.ok(c, `Missing ${id}`);
  assert.equal(c.type, 'Individual', `${id} must be Individual`);
  assert.equal(isGroupOrGeneralProgramme(c), false, `${id} must NOT be forced into Group`);
  assert.equal(isEligibleChampionCompetition(c).eligible, false, `${id} (General) must stay excluded from Age Champions`);
}

const talkMaster = genComps.find(x => x.id === 'PRG-GEN-14');
assert.equal(isTalkMasterArabicProgramme(talkMaster), true);
assert.equal(isGroupOrGeneralProgramme(talkMaster), true);

console.log('3. Running Official Team-Wise General Programme sync...');
const beforeNonGeneralCount = (festivalStore.getStudentProgrammeAllocations() || []).filter(
  a => !String(a.programmeId || '').startsWith('PRG-GEN-')
).length;

const syncRes = await festivalStore.syncOfficialGeneralTeamEnrollments({ role: 'MAIN_ADMIN', name: 'Main Admin' });
assert.equal(syncRes.success, true, `Sync errors: ${JSON.stringify(syncRes.errors)}`);
assert.equal(syncRes.totalOfficialRecords, 44, '10 group leaders (incl. Talk Master Arabic) + 12 individuals = 22 per team x 2 = 44 records');

const afterNonGeneralCount = (festivalStore.getStudentProgrammeAllocations() || []).filter(
  a => !String(a.programmeId || '').startsWith('PRG-GEN-')
).length;
assert.equal(afterNonGeneralCount, beforeNonGeneralCount, 'Regular non-General enrollments must remain untouched');

console.log('4. Verifying strictly separated HIKMORA & NAJMOVA snapshots...');
const snapshots = festivalStore.getGeneralTeamWiseSnapshot();
assert.equal(snapshots.length, 2);

const hikmora = snapshots.find(t => t.teamId === 'team-2');
const najmova = snapshots.find(t => t.teamId === 'team-1');
assert.ok(hikmora && najmova);

// Verify zero cross-team contamination
for (const team of [hikmora, najmova]) {
  assert.equal(team.offStage.length, 3);
  assert.equal(team.onStage.length, 11);
  assert.equal(team.summary.totalGroupEntries, 10, `${team.name}: 10 single-leader group items (1 entry per team, incl. Talk Master Arabic) = 10`);
  assert.equal(team.summary.totalIndividualEntries, 12, `${team.name}: 4 individual items x 3 scholars = 12`);
  assert.equal(team.summary.totalParticipantRecords, 22, `${team.name}: 10 + 12 = 22 records`);
  for (const p of team.programmes) {
    for (const pt of p.teamParticipants) {
      assert.equal(pt.teamId, team.teamId, `Cross-team leak detected in ${p.id}: ${pt.studentId}`);
    }
  }
}

// Verify exact HIKMORA Group Leaders & Talk Master Arabic (1 Group Entry per team)
assert.equal(hikmora.programmes.find(p => p.id === 'PRG-GEN-01').groupLeader.leaderStudentId, 'STU-1005'); // Hashim
assert.equal(hikmora.programmes.find(p => p.id === 'PRG-GEN-12').groupLeader.leaderStudentId, 'STU-1008'); // Irfan Edayyur
assert.equal(hikmora.programmes.find(p => p.id === 'PRG-GEN-02').groupLeader.leaderStudentId, 'STU-1020'); // Athif
assert.equal(hikmora.programmes.find(p => p.id === 'PRG-GEN-08').groupLeader.leaderStudentId, 'STU-1006'); // Aslam Sha
const hikTmProg = hikmora.programmes.find(p => p.id === 'PRG-GEN-14');
assert.equal(hikTmProg.teamParticipants.length, 1, 'Talk Master Arabic must have strictly 1 Group Entry for HIKMORA');
assert.equal(hikTmProg.groupLeader.leaderStudentId, 'STU-1043'); // Sinan Edakkara
assert.equal(hikTmProg.groupPoints.first, 15);

// Verify exact NAJMOVA Group Leaders & Talk Master Arabic (1 Group Entry per team)
assert.equal(najmova.programmes.find(p => p.id === 'PRG-GEN-01').groupLeader.leaderStudentId, 'STU-1001'); // Noufal
assert.equal(najmova.programmes.find(p => p.id === 'PRG-GEN-12').groupLeader.leaderStudentId, 'STU-1001'); // Noufal
assert.equal(najmova.programmes.find(p => p.id === 'PRG-GEN-08').groupLeader.leaderStudentId, 'STU-1001'); // Noufal
const najTmProg = najmova.programmes.find(p => p.id === 'PRG-GEN-14');
assert.equal(najTmProg.teamParticipants.length, 1, 'Talk Master Arabic must have strictly 1 Group Entry for NAJMOVA');
assert.equal(najTmProg.groupLeader.leaderStudentId, 'STU-1018'); // Aflah Tirur
assert.equal(najTmProg.groupPoints.first, 15);

console.log('ALL GENERAL PROGRAMMES TEAM-WISE ENROLLMENT TESTS PASSED!');
process.exit(0);
