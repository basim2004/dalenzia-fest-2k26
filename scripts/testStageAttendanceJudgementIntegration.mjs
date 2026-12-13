import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

globalThis.__DALENZIA_ISOLATED_TEST__ = true;

async function main() {
  const { festivalStore } = await import('../src/admin/data/festivalStore.js');
  const { generateOffStageAttendancePdf } = await import('../src/services/offStageAttendancePdfService.js');

  const adminActor = { role: 'MAIN_ADMIN', id: 'ADMIN-1', name: 'Main Admin' };
  const convenerActor = { role: 'CONVENER', id: 'CONV-1', name: 'Festival Convener' };

  // 1. Ensure an active test stage in isolated memory (production stages come from Firebase)
  if (!Array.isArray(festivalStore.data.programmeStages) || festivalStore.data.programmeStages.length === 0) {
    festivalStore.data.programmeStages = [
      { id: 'STG-01', code: 'STG-01', name: 'FAJR', venue: 'FAJR', status: 'Active', controllerId: 'SC-01', controllerName: 'Basim' }
    ];
  }
  const stage = festivalStore.data.programmeStages[0];
  assert.ok(stage, 'Active stage must exist');
  const controllerActor = {
    role: 'STAGE_CONTROLLER',
    stageId: stage.id,
    id: stage.controllerId || 'SC-01',
    name: stage.controllerName || 'Stage Controller'
  };

  const offComp = (festivalStore.data.programmeAssignments || []).find(
    (c) => String(c.classification || '').toLowerCase() === 'off stage'
  );
  assert.ok(offComp, 'Off Stage competition must exist');

  // Ensure at least 2 enrolled students (one from each team)
  const stu1 = festivalStore.data.registeredStudents.find((s) => s.teamId === 'team-1');
  const stu2 = festivalStore.data.registeredStudents.find((s) => s.teamId === 'team-2');
  assert.ok(stu1 && stu2, 'Both team students must exist');

  festivalStore.data.studentProgrammeAllocations.push(
    {
      id: `TEST-ATT-ALLOC-${stu1.id}-${offComp.id}`,
      studentId: stu1.id,
      programmeId: offComp.id,
      teamId: stu1.teamId,
      teamName: stu1.teamName,
      studentName: stu1.name,
      chestNo: stu1.chestNo,
      category: stu1.classCategory
    },
    {
      id: `TEST-ATT-ALLOC-${stu2.id}-${offComp.id}`,
      studentId: stu2.id,
      programmeId: offComp.id,
      teamId: stu2.teamId,
      teamName: stu2.teamName,
      studentName: stu2.name,
      chestNo: stu2.chestNo,
      category: stu2.classCategory
    }
  );
  festivalStore._rebuildProgrammeParticipantsFromAllocations(festivalStore.data);

  // Assign a judge to this competition
  const judge = (festivalStore.data.judges || [])[0];
  assert.ok(judge, 'Judge must exist');
  if (!Array.isArray(offComp.assignedJudgeIds)) offComp.assignedJudgeIds = [];
  if (!offComp.assignedJudgeIds.includes(judge.id)) offComp.assignedJudgeIds.push(judge.id);

  // Create a scheduled Off Stage entry on stage
  const schedule = {
    id: `SCH-TEST-${Date.now()}`,
    programmeId: offComp.id,
    assignmentId: offComp.id,
    programmeCode: offComp.code || offComp.competitionCode,
    programmeName: offComp.title || offComp.name,
    stageId: stage.id,
    stageName: stage.name,
    venue: stage.venue || stage.name,
    controllerId: controllerActor.id,
    controllerName: controllerActor.name,
    date: '19 Dec 2026',
    reportingTime: '09:00 AM',
    startingTime: '09:30 AM',
    endingTime: '11:00 AM',
    status: 'Scheduled'
  };
  if (!Array.isArray(festivalStore.data.offStageSchedules)) festivalStore.data.offStageSchedules = [];
  festivalStore.data.offStageSchedules.push(schedule);

  // 2. Stage Controller sees assigned scheduled programme
  const ctrlOverview = festivalStore.getOffStageAttendanceOverview({ stageId: stage.id }, controllerActor);
  const mySheet = ctrlOverview.sheets.find((s) => s.scheduleId === schedule.id);
  assert.ok(mySheet, 'Stage Controller must see assigned scheduled programme');
  assert.ok(mySheet.participants.length >= 2, 'Enrolled participants must load dynamically');
  assert.ok(
    mySheet.participants.every((p) => p.attendanceStatus === 'Unmarked'),
    'Participants must NOT be auto-marked Present before controller action'
  );

  // 3. Save Attendance (partial draft — 1 Present, 1 Unmarked)
  const [p1, p2, ...rest] = mySheet.participants;
  const saveRes = festivalStore.saveOffStageAttendance(
    {
      scheduleId: schedule.id,
      programmeId: offComp.id,
      entries: [{ participantKey: p1.participantKey, studentId: p1.studentId, attendanceStatus: 'Present', remarks: 'On time' }],
      generalRemarks: 'Draft saved',
      submitFinal: false
    },
    controllerActor
  );
  assert.equal(saveRes.sheet.status, 'Saved', 'Save Attendance must set status to Saved');
  assert.equal(saveRes.sheet.isLocked, false, 'Saved attendance must remain editable');

  // 4. Final submission must fail when unmarked participants remain
  assert.throws(
    () =>
      festivalStore.saveOffStageAttendance(
        {
          scheduleId: schedule.id,
          programmeId: offComp.id,
          entries: [{ participantKey: p1.participantKey, studentId: p1.studentId, attendanceStatus: 'Present' }],
          submitFinal: true
        },
        controllerActor
      ),
    /unmarked/i,
    'Final submission must reject unmarked participants'
  );

  // 5. Mark all remaining (p2 Absent, any rest Present) and Submit Final Attendance
  const finalEntries = [
    { participantKey: p1.participantKey, studentId: p1.studentId, attendanceStatus: 'Present', remarks: 'Reported early' },
    { participantKey: p2.participantKey, studentId: p2.studentId, attendanceStatus: 'Absent', remarks: 'Not reported' },
    ...rest.map((r) => ({ participantKey: r.participantKey, studentId: r.studentId, attendanceStatus: 'Present' }))
  ];
  const submitRes = festivalStore.saveOffStageAttendance(
    {
      scheduleId: schedule.id,
      programmeId: offComp.id,
      entries: finalEntries,
      generalRemarks: 'All verified',
      submitFinal: true
    },
    controllerActor
  );
  assert.equal(submitRes.sheet.status, 'Submitted', 'Final submission must set status to Submitted');
  assert.equal(submitRes.sheet.isLocked, true, 'Submitted attendance must be locked against duplicate submission');
  assert.ok(submitRes.sheet.submittedAt && submitRes.sheet.submittedById, 'Must record controller ID and timestamp');
  assert.ok(submitRes.sheet.auditTrail.length >= 2, 'Audit trail must track save and submit');
  const lastAudit = submitRes.sheet.auditTrail[submitRes.sheet.auditTrail.length - 1];
  assert.equal(lastAudit.previousStatus, 'Saved');
  assert.equal(lastAudit.updatedStatus, 'Submitted');

  // Prevent accidental duplicate submission
  assert.throws(
    () =>
      festivalStore.saveOffStageAttendance(
        { scheduleId: schedule.id, programmeId: offComp.id, entries: finalEntries, submitFinal: true },
        controllerActor
      ),
    /already Submitted and locked/i,
    'Duplicate final submission must be blocked'
  );

  // 6. Generate Attendance Report PDF (no signature fields)
  const pdfRes = await generateOffStageAttendancePdf({
    mode: 'individual',
    sheets: [submitRes.sheet],
    meta: { stageName: stage.name, controllerName: controllerActor.name },
    download: false
  });
  assert.ok(pdfRes.pageCount >= 1, 'Attendance PDF must generate at least 1 page');
  const pdfSource = fs.readFileSync(path.join(process.cwd(), 'src/services/offStageAttendancePdfService.js'), 'utf8');
  assert.ok(!pdfSource.includes('Convener Signature') && !pdfSource.includes('drawProgrammeSignatureSection'), 'PDF service must have zero signature blocks');

  // 7. Admin & Convener visibility
  const adminView = festivalStore.getOffStageAttendanceOverview({ stageId: stage.id }, adminActor);
  const convView = festivalStore.getOffStageAttendanceOverview({ stageId: stage.id }, convenerActor);
  assert.ok(adminView.sheets.some((s) => s.scheduleId === schedule.id && s.status === 'Submitted'), 'Admin must see submitted attendance report');
  assert.ok(convView.sheets.some((s) => s.scheduleId === schedule.id && s.status === 'Submitted'), 'Convener must see submitted attendance report');

  // 8. Judge Portal Attendance-Judgement connection (read-only & separate from marks)
  const evalCountBefore = (festivalStore.data.submittedEvaluations || []).length;
  const judgeComps = festivalStore.getJudgeAssignedCompetitionsEnriched(judge.id);
  const judgeComp = judgeComps.find((c) => c.competitionId === offComp.id || c.id === offComp.id);
  assert.ok(judgeComp, 'Judge must see assigned competition');
  assert.equal(judgeComp.attendanceSummary.hasRecord, true, 'Judge must see attendance record summary');
  assert.equal(judgeComp.attendanceSummary.status, 'Submitted', 'Judge must see Submitted attendance status');
  assert.equal(judgeComp.attendanceByParticipant[p1.studentId]?.status, 'Present', 'Judge must see Present status for p1');
  assert.equal(judgeComp.attendanceByParticipant[p2.studentId]?.status, 'Absent', 'Judge must see Absent status for p2');
  assert.equal((festivalStore.data.submittedEvaluations || []).length, evalCountBefore, 'Attendance must NEVER automatically create judge marks');

  console.log('ALL STAGE ATTENDANCE & JUDGEMENT INTEGRATION TESTS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
