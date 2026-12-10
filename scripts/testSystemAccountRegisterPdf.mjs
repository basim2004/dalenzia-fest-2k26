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
  atob: globalThis.atob,
  btoa: globalThis.btoa,
  dispatchEvent: () => {},
  addEventListener: () => {}
};

// Mock staff_roles Firestore adapter so reconciliation + "Other Registered System Users" is tested deterministically
const mockStaffDocs = [
  {
    id: 'uid-admin-1',
    data: () => ({
      role: 'main_admin',
      name: 'Basim',
      email: 'basim.admin@dalenzia.internal',
      loginUsername: 'basim@admin',
      accountId: 'ADM-01',
      status: 'Active',
      passwordChanged: true
    })
  },
  {
    id: 'uid-volunteer-1',
    data: () => ({
      role: 'volunteer',
      name: 'Stage Desk Volunteer',
      email: 'vol01.volunteer@dalenzia.internal',
      loginUsername: 'vol01@volunteer',
      accountId: 'VOL-01',
      status: 'Active',
      passwordChanged: false
    })
  }
];

globalThis.__DALENZIA_MOCK_AUTH_ADAPTER__ = {
  collection: () => ({ id: 'staff_roles' }),
  getDocs: async () => ({
    forEach: (cb) => mockStaffDocs.forEach(cb)
  })
};

const { festivalStore } = await import('../src/admin/data/festivalStore.js');
const { fetchLiveSystemAccountRegister } = await import('../src/services/unifiedAuthService.js');
const { generateSystemAccountRegisterPdf } = await import('../src/services/dalenziaPdfReportService.js');

// 1. Access control check: non-Main Admin must be rejected
await assert.rejects(
  () => fetchLiveSystemAccountRegister({ actorRole: 'CONVENER' }),
  /Access Denied/
);
await assert.rejects(
  () => generateSystemAccountRegisterPdf({ registerData: { sections: {} }, actorRole: 'JUDGE', download: false }),
  /Access Denied/
);

// 2. Fetch live reconciled register as MAIN_ADMIN
const reg = await fetchLiveSystemAccountRegister({ actorRole: 'MAIN_ADMIN' });
assert(reg.sections.MAIN_ADMIN.length >= 1, 'Main Admin accounts must be included');
assert(reg.sections.CONVENER.length >= 1, 'Convener accounts must be included');
assert.equal(reg.sections.TEAM_LEADER.length, 2, 'Both Team Leader accounts must be included');
assert(reg.sections.STAGE_CONTROLLER.length >= 1, 'Stage Controller accounts must be included');
assert(reg.sections.JUDGE.length >= 1, 'Judge accounts must be included');
assert.equal(reg.sections.STUDENT.length, 46, 'All 46 Student accounts must be included');
assert.equal(reg.totals.studentNajmova, 23, 'NAJMOVA must have 23 students');
assert.equal(reg.totals.studentHikmora, 23, 'HIKMORA must have 23 students');
assert(reg.sections.OTHER.some((u) => u.userId === 'VOL-01'), 'Other Registered System Users must include unmatched volunteer');

// 3. Verify Team Leader assignments (NOUFAL -> NAJMOVA, IRFAN -> HIKMORA)
const vicLeader = reg.sections.TEAM_LEADER.find((t) => t.teamId === 'team-1');
const phxLeader = reg.sections.TEAM_LEADER.find((t) => t.teamId === 'team-2');
assert(vicLeader && String(vicLeader.fullName).toUpperCase() === 'NOUFAL' && vicLeader.assignedTeam === 'NAJMOVA');
assert(phxLeader && String(phxLeader.fullName).toUpperCase() === 'IRFAN' && phxLeader.assignedTeam === 'HIKMORA');

// 4. Verify zero passwords / hashes / tokens in register JSON
const regJson = JSON.stringify(reg);
assert(!regJson.includes('6282925271'), 'Admin phone/initial password must NEVER appear in register');
assert(!regJson.includes('98471 20001'), 'Team Leader phone/initial password must NEVER appear in register');
assert(!regJson.includes('jwt_'), 'Auth tokens must NEVER appear in register');

// 5. Generate Complete PDF & all 7 scoped PDFs and inspect searchable vector text
const allPdf = await generateSystemAccountRegisterPdf({
  registerData: reg,
  categoryScope: 'ALL',
  actorRole: 'MAIN_ADMIN',
  download: false
});
assert(allPdf.pageCount >= 2, `Expected multi-page complete register PDF, got ${allPdf.pageCount}`);

const bytes = allPdf.doc.output('arraybuffer');
const pdfText = Buffer.from(bytes).toString('latin1');
assert(pdfText.includes('SYSTEM ACCOUNT REGISTER'), 'PDF must contain official title');
assert(pdfText.includes('CONFIDENTIAL'), 'PDF must contain confidential marking');
assert(pdfText.includes('NAJMOVA'), 'PDF must contain NAJMOVA student section');
assert(pdfText.includes('HIKMORA'), 'PDF must contain HIKMORA student section');
assert(pdfText.includes('Page 1 of '), 'PDF must contain Page X of Y footer');
assert(!pdfText.includes('6282925271'), 'PDF must NEVER contain any password');
assert(!pdfText.includes('98471 20001'), 'PDF must NEVER contain Team Leader password');

for (const scope of ['MAIN_ADMIN', 'CONVENER', 'TEAM_LEADER', 'STAGE_CONTROLLER', 'JUDGE', 'STUDENT', 'OTHER']) {
  const scoped = await generateSystemAccountRegisterPdf({
    registerData: reg,
    categoryScope: scope,
    actorRole: 'MAIN_ADMIN',
    download: false
  });
  assert(scoped.pageCount >= 1, `Scoped PDF ${scope} must generate at least 1 page`);
}

console.log(`ALL SYSTEM ACCOUNT REGISTER PDF TESTS PASSED! (Total Accounts: ${reg.totals.all}, Pages: ${allPdf.pageCount})`);
process.exit(0);
