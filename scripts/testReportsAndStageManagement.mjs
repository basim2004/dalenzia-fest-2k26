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
  atob: globalThis.atob,
  btoa: globalThis.btoa,
  dispatchEvent: () => {},
  addEventListener: () => {}
};

const { festivalStore } = await import('../src/admin/data/festivalStore.js');
const {
  generateDetailedTeamReportPdf,
  generateFilteredProgrammeReportPdf,
  generateAllReportsMasterPdf
} = await import('../src/services/dalenziaPdfReportService.js');

// ============================================================================
// PART A: REPORTS & ANALYTICS PDF SYSTEM
// ============================================================================
const teamReports = festivalStore.getTeamPerformanceReports();
assert.equal(teamReports.length, 2, 'Must return exactly 2 teams (NAJMOVA & HIKMORA)');
const vicTeam = teamReports.find((t) => t.teamId === 'team-1');
const phxTeam = teamReports.find((t) => t.teamId === 'team-2');
assert(vicTeam && vicTeam.teamName === 'NAJMOVA' && String(vicTeam.leader).toUpperCase() === 'NOUFAL' && vicTeam.totalStudents === 23);
assert(phxTeam && phxTeam.teamName === 'HIKMORA' && String(phxTeam.leader).toUpperCase() === 'IRFAN' && phxTeam.totalStudents === 23);
assert.equal(
  vicTeam.categoryDistribution['Sub Junior'] + vicTeam.categoryDistribution.Junior + vicTeam.categoryDistribution.Senior,
  23,
  'NAJMOVA category distribution must sum to 23'
);

const allStudents = festivalStore.getStudents();
const vicPdf = await generateDetailedTeamReportPdf({
  teamReport: vicTeam,
  teamStudents: allStudents.filter((s) => s.teamId === 'team-1'),
  download: false
});
assert.equal(vicPdf.filename, 'DALENZIA_NAJMOVA_Team_Report.pdf');
const vicPdfText = Buffer.from(vicPdf.doc.output('arraybuffer')).toString('latin1');
assert(vicPdfText.includes('NAJMOVA - OFFICIAL TEAM PERFORMANCE REPORT'));
assert(vicPdfText.toUpperCase().includes('NOUFAL'));
assert(vicPdfText.includes('Page 1 of '));
assert(!vicPdfText.includes('Hafiz Hussain'), 'NAJMOVA PDF must NOT leak HIKMORA students');

const phxPdf = await generateDetailedTeamReportPdf({
  teamReport: phxTeam,
  teamStudents: allStudents.filter((s) => s.teamId === 'team-2'),
  download: false
});
assert.equal(phxPdf.filename, 'DALENZIA_HIKMORA_Team_Report.pdf');
const phxPdfText = Buffer.from(phxPdf.doc.output('arraybuffer')).toString('latin1');
assert(phxPdfText.includes('HIKMORA - OFFICIAL TEAM PERFORMANCE REPORT'));
assert(phxPdfText.includes('Hafiz Hussain'));
assert(!phxPdfText.includes('Hafiz Hassan'), 'HIKMORA PDF must NOT leak NAJMOVA students');

// Programme Reports filtering + PDF
const offStageProgs = festivalStore.getProgrammeReports({ classification: 'Off Stage' });
assert(offStageProgs.length > 0 && offStageProgs.every((p) => String(p.classification).toLowerCase().includes('off')));
const progPdf = await generateFilteredProgrammeReportPdf({
  programmes: offStageProgs,
  filters: { classification: 'Off Stage' },
  download: false
});
assert(progPdf.pageCount >= 1);

// Results & Champions (Sub Junior, Junior, Senior — No Kalaprathibha)
const resData = festivalStore.getResultScoringReports();
assert.equal(resData.categoryChampions.length, 3);
assert.deepEqual(
  resData.categoryChampions.map((c) => c.title),
  ['Sub Junior Champion', 'Junior Champion', 'Senior Champion']
);

