import fs from 'node:fs';
import { festivalStore } from '../src/admin/data/festivalStore.js';
import { resolveCompetitionTaxonomy, normalizeClassification } from '../src/admin/data/scoringEngine.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  const mockCloudCompetitions = new Map();
  const mockCloudEvaluations = new Map();
  const mockCloudPublished = new Map();

  globalThis.__DALENZIA_ISOLATED_TEST__ = true;
  globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
    async syncCompetition(docId, data) {
      mockCloudCompetitions.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true, id: docId };
    },
    async fetchCompetitions() {
      return Array.from(mockCloudCompetitions.values());
    },
    async syncEvaluation(docId, data) {
      mockCloudEvaluations.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true, id: docId };
    },
    async fetchEvaluations(scope = {}) {
      const list = Array.from(mockCloudEvaluations.values());
      const filtered = scope?.role === 'JUDGE' && scope?.judgeId
        ? list.filter(e => e.judgeId === scope.judgeId)
        : list;
      return { success: true, evaluations: filtered };
    },
    async syncPublishedResult(docId, data) {
      mockCloudPublished.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true, id: docId };
    },
    async fetchPublishedResults() {
      return { success: true, results: Array.from(mockCloudPublished.values()) };
    }
  };

  festivalStore.data = festivalStore.loadData();

  const adminActor = { role: 'MAIN_ADMIN', user: 'Basim (Admin)', id: 'ADM-01' };
  const convenerActor = { role: 'CONVENER', user: 'Irfan Eramangalam', id: 'CNV-01' };
  const judge1Actor = { role: 'JUDGE', user: 'Judge One', id: 'JDG-1001' };
  const judge2Actor = { role: 'JUDGE', user: 'Judge Two', id: 'JDG-001' };
  const tlActor = { role: 'TEAM_LEADER', user: 'Noufal', teamId: 'team-1' };
  const stuActor = { role: 'STUDENT', user: 'Student', id: 'STU-1001' };

  const allAssignments = festivalStore.getAssignments();
  assert(allAssignments.length >= 70, 'Loaded active Charter competitions');

  // Identify sample Individual Students, General On Stage, General Off Stage
  const indStudentsComp = allAssignments.find(a => {
    const tax = resolveCompetitionTaxonomy(a);
    return tax.competitionCategory === 'STUDENTS' && String(a.type || '').toLowerCase() === 'individual';
  });
  const genOnStageComp = allAssignments.find(a => {
    const tax = resolveCompetitionTaxonomy(a);
    return tax.competitionCategory === 'GENERAL' && normalizeClassification(a.classification || a.format, a.category) === 'Stage';
  });
  const genOffStageComp = allAssignments.find(a => {
    const tax = resolveCompetitionTaxonomy(a);
    return tax.competitionCategory === 'GENERAL' && normalizeClassification(a.classification || a.format, a.category) === 'Off Stage';
  });
  const unrelatedComp = allAssignments.find(a => {
    const tax = resolveCompetitionTaxonomy(a);
    return tax.competitionCategory === 'STUDENTS' && a.id !== indStudentsComp.id && String(a.type || '').toLowerCase() === 'individual';
  });
  assert(indStudentsComp && genOnStageComp && genOffStageComp && unrelatedComp, 'Found Individual Students, General On Stage, General Off Stage & unrelated competitions');

  // Preserve initial judges and add a 2nd panel judge for multi-judge calculation tests
  const initialJudges = festivalStore.getJudges();
  assert(initialJudges.length >= 1, 'Initial judge account preserved');
  const addedJudgeRes = festivalStore.addJudge({
    name: 'Dr. Hassan Maulavi',
    designation: 'Senior Arabic Adjudicator',
    institution: 'Darul Huda Academic Panel',
    phone: '+91 98470 30002',
    email: 'judge02@dalenziafest.in',
    qualification: 'Ph.D in Arabic Rhetoric'
  });
  assert(addedJudgeRes.success && addedJudgeRes.judge?.id, 'Added 2nd judge cleanly');
  const allJudgesNow = festivalStore.getJudges();
  const judge1 = initialJudges[0];
  const judge2 = addedJudgeRes.judge;
  const judge1Id = judge1.id;
  const judge2Id = judge2.id;
  judge1Actor.id = judge1Id;
  judge2Actor.id = judge2Id;

  // Test #18: No extra navigation tab added in AdminLayout / ConvenerLayout / ConvenerJudges
  const adminLayoutSrc = fs.readFileSync(new URL('../src/admin/components/AdminLayout.jsx', import.meta.url), 'utf8');
  const convLayoutSrc = fs.readFileSync(new URL('../src/convener/components/ConvenerLayout.jsx', import.meta.url), 'utf8');
  const convJudgesSrc = fs.readFileSync(new URL('../src/convener/components/ConvenerJudges.jsx', import.meta.url), 'utf8');
  const rulesSrc = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert(convJudgesSrc.includes('JudgeManagementModule'), 'ConvenerJudges renders unified JudgeManagementModule');
  assert(!convLayoutSrc.includes('Result Correction'), 'No separate Result Correction sidebar tab in Convener');
  assert(!adminLayoutSrc.includes('Result Correction'), 'No separate Result Correction sidebar tab in Admin');
  assert(rulesSrc.includes("resource.data.get('status', '') in ['RETURNED', 'Correction Requested', 'Correction Required', 'Reopened', 'Draft']"), 'Firestore rules block Judge edits after submission unless reopened');

  // Test #1-#5: Assign multiple judges to Individual Students, General On Stage, General Off Stage & Unrelated
  await festivalStore.assignJudgesToProgramme({
    competitionId: indStudentsComp.id,
    judgeIds: [judge1Id, judge2Id],
    actorSession: adminActor
  });
  await festivalStore.assignJudgesToProgramme({
    competitionId: genOnStageComp.id,
    judgeIds: [judge1Id, judge2Id],
    actorSession: convenerActor
  });
  await festivalStore.assignJudgesToProgramme({
    competitionId: genOffStageComp.id,
    judgeIds: [judge1Id],
    actorSession: convenerActor
  });
  await festivalStore.assignJudgesToProgramme({
    competitionId: unrelatedComp.id,
    judgeIds: [judge1Id],
    actorSession: adminActor
  });
  assert(mockCloudCompetitions.has(indStudentsComp.id) && mockCloudCompetitions.has(genOnStageComp.id), 'Judge assignments persisted to mocked Firebase');

  // Prepare sample candidates from both teams matching Student category vs General
  const allStudents = festivalStore.getRegisteredStudents();
  const indCat = resolveCompetitionTaxonomy(indStudentsComp).studentAgeCategory || 'Sub Junior';
  const s1T1 = allStudents.find(s => s.teamId === 'team-1' && s.classCategory === indCat);
  const s2T2 = allStudents.find(s => s.teamId === 'team-2' && s.classCategory === indCat);
  const s3T1 = allStudents.filter(s => s.teamId === 'team-1' && s.classCategory === indCat)[1] || s1T1;
  assert(s1T1 && s2T2 && s3T1 && s3T1.id !== s1T1.id, 'Found eligible registered candidates for Individual Students competition');

  // Test #6 & #7: Submit Judge 1 marks (partial -> Validation Required), then Judge 2 marks (complete -> Ready for Approval automatically!)
  const j1IndRes = festivalStore.submitJudgeEvaluation({
    competitionId: indStudentsComp.id,
    judgeId: judge1Id,
    judgeName: judge1.name,
    type: 'Individual',
    category: indStudentsComp.category,
    scores: [
      { studentId: s1T1.id, total: 90, criteriaMarks: { c1: 36, c2: 27, c3: 18, c4: 9 } },
      { studentId: s2T2.id, total: 80, criteriaMarks: { c1: 32, c2: 24, c3: 16, c4: 8 } },
      { studentId: s3T1.id, total: 70, criteriaMarks: { c1: 28, c2: 21, c3: 14, c4: 7 } }
    ],
    actorSession: judge1Actor
  });
  assert(j1IndRes.workflow.resultStatus === 'Validation Required', '1 of 2 judges submitted -> Validation Required');

  const j2IndRes = festivalStore.submitJudgeEvaluation({
    competitionId: indStudentsComp.id,
    judgeId: judge2Id,
    judgeName: judge2.name,
    type: 'Individual',
    category: indStudentsComp.category,
    scores: [
      { studentId: s1T1.id, total: 94, criteriaMarks: { c1: 38, c2: 28, c3: 19, c4: 9 } },
      { studentId: s2T2.id, total: 84, criteriaMarks: { c1: 34, c2: 25, c3: 17, c4: 8 } },
      { studentId: s3T1.id, total: 74, criteriaMarks: { c1: 30, c2: 22, c3: 14, c4: 8 } }
    ],
    actorSession: judge2Actor
  });
  assert(j2IndRes.workflow.resultStatus === 'Ready for Approval', '2 of 2 judges submitted -> Ready for Approval automatically without manual Verify click');
  assert(j2IndRes.calculatedPreview.entries[0].totalScore === 92, 'Mean average auto-calculated: (90+94)/2 = 92');
  assert(j2IndRes.calculatedPreview.entries[0].positionPoints === 5 && j2IndRes.calculatedPreview.entries[1].positionPoints === 3 && j2IndRes.calculatedPreview.entries[2].positionPoints === 1, 'Individual points follow 5-3-1 system');

  // Also test official Grades A+, A, B, C when thresholds configured vs null when unconfigured
  assert(j2IndRes.calculatedPreview.entries[0].grade === null, 'Does not invent grade when Admin cutoffs are null');

  // Test #9: Judge CANNOT edit submitted marks once locked
  let judgeEditBlocked = false;
  try {
    festivalStore.submitJudgeEvaluation({
      competitionId: indStudentsComp.id,
      judgeId: judge1Id,
      judgeName: judge1.name,
      type: 'Individual',
      category: indStudentsComp.category,
      scores: [{ studentId: s1T1.id, total: 99 }],
      actorSession: judge1Actor
    });
  } catch (err) {
    judgeEditBlocked = err.message.includes('Submission Locked');
  }
  assert(judgeEditBlocked, 'Judge blocked from editing already-submitted marks');

  // Test #19: Unauthorized judge submission to unassigned competition rejected
  let unassignedBlocked = false;
  try {
    festivalStore.submitJudgeEvaluation({
      competitionId: genOffStageComp.id,
      judgeId: judge2Id,
      judgeName: judge2.name,
      type: 'Group',
      category: 'General',
      scores: [{ teamId: 'team-1', entryIndex: 1, total: 85 }],
      actorSession: judge2Actor
    });
  } catch (err) {
    unassignedBlocked = err.message.includes('Unauthorized');
  }
  assert(unassignedBlocked, 'Unassigned judge blocked from submitting marks');

  // Test #8: Group / General competition points (15 / 10 / 5 fixed per entry, NEVER multiplied by memberCount)
  const subJrStu = allStudents.find(s => s.teamId === 'team-1' && s.classCategory === 'Sub Junior');
  const jrStu = allStudents.find(s => s.teamId === 'team-1' && s.classCategory === 'Junior');
  const srStu = allStudents.find(s => s.teamId === 'team-1' && s.classCategory === 'Senior');
  const t2SubStu = allStudents.find(s => s.teamId === 'team-2' && s.classCategory === 'Sub Junior');
  festivalStore.submitJudgeEvaluation({
    competitionId: genOnStageComp.id,
    judgeId: judge1Id,
    judgeName: judge1.name,
    type: 'Group',
    category: 'General',
    scores: [
      { teamId: 'team-1', entryIndex: 1, total: 88, memberIds: [subJrStu.id, jrStu.id, srStu.id] },
      { teamId: 'team-2', entryIndex: 1, total: 82, memberIds: [t2SubStu.id] }
    ],
    actorSession: judge1Actor
  });
  const genJ2Res = festivalStore.submitJudgeEvaluation({
    competitionId: genOnStageComp.id,
    judgeId: judge2Id,
    judgeName: judge2.name,
    type: 'Group',
    category: 'General',
    scores: [
      { teamId: 'team-1', entryIndex: 1, total: 92, memberIds: [subJrStu.id, jrStu.id, srStu.id] },
      { teamId: 'team-2', entryIndex: 1, total: 80, memberIds: [t2SubStu.id] }
    ],
    actorSession: judge2Actor
  });
  assert(genJ2Res.workflow.resultStatus === 'Ready for Approval', 'General On Stage Ready for Approval');
  assert(genJ2Res.calculatedPreview.entries[0].positionPoints === 15 && genJ2Res.calculatedPreview.entries[1].positionPoints === 10, 'Group points strictly 15 and 10 (never multiplied by 3 members)');

  // Submit & publish General Off Stage AND Unrelated Students competition to test cancellation + isolation
  const unS1 = allStudents.find(s => s.teamId === 'team-1' && s.classCategory === (resolveCompetitionTaxonomy(unrelatedComp).studentAgeCategory || 'Sub Junior'));
  const unS2 = allStudents.find(s => s.teamId === 'team-2' && s.classCategory === (resolveCompetitionTaxonomy(unrelatedComp).studentAgeCategory || 'Sub Junior'));
  festivalStore.submitJudgeEvaluation({
    competitionId: unrelatedComp.id,
    judgeId: judge1Id,
    judgeName: judge1.name,
    type: 'Individual',
    category: unrelatedComp.category,
    scores: [
      { studentId: unS2.id, total: 91 },
      { studentId: unS1.id, total: 79 }
    ],
    actorSession: judge1Actor
  });
  const pubUnrelated = festivalStore.verifyAndPublishResult(unrelatedComp.id, { actorSession: adminActor });
  assert(pubUnrelated.success, 'Published unrelated competition cleanly');

  festivalStore.submitJudgeEvaluation({
    competitionId: genOffStageComp.id,
    judgeId: judge1Id,
    judgeName: judge1.name,
    type: 'Group',
    category: 'General',
    scores: [
      { teamId: 'team-2', entryIndex: 1, total: 90 },
      { teamId: 'team-1', entryIndex: 1, total: 80 }
    ],
    actorSession: judge1Actor
  });
  festivalStore.verifyAndPublishResult(genOffStageComp.id, { actorSession: convenerActor });

  // Before publishing indStudentsComp, ensure unapproved results are NOT in Team Leaderboard or public posters
  assert(!festivalStore.getPublishedResultPosters().some(p => p.competitionId === indStudentsComp.id), 'Unpublished results excluded from public posters');

  // Test #10: Publish Individual Students competition & Group General On Stage competition
  const pubIndV1 = festivalStore.verifyAndPublishResult(indStudentsComp.id, { actorSession: convenerActor });
  const pubGenOnV1 = festivalStore.verifyAndPublishResult(genOnStageComp.id, { actorSession: adminActor });
  assert(pubIndV1.version === 1 && pubGenOnV1.version === 1, 'Published v1 posters cleanly');
  assert(mockCloudPublished.get(indStudentsComp.id)?.isPublished === true, 'Published result synced to Firebase');

  let standingsNow = festivalStore.getTeamLeaderboard();
  const dzPointsAfterPub = standingsNow.find(t => t.id === 'team-1').totalPoints;
  const dyPointsAfterPub = standingsNow.find(t => t.id === 'team-2').totalPoints;
  // Expected:
  // team-1: indStudents(5 + 1 = 6) + genOnStage(15) + unrelated(3) + genOffStage(10) = 34
  // team-2: indStudents(3) + genOnStage(10) + unrelated(5) + genOffStage(15) = 33
  assert(dzPointsAfterPub === 34 && dyPointsAfterPub === 33, `Leaderboard totals accurate with zero double counting (got T1=${dzPointsAfterPub}, T2=${dyPointsAfterPub})`);

  // Calling publish/approve again must NOT double-count team points
  festivalStore.recalculateApprovedTeamPoints();
  assert(festivalStore.getTeamLeaderboard().find(t => t.id === 'team-1').totalPoints === 34, 'Idempotent calculation prevents duplicate team points');

  // Test #11: Revert Published Result (mandates reason, hides from public/team/student, sets Correction Required)
  let blankRevertBlocked = false;
  try {
    festivalStore.revertPublishedResult(indStudentsComp.id, { reason: '   ', actorSession: convenerActor });
  } catch (err) {
    blankRevertBlocked = err.message.includes('mandatory');
  }
  assert(blankRevertBlocked, 'Revert requires mandatory correction reason');

  const revRes = festivalStore.revertPublishedResult(indStudentsComp.id, {
    reason: 'Entry swap discovered during tabulation audit',
    actorSession: convenerActor
  });
  assert(revRes.assignment.resultStatus === 'Correction Required', 'Revert changes status to Correction Required');
  assert(!festivalStore.getPublishedResultPosters().some(p => p.competitionId === indStudentsComp.id), 'Reverted result removed from public displays');
  assert(!festivalStore.getTeamOfficialPublishedResults('team-1').some(r => r.competitionId === indStudentsComp.id), 'Reverted result removed from Team Leader results');
  assert(!festivalStore.getStudentPublishedResults(s1T1.id).some(r => r.competitionId === indStudentsComp.id), 'Reverted result removed from Student results');
  assert(festivalStore.getTeamLeaderboard().find(t => t.id === 'team-1').totalPoints === 28, 'Reverted competition points deducted from team leaderboard');

  // Test #12 & #13: Reopen submission, Admin/Convener saves corrected marks with mandatory reason -> auto-recalculates & sets Ready for Approval (NOT auto-published!)
  festivalStore.reopenJudgeEvaluation(indStudentsComp.id, judge1Id, {
    reason: 'Judge 1 swapped Chest #101 and #103 totals',
    actorSession: convenerActor
  });
  const eval1Doc = festivalStore.getEvaluationsForCompetition(indStudentsComp.id).find(e => e.judgeId === judge1Id);
  assert(eval1Doc.status === 'Reopened' && eval1Doc.isLocked === false, 'Reopened evaluation marked cleanly');

  const corrSave = festivalStore.adminCorrectJudgeEvaluation({
    competitionId: indStudentsComp.id,
    evalId: eval1Doc.id,
    judgeId: judge1Id,
    updatedScores: [
      { ...s2T2, studentId: s2T2.id, total: 96 }, // Now team-2 student wins 1st!
      { ...s1T1, studentId: s1T1.id, total: 80 },
      { ...s3T1, studentId: s3T1.id, total: 70 }
    ],
    reason: 'Corrected score after reviewing physical judges slip',
    actorSession: adminActor
  });
  assert(corrSave.assignment.resultStatus === 'Ready for Approval', 'After correction, status updates to Ready for Approval');
  assert(corrSave.assignment.isPublished === false, 'Corrected result is NOT auto-published before authorized approval');
  assert(corrSave.workflow.calculatedResults.entries[0].studentId === s2T2.id, 'Ranks & winner recalculated cleanly');

  // Test #14 & #15: Republish Result -> v2, history retains v1 + revert + mark diff
  const repubV2 = festivalStore.republishCompetitionResult(indStudentsComp.id, { actorSession: adminActor });
  assert(repubV2.version === 2 && repubV2.poster.isPublished === true, 'Republished cleanly as version 2');
  assert(repubV2.poster.versionHistory.length >= 2, 'Poster preserves previous published versions');
  assert(repubV2.assignment.correctionHistory.some(h => h.action === 'MARKS_CORRECTED' && h.previousScores && h.correctedScores), 'Assignment keeps full mark diff correction history');
  // New totals: indStudents now has team-2 winning 1st (+5) & team-1 winning 2nd+3rd (+4):
  // team-1: 4 + 15 + 3 + 10 = 32; team-2: 5 + 10 + 5 + 15 = 35
  const afterRepubT1 = festivalStore.getTeamLeaderboard().find(t => t.id === 'team-1').totalPoints;
  const afterRepubT2 = festivalStore.getTeamLeaderboard().find(t => t.id === 'team-2').totalPoints;
  assert(afterRepubT1 === 32 && afterRepubT2 === 35, `Republish updated leaderboard accurately without duplicate points (T1=${afterRepubT1}, T2=${afterRepubT2})`);

  // Test #16 & #17: Cancel General Off Stage scoring session -> excludes its 15/10 pts, keeps unrelated competition intact, allows replacement session
  festivalStore.cancelCompetitionScoringSession(genOffStageComp.id, {
    reason: 'Event rescheduled due to rain interruption',
    actorSession: convenerActor
  });
  const afterCancelT1 = festivalStore.getTeamLeaderboard().find(t => t.id === 'team-1').totalPoints;
  const afterCancelT2 = festivalStore.getTeamLeaderboard().find(t => t.id === 'team-2').totalPoints;
  assert(afterCancelT1 === 22 && afterCancelT2 === 20, `Cancelled competition points excluded cleanly (T1=${afterCancelT1}, T2=${afterCancelT2})`);
  assert(festivalStore.getPublishedResultPosters().some(p => p.competitionId === unrelatedComp.id), 'Unrelated competition results remain published and unchanged');

  const replRes = festivalStore.startReplacementScoringSession(genOffStageComp.id, {
    reason: 'Re-scheduled Evening Finals',
    actorSession: adminActor
  });
  assert(replRes.sessionNumber === 2 && replRes.assignment.cancelledSessionsHistory.length === 1, 'Replacement session starts cleanly while preserving cancelled session history');

  // Test #19: Strict role-based authorization rejects Judge / Team Leader / Student from management mutations
  for (const [label, badActor] of [['Judge', judge1Actor], ['Team Leader', tlActor], ['Student', stuActor]]) {
    let blockedAssign = false;
    let blockedRevert = false;
    let blockedCorrect = false;
    try { await festivalStore.assignJudgesToProgramme({ competitionId: unrelatedComp.id, judgeIds: [judge1Id], actorSession: badActor }); } catch { blockedAssign = true; }
    try { festivalStore.revertPublishedResult(unrelatedComp.id, { reason: 'Hack', actorSession: badActor }); } catch { blockedRevert = true; }
    try { festivalStore.adminCorrectJudgeEvaluation({ competitionId: indStudentsComp.id, judgeId: judge1Id, updatedScores: [], reason: 'Hack', actorSession: badActor }); } catch { blockedCorrect = true; }
    assert(blockedAssign && blockedRevert && blockedCorrect, `${label} strictly blocked from Judge Management & Correction actions`);
  }

  // Verify live Judge KPI Stats function accurately from real store state
  const kpi = festivalStore.getJudgeStats();
  assert(kpi.totalJudges === allJudgesNow.length && kpi.publishedResults === 3 && kpi.cancelledSessions === 0 && kpi.assignedJudges >= 2, 'Live KPI dashboard stats match real state cleanly');

  console.log('ALL 19 COMPLETE JUDGE MANAGEMENT SYSTEM TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
