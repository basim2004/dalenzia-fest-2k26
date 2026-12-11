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
  atob: globalThis.atob,
  btoa: globalThis.btoa,
  dispatchEvent: () => {},
  addEventListener: () => {}
};

// Seed dirty pre-cleanup localStorage containing SC-03/04/05 and placeholder stages + genuine FAJR/UFUQ + schedules
const dirtySeed = {
  teams: [
    { id: 'team-1', name: 'NAJMOVA', code: 'NJM', color: '#E6A916', leader: 'NOUFAL', points: 10 },
    { id: 'team-2', name: 'HIKMORA', code: 'HKM', color: '#A91F35', leader: 'IRFAN', points: 15 }
  ],
  stageControllers: [
    { id: 'SC-01', stageId: 'STG-01', stageNumber: '01', stageName: 'FAJR (فجر)', name: 'Usthad Salman Farisi', username: 'stage01', loginUsername: 'stage01@stagecontroller', phone: '+91 98470 50001', password: '+91 98470 50001', role: 'STAGE_CONTROLLER', status: 'Active' },
    { id: 'SC-02', stageId: 'STG-02', stageNumber: '02', stageName: 'UFUQ (أفق)', name: 'Prof. Zakariyya Hudawi', username: 'stage02', loginUsername: 'stage02@stagecontroller', phone: '+91 98470 50002', password: '+91 98470 50002', role: 'STAGE_CONTROLLER', status: 'Active' },
    { id: 'SC-03', stageId: 'STG-03', stageNumber: '03', stageName: 'Ibn Khaldun Academic Hall (Stage 03)', name: 'Usthad Zainul Abid', username: 'stage03', loginUsername: 'stage03@stagecontroller', phone: '+91 98470 50003', password: '+91 98470 50003', role: 'STAGE_CONTROLLER', status: 'Active' },
    { id: 'SC-04', stageId: 'STG-04', stageNumber: '04', stageName: 'Media Studio Preview Room', name: 'Sayyid Munir Thangal', username: 'stage04', loginUsername: 'stage04@stagecontroller', phone: '+91 98470 50004', password: '+91 98470 50004', role: 'STAGE_CONTROLLER', status: 'Active' },
    { id: 'SC-05', stageId: 'STG-05', stageNumber: '05', stageName: 'Open Amphitheatre', name: 'Usthad Basheer Hudawi', username: 'stage05', loginUsername: 'stage05@stagecontroller', phone: '+91 98470 50005', password: '+91 98470 50005', role: 'STAGE_CONTROLLER', status: 'Active' }
  ],
  programmeStages: [
    { id: 'STG-01', code: 'STG-01', stageNumber: '01', name: 'FAJR', arabicName: 'فجر', venue: 'FAJR', status: 'Active', assignedControllerId: 'SC-01' },
    { id: 'STG-02', code: 'STG-02', stageNumber: '02', name: 'UFUQ', arabicName: 'أفق', venue: 'UFUQ', status: 'Active', assignedControllerId: 'SC-02' },
    { id: 'STG-03', code: 'STG-03', stageNumber: '03', name: 'Ibn Khaldun Academic Hall (Stage 03)', venue: 'Ibn Khaldun Academic Hall', status: 'Active', assignedControllerId: 'SC-03' },
    { id: 'STG-04', code: 'STG-04', stageNumber: '04', name: 'Media Studio Preview Room', venue: 'Media Studio Preview Room', status: 'Active', assignedControllerId: 'SC-04' },
    { id: 'STG-05', code: 'STG-05', stageNumber: '05', name: 'Open Amphitheatre', venue: 'Open Amphitheatre', status: 'Active', assignedControllerId: 'SC-05' },
    { id: 'STG-06', code: 'STG-06', stageNumber: '06', name: 'Cordova Grand Stage (Stage 01)', venue: 'Cordova Grand Stage (Stage 01)', status: 'Active' },
    { id: 'STG-07', code: 'STG-07', stageNumber: '07', name: 'Al-Farabi Heritage Hall (Stage 02)', venue: 'Al-Farabi Heritage Hall (Stage 02)', status: 'Active' }
  ],
  competitions: [
    { id: 'PRG-SUB-STG-01', code: 'SUB-STG-01', name: 'Tarteel', stageId: 'STG-01', venue: 'FAJR', stage: 'FAJR' },
    { id: 'PRG-SUB-STG-02', code: 'SUB-STG-02', name: 'Elocution Malayalam', stageId: 'STG-03', venue: 'Ibn Khaldun Academic Hall (Stage 03)', stage: 'Ibn Khaldun Academic Hall (Stage 03)' }
  ],
  programmeAssignments: [
    { id: 'PRG-SUB-STG-01', code: 'SUB-STG-01', title: 'Tarteel', name: 'Tarteel', category: 'Sub Junior', classification: 'Stage', type: 'Individual', stageId: 'STG-01', venue: 'FAJR', stage: 'FAJR', date: '2026-12-21', scheduleManuallyConfigured: true, participants: [] },
    { id: 'PRG-SUB-STG-02', code: 'SUB-STG-02', title: 'Elocution Malayalam', name: 'Elocution Malayalam', category: 'Sub Junior', classification: 'Stage', type: 'Individual', stageId: 'STG-03', venue: 'Ibn Khaldun Academic Hall (Stage 03)', stage: 'Ibn Khaldun Academic Hall (Stage 03)', date: '2026-12-21', scheduleManuallyConfigured: true, participants: [] }
  ],
  offStageSchedules: [
    { id: 'SCH-1', competitionId: 'PRG-SUB-STG-01', stageId: 'STG-01', controllerId: 'SC-01', controllerName: 'Usthad Salman Farisi' }
  ]
};
globalThis.localStorage.setItem('dalenzia_fest_2k26_master_store_clean_v8', JSON.stringify(dirtySeed));

