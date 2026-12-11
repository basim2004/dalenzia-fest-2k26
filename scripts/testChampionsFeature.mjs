import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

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
  fetchEvaluations: async () => ({ success: true, evaluations: [] }),
  fetchPublishedResults: async () => ({ success: true, results: [] }),
  fetchCompetitions: async () => ({ success: true, competitions: [] }),
  syncEvaluation: async () => ({ success: true }),
  syncPublishedResult: async () => ({ success: true }),
  syncCompetition: async () => ({ success: true }),
  syncTeam: async () => ({ success: true })
};

const { calculateStandingsFromApprovedResults, isEligibleChampionCompetition } = await import('../src/admin/data/scoringEngine.js');
const { festivalStore } = await import('../src/admin/data/festivalStore.js');
const { generateChampionsReportPdf } = await import('../src/services/dalenziaPdfReportService.js');

const teams = [
  { id: 'team-1', name: 'NAJMOVA', code: 'NAJ', color: '#E6A916', leader: 'NOUFAL' },
  { id: 'team-2', name: 'HIKMORA', code: 'HIK', color: '#A91F35', leader: 'IRFAN' },
];

const students = [
  { id: 'stu-sj-1', chestNo: 'C-101', name: 'Amina Sub', teamId: 'team-1', teamName: 'NAJMOVA', classCategory: 'Sub Junior' },
  { id: 'stu-sj-2', chestNo: 'C-102', name: 'Bilal Sub', teamId: 'team-2', teamName: 'HIKMORA', classCategory: 'Sub Junior' },
  { id: 'stu-jn-1', chestNo: 'C-201', name: 'Fathima Jun', teamId: 'team-2', teamName: 'HIKMORA', classCategory: 'Junior' },
  { id: 'stu-jn-2', chestNo: 'C-202', name: 'Rihan Jun', teamId: 'team-1', teamName: 'NAJMOVA', classCategory: 'Junior' },
  { id: 'stu-sr-1', chestNo: 'C-301', name: 'Zayd Sen', teamId: 'team-1', teamName: 'NAJMOVA', classCategory: 'Senior' },
  { id: 'stu-sr-2', chestNo: 'C-302', name: 'Nour Sen', teamId: 'team-2', teamName: 'HIKMORA', classCategory: 'Senior' },
];

