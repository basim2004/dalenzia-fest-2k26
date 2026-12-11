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

const { festivalStore } = await import('../src/admin/data/festivalStore.js');

const adminActor = { role: 'MAIN_ADMIN', name: 'Main Admin', id: 'ADMIN-01' };

// Seed 2 genuine stages + 2 controllers
const stFajr = { id: 'STG-01', code: 'STG-01', stageNumber: '01', name: 'FAJR', status: 'Active', assignedControllerId: 'SC-01' };
const stUfuq = { id: 'STG-02', code: 'STG-02', stageNumber: '02', name: 'UFUQ', status: 'Active', assignedControllerId: 'SC-02' };
const ctrl1 = { id: 'SC-01', name: 'Controller One', username: 'stage01', loginUsername: 'stage01@stagecontroller', stageId: 'STG-01', stageName: 'FAJR', status: 'Active' };
const ctrl2 = { id: 'SC-02', name: 'Controller Two', username: 'stage02', loginUsername: 'stage02@stagecontroller', stageId: 'STG-02', stageName: 'UFUQ', status: 'Active' };
festivalStore.data.programmeStages = [stFajr, stUfuq];
festivalStore.data.stageControllers = [ctrl1, ctrl2];

// 1. Verify initial pending counts across all Off Stage (34) + On Stage
const initialPending = festivalStore.getPendingStageProgrammes();
assert.equal(initialPending.offStageTotal, 34, 'Should detect all 34 Off Stage programmes');
assert.equal(initialPending.offStagePendingCount, 34);
assert.ok(initialPending.onStageTotal >= 43, 'Should detect On Stage programmes');
assert.equal(initialPending.totalScheduled, 0);

// 2. Schedule 3 Off Stage items (including 1 General Off Stage item!)
const offComps = festivalStore.getEligibleOffStageCompetitions({ categoryFilter: 'ALL' });
const sampleOff = offComps.slice(0, 3);
sampleOff.forEach((comp, idx) => {
  festivalStore.upsertOffStageSchedule({
    programmeId: comp.competitionId,
    date: `2026-12-${18 + idx}`,
    reportingTime: '09:00 AM',
    startingTime: '09:30 AM',
    endingTime: '11:00 AM',
    stageId: stFajr.id,
    controllerId: ctrl1.id,
    serialNumber: String(idx + 1)
  }, adminActor);
});

// 3. Schedule 2 On Stage items
const onComps = festivalStore.getEligibleOnStageCompetitions({ categoryFilter: 'ALL' });
festivalStore.upsertOnStageSchedule({
  programmeId: onComps[0].competitionId,
  date: '2026-12-21',
  reportingTime: '10:00 AM',
  startingTime: '10:30 AM',
  endingTime: '12:00 PM',
  stageId: stUfuq.id,
  controllerId: ctrl2.id,
  serialNumber: '1'
}, adminActor);

festivalStore.upsertOnStageSchedule({
  programmeId: onComps[1].competitionId,
  date: '2026-12-21',
  reportingTime: '01:30 PM',
  startingTime: '02:00 PM',
  endingTime: '03:30 PM',
  stageId: stFajr.id,
  controllerId: ctrl1.id,
  serialNumber: '2'
}, adminActor);

// 4. Verify conflict detection catches On Stage vs Off Stage clash on same stage/date/time
assert.throws(() => {
  festivalStore.upsertOnStageSchedule({
    programmeId: onComps[2].competitionId,
    date: '2026-12-18',
    reportingTime: '09:15 AM',
    startingTime: '09:45 AM',
    endingTime: '10:45 AM',
    stageId: stFajr.id,
    controllerId: ctrl1.id,
    strictConflictCheck: true
  }, adminActor);
}, /Schedule Overlap Detected/i, 'Cross-stage overlap with Off Stage must trigger overlap warning when strictConflictCheck is true');

// 5. Verify updated Pending counts
const afterPending = festivalStore.getPendingStageProgrammes();
assert.equal(afterPending.offStageScheduledCount, 3);
assert.equal(afterPending.offStagePendingCount, 31);
assert.equal(afterPending.onStageScheduledCount, 2);
assert.equal(afterPending.totalScheduled, 5);
assert.equal(afterPending.totalPending, afterPending.totalProgrammes - 5);

// 6. Verify Judge Management scheduled-only filtering predicate matches strictly 5 scheduled items
const allComps = festivalStore.getCompetitions();
const scheduledForJudge = allComps.filter(c => festivalStore.isCompetitionScheduledForJudging(c));
assert.equal(scheduledForJudge.length, 5, 'Judge Management Scheduled Only filter should list strictly the 5 scheduled items');

// 7. Verify deleteOnStageSchedule decrements scheduled count cleanly and restores pending
const onSchedules = festivalStore.getOnStageSchedules({}, adminActor);
assert.equal(onSchedules.length, 2);
festivalStore.deleteOnStageSchedule(onSchedules[0].id, adminActor);
const afterDelete = festivalStore.getPendingStageProgrammes();
assert.equal(afterDelete.onStageScheduledCount, 1);
assert.equal(allComps.filter(c => festivalStore.isCompetitionScheduledForJudging(c)).length, 4);

console.log('ALL PENDING STAGE & JUDGE SCHEDULED ROUTE TESTS PASSED CLEANLY.');
process.exit(0);
