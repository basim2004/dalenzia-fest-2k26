/**
 * DALENZIA FEST 2K26 - 18-POINT VERIFICATION SUITE
 * OFF STAGE ATTENDANCE & STAGE CONTROL SYSTEM
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

globalThis.__DALENZIA_ISOLATED_TEST__ = true;

// Mock localStorage & window for isolated deterministic store & jsPDF testing
const memoryStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoryStorage.has(k) ? memoryStorage.get(k) : null),
  setItem: (k, v) => memoryStorage.set(k, String(v)),
  removeItem: (k) => memoryStorage.delete(k),
  clear: () => memoryStorage.clear()
};
globalThis.window = {
  localStorage: globalThis.localStorage,
  location: { hash: '' },
  atob: globalThis.atob,
  btoa: globalThis.btoa
};

// Track mock Firebase sync writes
const firebaseSyncedSchedules = new Map();
const firebaseSyncedAttendance = new Map();
globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
  syncOffStageSchedule: async (rec) => {
    firebaseSyncedSchedules.set(rec.id, JSON.parse(JSON.stringify(rec)));
    return { success: true, id: rec.id };
  },
  deleteOffStageSchedule: async (id) => {
    firebaseSyncedSchedules.delete(id);
    return { success: true, id };
  },
  syncOffStageAttendance: async (rec) => {
    firebaseSyncedAttendance.set(rec.id, JSON.parse(JSON.stringify(rec)));
    return { success: true, id: rec.id };
  }
};

function extractPdfDecompressedText(jsPdfDoc) {
  const arrayBuf = jsPdfDoc.output('arraybuffer');
  const buf = Buffer.from(arrayBuf);
  const rawLatin1 = buf.toString('latin1');
  const chunks = [rawLatin1];

  // Decompress FlateDecode streams so compressed PDF page content is inspectable
  let offset = 0;
  const streamMarker = Buffer.from('stream');
  const endMarker = Buffer.from('endstream');
  while (offset < buf.length) {
    const startIdx = buf.indexOf(streamMarker, offset);
    if (startIdx === -1) break;
    let dataStart = startIdx + streamMarker.length;
    if (buf[dataStart] === 0x0d && buf[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buf[dataStart] === 0x0a) dataStart += 1;

    const endIdx = buf.indexOf(endMarker, dataStart);
    if (endIdx === -1) break;
    let dataEnd = endIdx;
    if (buf[dataEnd - 2] === 0x0d && buf[dataEnd - 1] === 0x0a) dataEnd -= 2;
    else if (buf[dataEnd - 1] === 0x0a) dataEnd -= 1;

    const slice = buf.subarray(dataStart, dataEnd);
    try {
      const inflated = zlib.inflateSync(slice);
      chunks.push(inflated.toString('latin1'));
    } catch {
      // Non-zlib stream (e.g. raw image bytes)
    }
    offset = endIdx + endMarker.length;
  }

  return chunks.join('\n');
}

const { festivalStore } = await import('../src/admin/data/festivalStore.js');
const { generateOffStageAttendancePdf } = await import('../src/services/offStageAttendancePdfService.js');

console.log('=== DALENZIA FEST 2K26: OFF STAGE ATTENDANCE & STAGE CONTROL 18-POINT SUITE ===');

const mainAdmin = { role: 'MAIN_ADMIN', name: 'Main Admin', id: 'ADMIN-01' };
const convener = { role: 'CONVENER', name: 'Festival Convener', id: 'CONV-01' };

// ---------------------------------------------------------------------------
// CHECK 2 & 3: Genuine Stages from Stage Management (Zero Demo Stages) + Controller Assignment
// ---------------------------------------------------------------------------
assert.equal(festivalStore.getProgrammeStages().length, 0, 'Store starts with zero hardcoded demo stages');

const stg1Res = festivalStore.addProgrammeStage(
  {
    name: 'Liwah Academic Writing Hall A',
    stageNumber: '01',
    code: 'STG-OFF-01',
    venue: 'Masjidul Liwah Block A',
    status: 'Active',
    rules: 'Strict silence inside writing hall.'
  },
  mainAdmin
);
const stg2Res = festivalStore.addProgrammeStage(
  {
    name: 'Puthanpalli Research Arena B',
    stageNumber: '02',
    code: 'STG-OFF-02',
    venue: 'Masjidul Liwah Block B',
    status: 'Active'
  },
  convener
);

const ctrl1Res = festivalStore.upsertStageControllerAccount(
  {
    name: 'Usthad Salman',
    username: 'salman_off01',
    password: 'Password@123',
    stageId: stg1Res.stage.id,
    status: 'Active'
  },
  mainAdmin
);
const ctrl2Res = festivalStore.upsertStageControllerAccount(
  {
    name: 'Usthad Ramees',
    username: 'ramees_off02',
    password: 'Password@123',
    stageId: stg2Res.stage.id,
    status: 'Active'
  },
  convener
);

const ctrl1Session = {
  role: 'STAGE_CONTROLLER',
  id: ctrl1Res.controller.id,
  name: ctrl1Res.controller.name,
  stageId: stg1Res.stage.id,
  loginUsername: ctrl1Res.controller.loginUsername
};
const ctrl2Session = {
  role: 'STAGE_CONTROLLER',
  id: ctrl2Res.controller.id,
  name: ctrl2Res.controller.name,
  stageId: stg2Res.stage.id,
  loginUsername: ctrl2Res.controller.loginUsername
};

console.log('[PASS] Check 2 & 3: Genuine stages created & active Stage Controllers assigned cleanly.');

// ---------------------------------------------------------------------------
// CHECK 1 & 5: Schedule Existing Off Stage Competitions & Enroll Real Students
// ---------------------------------------------------------------------------
const eligibleOffStage = festivalStore.getEligibleOffStageCompetitions({ categoryFilter: 'STUDENTS' });
assert.ok(eligibleOffStage.length >= 2, 'Should find existing STUDENTS Off Stage competitions');

const compA = eligibleOffStage[0];
const compB = eligibleOffStage[1];

// Enroll real students from NAJMOVA (team-1) and HIKMORA (team-2) into compA & compB
const allStudents = festivalStore.getStudents();
const vicStudents = allStudents.filter(s => s.teamId === 'team-1');
const phoStudents = allStudents.filter(s => s.teamId === 'team-2');
assert.ok(vicStudents.length >= 3 && phoStudents.length >= 3, 'Official NAJMOVA and HIKMORA students must exist');

// Directly allocate 3 NAJMOVA + 2 HIKMORA real students into compA, and 36 real students into compB (for multi-page PDF test!)
const rawCompA = festivalStore.data.programmeAssignments.find(
  c => c.id === compA.id || c.competitionId === compA.competitionId
);
const rawCompB = festivalStore.data.programmeAssignments.find(
  c => c.id === compB.id || c.competitionId === compB.competitionId
);

const compAEnrolled = [vicStudents[0], vicStudents[1], vicStudents[2], phoStudents[0], phoStudents[1]];
rawCompA.participants = compAEnrolled.map(s => ({
  studentId: s.id,
  studentName: s.name,
  chestNo: s.chestNo,
  teamId: s.teamId,
  teamName: s.teamId === 'team-1' ? 'NAJMOVA' : 'HIKMORA',
  category: s.classCategory || s.category
}));

const compBEnrolled = [...vicStudents.slice(0, 18), ...phoStudents.slice(0, 18)]; // 36 real students -> spans multiple PDF pages!
rawCompB.participants = compBEnrolled.map(s => ({
  studentId: s.id,
  studentName: s.name,
  chestNo: s.chestNo,
  teamId: s.teamId,
  teamName: s.teamId === 'team-1' ? 'NAJMOVA' : 'HIKMORA',
  category: s.classCategory || s.category
}));

// Verify non-Off-Stage competition is rejected by upsertOffStageSchedule
const onStageComp = festivalStore.getCompetitions().find(c => c.classification === 'Stage');
if (onStageComp) {
  assert.throws(
    () =>
      festivalStore.upsertOffStageSchedule(
        {
          programmeId: onStageComp.competitionId,
          date: 'Dec 21, 2026',
          startingTime: '10:00 AM',
          reportingTime: '09:30 AM',
          stageId: stg1Res.stage.id,
          controllerId: ctrl1Res.controller.id
        },
        mainAdmin
      ),
    /not an OFF STAGE competition/i
  );
}

const schARes = festivalStore.upsertOffStageSchedule(
  {
    programmeId: compA.competitionId,
    date: 'Dec 21, 2026',
    reportingTime: '09:00 AM',
    startingTime: '09:30 AM',
    endingTime: '11:00 AM',
    stageId: stg1Res.stage.id,
    controllerId: ctrl1Res.controller.id,
    serialNumber: 1,
    specialInstructions: 'Bring blue/black pen only.'
  },
  mainAdmin
);

const schBRes = festivalStore.upsertOffStageSchedule(
  {
    programmeId: compB.competitionId,
    date: 'Dec 22, 2026',
    reportingTime: '01:30 PM',
    startingTime: '02:00 PM',
    endingTime: '04:00 PM',
    stageId: stg2Res.stage.id,
    controllerId: ctrl2Res.controller.id,
    serialNumber: 2,
    specialInstructions: 'Report 30 minutes early.'
  },
  convener
);

assert.equal(firebaseSyncedSchedules.size, 2, 'Both Off Stage schedules synced to Firebase');
console.log('[PASS] Check 1 & 5: Admin & Convener scheduled Off Stage competitions with real enrolled student rosters.');

// ---------------------------------------------------------------------------
// CHECK 4: Strict Stage Controller Isolation (Backend + Firestore Rules)
// ---------------------------------------------------------------------------
const ctrl1Schedules = festivalStore.getOffStageSchedules({}, ctrl1Session);
const ctrl2Schedules = festivalStore.getOffStageSchedules({}, ctrl2Session);
assert.equal(ctrl1Schedules.length, 1);
assert.equal(ctrl1Schedules[0].id, schARes.schedule.id);
assert.equal(ctrl2Schedules.length, 1);
assert.equal(ctrl2Schedules[0].id, schBRes.schedule.id);

// Controller 1 attempting to read or save Controller 2's stage attendance MUST fail
assert.throws(
  () => festivalStore.getOffStageProgrammeAttendanceSheet(schBRes.schedule.id, ctrl1Session),
  /Access Denied/i
);
assert.throws(
  () =>
    festivalStore.saveOffStageAttendance(
      { scheduleId: schBRes.schedule.id, entries: [] },
      ctrl1Session
    ),
  /Access Denied/i
);

// Verify firestore.rules enforces callerStageId() on /off_stage_schedules and /off_stage_attendance
const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
assert.ok(rulesText.includes('match /off_stage_schedules/{scheduleId}'), 'Firestore rules must protect off_stage_schedules');
assert.ok(rulesText.includes('match /off_stage_attendance/{attendanceId}'), 'Firestore rules must protect off_stage_attendance');
assert.ok(rulesText.includes('callerStageId()'), 'Firestore rules must validate callerStageId()');
console.log('[PASS] Check 4: Stage Controllers strictly isolated to their assigned stage in store & Firestore rules.');

// ---------------------------------------------------------------------------
// CHECK 6, 7, 8 & 16: Marking Present/Absent, NAJMOVA/HIKMORA Counts, Persistence, Lock, Verify & Reopen
// ---------------------------------------------------------------------------
const initialSheetA = festivalStore.getOffStageProgrammeAttendanceSheet(schARes.schedule.id, ctrl1Session);
assert.equal(initialSheetA.participants.length, 5);
assert.equal(initialSheetA.teamBreakdown.NAJMOVA.registered, 3);
assert.equal(initialSheetA.teamBreakdown.HIKMORA.registered, 2);

// Mark 2 NAJMOVA Present, 1 NAJMOVA Absent, 2 HIKMORA Present
const markedEntriesA = initialSheetA.participants.map((p, idx) => ({
  participantKey: p.participantKey,
  studentId: p.studentId,
  attendanceStatus: idx === 2 ? 'Absent' : 'Present',
  remarks: idx === 2 ? 'Medical leave reported' : 'Reported on time'
}));

// Save draft first
const savedDraft = festivalStore.saveOffStageAttendance(
  {
    scheduleId: schARes.schedule.id,
    entries: markedEntriesA,
    generalRemarks: 'All participants verified by chest number.',
    submitFinal: false
  },
  ctrl1Session
);
assert.equal(savedDraft.sheet.status, 'Saved');
assert.equal(savedDraft.sheet.summary.totalRegistered, 5);
assert.equal(savedDraft.sheet.summary.totalPresent, 4);
assert.equal(savedDraft.sheet.summary.totalAbsent, 1);
assert.equal(savedDraft.sheet.summary.completionPercentage, 100);

// Submit final attendance -> Locks report
const submittedRes = festivalStore.saveOffStageAttendance(
  {
    scheduleId: schARes.schedule.id,
    entries: markedEntriesA,
    generalRemarks: 'Final attendance submitted.',
    submitFinal: true
  },
  ctrl1Session
);
assert.equal(submittedRes.sheet.status, 'Submitted');
assert.equal(submittedRes.sheet.isLocked, true);
assert.ok(firebaseSyncedAttendance.has(submittedRes.sheet.attendanceId), 'Attendance synced to Firebase');

// Verify persistence after simulated reload from localStorage
const reloadedData = festivalStore.loadData();
assert.equal(reloadedData.offStageSchedules.length, 2, 'Off Stage schedules persist across refresh');
assert.equal(reloadedData.offStageAttendance.length, 1, 'Off Stage attendance persists across refresh');

// Controller cannot edit after submission
assert.throws(
  () =>
    festivalStore.saveOffStageAttendance(
      { scheduleId: schARes.schedule.id, entries: markedEntriesA, submitFinal: false },
      ctrl1Session
    ),
  /locked/i
);

// Convener verifies submitted attendance
const verifiedRes = festivalStore.verifyOffStageAttendance(
  schARes.schedule.id,
  { remarks: 'Cross-checked physical signatures' },
  convener
);
assert.equal(verifiedRes.sheet.status, 'Verified');
assert.equal(verifiedRes.sheet.verifiedBy, 'Festival Convener');

// Reopen without reason MUST fail
assert.throws(
  () => festivalStore.reopenOffStageAttendance(schARes.schedule.id, { reason: '   ' }, mainAdmin),
  /mandatory correction reason/i
);

// Reopen with mandatory reason archives Version #1 and unlocks for Stage Controller
const reopenedRes = festivalStore.reopenOffStageAttendance(
  schARes.schedule.id,
  { reason: 'Late reporting slip approved by Convener for 1 NAJMOVA student' },
  mainAdmin
);
assert.equal(reopenedRes.sheet.status, 'Reopened');
assert.equal(reopenedRes.sheet.isLocked, false);
assert.equal(reopenedRes.sheet.versionHistory.length, 1, 'Previous version preserved in versionHistory');

// Controller corrects all 5 to Present and resubmits
const correctedEntriesA = reopenedRes.sheet.participants.map(p => ({
  participantKey: p.participantKey,
  studentId: p.studentId,
  attendanceStatus: 'Present',
  remarks: 'Verified present'
}));
const resubmittedRes = festivalStore.saveOffStageAttendance(
  {
    scheduleId: schARes.schedule.id,
    entries: correctedEntriesA,
    generalRemarks: 'Resubmitted after correction.',
    submitFinal: true
  },
  ctrl1Session
);
assert.equal(resubmittedRes.sheet.status, 'Submitted');
assert.equal(resubmittedRes.sheet.teamBreakdown.NAJMOVA.present, 3);
assert.equal(resubmittedRes.sheet.teamBreakdown.NAJMOVA.absent, 0);
assert.equal(resubmittedRes.sheet.teamBreakdown.HIKMORA.present, 2);
assert.equal(resubmittedRes.sheet.teamBreakdown.HIKMORA.absent, 0);
assert.equal(resubmittedRes.sheet.versionHistory.length, 1);

// Also verify Group Leader-only General Off Stage item is NOT multiplied into multiple individual rows
const generalGroupOffStage = festivalStore.getCompetitions().find(
  c => c.competitionCategory === 'GENERAL' && c.classification === 'Off Stage' && (c.type === 'Group' || c.type === 'Team')
);
if (generalGroupOffStage) {
  const rawGen = festivalStore.data.programmeAssignments.find(
    c => c.id === generalGroupOffStage.id || c.competitionId === generalGroupOffStage.competitionId
  );
  rawGen.participants = [
    {
      isGroupEntry: true,
      leaderStudentId: vicStudents[0].id,
      leaderName: vicStudents[0].name,
      leaderChestNo: vicStudents[0].chestNo,
      teamId: 'team-1',
      teamName: 'NAJMOVA'
    }
  ];
  const resolvedGroupRows = festivalStore._resolveOffStageEnrolledParticipants(rawGen);
  assert.equal(resolvedGroupRows.length, 1, 'Group registration must be 1 single row, never multiplied');
}

console.log('[PASS] Check 6, 7, 8 & 16: Marking, NAJMOVA/HIKMORA counts, persistence, locking, verify & reopen history verified.');

// ---------------------------------------------------------------------------
// CHECK 9, 10, 11, 12, 13, 14 & 15: All 6 Print-Ready A4 Vector PDF Modes + Multi-Page Pagination
// ---------------------------------------------------------------------------
// Mark attendance on 36-student Programme B so multi-page PDF pagination is exercised
const sheetB = festivalStore.getOffStageProgrammeAttendanceSheet(schBRes.schedule.id, ctrl2Session);
assert.equal(sheetB.participants.length, 36);
festivalStore.saveOffStageAttendance(
  {
    scheduleId: schBRes.schedule.id,
    entries: sheetB.participants.map((p, idx) => ({
      participantKey: p.participantKey,
      studentId: p.studentId,
      attendanceStatus: idx % 6 === 0 ? 'Absent' : 'Present'
    })),
    generalRemarks: '36-student multi-page attendance verification.',
    submitFinal: true
  },
  ctrl2Session
);

const adminOverviewAll = festivalStore.getOffStageAttendanceOverview({}, mainAdmin);
const singleProgAPdf = await generateOffStageAttendancePdf({
  mode: 'individual',
  sheets: [adminOverviewAll.sheets[0]],
  download: false
});
assert.equal(singleProgAPdf.pageCount, 1, '5-student individual programme fits on 1 A4 page');

const singleProgBPdf = await generateOffStageAttendancePdf({
  mode: 'individual',
  sheets: [adminOverviewAll.sheets[1]],
  download: false
});
assert.ok(singleProgBPdf.pageCount >= 2, '36-student programme spans multiple A4 pages cleanly');

const stagePdf = await generateOffStageAttendancePdf({
  mode: 'stage',
  sheets: festivalStore.getOffStageAttendanceOverview({ stageId: stg1Res.stage.id }, mainAdmin).sheets,
  meta: { stageName: stg1Res.stage.name, stageCode: stg1Res.stage.code },
  download: false
});
assert.ok(stagePdf.pageCount >= 1);

const datePdf = await generateOffStageAttendancePdf({
  mode: 'date',
  sheets: festivalStore.getOffStageAttendanceOverview({ date: 'Dec 21, 2026' }, mainAdmin).sheets,
  meta: { date: 'Dec 21, 2026' },
  download: false
});
assert.ok(datePdf.pageCount >= 1);

const teamPdf = await generateOffStageAttendancePdf({
  mode: 'team',
  sheets: adminOverviewAll.sheets,
  groupByTeam: true,
  download: false
});
assert.ok(teamPdf.pageCount >= 2);

const filteredNajmovaOverview = festivalStore.getOffStageAttendanceOverview({ teamId: 'NAJMOVA' }, mainAdmin);
const filteredPdf = await generateOffStageAttendancePdf({
  mode: 'filtered',
  sheets: filteredNajmovaOverview.sheets,
  download: false
});
assert.ok(filteredPdf.pageCount >= 2);

const completePdf = await generateOffStageAttendancePdf({
  mode: 'complete',
  sheets: adminOverviewAll.sheets,
  download: false
});
assert.ok(completePdf.pageCount >= 3, 'Complete Off Stage PDF includes Programme A (1p) + Programme B (2+p)');

// Inspect actual decompressed PDF stream content for mandatory headers, columns, footers, page numbers & signature section
const pdfTextB = extractPdfDecompressedText(singleProgBPdf.doc);
const requiredStrings = [
  'DALENZIA FEST 2K26',
  'OFFICIAL FESTIVAL ATTENDANCE REPORT',
  'Classification: OFF STAGE',
  'Sl. No.',
  'Student Name',
  'Chest No.',
  'Team',
  'Category',
  'Present',
  'Absent',
  'Signature',
  'Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor, Malappuram, Kerala',
  'December 21-23, 2026',
  'Confidential / Official Administrative Use Only',
  `Page 1 of ${singleProgBPdf.pageCount}`,
  `Page ${singleProgBPdf.pageCount} of ${singleProgBPdf.pageCount}`,
  'Stage Controller Name & Signature',
  'Attendance Verified By',
  'Convener Signature'
];
for (const token of requiredStrings) {
  assert.ok(pdfTextB.includes(token), `Generated PDF stream must contain "${token}"`);
}

// Verify signature block appears ONLY ONCE at the end of the multi-page individual programme report
const sigCount = (pdfTextB.match(/Stage Controller Name & Signature/g) || []).length;
assert.equal(sigCount, 1, 'Signature section must appear only once at the end of a multi-page programme report');

// Verify table column header repeats on every participant page of Programme B
const colHeaderRepeats = (pdfTextB.match(/\(Student Name\)/g) || []).length;
assert.ok(colHeaderRepeats >= 2, 'Table column headings must repeat across multi-page participant tables');

console.log('[PASS] Check 9-15: All 6 A4 Vector PDF modes, every-page headers/footers, Page X of Y, repeated headers & end-of-report signatures verified.');

// ---------------------------------------------------------------------------
// CHECK 17 & 18: Existing 11 Stage Controller Features Intact + Zero Effect on Judge Marks / Results
// ---------------------------------------------------------------------------
const standingsBefore = JSON.stringify(festivalStore.getCentralizedStandings().teams);
const evalCountBefore = (festivalStore.data.submittedEvaluations || []).length;
const postersCountBefore = (festivalStore.data.resultPosters || []).length;

// Verify Stage Controller Dashboard & Stage Schedule still function with Off Stage summary included
const scDashboard = festivalStore.getStageControllerDashboard(stg1Res.stage.id);
assert.equal(scDashboard.stageName, stg1Res.stage.name);
assert.equal(scDashboard.offStageAttendanceSummary.totalScheduled, 1);
assert.equal(scDashboard.offStageAttendanceSummary.completedReportsCount, 1);

const scSchedule = festivalStore.getStageSchedule(stg1Res.stage.id);
assert.ok(scSchedule.some(item => item.code === compA.code && item.isOffStageAttendance === true));

// Verify Layout preserves all 11 original navigation items + attendance
const layoutSource = fs.readFileSync(
  path.resolve(process.cwd(), 'src/stagecontroller/components/StageControllerLayout.jsx'),
  'utf8'
);
for (const tabId of ['dashboard', 'schedule', 'competitions', 'attendance', 'codes', 'draw', 'calling', 'display', 'judges', 'reports', 'settings', 'helpdesk']) {
  assert.ok(layoutSource.includes(`id: '${tabId}'`), `StageControllerLayout must preserve tab "${tabId}"`);
}

// Confirm attendance operations NEVER altered marks, result posters, or team points
const standingsAfter = JSON.stringify(festivalStore.getCentralizedStandings().teams);
assert.equal((festivalStore.data.submittedEvaluations || []).length, evalCountBefore);
assert.equal((festivalStore.data.resultPosters || []).length, postersCountBefore);
assert.equal(standingsAfter, standingsBefore, 'Attendance operations must never modify competition marks or team points');

// ---------------------------------------------------------------------------
// CHECK 19: Pre-Festival Off Stage Date Scheduling, Validation & Main Fest Separation
// ---------------------------------------------------------------------------
const { FESTIVAL_DATE_CONFIG } = await import('../src/admin/data/festivalStore.js');

// Invalid calendar dates must be rejected
assert.throws(
  () => festivalStore.upsertOffStageSchedule({ ...schBRes.schedule, id: schBRes.schedule.id, date: '2026-02-31' }, mainAdmin),
  /valid calendar date/i
);
assert.throws(
  () => festivalStore.upsertOffStageSchedule({ ...schBRes.schedule, id: schBRes.schedule.id, date: '' }, mainAdmin),
  /Date is required/i
);

// Schedule pre-festival date before Dec 21, 2026 using ISO format -> normalizes to Dec 15, 2026
const updatedPreFest = festivalStore.upsertOffStageSchedule(
  {
    id: schARes.schedule.id,
    programmeId: compA.competitionId,
    date: '2026-12-15',
    reportingTime: '09:30 AM',
    startingTime: '10:00 AM',
    endingTime: '11:30 AM',
    stageId: stg1Res.stage.id,
    controllerId: ctrl1Res.controller.id,
    serialNumber: 1
  },
  mainAdmin
);
assert.equal(updatedPreFest.schedule.date, 'Dec 15, 2026', 'Pre-festival date 2026-12-15 must save cleanly as Dec 15, 2026');

const orderedSchedules = festivalStore.getOffStageSchedules({}, mainAdmin);
assert.equal(orderedSchedules[0].id, schARes.schedule.id, 'Pre-festival Dec 15 schedule must sort chronologically before Dec 22');

const ctrl1PreFest = festivalStore.getOffStageSchedules({ date: 'Dec 15, 2026' }, ctrl1Session);
assert.equal(ctrl1PreFest.length, 1, 'Stage Controller portal must display pre-festival scheduled date Dec 15, 2026');

const preFestSheet = festivalStore.getOffStageProgrammeAttendanceSheet(schARes.schedule.id, ctrl1Session);
const preFestPdf = await generateOffStageAttendancePdf({
  mode: 'individual',
  sheets: [preFestSheet],
  meta: { date: 'Dec 15, 2026' },
  download: false
});
const preFestPdfText = extractPdfDecompressedText(preFestPdf.doc);
assert.ok(preFestPdfText.includes('Dec 15, 2026'), 'Attendance PDF must display scheduled pre-festival date Dec 15, 2026');
assert.ok(preFestPdfText.includes('December 21-23, 2026'), 'Official festival dates footer must remain December 21-23, 2026');
assert.equal(FESTIVAL_DATE_CONFIG.officialDate, '21, 22, 23 DECEMBER 2026', 'Official Main Festival Dates constant must remain unchanged');

console.log('[PASS] Check 17, 18 & 19: Pre-festival date picker support, validation, chronological sort, Stage Controller sync, PDF date & Main Festival date separation verified.');
console.log('=== ALL 19 OFF STAGE ATTENDANCE & STAGE CONTROL VERIFICATION CHECKS PASSED ===');
process.exit(0);
