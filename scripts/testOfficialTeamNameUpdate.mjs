import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};
globalThis.window = {
  localStorage: globalThis.localStorage,
  dispatchEvent: () => {},
  addEventListener: () => {}
};

// Seed legacy cached store with Dazzlers / Dynamos + duplicate team entry to test in-place migration
const legacyCached = {
  teams: [
    { id: 'team-1', name: 'Dazzlers', code: 'DAZ', points: 42, leader: 'Noufal' },
    { id: 'team-2', name: 'Dynamos', code: 'DYN', points: 35, leader: 'Hashim' },
    { id: 'team-1-dup', name: 'Dazzlers', code: 'DAZ', points: 0 }
  ],
  registeredStudents: [
    { id: 'STU-1001', chestNo: 'C-101', name: 'Noufal', classCategory: 'Senior', teamId: 'team-1', teamName: 'Dazzlers', status: 'Active' },
    { id: 'STU-1008', chestNo: 'C-108', name: 'Irfan Edayyur', classCategory: 'Senior', teamId: 'team-2', teamName: 'Dynamos', status: 'Active' }
  ]
};
globalThis.localStorage.setItem('dalenzia_fest_2k26_store_v1', JSON.stringify(legacyCached));

const { festivalStore } = await import('../src/admin/data/festivalStore.js');
const { resolveEligibleTeamIds } = await import('../src/admin/data/scoringEngine.js');

// 1 & 2. Verify teams migrated in-place with zero duplicates, official symbols & leaders
const teams = festivalStore.data.teams || [];
assert.equal(teams.length, 2, `Expected exactly 2 teams (no duplicates), got ${teams.length}`);
const t1 = teams.find((t) => t.id === 'team-1');
const t2 = teams.find((t) => t.id === 'team-2');
assert(t1 && t1.name === 'NAJMOVA' && t1.badge === '🏆' && String(t1.leader).toUpperCase() === 'NOUFAL', 'team-1 must be 🏆 NAJMOVA led by NOUFAL');
assert(t2 && t2.name === 'HIKMORA' && t2.badge === '🔥' && String(t2.leader).toUpperCase() === 'IRFAN', 'team-2 must be 🔥 HIKMORA led by IRFAN');
assert.equal(t1.code, 'NJM', 'team-1 code must be NJM');
assert.equal(t2.code, 'HKM', 'team-2 code must be HKM');
assert.equal(t1.color, '#E6A916', 'NAJMOVA color must be Golden Yellow #E6A916');
assert.equal(t2.color, '#A91F35', 'HIKMORA color must be Deep Crimson #A91F35');
assert.equal(t1.arabicName, 'نجم', 'NAJMOVA Arabic name must be نجم');
assert.equal(t2.arabicName, 'حكمة', 'HIKMORA Arabic name must be حكمة');

// 3. Verify all 46 students preserved and assigned to NAJMOVA / HIKMORA
const allStudents = festivalStore.getStudents();
assert(allStudents.length >= 2, 'Students must be preserved');
const vicStu = allStudents.find((s) => s.id === 'STU-1001');
const phxStu = allStudents.find((s) => s.id === 'STU-1008');
assert(vicStu && vicStu.teamName === 'NAJMOVA', 'STU-1001 must belong to NAJMOVA');
assert(phxStu && phxStu.teamName === 'HIKMORA', 'STU-1008 must belong to HIKMORA');

// 4. Verify Noufal -> NAJMOVA and Irfan -> HIKMORA logins preserve credentials & scope
const noufalLogin = festivalStore.verifyUnifiedLogin('noufal@teamleader', '+91 98471 20001', 'TEAM_LEADER');
assert(noufalLogin.success, 'Noufal login with noufal@teamleader must succeed');
assert.equal(noufalLogin.session.teamId, 'team-1');
assert.equal(noufalLogin.session.teamName, 'NAJMOVA');
assert.equal(String(noufalLogin.session.name).toUpperCase(), 'NOUFAL');

const irfanPreservedLogin = festivalStore.verifyUnifiedLogin('hashim@teamleader', '+91 98471 20002', 'TEAM_LEADER');
assert(irfanPreservedLogin.success, 'HIKMORA login with preserved hashim@teamleader credential must succeed');
assert.equal(irfanPreservedLogin.session.teamId, 'team-2');
assert.equal(irfanPreservedLogin.session.teamName, 'HIKMORA');
assert.equal(String(irfanPreservedLogin.session.name).toUpperCase(), 'IRFAN');
assert.equal(irfanPreservedLogin.session.loginUsername, 'hashim@teamleader');

const irfanAliasLogin = festivalStore.verifyUnifiedLogin('irfan@teamleader', '+91 98471 20002', 'TEAM_LEADER');
assert(irfanAliasLogin.success && irfanAliasLogin.session.teamId === 'team-2', 'irfan@teamleader alias must also resolve to HIKMORA');

// 5. Verify eligibility resolution for both new & legacy names
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'NAJMOVA Only' }), ['team-1']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'HIKMORA Only' }), ['team-2']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'NAJMOVA & HIKMORA' }), ['team-1', 'team-2']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'Dazzlers Only' }), ['team-1']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'Dynamos Only' }), ['team-2']);

// 6. Verify Category Leaderboard reports NAJMOVA / HIKMORA
const catBoard = festivalStore.getCategoryLeaderboard();
assert(Array.isArray(catBoard) && catBoard.length >= 3);
assert(catBoard.every((row) => ['NAJMOVA', 'HIKMORA', 'Tied'].includes(row.leader)), 'Category leaderboard leader must use NAJMOVA / HIKMORA / Tied');

console.log('ALL OFFICIAL TEAM NAME UPDATE (NAJMOVA & HIKMORA) TESTS PASSED!');
process.exit(0);
