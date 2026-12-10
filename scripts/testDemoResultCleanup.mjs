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

const deletedFirebaseEvals = [];
const deletedFirebasePubs = [];
const syncedComps = [];

globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
  fetchEvaluations: async () => ({ success: true, evaluations: [] }),
  fetchPublishedResults: async () => ({ success: true, results: [] }),
  fetchCompetitions: async () => ({ success: true, competitions: [] }),
  deleteEvaluation: async (id) => { deletedFirebaseEvals.push(id); return { success: true }; },
  deletePublishedResult: async (id) => { deletedFirebasePubs.push(id); return { success: true }; },
  syncEvaluation: async () => ({ success: true }),
  syncPublishedResult: async () => ({ success: true }),
  syncCompetition: async (comp) => { syncedComps.push(comp); return { success: true }; },
  syncTeam: async () => ({ success: true })
};

const { festivalStore } = await import('../src/admin/data/festivalStore.js');

const adminActor = { role: 'MAIN_ADMIN', name: 'Basim Aslam', id: 'ADM-01' };
const convenerActor = { role: 'CONVENER', name: 'Festival Convener', id: 'CONV-01' };

const allComps = festivalStore.getCompetitions();
const initialCount = allComps.length;

const tarteel = festivalStore.data.programmeAssignments.find(c => (c.competitionCode || c.code) === 'SUB-STG-01');
const elocution = festivalStore.data.programmeAssignments.find(c => (c.competitionCode || c.code) === 'SUB-STG-02');
const genuineComp = festivalStore.data.programmeAssignments.find(c => (c.competitionCode || c.code) === 'JUN-STG-01');
assert.ok(tarteel && elocution && genuineComp, 'Master programmes SUB-STG-01, SUB-STG-02, JUN-STG-01 must exist');

// Seed genuine participants and judges on SUB-STG-01, SUB-STG-02, and JUN-STG-01
const students = festivalStore.getStudents();
const najmovaSub = students.filter(s => s.teamId === 'team-1' && s.classCategory === 'Sub Junior');
const hikmoraSub = students.filter(s => s.teamId === 'team-2' && s.classCategory === 'Sub Junior');
const najmovaJun = students.filter(s => s.teamId === 'team-1' && s.classCategory === 'Junior');
const hikmoraJun = students.filter(s => s.teamId === 'team-2' && s.classCategory === 'Junior');

tarteel.assignedJudgeIds = ['JDG-1001'];
tarteel.participants = [
  { studentId: najmovaSub[0].id, chestNo: najmovaSub[0].chestNo, studentName: 'Rifee', teamId: 'team-1', teamName: 'NAJMOVA', category: 'Sub Junior' },
  { studentId: hikmoraSub[0].id, chestNo: hikmoraSub[0].chestNo, studentName: 'Faizan', teamId: 'team-2', teamName: 'HIKMORA', category: 'Sub Junior' },
  { studentId: najmovaSub[1].id, chestNo: najmovaSub[1].chestNo, studentName: 'Farhan', teamId: 'team-1', teamName: 'NAJMOVA', category: 'Sub Junior' }
];
tarteel.isPublished = true;
tarteel.wasReverted = true;
tarteel.status = 'RETURNED';
tarteel.resultStatus = 'Correction Required';
tarteel.calculationStatus = 'Correction Required';

elocution.assignedJudgeIds = ['JDG-1001'];
elocution.participants = [
  { studentId: najmovaSub[0].id, chestNo: najmovaSub[0].chestNo, studentName: najmovaSub[0].name, teamId: 'team-1', teamName: 'NAJMOVA', category: 'Sub Junior' }
];
elocution.wasReverted = true;
elocution.status = 'Correction Required';
elocution.resultStatus = 'Correction Required';

genuineComp.assignedJudgeIds = ['JDG-1001'];
genuineComp.participants = [
  { studentId: najmovaJun[0].id, chestNo: najmovaJun[0].chestNo, studentName: najmovaJun[0].name, teamId: 'team-1', teamName: 'NAJMOVA', category: 'Junior' },
  { studentId: hikmoraJun[0].id, chestNo: hikmoraJun[0].chestNo, studentName: hikmoraJun[0].name, teamId: 'team-2', teamName: 'HIKMORA', category: 'Junior' }
];

// Inject demo evaluation + poster for SUB-STG-01 & SUB-STG-02, plus genuine evaluation + poster for JUN-STG-01
festivalStore.data.submittedEvaluations.push(
  {
    id: 'EVAL-DEMO-SUB01',
    competitionId: tarteel.competitionId,
    assignmentId: tarteel.id,
    competitionCode: 'SUB-STG-01',
    judgeId: 'JDG-1001',
    judgeName: 'Demo Test Judge',
    status: 'RETURNED',
    scores: [
      { studentId: najmovaSub[0].id, chestNo: najmovaSub[0].chestNo, studentName: 'Rifee', totalScore: 95 },
      { studentId: hikmoraSub[0].id, chestNo: hikmoraSub[0].chestNo, studentName: 'Faizan', totalScore: 90 },
      { studentId: najmovaSub[1].id, chestNo: najmovaSub[1].chestNo, studentName: 'Farhan', totalScore: 85 }
    ]
  },
  {
    id: 'EVAL-DEMO-SUB02',
    competitionId: elocution.competitionId,
    assignmentId: elocution.id,
    competitionCode: 'SUB-STG-02',
    judgeId: 'JDG-1001',
    judgeName: 'Demo Test Judge',
    status: 'Correction Required',
    scores: [{ studentId: najmovaSub[0].id, chestNo: najmovaSub[0].chestNo, studentName: najmovaSub[0].name, totalScore: 88 }]
  }
);

