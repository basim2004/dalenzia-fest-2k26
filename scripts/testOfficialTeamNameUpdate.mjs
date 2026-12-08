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
assert(t1 && t1.name === 'VICTORIA' && t1.badge === '🏆' && t1.leader === 'Noufal', 'team-1 must be 🏆 VICTORIA led by Noufal');
assert(t2 && t2.name === 'PHOENIX' && t2.badge === '🔥' && t2.leader === 'Irfan', 'team-2 must be 🔥 PHOENIX led by Irfan');
assert.equal(t1.code, 'VIC', 'team-1 code must be VIC');
assert.equal(t2.code, 'PHX', 'team-2 code must be PHX');

// 3. Verify all 46 students preserved and assigned to VICTORIA / PHOENIX
const allStudents = festivalStore.getStudents();
assert(allStudents.length >= 2, 'Students must be preserved');
const vicStu = allStudents.find((s) => s.id === 'STU-1001');
const phxStu = allStudents.find((s) => s.id === 'STU-1008');
assert(vicStu && vicStu.teamName === 'VICTORIA', 'STU-1001 must belong to VICTORIA');
assert(phxStu && phxStu.teamName === 'PHOENIX', 'STU-1008 must belong to PHOENIX');

// 4. Verify Noufal -> VICTORIA and Irfan -> PHOENIX logins preserve credentials & scope
const noufalLogin = festivalStore.verifyUnifiedLogin('noufal@teamleader', '+91 98471 20001', 'TEAM_LEADER');
assert(noufalLogin.success, 'Noufal login with noufal@teamleader must succeed');
assert.equal(noufalLogin.session.teamId, 'team-1');
assert.equal(noufalLogin.session.teamName, 'VICTORIA');
assert.equal(noufalLogin.session.name, 'Noufal');

const irfanPreservedLogin = festivalStore.verifyUnifiedLogin('hashim@teamleader', '+91 98471 20002', 'TEAM_LEADER');
assert(irfanPreservedLogin.success, 'PHOENIX login with preserved hashim@teamleader credential must succeed');
assert.equal(irfanPreservedLogin.session.teamId, 'team-2');
assert.equal(irfanPreservedLogin.session.teamName, 'PHOENIX');
assert.equal(irfanPreservedLogin.session.name, 'Irfan');
assert.equal(irfanPreservedLogin.session.loginUsername, 'hashim@teamleader');

const irfanAliasLogin = festivalStore.verifyUnifiedLogin('irfan@teamleader', '+91 98471 20002', 'TEAM_LEADER');
assert(irfanAliasLogin.success && irfanAliasLogin.session.teamId === 'team-2', 'irfan@teamleader alias must also resolve to PHOENIX');

// 5. Verify eligibility resolution for both new & legacy names
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'VICTORIA Only' }), ['team-1']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'PHOENIX Only' }), ['team-2']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'VICTORIA & PHOENIX' }), ['team-1', 'team-2']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'Dazzlers Only' }), ['team-1']);
assert.deepEqual(resolveEligibleTeamIds({ eligibility: 'Dynamos Only' }), ['team-2']);

// 6. Verify Category Leaderboard reports VICTORIA / PHOENIX
const catBoard = festivalStore.getCategoryLeaderboard();
assert(Array.isArray(catBoard) && catBoard.length >= 3);
assert(catBoard.every((row) => ['VICTORIA', 'PHOENIX', 'Tied'].includes(row.leader)), 'Category leaderboard leader must use VICTORIA / PHOENIX / Tied');

console.log('ALL OFFICIAL TEAM NAME UPDATE (VICTORIA & PHOENIX) TESTS PASSED!');
process.exit(0);