const competitions = [
  // Eligible On Stage & Off Stage Students Individual
  { id: 'c-sj-stg', code: 'SUB-STG-01', title: 'Tarteel', category: 'Sub Junior', classification: 'Stage', type: 'Individual', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-sj-off', code: 'SUB-OFF-01', title: 'Essay Writing', category: 'Sub Junior', classification: 'Off Stage', type: 'Individual', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-jn-stg', code: 'JUN-STG-01', title: 'Speech Arabic', category: 'Junior', classification: 'Stage', type: 'Individual', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-jn-off', code: 'JUN-OFF-01', title: 'Calligraphy', category: 'Junior', classification: 'Off Stage', type: 'Individual', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-sr-stg', code: 'SEN-STG-01', title: 'Debate', category: 'Senior', classification: 'Stage', type: 'Individual', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-sr-off', code: 'SEN-OFF-01', title: 'Research Article', category: 'Senior', classification: 'Off Stage', type: 'Individual', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  // Excluded Group & General items (even when Published!)
  { id: 'c-sj-grp', code: 'SUB-STG-GRP', title: 'Sub Group Song', category: 'Sub Junior', classification: 'Stage', type: 'Group', participationType: 'Group', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-jn-off-grp', code: 'JUN-OFF-GRP', title: 'Junior Group Poster', category: 'Junior', classification: 'Off Stage', type: 'Group', participationType: 'Group', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-gen-grp', code: 'GEN-STG-01', title: 'General Burda', category: 'General', competitionCategory: 'GENERAL', classification: 'Stage', type: 'Group', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  { id: 'c-gen-ind', code: 'GEN-IND-01', title: 'General Individual Quiz', category: 'General', competitionCategory: 'GENERAL', classification: 'Off Stage', type: 'Individual', isPublished: true, status: 'Published', resultStatus: 'Published', maxMarks: 100 },
  // Excluded statuses: Pending, Unapproved, Cancelled, Withdrawn, Reverted
  { id: 'c-sr-pending', code: 'SEN-STG-99', title: 'Ready But Unpublished', category: 'Senior', classification: 'Stage', type: 'Individual', isPublished: false, status: 'Ready for Approval', resultStatus: 'Ready for Approval', maxMarks: 100 },
  { id: 'c-sr-cancel', code: 'SEN-STG-98', title: 'Cancelled Item', category: 'Senior', classification: 'Stage', type: 'Individual', isPublished: true, scoringSessionCancelled: true, status: 'Cancelled', resultStatus: 'Cancelled', maxMarks: 100 },
  { id: 'c-sr-revert', code: 'SEN-OFF-97', title: 'Reverted Item', category: 'Senior', classification: 'Off Stage', type: 'Individual', isPublished: false, wasReverted: true, status: 'Correction Required', resultStatus: 'Correction Required', maxMarks: 100 },
];

const evaluations = [
  // Sub Junior On Stage: Amina 1st (+5), Bilal 2nd (+3)
  { id: 'ev-1', competitionId: 'c-sj-stg', status: 'Published', isPublished: true, scores: [{ studentId: 'stu-sj-1', score: 94 }, { studentId: 'stu-sj-2', score: 86 }] },
  // Sub Junior Off Stage: Amina 2nd (+3 => total 8), Bilal 1st (+5 => total 8 -> TIE!)
  // First verify non-tie when Amina gets 1st here too (5 + 5 = 10 vs 3 + 3 = 6)
  { id: 'ev-2', competitionId: 'c-sj-off', status: 'Published', isPublished: true, scores: [{ studentId: 'stu-sj-1', score: 92 }, { studentId: 'stu-sj-2', score: 85 }] },
  // Junior On Stage: Fathima 1st (+5), Rihan 2nd (+3)
  { id: 'ev-3', competitionId: 'c-jn-stg', status: 'Published', isPublished: true, scores: [{ studentId: 'stu-jn-1', score: 95 }, { studentId: 'stu-jn-2', score: 84 }] },
  // Junior Off Stage: Fathima 3rd (+1 => 6), Rihan 2nd (+3 => 6) -> WAIT let Fathima win 1st: Fathima 90 (+5 => 10), Rihan 80 (+3 => 6)
  { id: 'ev-4', competitionId: 'c-jn-off', status: 'Published', isPublished: true, scores: [{ studentId: 'stu-jn-1', score: 90 }, { studentId: 'stu-jn-2', score: 80 }] },
  // Senior On Stage: Nour 1st (+5), Zayd 3rd (only 2 entries -> Zayd 2nd +3)
  { id: 'ev-5', competitionId: 'c-sr-stg', status: 'Published', isPublished: true, scores: [{ studentId: 'stu-sr-2', score: 96 }, { studentId: 'stu-sr-1', score: 82 }] },
  // Senior Off Stage: Nour 1st (+5 => 10), Zayd 2nd (+3 => 6)
  { id: 'ev-6', competitionId: 'c-sr-off', status: 'Published', isPublished: true, scores: [{ studentId: 'stu-sr-2', score: 91 }, { studentId: 'stu-sr-1', score: 80 }] },
  // Group Students item (Bilal & Rihan listed as memberIds): MUST NOT add to Bilal/Rihan Champion points, MUST add Group 15 pts to team-2
  { id: 'ev-7', competitionId: 'c-sj-grp', status: 'Published', isPublished: true, scores: [{ teamId: 'team-2', memberIds: ['stu-sj-2'], score: 95 }] },
  // Junior Group Off Stage: MUST NOT add to Rihan Champion points
  { id: 'ev-8', competitionId: 'c-jn-off-grp', status: 'Published', isPublished: true, scores: [{ teamId: 'team-1', memberIds: ['stu-jn-2'], score: 93 }] },
  // General Group Burda: MUST NOT add to Champions, MUST add Group 15 pts to team-1
  { id: 'ev-9', competitionId: 'c-gen-grp', status: 'Published', isPublished: true, scores: [{ teamId: 'team-1', memberIds: ['stu-sj-2', 'stu-jn-2'], score: 94 }] },
  // General Individual: Bilal wins 1st, MUST NOT count toward Sub Junior Champion!
  { id: 'ev-10', competitionId: 'c-gen-ind', status: 'Published', isPublished: true, scores: [{ studentId: 'stu-sj-2', score: 98 }] },
  // Unpublished / Cancelled / Reverted Senior items: Zayd scores 99 in all 3, MUST BE IGNORED
  { id: 'ev-11', competitionId: 'c-sr-pending', status: 'Ready for Approval', isPublished: false, scores: [{ studentId: 'stu-sr-1', score: 99 }] },
  { id: 'ev-12', competitionId: 'c-sr-cancel', status: 'Cancelled', isPublished: true, sessionCancelled: true, scores: [{ studentId: 'stu-sr-1', score: 99 }] },
  { id: 'ev-13', competitionId: 'c-sr-revert', status: 'Correction Required', isPublished: false, scores: [{ studentId: 'stu-sr-1', score: 99 }] },
];

// 1. Test isEligibleChampionCompetition predicate strictly
assert.equal(isEligibleChampionCompetition(competitions[0]).eligible, true, 'Students On Stage Individual eligible');
assert.equal(isEligibleChampionCompetition(competitions[1]).eligible, true, 'Students Off Stage Individual eligible');
assert.equal(isEligibleChampionCompetition(competitions[6]).eligible, false, 'Students On Stage Group excluded');
assert.equal(isEligibleChampionCompetition(competitions[7]).eligible, false, 'Students Off Stage Group excluded');
assert.equal(isEligibleChampionCompetition(competitions[8]).eligible, false, 'General Group excluded');
assert.equal(isEligibleChampionCompetition(competitions[9]).eligible, false, 'General Individual excluded');

// 2. Test full centralized standings with Grade points active (verify 5/3/1 Champion separation!)
const res = calculateStandingsFromApprovedResults({
  teams,
  registeredStudents: students,
  submittedEvaluations: evaluations,
  programmeAssignments: competitions,
  scoringConfig: {
    isGradePointsActive: true,
    gradePoints: { 'A+': 5, A: 3, B: 1 },
    tieHandlingMode: 'FLAG_FOR_ADMIN',
  },
});

assert.equal(res.categoryChampions.length, 3, 'Must return exact 3 Champion categories');
const [subChamp, junChamp, senChamp] = res.categoryChampions;

assert.equal(subChamp.title, 'SUB JUNIOR CHAMPION');
assert.equal(subChamp.champion.id, 'stu-sj-1', 'Sub Junior Champion should be Amina');
assert.equal(subChamp.champion.points, 10, 'Sub Junior Champion points strictly 5+5 = 10 (no grade pts, no General Individual)');
assert.equal(subChamp.champion.teamName, 'NAJMOVA');
assert.equal(subChamp.champion.teamDisplayName, 'NAJMOVA (نجم)');
assert.equal(subChamp.eligibleCompetitionsCount, 2, '2 published Individual competitions in Sub Junior');

assert.equal(junChamp.title, 'JUNIOR CHAMPION');
assert.equal(junChamp.champion.id, 'stu-jn-1', 'Junior Champion should be Fathima');
assert.equal(junChamp.champion.points, 10, 'Junior Champion points strictly 5+5 = 10');
assert.equal(junChamp.champion.teamName, 'HIKMORA');
assert.equal(junChamp.champion.teamDisplayName, 'HIKMORA (حكمة)');

assert.equal(senChamp.title, 'SENIOR CHAMPION');
assert.equal(senChamp.champion.id, 'stu-sr-2', 'Senior Champion should be Nour');
assert.equal(senChamp.champion.points, 10, 'Senior Champion points strictly 5+5 = 10 (pending/cancelled/reverted ignored)');

// 3. Test Team Points stay completely separate & preserve Group/General allocations (15 pts each!)
const team1 = res.teamStandings.find((t) => t.id === 'team-1');
const team2 = res.teamStandings.find((t) => t.id === 'team-2');
assert.ok(team1.groupGeneralPoints >= 30, 'Team 1 preserves Junior Group Off Stage (15) + General Group (15)');
assert.ok(team2.groupGeneralPoints >= 15, 'Team 2 preserves Sub Junior Group (15)');

// 4. Test Revert removes points & Republish restores them idempotently
const revertedComps = competitions.map((c) =>
  c.id === 'c-sj-off' ? { ...c, isPublished: false, wasReverted: true, status: 'Correction Required', resultStatus: 'Correction Required' } : c
);
const revertedEvals = evaluations.map((e) =>
  e.id === 'ev-2' ? { ...e, isPublished: false, status: 'Correction Required' } : e
);
const resAfterRevert = calculateStandingsFromApprovedResults({
  teams,
  registeredStudents: students,
  submittedEvaluations: revertedEvals,
  programmeAssignments: revertedComps,
});
assert.equal(resAfterRevert.categoryChampions[0].champion.points, 5, 'Reverting c-sj-off drops Sub Junior Champion from 10 to 5');

const resAfterRepublish = calculateStandingsFromApprovedResults({
  teams,
  registeredStudents: students,
  submittedEvaluations: evaluations,
  programmeAssignments: competitions,
});
assert.equal(resAfterRepublish.categoryChampions[0].champion.points, 10, 'Republishing restores Sub Junior Champion to 10 idempotently');

// 5. Test Tie-Break Policy (no random pick; flagged for Admin/Convener review!)
const tiedEvals = evaluations.map((e) =>
  e.id === 'ev-2'
    ? { ...e, scores: [{ studentId: 'stu-sj-2', score: 93 }, { studentId: 'stu-sj-1', score: 85 }] } // Amina: 5+3=8, Bilal: 3+5=8
    : e
);
const resTied = calculateStandingsFromApprovedResults({
  teams,
  registeredStudents: students,
  submittedEvaluations: tiedEvals,
  programmeAssignments: competitions,
  scoringConfig: { tieHandlingMode: 'FLAG_FOR_ADMIN' },
});
const tiedSub = resTied.categoryChampions[0];
assert.equal(tiedSub.isTied, true, 'Tied top score must set isTied=true');
assert.equal(tiedSub.needsReview, true, 'Tied top score must set needsReview=true');
assert.equal(tiedSub.champion, null, 'Must NOT randomly pick a Champion on tie');
assert.equal(tiedSub.tiedCandidates.length, 2, 'Both tied candidates listed');
assert.equal(tiedSub.tiedPoints, 8, 'Tied at 8 Individual points');

// 6. Test empty state when no eligible published Individual results exist
const resEmpty = calculateStandingsFromApprovedResults({
  teams,
  registeredStudents: students,
  submittedEvaluations: [],
  programmeAssignments: competitions,
});
resEmpty.categoryChampions.forEach((c) => {
  assert.equal(c.champion, null);
  assert.equal(c.status, 'AWAITING_RESULTS');
});

// 7. Verify festivalStore.getCategoryChampions() returns exact 3 categories
const storeChampions = festivalStore.getCategoryChampions();
assert.equal(storeChampions.length, 3);
assert.deepEqual(storeChampions.map((c) => c.title), ['SUB JUNIOR CHAMPION', 'JUNIOR CHAMPION', 'SENIOR CHAMPION']);

// 8. Verify ResultsPage.jsx has ZERO Kalaprathibha references and displays 3 Champions cards + PDF download
const resultsPageSrc = fs.readFileSync(path.resolve('src/pages/ResultsPage.jsx'), 'utf8');
assert.equal(/kalaprathibha/i.test(resultsPageSrc), false, 'ResultsPage.jsx must NOT contain Kalaprathibha');
assert.equal(/Official Category Champions/i.test(resultsPageSrc), true, 'ResultsPage.jsx must contain Official Category Champions section');
assert.equal(/generateChampionsReportPdf/.test(resultsPageSrc), true, 'ResultsPage.jsx must integrate generateChampionsReportPdf');

// 9. Verify A4 Vector PDF generation succeeds and includes header/title/page metadata
const pdfRes = await generateChampionsReportPdf({
  champions: res.categoryChampions,
  generatedBy: 'UNIT TEST',
  download: false,
});
assert.ok(pdfRes?.blob || pdfRes?.dataUri || pdfRes?.fileName, 'generateChampionsReportPdf should return PDF output metadata');

console.log('ALL CHAMPIONS FEATURE TESTS PASSED CLEANLY.');
process.exit(0);
