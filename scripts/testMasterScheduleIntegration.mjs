/**
 * DALENZIA FEST 2K26 - MASTER PROGRAMME SCHEDULING & JUDGE ASSIGNMENT INTEGRATION SUITE
 * Verifies all 12 Master Integration requirements across Admin, Convener, Team Leader,
 * Student, Judge, and Stage Controller workflows without modifying production Firebase.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

globalThis.__DALENZIA_ISOLATED_TEST__ = true;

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

const syncedMainSchedules = new Map();
const syncedOffSchedules = new Map();
const syncedCompetitions = new Map();
globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
  syncCompetition: async (docId, data) => {
    syncedCompetitions.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
    return { success: true, id: docId };
  },
  fetchCompetitions: async () => Array.from(syncedCompetitions.values()),
  syncSchedule: async (rec) => {
    syncedMainSchedules.set(rec.id, JSON.parse(JSON.stringify(rec)));
    return { success: true, id: rec.id };
  },
  syncOffStageSchedule: async (rec) => {
    syncedOffSchedules.set(rec.id, JSON.parse(JSON.stringify(rec)));
    return { success: true, id: rec.id };
  },
  deleteOffStageSchedule: async (id) => {
    syncedOffSchedules.delete(id);
    return { success: true, id };
  }
};

const {
  festivalStore,
  parseScheduleTimeToMinutes,
  formatTime24To12,
  to24HourTimeInput,
  formatOffStageTimeWindow
} = await import('../src/admin/data/festivalStore.js');

const { generateOffStageAttendancePdf } = await import('../src/services/offStageAttendancePdfService.js');

const ADMIN_ACTOR = { id: 'ADM-01', name: 'Basim Aslam', role: 'MAIN_ADMIN' };
const CONVENER_ACTOR = { id: 'CNV-01', name: 'Usthad Hashir Ali', role: 'CONVENER' };

async function runTests() {
  let passed = 0;
  const step = (name, fn) => {
    const res = fn();
    if (res && typeof res.then === 'function') {
      return res.then(() => {
        passed += 1;
        console.log(`  ✔ ${name}`);
      });
    }
    passed += 1;
    console.log(`  ✔ ${name}`);
    return Promise.resolve();
  };

  console.log('\n=== DALENZIA 2K26 MASTER SCHEDULE & JUDGE INTEGRATION SUITE ===\n');

  // Seed deterministic stages, controllers, judges, students, and competitions
  await step('1. Time parsing & "Reporting Time | Starting Time – Ending Time" format helpers', () => {
    assert.equal(parseScheduleTimeToMinutes('14:15'), 855);
    assert.equal(parseScheduleTimeToMinutes('02:15 PM'), 855);
    assert.equal(formatTime24To12('14:15'), '02:15 PM');
    assert.equal(to24HourTimeInput('02:15 PM'), '14:15');
    assert.equal(parseScheduleTimeToMinutes('25:99'), null);

    const formatted = formatOffStageTimeWindow({
      reportingTime: '08:40 AM',
      startingTime: '09:10 AM',
      endingTime: '11:25 AM'
    });
    assert.equal(formatted, '08:40 AM | 09:10 AM – 11:25 AM');
  });

  await step('2. Seed genuine stages, controllers, judges, students & Off Stage competitions', () => {
    festivalStore.data.programmeStages = [
      { id: 'STG-FAJR', code: 'STG-01', name: 'FAJR', status: 'Active', assignedControllerId: 'SC-01', capacity: 400 },
      { id: 'STG-UFUQ', code: 'STG-02', name: 'UFUQ', status: 'Active', assignedControllerId: 'SC-02', capacity: 300 }
    ];
    festivalStore.data.stageControllers = [
      { id: 'SC-01', name: 'Controller Fajr', username: 'stage01', loginUsername: 'stage01@stagecontroller', stageId: 'STG-FAJR', stageName: 'FAJR', status: 'Active' },
      { id: 'SC-02', name: 'Controller Ufuq', username: 'stage02', loginUsername: 'stage02@stagecontroller', stageId: 'STG-UFUQ', stageName: 'UFUQ', status: 'Active' }
    ];
    festivalStore.data.judges = [
      { id: 'JDG-TEST-1', name: 'Dr. Salman Faris', designation: 'Senior Adjudicator', status: 'Active' },
      { id: 'JDG-TEST-2', name: 'Usthad Najeeb M.', designation: 'Guest Jury', status: 'Active' }
    ];
    festivalStore.data.registeredStudents = [
      { id: 'STU-901', name: 'Amina Zainab', chestNo: 'C-901', teamId: 'team-1', teamName: 'NAJMOVA', classCategory: 'Sub Junior' },
      { id: 'STU-902', name: 'Fathima Hiba', chestNo: 'C-902', teamId: 'team-2', teamName: 'HIKMORA', classCategory: 'Sub Junior' }
    ];
    festivalStore.data.programmes = [];
    festivalStore.data.festivalProgrammes = [
      { id: 'FPRG-OPEN-1', code: 'EVT-10', title: 'Grand Opening Assembly', category: 'Inauguration', status: 'Upcoming', isNonCompetitionProgramme: true }
    ];
    festivalStore.data.programmeAssignments = [
      {
        id: 'CMP-OFF-1',
        competitionId: 'CMP-OFF-1',
        competitionCode: 'SUB-OFF-11',
        code: 'SUB-OFF-11',
        competitionTitle: 'Arabic Essay Writing',
        title: 'Arabic Essay Writing',
        category: 'Sub Junior',
        competitionCategory: 'STUDENTS',
        studentAgeCategory: 'Sub Junior',
        classification: 'Off Stage',
        type: 'Individual',
        status: 'Upcoming',
        isPublished: false,
        assignedJudgeIds: [],
        participants: [
          { studentId: 'STU-901', chestNo: 'C-901', name: 'Amina Zainab', teamId: 'team-1', teamName: 'NAJMOVA' },
          { studentId: 'STU-902', chestNo: 'C-902', name: 'Fathima Hiba', teamId: 'team-2', teamName: 'HIKMORA' }
        ]
      },
      {
        id: 'CMP-OFF-2',
        competitionId: 'CMP-OFF-2',
        competitionCode: 'SUB-OFF-12',
        code: 'SUB-OFF-12',
        competitionTitle: 'Pencil Sketching',
        title: 'Pencil Sketching',
        category: 'Sub Junior',
        competitionCategory: 'STUDENTS',
        studentAgeCategory: 'Sub Junior',
        classification: 'Off Stage',
        type: 'Individual',
        status: 'Upcoming',
        isPublished: false,
        assignedJudgeIds: [],
        participants: [
          { studentId: 'STU-901', chestNo: 'C-901', name: 'Amina Zainab', teamId: 'team-1', teamName: 'NAJMOVA' }
        ]
      }
    ];
    festivalStore.data.offStageSchedules = [];
    festivalStore.data.offStageAttendance = [];
    festivalStore.data.programmeSchedules = [];
    festivalStore.data.notifications = [];
  });

  await step('3. Programme Schedule isolates non-competition festival programmes & rejects competitions', () => {
    const nonCompList = festivalStore.getNonCompetitionProgrammes();
    assert.ok(nonCompList.length >= 1);
    assert.equal(nonCompList.some(p => p.id === 'CMP-OFF-1' || p.code === 'SUB-OFF-11'), false, 'Competitions must be excluded from Programme Schedule dropdown');

    // Scheduling a competition in Programme Schedule must be rejected cleanly
    assert.throws(() => {
      festivalStore.addProgrammeSchedule({
        programmeId: 'CMP-OFF-1',
        date: 'Dec 21, 2026',
        startTime: '09:00',
        endTime: '11:00',
        stage: 'FAJR',
        stageId: 'STG-FAJR'
      });
    }, /Competitions cannot be scheduled/i);

    const res = festivalStore.addProgrammeSchedule({
      programmeId: 'FPRG-OPEN-1',
      date: 'Dec 21, 2026',
      startTime: '14:15',
      endTime: '16:40',
      stage: 'FAJR',
      stageId: 'STG-FAJR',
      coordinatorName: 'Convener Office',
      status: 'Scheduled',
      isPublished: true
    }, { adminUser: 'Basim Aslam' });

    assert.equal(res.success, true);
    assert.equal(res.schedule.startTime, '02:15 PM');
    assert.equal(res.schedule.endTime, '04:40 PM');
    assert.equal(res.schedule.timeRange, '02:15 PM – 04:40 PM');

    // Creating & scheduling custom non-competition programme (e.g. Presidential Address) directly works
    const customRes = festivalStore.addProgrammeSchedule({
      programmeId: '__CUSTOM__',
      customProgrammeTitle: 'Presidential Address',
      programmeCategory: 'Presidential Address',
      date: 'Dec 21, 2026',
      startTime: '17:00',
      endTime: '17:45',
      stage: 'FAJR',
      stageId: 'STG-FAJR',
      status: 'Scheduled',
      isPublished: true
    }, { adminUser: 'Basim Aslam' });
    assert.equal(customRes.success, true);
    assert.equal(customRes.schedule.programmeTitle, 'Presidential Address');

    // Public Schedule must exclude competitions and return festival events only
    const publicList = festivalStore.getPublicProgrammeSchedule();
    assert.equal(publicList.some(s => s.entrySource === 'competition' || s.code === 'SUB-OFF-11'), false);
    assert.equal(publicList.some(s => s.programmeTitle === 'Presidential Address'), true);

    // Date outside Dec 21-23 must fail Main Schedule validation
    assert.throws(() => {
      festivalStore.addProgrammeSchedule({
        programmeId: 'FPRG-OPEN-1',
        date: 'Dec 15, 2026',
        startTime: '09:00',
        endTime: '11:00',
        stage: 'UFUQ',
        stageId: 'STG-UFUQ'
      });
    }, /outside official festival dates/i);
  });

  await step('4. Off Stage Scheduling validates Ending Time > Starting Time, pre-festival dates, and dynamic display', () => {
    // Missing endingTime fails
    assert.throws(() => {
      festivalStore.upsertOffStageSchedule({
        programmeId: 'CMP-OFF-1',
        date: 'Dec 15, 2026',
        reportingTime: '08:15',
        startingTime: '08:45',
        endingTime: '',
        stageId: 'STG-FAJR',
        controllerId: 'SC-01'
      }, ADMIN_ACTOR);
    }, /Ending Time is required/i);

    // endingTime <= startingTime fails
    assert.throws(() => {
      festivalStore.upsertOffStageSchedule({
        programmeId: 'CMP-OFF-1',
        date: 'Dec 15, 2026',
        reportingTime: '08:15',
        startingTime: '10:00',
        endingTime: '09:30',
        stageId: 'STG-FAJR',
        controllerId: 'SC-01'
      }, ADMIN_ACTOR);
    }, /strictly later than Starting Time/i);

    // Valid pre-festival date + dynamic times
    const saved = festivalStore.upsertOffStageSchedule({
      programmeId: 'CMP-OFF-1',
      date: 'Dec 15, 2026',
      reportingTime: '08:15',
      startingTime: '08:45',
      endingTime: '10:15',
      stageId: 'STG-FAJR',
      controllerId: 'SC-01',
      specialInstructions: 'Carry black pen only'
    }, CONVENER_ACTOR);

    assert.equal(saved.success, true);
    assert.equal(saved.schedule.date, 'Dec 15, 2026');
    assert.equal(saved.schedule.reportingTime, '08:15 AM');
    assert.equal(saved.schedule.startingTime, '08:45 AM');
    assert.equal(saved.schedule.endingTime, '10:15 AM');
    assert.equal(saved.schedule.timeDisplay, '08:15 AM | 08:45 AM – 10:15 AM');
    assert.ok(syncedOffSchedules.has(saved.schedule.id));
  });

  await step('5. Automatic Conflict Detection checks Stage, Controller, Participant & Judge overlaps', () => {
    // Overlapping stage + participant on Dec 15 (09:00 AM - 11:00 AM overlaps 08:45 AM - 10:15 AM)
    const conflictReport = festivalStore.detectOffStageScheduleConflicts({
      programmeId: 'CMP-OFF-2',
      date: 'Dec 15, 2026',
      reportingTime: '08:45',
      startingTime: '09:00',
      endingTime: '11:00',
      stageId: 'STG-FAJR',
      stageName: 'FAJR',
      controllerId: 'SC-01'
    });

    const types = new Set(conflictReport.conflicts.map(c => c.type));
    assert.ok(types.has('STAGE_OVERLAP'), 'Should flag STAGE_OVERLAP');
    assert.ok(types.has('CONTROLLER_OVERLAP'), 'Should flag CONTROLLER_OVERLAP');
    assert.ok(types.has('PARTICIPANT_OVERLAP'), 'Should flag PARTICIPANT_OVERLAP');

    assert.throws(() => {
      festivalStore.upsertOffStageSchedule({
        programmeId: 'CMP-OFF-2',
        date: 'Dec 15, 2026',
        reportingTime: '08:45',
        startingTime: '09:00',
        endingTime: '11:00',
        stageId: 'STG-FAJR',
        controllerId: 'SC-01',
        strictConflictCheck: true
      }, CONVENER_ACTOR);
    }, /Schedule Overlap Detected/i);

    // Non-overlapping time slot on STG-UFUQ saves cleanly
    const cleanSave = festivalStore.upsertOffStageSchedule({
      programmeId: 'CMP-OFF-2',
      date: 'Dec 15, 2026',
      reportingTime: '10:30',
      startingTime: '11:00',
      endingTime: '12:30',
      stageId: 'STG-UFUQ',
      controllerId: 'SC-02',
      strictConflictCheck: true
    }, CONVENER_ACTOR);
    assert.equal(cleanSave.success, true);
  });

  await step('6. Judge Assignment checks Judge Availability & prevents overlapping double-booking unless overridden', async () => {
    // Assign JDG-TEST-1 to CMP-OFF-1 (Dec 15, 08:45 AM - 10:15 AM)
    await festivalStore.assignJudgesToProgramme({
      competitionId: 'CMP-OFF-1',
      judgeIds: ['JDG-TEST-1'],
      instructions: 'Rubric A',
      actorSession: ADMIN_ACTOR
    });

    // Assign JDG-TEST-1 to CMP-OFF-2 (11:00 AM - 12:30 PM -> different window, AVAILABLE)
    const availBeforeMove = festivalStore.getJudgeAssignmentConflicts('CMP-OFF-2', ['JDG-TEST-1']);
    assert.equal(availBeforeMove.available, true);

    // Move CMP-OFF-2 to overlapping 09:30 AM - 10:30 AM & try assigning JDG-TEST-1
    festivalStore.upsertOffStageSchedule({
      programmeId: 'CMP-OFF-2',
      date: 'Dec 15, 2026',
      reportingTime: '09:15',
      startingTime: '09:30',
      endingTime: '10:30',
      stageId: 'STG-UFUQ',
      controllerId: 'SC-02',
      overrideConflicts: true
    }, CONVENER_ACTOR);

    const overlapRes = festivalStore.getJudgeAssignmentConflicts('CMP-OFF-2', ['JDG-TEST-1']);
    assert.equal(overlapRes.available, false);
    assert.equal(overlapRes.conflicts.length, 1);

    await assert.rejects(async () => {
      await festivalStore.assignJudgesToProgramme({
        competitionId: 'CMP-OFF-2',
        judgeIds: ['JDG-TEST-1'],
        actorSession: ADMIN_ACTOR
      });
    }, /Judge Schedule Conflict Detected/i);

    assert.throws(() => {
      festivalStore.convenerAssignJudgesToCompetition({
        competitionId: 'CMP-OFF-2',
        judgeIds: ['JDG-TEST-1']
      });
    }, /Judge Schedule Conflict Detected/i);

    // Non-overlapping judge JDG-TEST-2 succeeds cleanly
    const assigned2 = festivalStore.convenerAssignJudgesToCompetition({
      competitionId: 'CMP-OFF-2',
      judgeIds: ['JDG-TEST-2']
    });
    assert.equal(assigned2.success, true);
  });

  await step('7. Judge Portal receives ONLY assigned competitions with live Reporting/Starting/Ending & Attendance', () => {
    const judge1Items = festivalStore.getJudgeAssignedCompetitionsEnriched('JDG-TEST-1');
    assert.equal(judge1Items.length, 1);
    assert.equal(judge1Items[0].competitionCode, 'SUB-OFF-11');
    assert.equal(judge1Items[0].date, 'Dec 15, 2026');
    assert.equal(judge1Items[0].timeDisplay, '08:15 AM | 08:45 AM – 10:15 AM');
    assert.equal(judge1Items[0].venue, 'FAJR');
    assert.equal(judge1Items[0].participantsCount, 2);

    const judge2Items = festivalStore.getJudgeSchedule('JDG-TEST-2');
    assert.equal(judge2Items.length, 1);
    assert.equal(judge2Items[0].competitionCode, 'SUB-OFF-12');
    assert.equal(judge2Items[0].timeDisplay, '09:15 AM | 09:30 AM – 10:30 AM');
  });

  await step('8. Team Leader Portal shows upcoming unpublished-result competitions scoped to own team + notifications', () => {
    // team-2 (HIKMORA) is only in CMP-OFF-1, NOT CMP-OFF-2!
    const tl2 = festivalStore.getTeamLeaderSchedule('team-2');
    assert.equal(tl2.teamCompetitions.length, 1);
    assert.equal(tl2.teamCompetitions[0].code, 'SUB-OFF-11');
    assert.equal(tl2.teamCompetitions[0].timeDisplay, '08:15 AM | 08:45 AM – 10:15 AM');
    assert.equal(tl2.teamCompetitions[0].assignedJudges[0].name, 'Dr. Salman Faris');
    assert.equal(tl2.teamCompetitions[0].instructions, 'Carry black pen only');
    assert.ok(tl2.scheduleNotifications.length >= 1, 'Team Leader receives schedule notifications');

    // team-1 (NAJMOVA) is in both CMP-OFF-1 and CMP-OFF-2
    const tl1 = festivalStore.getTeamLeaderSchedule('team-1');
    assert.equal(tl1.teamCompetitions.length, 2);
  });

  await step('9. Student Portal strictly scopes to own competitions & omits other students PII', () => {
    // STU-902 is only in CMP-OFF-1
    const stu902Comps = festivalStore.getStudentCompetitions('STU-902');
    assert.equal(stu902Comps.length, 1);
    assert.equal(stu902Comps[0].code, 'SUB-OFF-11');
    assert.equal(stu902Comps[0].timeDisplay, '08:15 AM | 08:45 AM – 10:15 AM');
    assert.equal('participants' in stu902Comps[0], false, 'Other students participants array must not leak to student portal');

    const stu902Schedule = festivalStore.getStudentSchedule('STU-902', 'Dec 15, 2026');
    const compEntry = stu902Schedule.find(i => i.code === 'SUB-OFF-11');
    assert.ok(compEntry);
    assert.equal(compEntry.reportingTime, '08:15 AM');
    assert.equal(compEntry.startingTime, '08:45 AM');
    assert.equal(compEntry.endingTime, '10:15 AM');

    const stuNotifs = festivalStore.getStudentNotifications('STU-902').filter(n => n.type === 'Schedule');
    assert.ok(stuNotifs.length >= 1, 'Student receives schedule change notifications');
  });

  await step('10. Delete Off Stage Schedule clears competition schedule display metadata cleanly (no fake fallbacks)', () => {
    festivalStore.deleteOffStageSchedule('CMP-OFF-2', ADMIN_ACTOR);
    const judge2Items = festivalStore.getJudgeSchedule('JDG-TEST-2');
    assert.equal(judge2Items.length, 1);
    assert.equal(judge2Items[0].hasSchedule, false);
    assert.equal(judge2Items[0].date, '');
    assert.equal(judge2Items[0].time, 'Schedule Pending');
  });

  await step('11. Attendance PDF generation renders Reporting | Starting – Ending without throwing', async () => {
    const sheet = festivalStore.getOffStageProgrammeAttendanceSheet('OSSCH-SUB-OFF-11', ADMIN_ACTOR);
    const pdfRes = await generateOffStageAttendancePdf({
      sheets: [sheet],
      download: false,
      print: false
    });
    assert.ok(pdfRes && pdfRes.doc);
    const pageCount = pdfRes.doc.getNumberOfPages();
    assert.ok(pageCount >= 1);
  });

  await step('12. Firestore Security Rules authorize Convener write & Stage-Controller/Judge/TeamLeader/Student reads', () => {
    const rulesContent = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
    const matchBlock = rulesContent.match(/match \/off_stage_schedules\/\{scheduleId\}[\s\S]*?\n    \}/);
    assert.ok(matchBlock, 'off_stage_schedules rule block must exist');
    assert.match(matchBlock[0], /callerRole\(\) in \['judge', 'team_leader', 'student'\]/);
    assert.match(matchBlock[0], /allow create, update, delete: if isConvener\(\) && hasNoPlaintextPassword\(\)/);
  });

  await step('13. Dynamic competition count increments automatically when new Firebase competition merges', () => {
    const baseStats = festivalStore.getCharterStats();
    assert.ok(baseStats.total >= 77);
    festivalStore._mergeCloudCompetitionsIntoData(festivalStore.data, [
      {
        id: 'CMP-EXTRA-78',
        competitionId: 'CMP-EXTRA-78',
        competitionCode: 'GEN-15',
        code: 'GEN-15',
        competitionTitle: '78th Official Special Programme',
        title: '78th Official Special Programme',
        category: 'General',
        classification: 'Stage',
        type: 'Group',
        status: 'Upcoming'
      }
    ], { allowRemoteDeletion: false });
    const updatedStats = festivalStore.getCharterStats();
    assert.equal(updatedStats.total, baseStats.total + 1, 'getCharterStats().total must reflect live merged competition additions');
  });

  await step('14. refreshOperationalCloudData merges stages, controllers, and offStageSchedules (refresh/mobile recovery)', () => {
    // Simulate a fresh mobile browser boot with empty stages & offStageSchedules
    festivalStore.data.programmeStages = [];
    festivalStore.data.offStageSchedules = [];
    festivalStore._mergeCloudStages([
      { id: 'STG-MOBILE-1', code: 'STG-01', name: 'FAJR', status: 'Active', assignedControllerId: 'SC-99', updatedAt: new Date().toISOString() }
    ]);
    festivalStore._mergeCloudStageControllers([
      { id: 'SC-99', controllerId: 'SC-99', name: 'Stage 1 Controller', username: 'stage1', loginUsername: 'stage1@stagecontroller', stageId: 'STG-MOBILE-1', stageName: 'FAJR', status: 'Active', updatedAt: new Date().toISOString() }
    ]);
    festivalStore._mergeCloudOffStageSchedules([
      { id: 'OSSCH-SUB-OFF-06', programmeId: 'CMP-OFF-1', programmeCode: 'SUB-OFF-06', programmeName: 'Handwriting English', date: 'Dec 11, 2026', reportingTime: '09:00 PM', startingTime: '09:00 PM', endingTime: '09:30 PM', stageId: 'STG-MOBILE-1', stageName: 'FAJR', controllerId: 'SC-99', controllerName: 'stage1', status: 'Scheduled', updatedAt: new Date().toISOString() }
    ], 'MAIN_ADMIN', '');

    assert.equal(festivalStore.getProgrammeStages().length, 1);
    assert.equal(festivalStore.getStageControllers().some(c => c.username === 'stage1'), true);
    assert.equal(festivalStore.getOffStageSchedules({}, ADMIN_ACTOR).length, 1);
  });

  console.log(`\nALL ${passed}/14 MASTER SCHEDULE INTEGRATION CHECKS PASSED!\n`);
  process.exit(0);
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
