import { festivalStore } from '../admin/data/festivalStore';

/**
 * Official STAGE 1 (Giza) Schedule from approved PDF (Dec 21, 22, 23, 2026).
 * Strictly additive / idempotent: never deletes or overwrites existing Stage 2 / Stage 3 schedules.
 */
const STAGE_1_OFFICIAL_ITEMS = [
  // Monday - 21 December 2026
  { code: 'GEN-03', id: 'PRG-GEN-03', name: 'Nasheeda', ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Group', date: 'Dec 21, 2026', reportingTime: '08:15 PM', startTime: '08:30 PM', endTime: '09:30 PM' },

  // Tuesday - 22 December 2026
  { code: 'SEN-STG-01', id: 'PRG-SEN-STG-01', name: 'Tarteel', ageCategory: 'Senior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '06:50 AM', startTime: '07:00 AM', endTime: '07:50 AM' },
  { code: 'SUB-STG-02', id: 'PRG-SUB-STG-02', name: 'Elocution Malayalam', ageCategory: 'Sub Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '07:40 AM', startTime: '07:50 AM', endTime: '08:40 AM' },
  { code: 'JUN-STG-05', id: 'PRG-JUN-STG-05', name: 'Madh Song', ageCategory: 'Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '08:40 AM', startTime: '08:50 AM', endTime: '09:40 AM' },
  { code: 'GEN-04', id: 'PRG-GEN-04', name: 'Moulid Parayanam', ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Group', date: 'Dec 22, 2026', reportingTime: '09:30 AM', startTime: '09:40 AM', endTime: '10:35 AM' },
  { code: 'SEN-STG-06', id: 'PRG-SEN-STG-06', name: 'Madh Song', ageCategory: 'Senior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '10:30 AM', startTime: '10:40 AM', endTime: '11:35 AM' },
  { code: 'SUB-STG-03', id: 'PRG-SUB-STG-03', name: 'Madh Song', ageCategory: 'Sub Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '11:30 AM', startTime: '11:40 AM', endTime: '12:30 PM' },
  { code: 'SEN-STG-10', id: 'PRG-SEN-STG-10', name: 'Extempore Malayalam', ageCategory: 'Senior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '12:50 PM', startTime: '01:00 PM', endTime: '01:45 PM' },
  { code: 'SUB-STG-08', id: 'PRG-SUB-STG-08', name: 'Story Telling Malayalam', ageCategory: 'Sub Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '01:40 PM', startTime: '01:50 PM', endTime: '02:50 PM' },
  { code: 'SEN-STG-02', id: 'PRG-SEN-STG-02', name: 'Elocution Malayalam', ageCategory: 'Senior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '02:40 PM', startTime: '02:50 PM', endTime: '03:30 PM' },
  { code: 'GEN-10', id: 'PRG-GEN-10', name: 'Vayal', ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Individual', date: 'Dec 22, 2026', reportingTime: '04:20 PM', startTime: '04:30 PM', endTime: '05:20 PM' },
  { code: 'GEN-02', id: 'PRG-GEN-02', name: 'Group Song', ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Group', date: 'Dec 22, 2026', reportingTime: '05:10 PM', startTime: '05:20 PM', endTime: '06:00 PM' },

  // Wednesday - 23 December 2026
  { code: 'JUN-STG-01', id: 'PRG-JUN-STG-01', name: 'Tarteel', ageCategory: 'Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '06:50 AM', startTime: '07:00 AM', endTime: '07:50 AM' },
  { code: 'JUN-STG-03', id: 'PRG-JUN-STG-03', name: 'Elocution English', ageCategory: 'Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '07:40 AM', startTime: '07:50 AM', endTime: '08:50 AM' },
  { code: 'SEN-STG-04', id: 'PRG-SEN-STG-04', name: 'Elocution Arabic', ageCategory: 'Senior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '08:40 AM', startTime: '08:50 AM', endTime: '09:40 AM' },
  { code: 'GEN-05', id: 'PRG-GEN-05', name: 'Qaseeda Parayanam', ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Group', date: 'Dec 23, 2026', reportingTime: '09:35 AM', startTime: '09:45 AM', endTime: '10:40 AM' },
  { code: 'JUN-STG-02', id: 'PRG-JUN-STG-02', name: 'Elocution Malayalam', ageCategory: 'Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '10:30 AM', startTime: '10:40 AM', endTime: '11:30 AM' },
  { code: 'SUB-STG-09', id: 'PRG-SUB-STG-09', name: 'Mappila Pattu', ageCategory: 'Sub Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '11:20 AM', startTime: '11:30 AM', endTime: '12:30 PM' },
  { code: 'GEN-08', id: 'PRG-GEN-08', name: "Musha'ara", ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Group', date: 'Dec 23, 2026', reportingTime: '12:50 PM', startTime: '01:00 PM', endTime: '02:00 PM' },
  { code: 'JUN-STG-08', id: 'PRG-JUN-STG-08', name: 'Mappila Pattu', ageCategory: 'Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '01:50 PM', startTime: '02:00 PM', endTime: '02:50 PM' },
  { code: 'GEN-11', id: 'PRG-GEN-11', name: 'Ideal Speech', ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '02:40 PM', startTime: '02:50 PM', endTime: '03:30 PM' },
  { code: 'JUN-STG-06', id: 'PRG-JUN-STG-06', name: 'Quiz', ageCategory: 'Junior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '04:20 PM', startTime: '04:30 PM', endTime: '06:00 PM' },
  { code: 'SEN-STG-08', id: 'PRG-SEN-STG-08', name: 'Quiz', ageCategory: 'Senior', competitionCategory: 'STUDENTS', participationType: 'Individual', date: 'Dec 23, 2026', reportingTime: '04:20 PM', startTime: '04:30 PM', endTime: '06:00 PM' },
  { code: 'GEN-06', id: 'PRG-GEN-06', name: 'Qawwali', ageCategory: 'General', competitionCategory: 'GENERAL', participationType: 'Group', date: 'Dec 23, 2026', reportingTime: '06:40 PM', startTime: '06:50 PM', endTime: '07:50 PM' }
];

export async function syncOfficialStage1ScheduleToFirebase(actorName = 'Admin / Convener') {
  const data = festivalStore.loadData();
  const existing = Array.isArray(data.onStageSchedules) ? [...data.onStageSchedules] : [];
  const stages = Array.isArray(data.stages) ? data.stages : [];
  const stage1 =
    stages.find((s) => s.id === 'STG-01' || String(s.name || '').toLowerCase().includes('giza')) ||
    { id: 'STG-01', name: 'Giza', code: 'STG-01' };

  const controllers = Array.isArray(data.stageControllers) ? data.stageControllers : [];
  const ctrl1 =
    controllers.find((c) => c.stageId === stage1.id || c.id === 'SC-01') ||
    { id: 'SC-01', name: 'basim', username: 'basim@stagecontroller' };

  const nowIso = new Date().toISOString();
  let addedCount = 0;
  let updatedCount = 0;

  STAGE_1_OFFICIAL_ITEMS.forEach((item, idx) => {
    const recId = `ONSCH-${item.code}`;
    const existingIdx = existing.findIndex(
      (x) =>
        x &&
        (x.id === recId ||
          x.programmeCode === item.code ||
          x.programmeId === item.id)
    );

    const record = {
      id: recId,
      programmeId: item.id,
      assignmentId: item.id,
      programmeCode: item.code,
      programmeName: item.name,
      ageCategory: item.ageCategory,
      competitionCategory: item.competitionCategory,
      participationType: item.participationType,
      competitionType: 'ON STAGE',
      stageId: stage1.id,
      stageCode: stage1.code || 'STG-01',
      stageNumber: '01',
      stageName: stage1.name || 'Giza',
      venue: stage1.name || 'Giza',
      controllerId: ctrl1.id,
      controllerName: ctrl1.name || 'basim',
      controllerUsername: ctrl1.username || 'basim@stagecontroller',
      date: item.date,
      reportingTime: item.reportingTime,
      startTime: item.startTime,
      startingTime: item.startTime,
      endTime: item.endTime,
      endingTime: item.endTime,
      timeRange: `${item.startTime} – ${item.endTime}`,
      timeDisplay: `${item.reportingTime} | ${item.startTime} – ${item.endTime}`,
      specialInstructions: '',
      status: 'Scheduled',
      serialNumber: idx + 1,
      syncedToFirebase: true,
      createdBy: actorName,
      updatedBy: actorName,
      createdAt: existingIdx >= 0 ? (existing[existingIdx].createdAt || nowIso) : nowIso,
      updatedAt: nowIso
    };

    if (existingIdx >= 0) {
      existing[existingIdx] = { ...existing[existingIdx], ...record };
      updatedCount += 1;
    } else {
      existing.push(record);
      addedCount += 1;
    }
  });

  // Persist into store + sync to Firebase system_config/stages_offstage_registry
  festivalStore.data.onStageSchedules = existing;
  festivalStore.saveData();

  if (typeof festivalStore._syncStagesAndOffStageRegistryConfigToCloud === 'function') {
    await festivalStore._syncStagesAndOffStageRegistryConfigToCloud();
  }

  return {
    success: true,
    totalItems: STAGE_1_OFFICIAL_ITEMS.length,
    addedCount,
    updatedCount
  };
}
