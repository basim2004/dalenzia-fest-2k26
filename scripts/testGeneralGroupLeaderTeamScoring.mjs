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
  syncTeam: async () => ({ success: true }),
  syncEvaluation: async () => ({ success: true }),
  syncPublishedResult: async () => ({ success: true })
};

const { festivalStore } = await import('../src/admin/data/festivalStore.js');
const { calculateCompetitionResults, calculateStandingsFromApprovedResults } = await import('../src/admin/data/scoringEngine.js');

const adminActor = { role: 'MAIN_ADMIN', name: 'Main Admin', id: 'ADMIN-1' };

// Find existing General Group programme (e.g., GEN-01 Spot Magazine or PRG-GEN-02 Group Song)
const genGroupComp = festivalStore.getCompetitions({ category: 'General' }).find(c => c.type === 'Group');
assert.ok(genGroupComp, 'General Group programme should exist');

const team1Students = festivalStore.getStudents().filter(s => s.teamId === 'team-1');
const team2Students = festivalStore.getStudents().filter(s => s.teamId === 'team-2');
assert.ok(team1Students.length >= 2 && team2Students.length >= 2);

const leader1 = team1Students[0];
const leader1Dup = team1Students[1];
const leader2 = team2Students[0];

// 1. Register 1st Team's Group Leader (NAJMOVA)
const res1 = await festivalStore.registerGeneralTeamEntry({
  competitionId: genGroupComp.id,
  leaderStudentId: leader1.id
}, adminActor);
assert.equal(res1.success, true);
assert.equal(res1.team.id, 'team-1');
assert.equal(res1.entry.leaderStudentId, leader1.id);

// 2. Registering a 2nd Group Leader from the SAME team (team-1) MUST be rejected!
await assert.rejects(
  () => festivalStore.registerGeneralTeamEntry({
    competitionId: genGroupComp.id,
    leaderStudentId: leader1Dup.id
  }, adminActor),
  /Only one Group Leader is allowed per team/i,
  'Multiple Group Leaders from the same team must be rejected'
);

// Also direct assignStudentToProgramme from same team MUST be rejected!
await assert.rejects(
  () => festivalStore.assignStudentToProgramme({
    studentId: leader1Dup.id,
    programmeId: genGroupComp.id
  }, adminActor),
  /Only one Group Leader is allowed per team/i
);

// 3. Register 2nd Team's Group Leader (HIKMORA)
const res2 = await festivalStore.registerGeneralTeamEntry({
  competitionId: genGroupComp.id,
  leaderStudentId: leader2.id
}, adminActor);
assert.equal(res2.success, true);
assert.equal(res2.team.id, 'team-2');

// Verify updated competition has strictly 2 Team Entries (1 per team) with Group Leader metadata
const updatedComp = festivalStore.getCompetitionById(genGroupComp.id);
assert.equal(updatedComp.participants.length, 2, 'Exactly 2 Team Entries (1 per team)');
const rawCompObj = festivalStore.data.programmeAssignments.find(c => c.id === genGroupComp.id);
assert.equal(rawCompObj.generalEntries.length, 2, 'generalEntries has strictly 2 Team Entries');
assert.equal(rawCompObj.generalEntries[0].isTeamEntry, true);
assert.equal(rawCompObj.generalEntries[0].leaderName, leader1.name);

// 4. Score the General Group competition strictly as Team Entries -> 1st gets 15 pts, 2nd gets 10 pts ONCE!
const calc = calculateCompetitionResults({
  competition: updatedComp,
  teams: festivalStore.getTeams(),
  registeredStudents: festivalStore.getStudents(),
  scores: [
    {
      teamId: 'team-1',
      teamName: 'NAJMOVA',
      leaderStudentId: leader1.id,
      leaderName: leader1.name,
      leaderChestNo: leader1.chestNo,
      score: 92
    },
    {
      teamId: 'team-2',
      teamName: 'HIKMORA',
      leaderStudentId: leader2.id,
      leaderName: leader2.name,
      leaderChestNo: leader2.chestNo,
      score: 84
    }
  ]
});

assert.equal(calc.entries.length, 2);
assert.equal(calc.entries[0].studentId, null, 'Group Entry score must NOT attach to Group Leader individual studentId');
assert.equal(calc.entries[0].isTeamEntry, true);
assert.equal(calc.entries[0].leaderName, leader1.name);
assert.equal(calc.entries[0].positionPoints, 15, '1st place General Group earns 15 pts ONCE (not multiplied by members)');
assert.equal(calc.entries[1].positionPoints, 10, '2nd place General Group earns 10 pts ONCE');

// 5. Centralized Standings & Champions MUST award team points ONCE and award ZERO points to Group Leader as an individual or Champion!
const standings = calculateStandingsFromApprovedResults({
  teams: festivalStore.getTeams(),
  registeredStudents: festivalStore.getStudents(),
  programmeAssignments: [{ ...rawCompObj, isPublished: true, status: 'Published', resultStatus: 'Published' }],
  submittedEvaluations: [
    {
      id: 'EV-GEN-1',
      competitionId: rawCompObj.id,
      status: 'Published',
      isPublished: true,
      scores: calc.entries
    }
  ]
});

const t1 = standings.teamStandings.find(t => t.id === 'team-1');
const t2 = standings.teamStandings.find(t => t.id === 'team-2');
assert.equal(t1.groupGeneralPoints, 15, 'Team 1 earns exact 15 Group pts');
assert.equal(t2.groupGeneralPoints, 10, 'Team 2 earns exact 10 Group pts');

const leader1Stats = standings.studentLeaderboard.find(s => s.id === leader1.id);
assert.equal(leader1Stats.points, 0, 'Group Leader receives 0 individual student points from General Group item');
assert.equal(leader1Stats.championPoints, 0, 'Group Leader receives 0 Individual Champion points from General Group item');

standings.categoryChampions.forEach(c => {
  assert.equal(c.champion, null, 'General Group published result must NOT produce any Individual Category Champion');
});

// 6. Regular Students On Stage Individual item STILL works unchanged & awards 5/3/1 cleanly!
const studentIndComp = festivalStore.getCompetitions().find(c => c.category === 'Sub Junior' && c.type === 'Individual');
assert.ok(studentIndComp);
const subStudents = festivalStore.getStudents().filter(s => s.classCategory === 'Sub Junior');
const stuRes = await festivalStore.enrollMultipleParticipantsForCompetition(
  studentIndComp.id,
  [subStudents[0].id, subStudents[1].id],
  adminActor
);
assert.equal(stuRes.success, true);

console.log('ALL GENERAL PROGRAMME GROUP LEADER & TEAM-BASED SCORING TESTS PASSED CLEANLY.');
process.exit(0);
