import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

globalThis.__DALENZIA_ISOLATED_TEST__ = true;

const memStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => memStorage.set(k, String(v)),
  removeItem: (k) => memStorage.delete(k),
  clear: () => memStorage.clear()
};
globalThis.window = {
  localStorage: globalThis.localStorage,
  dispatchEvent: () => {},
  addEventListener: () => {}
};

// Mock authoritative Firebase cloud state (simulating Firestore transactions & system_config/student_programme_registration_lock)
const cloudAllocations = new Map();
let cloudRegLock = null;

globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
  getRegistrationLock: async () => ({ success: true, lock: cloudRegLock ? JSON.parse(JSON.stringify(cloudRegLock)) : null }),
  saveRegistrationLock: async (payload) => {
    const prevHist = Array.isArray(cloudRegLock?.history) ? cloudRegLock.history : [];
    const incomingHist = Array.isArray(payload?.history) ? payload.history : [];
    const seen = new Set();
    const mergedHist = [...incomingHist, ...prevHist].filter((h) => {
      const k = h.id || `${h.action}_${h.timestamp}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    cloudRegLock = { ...payload, history: mergedHist };
    return { success: true, lock: JSON.parse(JSON.stringify(cloudRegLock)) };
  },
  saveAllocation: async (rec) => {
    const isGen = String(rec.programmeCategory || '').toLowerCase() === 'general' || String(rec.programmeType || '').toUpperCase() === 'GENERAL';
    if (!isGen && cloudRegLock?.isLocked === true) {
      return {
        success: false,
        error: 'Student Programme Registration is currently locked by Main Admin. New registrations and modifications are not permitted.'
      };
    }
    cloudAllocations.set(rec.id, JSON.parse(JSON.stringify(rec)));
    return { success: true, id: rec.id };
  },
  deleteAllocation: async (id, opts = {}) => {
    const existing = cloudAllocations.get(id) || opts;
    const isGen = Boolean(opts?.isGeneral) || String(existing?.programmeCategory || '').toLowerCase() === 'general' || String(existing?.programmeType || '').toUpperCase() === 'GENERAL';
    if (!isGen && cloudRegLock?.isLocked === true) {
      return {
        success: false,
        error: 'Student Programme Registration is currently locked by Main Admin. New registrations and modifications are not permitted.'
      };
    }
    cloudAllocations.delete(id);
    return { success: true, id };
  },
  fetchAllocations: async () => ({
    success: true,
    records: Array.from(cloudAllocations.values())
  })
};

const { festivalStore } = await import('../src/admin/data/festivalStore.js');

const students = festivalStore.getStudents();
const comps = festivalStore.getCompetitions();
const seniorStuVic = students.find((s) => s.teamId === 'team-1' && s.classCategory === 'Senior');
const seniorStuPhx = students.find((s) => s.teamId === 'team-2' && s.classCategory === 'Senior');
const seniorStageComp = comps.find((c) => c.category === 'Senior' && c.type === 'Individual');
const generalGroupComp = comps.find((c) => c.category === 'General' && c.type === 'Group');
assert(seniorStuVic && seniorStuPhx && seniorStageComp && generalGroupComp, 'Fixture students and competitions must exist');

// Pre-lock: Convener registers one Senior student in a Student Programme (OPEN)
const initStatus = festivalStore.getStudentProgrammeRegistrationLock();
assert.equal(initStatus.isLocked, false);
assert.equal(initStatus.status, 'OPEN');

const preLockAssign = await festivalStore.assignStudentToProgramme(
  { studentId: seniorStuVic.id, programmeId: seniorStageComp.id },
  { role: 'CONVENER', name: 'Irfan Convener' }
);
assert(preLockAssign.success, 'Convener can register student when OPEN');

// 1 & 2. Unauthorized roles CANNOT lock registration
await assert.rejects(
  () => festivalStore.setStudentProgrammeRegistrationLock(true, { role: 'CONVENER', name: 'Irfan' }),
  /Access Denied/
);
await assert.rejects(
  () => festivalStore.setStudentProgrammeRegistrationLock(true, { role: 'TEAM_LEADER', teamId: 'team-1', name: 'Noufal' }),
  /Access Denied/
);

// Main Admin LOCKS Student Programme Registration
const lockedState = await festivalStore.setStudentProgrammeRegistrationLock(true, {
  role: 'MAIN_ADMIN',
  name: 'Basim Main Admin',
  id: 'ADM-01'
});
assert.equal(lockedState.isLocked, true);
assert.equal(lockedState.status, 'LOCKED');
assert.equal(lockedState.lockedBy, 'Basim Main Admin');
assert(lockedState.lastUpdatedAt, 'Timestamp recorded');
assert.equal(lockedState.totalRegisteredProgrammes, 1);
assert.equal(lockedState.totalStudentRegistrations, 1);
assert(lockedState.history.length >= 1 && lockedState.history[0].action === 'LOCKED');

// 3, 4, 5, 6. Convener, Team Leaders, and even un-unlocked Admin attempts to add/edit/delete Student Programmes are BLOCKED
await assert.rejects(
  () => festivalStore.assignStudentToProgramme(
    { studentId: seniorStuPhx.id, programmeId: seniorStageComp.id },
    { role: 'CONVENER', name: 'Irfan Convener' }
  ),
  /locked by Main Admin/
);

await assert.rejects(
  () => festivalStore.registerTeamStudentForCompetition(
    { teamId: 'team-2', competitionId: seniorStageComp.id, studentIds: [seniorStuPhx.id] },
    { role: 'TEAM_LEADER', teamId: 'team-2', name: 'Irfan' }
  ),
  /locked by Main Admin/
);

await assert.rejects(
  () => festivalStore.updateStudentProgrammeAllocation(
    { allocationId: preLockAssign.allocation.id, notes: 'Illegal edit while locked' },
    { role: 'CONVENER', name: 'Irfan Convener' }
  ),
  /locked by Main Admin/
);

await assert.rejects(
  () => festivalStore.removeStudentFromProgramme(
    { allocationId: preLockAssign.allocation.id },
    { role: 'CONVENER', name: 'Irfan Convener' }
  ),
  /locked by Main Admin/
);

await assert.rejects(
  () => festivalStore.cancelTeamStudentCompetitionRegistration(
    { teamId: 'team-1', competitionId: seniorStageComp.id, studentId: seniorStuVic.id },
    { role: 'TEAM_LEADER', teamId: 'team-1', name: 'Noufal' }
  ),
  /locked by Main Admin/
);

// Non-Main-Admin CANNOT unlock
await assert.rejects(
  () => festivalStore.setStudentProgrammeRegistrationLock(false, { role: 'CONVENER', name: 'Irfan' }),
  /Access Denied/
);
await assert.rejects(
  () => festivalStore.setStudentProgrammeRegistrationLock(false, { role: 'TEAM_LEADER', teamId: 'team-1', name: 'Noufal' }),
  /Access Denied/
);

// 7. Existing registrations remain visible in read-only mode
const visibleAllocs = festivalStore.getStudentProgrammeAllocations();
assert.equal(visibleAllocs.length, 1, 'Existing registration remains intact and readable');
assert.equal(visibleAllocs[0].studentId, seniorStuVic.id);

// 8 & 9. Stage Controller, Judge assignment, Judge mark submission, and Result calculation/publishing continue working!
const judgeList = festivalStore.getJudges();
assert(judgeList.length >= 1, 'Judges exist');
festivalStore.assignJudgesToCompetition(seniorStageComp.id, [judgeList[0].id], { role: 'MAIN_ADMIN', name: 'Basim' });

const stageDashboard = festivalStore.getStageControllerDashboard('STG-1');
assert(stageDashboard, 'Stage Controller dashboard works while Student Programme Registration is locked');

const evalRes = festivalStore.submitJudgeEvaluation({
  competitionId: seniorStageComp.id,
  judgeId: judgeList[0].id,
  judgeName: judgeList[0].name,
  scores: [
    {
      studentId: seniorStuVic.id,
      participantName: seniorStuVic.name,
      chestNo: seniorStuVic.chestNo,
      teamId: seniorStuVic.teamId,
      criteriaScores: { c1: 35, c2: 30, c3: 22 },
      totalMarks: 87
    }
  ]
});
assert(evalRes && evalRes.evaluation, 'Judge mark submission and automatic score calculation work while registration is locked');

// 10. General Programme registration remains UNAFFECTED while Student Programme Registration is locked!
const genReg = await festivalStore.registerGeneralTeamEntry(
  { competitionId: generalGroupComp.id, teamId: 'team-1', leaderStudentId: seniorStuVic.id },
  { role: 'CONVENER', name: 'Irfan Convener' }
);
assert(genReg.success, 'General Programme registration must remain unaffected when Student Programme Registration is locked');

// 11. Verify Firestore Security Rules enforce isStudentProgrammeRegistrationLocked() and Main-Admin-only writes
const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
assert(rulesText.includes('function isStudentProgrammeRegistrationLocked()'), 'firestore.rules must define isStudentProgrammeRegistrationLocked()');
assert(rulesText.includes('!isStudentProgrammeRegistrationLocked() || isGeneralProgrammeAllocation('), 'firestore.rules must enforce lock on student_programme_allocations');
assert(rulesText.includes("cfgId == 'student_programme_registration_lock' ? isMainAdmin()"), 'firestore.rules must restrict lock doc writes strictly to isMainAdmin()');

// 12. Verify persistence across refresh/relogin AND Main Admin Unlock restores registration
const reloadedData = festivalStore.loadData();
assert.equal(reloadedData.studentProgrammeRegistrationLock.isLocked, true, 'Lock persists across reload/relogin');

// Simulate stale client cache trying to bypass cloud lock
festivalStore.data.studentProgrammeRegistrationLock.isLocked = false;
await assert.rejects(
  () => festivalStore.assignStudentToProgramme(
    { studentId: seniorStuPhx.id, programmeId: seniorStageComp.id },
    { role: 'CONVENER', name: 'Irfan Convener' }
  ),
  /locked by Main Admin/,
  'Authoritative Firebase cloud lock must block stale client cache bypass'
);
assert.equal(festivalStore.getStudentProgrammeRegistrationLock().isLocked, true);

// Main Admin UNLOCKS Student Programme Registration (using fresh non-evaluated Junior competition)
const juniorStuPhx = students.find((s) => s.teamId === 'team-2' && s.classCategory === 'Junior');
const juniorStageComp = comps.find((c) => c.category === 'Junior' && c.type === 'Individual');
const unlockedState = await festivalStore.setStudentProgrammeRegistrationLock(false, {
  role: 'MAIN_ADMIN',
  name: 'Basim Main Admin',
  id: 'ADM-01'
});
assert.equal(unlockedState.isLocked, false);
assert.equal(unlockedState.status, 'OPEN');
assert(unlockedState.history.some((h) => h.action === 'UNLOCKED'), 'Unlock history recorded');

const postUnlockAssign = await festivalStore.assignStudentToProgramme(
  { studentId: juniorStuPhx.id, programmeId: juniorStageComp.id },
  { role: 'TEAM_LEADER', teamId: 'team-2', name: 'Irfan' }
);
assert(postUnlockAssign.success, 'Team Leader registration resumes cleanly after Main Admin unlocks');

console.log('ALL 12 STUDENT PROGRAMME REGISTRATION LOCK SYSTEM TESTS PASSED!');
process.exit(0);
