import assert from 'node:assert/strict';

globalThis.__DALENZIA_ISOLATED_TEST__ = true;

async function main() {
  const { festivalStore } = await import('../src/admin/data/festivalStore.js');

  const adminActor = { role: 'MAIN_ADMIN', id: 'ADMIN-1', name: 'Main Admin' };

  // Seed two genuine stages & controllers in isolated test memory
  festivalStore.data.programmeStages = [
    { id: 'STG-01', code: 'STG-01', stageNumber: '01', name: 'FAJR', venue: 'FAJR', status: 'Active', assignedControllerId: 'SC-01' },
    { id: 'STG-02', code: 'STG-02', stageNumber: '02', name: 'UFUQ', venue: 'UFUQ', status: 'Active', assignedControllerId: 'SC-02' }
  ];
  festivalStore.data.stageControllers = [
    { id: 'SC-01', name: 'Basim', username: 'stage01', loginUsername: 'stage01@stagecontroller', stageId: 'STG-01', status: 'Active' },
    { id: 'SC-02', name: 'Aslam', username: 'stage02', loginUsername: 'stage02@stagecontroller', stageId: 'STG-02', status: 'Active' }
  ];
  const ctrl1 = { role: 'STAGE_CONTROLLER', stageId: 'STG-01', id: 'SC-01', name: 'Basim' };
  const ctrl2 = { role: 'STAGE_CONTROLLER', stageId: 'STG-02', id: 'SC-02', name: 'Aslam' };

  const offComp = (festivalStore.data.programmeAssignments || []).find(
    (c) => String(c.classification || '').toLowerCase() === 'off stage'
  );
  assert.ok(offComp, 'Off Stage competition must exist');

  // 1. Admin schedules Off Stage programme on STG-01
  const created = festivalStore.upsertOffStageSchedule(
    {
      programmeId: offComp.id,
      stageId: 'STG-01',
      controllerId: 'SC-01',
      date: '2026-12-19',
      reportingTime: '09:00 AM',
      startingTime: '09:30 AM',
      endingTime: '11:00 AM'
    },
    adminActor
  );
  assert.equal(created.success, true);
  assert.equal(created.schedule.stageId, 'STG-01');

  // 2. Controller 1 sees it; Controller 2 does NOT
  const c1List1 = festivalStore.getOffStageSchedules({ stageId: 'STG-01' }, ctrl1);
  const c2List1 = festivalStore.getOffStageSchedules({ stageId: 'STG-02' }, ctrl2);
  assert.ok(c1List1.some((s) => s.id === created.schedule.id), 'STG-01 controller must see assigned schedule');
  assert.ok(!c2List1.some((s) => s.id === created.schedule.id), 'STG-02 controller must NOT see STG-01 schedule');

  // 3. Admin updates date & time -> Controller 1 sees updated date & time
  const updated = festivalStore.upsertOffStageSchedule(
    {
      id: created.schedule.id,
      programmeId: offComp.id,
      stageId: 'STG-01',
      controllerId: 'SC-01',
      date: '2026-12-20',
      reportingTime: '10:00 AM',
      startingTime: '10:30 AM',
      endingTime: '12:00 PM'
    },
    adminActor
  );
  assert.ok(String(updated.schedule.date).includes('20'));
  assert.equal(updated.schedule.startingTime, '10:30 AM');
  const c1AfterEdit = festivalStore.getOffStageSchedules({ stageId: 'STG-01' }, ctrl1).find((s) => s.id === created.schedule.id);
  assert.ok(String(c1AfterEdit.date).includes('20'));
  assert.equal(c1AfterEdit.reportingTime, '10:00 AM');

  // 4. Admin reassigns programme from STG-01 to STG-02 -> moves cleanly to STG-02
  const reassigned = festivalStore.upsertOffStageSchedule(
    {
      id: created.schedule.id,
      programmeId: offComp.id,
      stageId: 'STG-02',
      controllerId: 'SC-02',
      date: '2026-12-20',
      reportingTime: '10:00 AM',
      startingTime: '10:30 AM',
      endingTime: '12:00 PM'
    },
    adminActor
  );
  assert.equal(reassigned.schedule.stageId, 'STG-02');
  assert.equal(reassigned.schedule.controllerId, 'SC-02');

  // 5. Simulate authoritative cloud snapshot for STG-01 (now empty) & STG-02 (contains reassigned schedule)
  festivalStore._mergeCloudOffStageSchedules([], 'STAGE_CONTROLLER', 'STG-01', { authoritative: true });
  festivalStore._mergeCloudOffStageSchedules([reassigned.schedule], 'STAGE_CONTROLLER', 'STG-02', { authoritative: true });

  const c1Final = festivalStore.getOffStageSchedules({ stageId: 'STG-01' }, ctrl1);
  const c2Final = festivalStore.getOffStageSchedules({ stageId: 'STG-02' }, ctrl2);
  assert.ok(!c1Final.some((s) => s.id === created.schedule.id), 'STG-01 must NOT retain reassigned schedule');
  assert.ok(c2Final.some((s) => s.id === created.schedule.id), 'STG-02 must now display reassigned schedule');

  console.log('ALL STAGE MANAGEMENT TO STAGE CONTROLLER SYNC TESTS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