const { festivalStore, INITIAL_STAGE_CONTROLLERS } = await import('../src/admin/data/festivalStore.js');
const { unifiedLogin, fetchLiveSystemAccountRegister } = await import('../src/services/unifiedAuthService.js');

// 1. Default & migrated Stage Controllers must exclude SC-03, SC-04, SC-05
assert.equal(INITIAL_STAGE_CONTROLLERS.length, 2, 'INITIAL_STAGE_CONTROLLERS must contain only genuine SC-01 and SC-02');
const controllers = festivalStore.getStageControllers();
assert.equal(controllers.length, 2, 'Demo SC-03/04/05 must be stripped from active Stage Controllers');
assert(!controllers.some((c) => ['SC-03', 'SC-04', 'SC-05'].includes(c.id)), 'SC-03/04/05 IDs must be absent');
assert(!controllers.some((c) => /zainul abid|munir thangal|basheer hudawi/i.test(c.name)), 'Demo controller names must be absent');
assert.equal(controllers[0].name, 'Usthad Salman Farisi');
assert.equal(controllers[1].name, 'Prof. Zakariyya Hudawi');

// 2. Placeholder stage names removed, legacy FAJR & UFUQ auto-migrated to Giza & Saqqara + existing competitions/schedules preserved
const stages = festivalStore.getProgrammeStages();
assert.equal(stages.length, 2, 'Only Giza and Saqqara genuine stages should remain');
assert(stages.some((s) => s.name === 'Giza' && s.assignedControllerId === 'SC-01'));
assert(stages.some((s) => s.name === 'Saqqara' && s.assignedControllerId === 'SC-02'));
assert(!stages.some((s) => /cordova|al-farabi|ibn khaldun|media studio|open amphitheatre/i.test(`${s.name} ${s.venue}`)));

// Competitions & schedules preserved while orphaned demo stage/venue references cleared
const comps = festivalStore.getCompetitions();
const tarteel = comps.find((c) => c.id === 'PRG-SUB-STG-01');
const elocution = comps.find((c) => c.id === 'PRG-SUB-STG-02');
assert(tarteel && tarteel.venue === 'Giza', 'Genuine Giza competition preserved and migrated cleanly');
assert(elocution && !elocution.venue, 'Competition master preserved while demo venue cleared');

// 3. Deleted demo controllers cannot log in; genuine controllers still log in cleanly
for (const demoLogin of ['stage03@stagecontroller', 'stage04@stagecontroller', 'stage05@stagecontroller']) {
  const res = await unifiedLogin(demoLogin, 'stage2k26', 'STAGE_CONTROLLER');
  assert.equal(res.success, false, `Demo login ${demoLogin} must be rejected`);
}
const ok1 = festivalStore.verifyUnifiedLogin('stage01@stagecontroller', '+91 98470 50001', 'STAGE_CONTROLLER');
const ok2 = festivalStore.verifyUnifiedLogin('stage02@stagecontroller', '+91 98470 50002', 'STAGE_CONTROLLER');
assert.equal(ok1.success, true, 'Genuine SC-01 stage01 login must succeed');
assert.equal(ok2.success, true, 'Genuine SC-02 stage02 login must succeed');

// 4. Live System Account Register skips stale demo staff_roles records if present
globalThis.__DALENZIA_MOCK_AUTH_ADAPTER__ = {
  collection: () => ({ id: 'staff_roles' }),
  getDocs: async () => ({
    forEach: (cb) => [
      { id: 'demo-uid-3', data: () => ({ role: 'stage_controller', name: 'Usthad Zainul Abid', loginUsername: 'stage03@stagecontroller', email: 'controller3@dalenziafest.in' }) }
    ].forEach(cb)
  })
};
const register = await fetchLiveSystemAccountRegister({ actorRole: 'MAIN_ADMIN' });
assert.equal(register.sections.STAGE_CONTROLLER.length, 2, 'Account register must list only the 2 genuine controllers');

// 5. Creating & removing a custom controller works without colliding with SC-03/04/05
const added = festivalStore.upsertStageControllerAccount({ name: 'Test Temporary Controller', username: 'tempstage' }, { role: 'MAIN_ADMIN', name: 'Main Admin' });
assert(added.success && /^SC-0[6-9]|SC-\d{2}$/.test(added.controller.id) && !['SC-03', 'SC-04', 'SC-05'].includes(added.controller.id));
const removed = festivalStore.deleteStageControllerAccount(added.controller.id, { role: 'MAIN_ADMIN', name: 'Main Admin' });
assert.equal(removed.success, true);
assert.equal(festivalStore.getStageControllers().length, 2);

console.log('ALL DEMO STAGE CONTROLLER & PLACEHOLDER STAGE CLEANUP TESTS PASSED!');
process.exit(0);