festivalStore.data.resultPosters.push(
  {
    id: 'POS-DEMO-SUB01',
    competitionId: tarteel.competitionId,
    competitionCode: 'SUB-STG-01',
    isPublished: true,
    status: 'Published',
    firstPrize: { studentId: najmovaSub[0].id, studentName: 'Rifee', teamId: 'team-1', points: 5 }
  }
);

// Genuine published result on JUN-STG-01 via real judging workflow (must remain 100% intact!)
const genuineJudge = { id: 'JDG-1001', name: 'Chief Judge', role: 'JUDGE' };
festivalStore.submitJudgeEvaluation({
  competitionId: genuineComp.competitionId,
  judgeId: 'JDG-1001',
  scores: [
    { studentId: hikmoraJun[0].id, marks: 94, totalScore: 94, criteriaMarks: { c1: 38, c2: 32, c3: 24 } },
    { studentId: najmovaJun[0].id, marks: 82, totalScore: 82, criteriaMarks: { c1: 30, c2: 28, c3: 24 } }
  ]
}, genuineJudge);
festivalStore.verifyAndPublishResult(genuineComp.competitionId, { actorSession: adminActor });

// 1. Authorization check: non-Main Admin rejected
await assert.rejects(
  () => festivalStore.inspectDemoResultCleanup({ actorSession: convenerActor }),
  /Unauthorized/
);

// 2. Inspect detects SUB-STG-01, SUB-STG-02 & backupSnapshot
const inspection = await festivalStore.inspectDemoResultCleanup({ actorSession: adminActor });
assert.ok(inspection.items.some(i => i.code === 'SUB-STG-01' && i.candidateNames.includes('Rifee')));
assert.ok(inspection.items.some(i => i.code === 'SUB-STG-02'));
assert.ok(inspection.backupSnapshot.evaluations.length >= 2);

// 3. Clean ONLY SUB-STG-01 & SUB-STG-02
const cleanupRes = await festivalStore.restoreCompetitionsFromDemoResults({
  competitionIds: [tarteel.competitionId, elocution.competitionId],
  clearMatchingAuditLogs: true,
  actorSession: adminActor
});
assert.equal(cleanupRes.success, true);
assert.equal(cleanupRes.removedEvaluationsCount, 2);
assert.equal(cleanupRes.removedPostersCount, 1);

// 4. Verify master programmes & genuine registrations & unrelated results remain untouched!
assert.equal(festivalStore.getCompetitions().length, initialCount, 'Total competition count must remain unchanged');
assert.equal(tarteel.participants.length, 3, 'Genuine SUB-STG-01 participant registrations preserved');
assert.equal(elocution.participants.length, 1, 'Genuine SUB-STG-02 participant registration preserved');
assert.deepEqual(tarteel.assignedJudgeIds, ['JDG-1001'], 'Judge assignment preserved on SUB-STG-01');
assert.equal(tarteel.resultStatus, 'Pending Judge Marks');
assert.equal(tarteel.calculationStatus, 'Pending Judge Marks');
assert.equal(tarteel.isPublished, false);
assert.equal(tarteel.wasReverted, false);
assert.equal(elocution.resultStatus, 'Pending Judge Marks');
assert.equal(elocution.isPublished, false);
assert.equal(elocution.wasReverted, false);

// Demo evals/posters removed in store and Firebase; genuine JUN-STG-01 eval & points intact!
assert.deepEqual(deletedFirebaseEvals.sort(), ['EVAL-DEMO-SUB01', 'EVAL-DEMO-SUB02']);
assert.deepEqual(deletedFirebasePubs, [tarteel.competitionId]);
assert.ok(festivalStore.data.submittedEvaluations.some(e => e.competitionId === genuineComp.competitionId), 'Genuine JUN-STG-01 evaluation preserved');
assert.equal(genuineComp.isPublished, true, 'Genuine JUN-STG-01 result remains published');

const hikmoraTeam = festivalStore.getTeams().find(t => t.id === 'team-2');
assert.equal(hikmoraTeam.points, 5, 'Genuine JUN-STG-01 1st-place points (5 PTS) preserved after removing demo points');

// 5. Real future judging & automatic calculation resumes cleanly on restored Tarteel
const freshSub = festivalStore.submitJudgeEvaluation({
  competitionId: tarteel.competitionId,
  judgeId: 'JDG-1001',
  scores: [
    { studentId: najmovaSub[0].id, marks: 90, totalScore: 90, criteriaMarks: { c1: 35, c2: 30, c3: 25 } },
    { studentId: hikmoraSub[0].id, marks: 84, totalScore: 84, criteriaMarks: { c1: 32, c2: 28, c3: 24 } },
    { studentId: najmovaSub[1].id, marks: 78, totalScore: 78, criteriaMarks: { c1: 30, c2: 26, c3: 22 } }
  ]
}, { id: 'JDG-1001', name: 'Chief Judge', role: 'JUDGE' });
assert.equal(freshSub.success, true);
assert.equal(tarteel.calculationStatus, 'Calculated', 'Restored Tarteel calculates marks automatically');
assert.equal(tarteel.resultStatus, 'Ready for Approval', 'Restored Tarteel reaches Ready for Approval cleanly');

console.log('ALL 12 DEMO RESULT CLEANUP & COMPETITION RESTORATION TESTS PASSED!');
process.exit(0);