const masterPdf = await generateAllReportsMasterPdf({
  overviewData: festivalStore.getFestivalAnalyticsOverview(),
  teamReports,
  studentReports: festivalStore.getStudentPerformanceReports(),
  competitionReports: festivalStore.getCompetitionReports(),
  judgeReports: festivalStore.getJudgeActivityReports(),
  programmeReports: festivalStore.getProgrammeReports(),
  resultsData: resData,
  activityData: festivalStore.getFestivalActivityReports(),
  download: false
});
assert(masterPdf.pageCount >= 2, 'Master All Reports PDF must span multiple pages');
const masterText = Buffer.from(masterPdf.doc.output('arraybuffer')).toString('latin1');
assert(!masterText.toLowerCase().includes('kalaprathibha'), 'No Kalaprathibha feature allowed');

// ============================================================================
// PART B: EXISTING STAGE CONTROLLER PORTAL MANAGEMENT
// ============================================================================
assert.equal(festivalStore.getActiveStages().length, 0, 'Must start with zero demo/sample stages');

// Unauthorized role blocked from Stage Management
assert.throws(
  () => festivalStore.addProgrammeStage({ name: 'Rogue Stage' }, { role: 'STAGE_CONTROLLER', name: 'Controller' }),
  /Access Denied/
);
assert.throws(
  () => festivalStore.upsertStageControllerAccount({ name: 'Self Escalate', username: 'rogue' }, { role: 'TEAM_LEADER', name: 'Noufal' }),
  /Access Denied/
);

// Admin creates a genuine stage with rules & instructions
const stageRes = festivalStore.addProgrammeStage(
  {
    name: 'Main Auditorium Arena',
    stageNumber: '01',
    code: 'STG-01',
    venue: 'Masjidul Liwah Main Hall',
    rules: 'Strict 5-minute time limit per speaker.',
    controllerInstructions: 'Verify chest numbers before code draw.',
    operationalGuidelines: 'Call 3 candidates in advance.',
    importantNotices: 'Reporting closes 15 minutes before start.'
  },
  { role: 'MAIN_ADMIN', name: 'Basim' }
);
assert(stageRes.success && stageRes.stage.id === 'STG-01');
assert.equal(festivalStore.getActiveStages().length, 1, 'Active stages list must now include STG-01 for Competition dropdown');

// Convener creates a Stage Controller assigned to STG-01
const ctrlRes = festivalStore.upsertStageControllerAccount(
  {
    name: 'Rashid Stage Lead',
    username: 'rashidstage',
    password: 'StagePass#2026',
    stageId: 'STG-01'
  },
  { role: 'CONVENER', name: 'Irfan Convener' }
);
assert(ctrlRes.success && ctrlRes.controller.loginUsername === 'rashidstage@stagecontroller');
assert(!('password' in ctrlRes.controller), 'Controller response must never expose plain-text password');

// Controller logs in via existing Stage Controller Portal login & sees assigned stage + rules
const scLogin = festivalStore.verifyUnifiedLogin('rashidstage@stagecontroller', 'StagePass#2026', 'STAGE_CONTROLLER');
assert(scLogin.success && scLogin.session.stageId === 'STG-01');

const scDash = festivalStore.getStageControllerDashboard('STG-01');
assert.equal(scDash.stageName, 'Main Auditorium Arena');
assert.equal(scDash.stageRules, 'Strict 5-minute time limit per speaker.');
assert.equal(scDash.controllerInstructions, 'Verify chest numbers before code draw.');
assert.equal(scDash.operationalGuidelines, 'Call 3 candidates in advance.');
assert.equal(scDash.importantNotices, 'Reporting closes 15 minutes before start.');

// Deactivating stage removes it from getActiveStages() (Competition dropdown)
festivalStore.toggleProgrammeStageStatus('STG-01', { role: 'MAIN_ADMIN', name: 'Basim' });
assert.equal(festivalStore.getActiveStages().length, 0);

// Verify firestore.rules protects /stages/{stageId}
const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
assert(rulesText.includes('match /stages/{stageId}'));

console.log('ALL REPORTS & ANALYTICS PDF + STAGE CONTROLLER MANAGEMENT TESTS PASSED!');
process.exit(0);
