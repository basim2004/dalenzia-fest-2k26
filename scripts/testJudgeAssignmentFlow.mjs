import { festivalStore } from '../src/admin/data/festivalStore.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  const mockCloudProgrammes = new Map();
  let failNextSync = false;

  globalThis.__DALENZIA_ISOLATED_TEST__ = true;
  globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
    async syncCompetition(docId, data) {
      if (failNextSync) {
        return { success: false, error: 'Simulated Firebase write failure' };
      }
      mockCloudProgrammes.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true };
    },
    async fetchCompetitions() {
      return Array.from(mockCloudProgrammes.values());
    }
  };

  festivalStore.data = festivalStore.loadData();

  // Verify all 77 competitions (including Students and General On/Off Stage) are loaded
  const allComps = festivalStore.data.programmeAssignments || [];
  assert(allComps.length === 77, `Expected 77 programmes loaded, got ${allComps.length}`);
  const studentStage = allComps.find(c => c.competitionCode === 'SUB-STG-01');
  const generalOnStage = allComps.find(c => c.competitionCode === 'GEN-02');
  const generalOffStage = allComps.find(c => c.competitionCode === 'GEN-01');
  assert(studentStage && studentStage.category === 'Sub Junior' && studentStage.classification === 'Stage', 'Students On Stage competition present');
  assert(generalOnStage && generalOnStage.category === 'General' && generalOnStage.classification === 'Stage', 'General On Stage competition present');
  assert(generalOffStage && generalOffStage.category === 'General' && generalOffStage.classification === 'Off Stage', 'General Off Stage competition present');

  // Verify default JDG-1001 initialized safely with arrays (never undefined .assignedCompIds)
  const defaultJudge = festivalStore.getJudgeById('JDG-1001');
  assert(defaultJudge, 'Default judge JDG-1001 must exist');
  assert(Array.isArray(defaultJudge.assignedCompIds), 'JDG-1001.assignedCompIds must be an array');
  assert(Array.isArray(defaultJudge.submittedCompIds), 'JDG-1001.submittedCompIds must be an array');

  // 7. Inject legacy judge and legacy competition with missing optional fields and verify safe handling
  festivalStore.data.judges.push({
    id: 'JDG-LEGACY',
    name: undefined,
    email: undefined,
    designation: undefined,
    assignedCompIds: undefined,
    submittedCompIds: undefined,
    status: undefined
  });
  generalOffStage.assignedJudgeIds = undefined;

  // Test getJudges search with missing fields does not throw
  const searchResults = festivalStore.getJudges('chief');
  assert(searchResults.some(j => j.id === 'JDG-1001'), 'getJudges search matches safely despite legacy record with undefined fields');

  // Re-add valid second judge for multi-judge panel testing
  const j2Res = festivalStore.addJudge({
    name: 'Usthad Salman Hudawi',
    designation: 'Senior Arabic Adjudicator',
    institution: 'Darul Huda Council',
    phone: '+91 98470 30002',
    email: 'judge02@dalenziafest.in',
    qualification: 'Ph.D Arabic'
  });
  const j2Id = j2Res.judge.id;

  // 1. Assign judge to regular Students competition
  const r1 = await festivalStore.assignJudgesToProgramme({
    competitionId: studentStage.competitionId,
    judgeIds: ['JDG-1001'],
    instructions: 'Check pronunciation and Tajweed carefully.'
  });
  assert(r1.success, 'Assigning judge to regular Students competition succeeded');
  assert(JSON.stringify(r1.assignment.assignedJudgeIds) === JSON.stringify(['JDG-1001']), 'Student competition has JDG-1001 assigned');

  // 2. Assign judge to General On Stage programme + test duplicate judge prevention
  const r2 = await festivalStore.assignJudgesToProgramme({
    competitionId: generalOnStage.competitionId,
    judgeIds: ['JDG-1001', 'JDG-1001', j2Id],
    instructions: 'Evaluate choral harmony across team entries.'
  });
  assert(r2.success, 'Assigning judges to General On Stage succeeded');
  assert(
    JSON.stringify(r2.assignment.assignedJudgeIds) === JSON.stringify(['JDG-1001', j2Id]),
    `Duplicate judge IDs prevented, got ${JSON.stringify(r2.assignment.assignedJudgeIds)}`
  );

  // 3 & 4. Assign multiple judges (including legacy judge record missing assignedCompIds) to General Off Stage programme
  const r3 = await festivalStore.assignJudgesToProgramme({
    competitionId: generalOffStage.competitionId,
    judgeIds: ['JDG-1001', 'JDG-LEGACY', j2Id],
    instructions: 'Evaluate layout and calligraphy.'
  });
  assert(r3.success, 'Assigning multiple judges including legacy record to General Off Stage succeeded');
  assert(r3.assignment.assignedJudgeIds.length === 3, 'All 3 judges recorded without undefined .includes crash');
  const legacyJudgeAfter = festivalStore.getJudgeById('JDG-LEGACY');
  assert(Array.isArray(legacyJudgeAfter.assignedCompIds) && legacyJudgeAfter.assignedCompIds.includes(generalOffStage.competitionId), 'Legacy judge got assignedCompIds synchronized safely');

  // 5. Edit existing assignment (update General Off Stage panel to only JDG-LEGACY & j2Id, removing JDG-1001)
  const rEdit = await festivalStore.assignJudgesToProgramme({
    competitionId: generalOffStage.competitionId,
    judgeIds: ['JDG-LEGACY', j2Id],
    instructions: 'Updated panel rubric guidelines.'
  });
  assert(rEdit.success, 'Editing existing assignment succeeded');
  assert(
    JSON.stringify(rEdit.assignment.assignedJudgeIds) === JSON.stringify(['JDG-LEGACY', j2Id]),
    'Edited panel reflects updated judges accurately'
  );
  const j1Updated = festivalStore.getJudgeById('JDG-1001');
  assert(!j1Updated.assignedCompIds.includes(generalOffStage.competitionId), 'Removed judge no longer lists edited competition');
  assert(j1Updated.assignedCompIds.includes(generalOnStage.competitionId), 'Other competition assignments on JDG-1001 are preserved');

  // 6. Simulate page refresh / cloud pull from Firebase and verify saved assignments persist
  generalOnStage.assignedJudgeIds = [];
  generalOffStage.assignedJudgeIds = [];
  festivalStore.getJudgeById('JDG-1001').assignedCompIds = [];
  await festivalStore.refreshCompetitionsFromFirebase();
  const refreshedGenOn = festivalStore.data.programmeAssignments.find(c => c.competitionId === generalOnStage.competitionId);
  const refreshedGenOff = festivalStore.data.programmeAssignments.find(c => c.competitionId === generalOffStage.competitionId);
  assert(
    JSON.stringify(refreshedGenOn.assignedJudgeIds) === JSON.stringify(['JDG-1001', j2Id]),
    'General On Stage judge assignment restored after Firebase refresh'
  );
  assert(
    JSON.stringify(refreshedGenOff.assignedJudgeIds) === JSON.stringify(['JDG-LEGACY', j2Id]),
    'General Off Stage edited judge assignment restored after Firebase refresh'
  );
  assert(
    festivalStore.getJudgeById('JDG-1001').assignedCompIds.includes(generalOnStage.competitionId),
    'Judge assignedCompIds rebuilt cleanly after Firebase refresh'
  );

  // 8. Verify clear error and clean rollback when Firebase write fails
  failNextSync = true;
  let caughtErr = null;
  try {
    await festivalStore.assignJudgesToProgramme({
      competitionId: generalOffStage.competitionId,
      judgeIds: ['JDG-1001'],
      instructions: 'Should roll back on Firebase error.'
    });
  } catch (err) {
    caughtErr = err;
  }
  failNextSync = false;
  assert(caughtErr && caughtErr.message.includes('Simulated Firebase write failure'), 'Throws clear error on Firebase failure');
  assert(
    JSON.stringify(refreshedGenOff.assignedJudgeIds) === JSON.stringify(['JDG-LEGACY', j2Id]),
    'Rolls back local state cleanly on Firebase failure'
  );

  console.log('ALL JUDGE ASSIGNMENT & .INCLUDES() SAFETY TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
