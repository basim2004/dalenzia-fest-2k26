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

const EXPECTED_LOCK_MSG =
  'Student Programme Allotment is currently locked by Main Admin. New allotments and modifications are not permitted.';

// Mock authoritative Firebase cloud state (simulating Firestore rules + transactions)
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
  saveAllocation: async (rec, opts = {}) => {
    const isGen = String(rec.programmeCategory || '').toLowerCase() === 'general' || String(rec.programmeType || '').toUpperCase() === 'GENERAL';
    const isMainAdmin = Boolean(opts?.isMainAdminActor);
    if (!isMainAdmin && !isGen && cloudRegLock?.isLocked === true) {
      return { success: false, error: EXPECTED_LOCK_MSG };
    }
    cloudAllocations.set(rec.id, JSON.parse(JSON.stringify(rec)));
    return { success: true, id: rec.id };
  },
  deleteAllocation: async (id, opts = {}) => {
    const existing = cloudAllocations.get(id) || opts;
    const isGen = Boolean(opts?.isGeneral) || String(existing?.programmeCategory || '').toLowerCase() === 'general' || String(existing?.programmeType || '').toUpperCase() === 'GENERAL';
    const isMainAdmin = Boolean(opts?.isMainAdminActor);
    if (!isMainAdmin && !isGen && cloudRegLock?.isLocked === true) {
      return { success: false, error: EXPECTED_LOCK_MSG };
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
const juniorStuVic = students.find((s) => s.teamId === 'team-1' && s.classCategory === 'Junior');
const seniorStageComp = comps.find((c) => c.category === 'Senior' && c.type === 'Individual');
const juniorStageComp = comps.find((c) => c.category === 'Junior' && c.type === 'Individual');
const generalGroupComp = comps.find((c) => c.category === 'General' && c.type === 'Group');
assert(seniorStuVic && seniorStuPhx && juniorStuVic && seniorStageComp && juniorStageComp && generalGroupComp);

// Pre-lock: Convener registers one Senior student when OPEN
const initStatus = festivalStore.getStudentProgrammeRegistrationLock();
assert.equal(initStatus.isLocked, false);
assert.equal(initStatus.status, 'OPEN');

const preLockAssign = await festivalStore.assignStudentToProgramme(
  { studentId: seniorStuVic.id, programmeId: seniorStageComp.id },
  { role: 'CONVENER', name: 'Irfan Convener' }
);
assert(preLockAssign.success);

// Non-Admin roles CANNOT lock
await assert.rejects(
  () => festivalStore.setStudentProgrammeRegistrationLock(true, { role: 'CONVENER', name: 'Irfan' }),
  /Access Denied/
);
await assert.rejects(
  () => festivalStore.setStudentProgrammeRegistrationLock(true, { role: 'TEAM_LEADER', teamId: 'team-1', name: 'Noufal' }),
  /Access Denied/
);

// 1. Main Admin locks Student Programme Allotment
const lockedState = await festivalStore.setStudentProgrammeRegistrationLock(true, {
  role: 'MAIN_ADMIN',
  name: 'Basim Main Admin',
  id: 'ADM-01'
});
assert.equal(lockedState.isLocked, true);
assert.equal(lockedState.status, 'LOCKED');
assert.equal(lockedState.lockedBy, 'Basim Main Admin');
assert.equal(lockedState.lastLockAction, 'LOCKED');
assert.equal(lockedState.totalStudentProgrammeAllotments, 1);
assert.equal(lockedState.message, EXPECTED_LOCK_MSG);

// 3, 4, 5, 6. Convener & Team Leaders CANNOT add, edit, or delete Student Programme allotments while locked
await assert.rejects(
  () => festivalStore.assignStudentToProgramme(
    { studentId: seniorStuPhx.id, programmeId: seniorStageComp.id },
    { role: 'CONVENER', name: 'Irfan Convener' }
  ),
  (err) => err.message === EXPECTED_LOCK_MSG
);

await assert.rejects(
  () => festivalStore.registerTeamStudentForCompetition(
    { teamId: 'team-2', competitionId: seniorStageComp.id, studentIds: [seniorStuPhx.id] },
    { role: 'TEAM_LEADER', teamId: 'team-2', name: 'Irfan' }
  ),
  (err) => err.message === EXPECTED_LOCK_MSG
);

await assert.rejects(
  () => festivalStore.updateStudentProgrammeAllocation(
    { allocationId: preLockAssign.allocation.id, notes: 'Convener edit while locked' },
    { role: 'CONVENER', name: 'Irfan Convener' }
  ),
  (err) => err.message === EXPECTED_LOCK_MSG
);

await assert.rejects(
  () => festivalStore.removeStudentFromProgramme(
    { allocationId: preLockAssign.allocation.id },
    { role: 'CONVENER', name: 'Irfan Convener' }
  ),
  (err) => err.message === EXPECTED_LOCK_MSG
);

await assert.rejects(
  () => festivalStore.cancelTeamStudentCompetitionRegistration(
    { teamId: 'team-1', competitionId: seniorStageComp.id, studentId: seniorStuVic.id },
    { role: 'TEAM_LEADER', teamId: 'team-1', name: 'Noufal' }
  ),
  (err) => err.message === EXPECTED_LOCK_MSG
);

// 7. Main Admin CAN STILL add, edit, and delete Student Programme allotments while locked!
const adminActor = { role: 'MAIN_ADMIN', name: 'Basim Main Admin', id: 'ADM-01' };
assert.equal(festivalStore.isStudentProgrammeLockedForCompetition(juniorStageComp, adminActor), false);
assert.equal(festivalStore.isStudentProgrammeLockedForCompetition(juniorStageComp, { role: 'CONVENER' }), true);

const adminAssignWhileLocked = await festivalStore.assignStudentToProgramme(
  { studentId: juniorStuVic.id, programmeId: juniorStageComp.id, notes: 'Admin override allotment' },
  adminActor
);
assert(adminAssignWhileLocked.success, 'Main Admin must be able to add Student Programme allotments while locked');

const adminEditWhileLocked = await festivalStore.updateStudentProgrammeAllocation(
  { allocationId: adminAssignWhileLocked.allocation.id, notes: 'Admin edited allotment while locked' },
  adminActor
);
assert.equal(adminEditWhileLocked.allocation.notes, 'Admin edited allotment while locked');

const adminRemoveWhileLocked = await festivalStore.removeStudentFromProgramme(
  { allocationId: adminAssignWhileLocked.allocation.id },
  adminActor
);
assert(adminRemoveWhileLocked.success, 'Main Admin must be able to remove Student Programme allotments while locked');

// 8. General Programme Registration remains unaffected for Convener & Team Leaders while locked!
const genReg = await festivalStore.registerGeneralTeamEntry(
  { competitionId: generalGroupComp.id, teamId: 'team-1', leaderStudentId: seniorStuVic.id },
  { role: 'CONVENER', name: 'Irfan Convener' }
);
assert(genReg.success, 'General Programme Registration must remain unaffected while Student Programme Allotment is locked');

// 9, 10, 11. Stage Controller, Judge, Results, and existing read-only views remain accessible
const visibleAllocs = festivalStore.getStudentProgrammeAllocations();
assert.equal(visibleAllocs.length, 2); // 1 Senior Student Prog + 1 General Group
assert(festivalStore.getStageControllerDashboard('STG-1'));

const judgeList = festivalStore.getJudges();
festivalStore.assignJudgesToCompetition(seniorStageComp.id, [judgeList[0].id], adminActor);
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
assert(evalRes && evalRes.evaluation);

// 13. Firestore Security Rules verification (isMainAdmin() override + non-Admin blocked)
const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
assert(rulesText.includes('(isMainAdmin() || !isStudentProgrammeRegistrationLocked() || isGeneralProgrammeAllocation('));
assert(rulesText.includes("cfgId == 'student_programme_registration_lock' ? isMainAdmin()"));

// 12 & 2. Lock persists across reload/relogin; only Main Admin can unlock, after which Convener/Team Leader resume
const reloaded = festivalStore.loadData();
assert.equal(reloaded.studentProgrammeRegistrationLock.isLocked, true);

await assert.rejects(
  () => festivalStore.setStudentProgrammeRegistrationLock(false, { role: 'CONVENER', name: 'Irfan' }),
  /Access Denied/
);

const unlockedState = await festivalStore.setStudentProgrammeRegistrationLock(false, adminActor);
assert.equal(unlockedState.isLocked, false);
assert.equal(unlockedState.status, 'OPEN');
assert.equal(unlockedState.lastLockAction, 'UNLOCKED');

const juniorStuPhx = students.find((s) => s.teamId === 'team-2' && s.classCategory === 'Junior');
const postUnlockConvenerAssign = await festivalStore.assignStudentToProgramme(
  { studentId: juniorStuPhx.id, programmeId: juniorStageComp.id },
  { role: 'CONVENER', name: 'Irfan Convener' }
);
assert(postUnlockConvenerAssign.success, 'Convener allotment resumes after Main Admin unlocks');

console.log('ALL 13 STUDENT COMPETITION PROGRAMME ALLOTMENT LOCK SYSTEM TESTS PASSED!');
process.exit(0);
