import fs from 'node:fs';
import { festivalStore } from '../src/admin/data/festivalStore.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  const mockCloudAllocs = new Map();
  const mockCloudProgrammes = new Map();
  let lastFetchAllocsScope = null;
  let lastFetchStudentsScope = null;

  globalThis.__DALENZIA_ISOLATED_TEST__ = true;
  globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
    async syncCompetition(docId, data) {
      mockCloudProgrammes.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true };
    },
    async fetchCompetitions() {
      return Array.from(mockCloudProgrammes.values());
    },
    async fetchStudents(scope) {
      lastFetchStudentsScope = scope;
      const all = festivalStore.getRegisteredStudents();
      const filtered = scope?.role === 'TEAM_LEADER' && scope?.teamId
        ? all.filter(s => s.teamId === scope.teamId)
        : all;
      return { success: true, students: filtered };
    },
    async fetchAllocations(scope) {
      lastFetchAllocsScope = scope;
      const list = Array.from(mockCloudAllocs.values());
      const records = scope?.role === 'TEAM_LEADER' && scope?.teamId
        ? list.filter(a => a.teamId === scope.teamId)
        : list;
      return { success: true, records };
    },
    async saveAllocation(allocRecord) {
      mockCloudAllocs.set(allocRecord.id, JSON.parse(JSON.stringify(allocRecord)));
      return { success: true, id: allocRecord.id };
    },
    async deleteAllocation(allocId) {
      mockCloudAllocs.delete(allocId);
      return { success: true, id: allocId };
    }
  };

  festivalStore.data = festivalStore.loadData();

  // 1. Verify Competition Registration tab/route removed ONLY from Team Leader Portal (Admin/Convener preserved)
  const layoutSrc = fs.readFileSync(new URL('../src/teamleader/components/TeamLeaderLayout.jsx', import.meta.url), 'utf8');
  const portalSrc = fs.readFileSync(new URL('../src/teamleader/TeamLeaderPortal.jsx', import.meta.url), 'utf8');
  const dashSrc = fs.readFileSync(new URL('../src/teamleader/components/TeamLeaderDashboard.jsx', import.meta.url), 'utf8');
  const appSrc = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const adminSrc = fs.readFileSync(new URL('../src/admin/components/AdminLayout.jsx', import.meta.url), 'utf8');

  assert(!layoutSrc.includes("'competitions'") && !layoutSrc.includes('Competition Registration'), 'Competition Registration removed from Team Leader sidebar');
  assert(!portalSrc.includes('TeamLeaderCompetitions'), 'TeamLeaderCompetitions route removed from TeamLeaderPortal');
  assert(!dashSrc.includes("mod: 'competitions'") && !dashSrc.includes("onNavigateModule('competitions')"), 'Dead competitions links removed from TeamLeaderDashboard');
  assert(dashSrc.includes('/ 23'), 'TeamLeaderDashboard shows 23 official squad members');
  assert(adminSrc.includes('competitions'), 'Admin Competition Management untouched');
  assert(appSrc.includes("hash.startsWith('#teamleader/')"), 'App.jsx preserves #teamleader/... sub-routes across refresh');

  const dzSession = { role: 'TEAM_LEADER', teamId: 'team-1', name: 'Noufal', teamName: 'Dazzlers' };
  const dySession = { role: 'TEAM_LEADER', teamId: 'team-2', name: 'Hashim', teamName: 'Dynamos' };

  // 2. Test scoped Firebase fetches for Team Leaders
  await festivalStore.refreshStudentsFromFirebase({ role: 'TEAM_LEADER', teamId: 'team-1' });
  await festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'TEAM_LEADER', teamId: 'team-1' });
  assert(lastFetchStudentsScope?.role === 'TEAM_LEADER' && lastFetchStudentsScope?.teamId === 'team-1', 'Students refresh uses scoped TEAM_LEADER query');
  assert(lastFetchAllocsScope?.role === 'TEAM_LEADER' && lastFetchAllocsScope?.teamId === 'team-1', 'Allocations refresh uses scoped TEAM_LEADER query');

  // 3. Verify Team Data Security: Dazzlers Team Leader cannot register Dynamos student or mutate Dynamos team
  const dzTeam = festivalStore.getTeamById('team-1');
  const dyTeam = festivalStore.getTeamById('team-2');
  assert(dzTeam.students.length === 23 && dyTeam.students.length === 23, 'Both squads have exact 23 students');
  const dzSubJr = dzTeam.students.find(s => s.classCategory === 'Sub Junior');
  const dzJr = dzTeam.students.find(s => s.classCategory === 'Junior');
  const dzSr = dzTeam.students.find(s => s.classCategory === 'Senior');
  const dySubJr = dyTeam.students.find(s => s.classCategory === 'Sub Junior');
  assert(dzSubJr && dzJr && dzSr && dySubJr, 'Sample students exist across categories and squads');

  let crossTeamBlocked = false;
  try {
    await festivalStore.registerTeamStudentForProgramme({
      teamId: 'team-1',
      programmeId: 'PRG-SUB-STG-01',
      studentIds: [dySubJr.id]
    }, dzSession);
  } catch (err) {
    crossTeamBlocked = err.message.includes('Unauthorized') || err.message.includes('Permission Denied');
  }
  assert(crossTeamBlocked, 'Dazzlers Team Leader blocked from registering Dynamos student');

  let crossSessionBlocked = false;
  try {
    await festivalStore.registerTeamStudentForProgramme({
      teamId: 'team-2',
      programmeId: 'PRG-SUB-STG-01',
      studentIds: [dySubJr.id]
    }, dzSession);
  } catch (err) {
    crossSessionBlocked = err.message.includes('Unauthorized');
  }
  assert(crossSessionBlocked, 'Dazzlers session blocked from mutating Dynamos team');

  // 4. Test Programme Registration rules: Sub Junior strict vs General all categories, plus edit & cancel
  const subStgReg = await festivalStore.registerTeamStudentForProgramme({
    teamId: 'team-1',
    programmeId: 'PRG-SUB-STG-01',
    studentIds: [dzSubJr.id],
    notes: 'Round 1'
  }, dzSession);
  assert(subStgReg.success && subStgReg.registeredCount === 1, 'Dazzlers Sub Junior enrolled into Sub Junior Stage programme');

  let ageMismatchBlocked = false;
  try {
    await festivalStore.registerTeamStudentForProgramme({
      teamId: 'team-1',
      programmeId: 'PRG-SUB-STG-01',
      studentIds: [dzSr.id]
    }, dzSession);
  } catch (err) {
    ageMismatchBlocked = err.message.includes('Category mismatch') || err.message.includes('restricted');
  }
  assert(ageMismatchBlocked, 'Senior student blocked from Sub Junior programme');

  // General programme allows Sub Junior, Junior, Senior from Dazzlers in same edit
  const genReg1 = await festivalStore.registerTeamStudentForProgramme({
    teamId: 'team-1',
    programmeId: 'PRG-GEN-01',
    studentIds: [dzSubJr.id, dzJr.id]
  }, dzSession);
  assert(genReg1.success && genReg1.registeredCount === 2, 'General Off Stage allowed Sub Junior + Junior');

  // Re-submitting edit with existing [dzSubJr, dzJr] + adding dzSr must NOT fail with duplicate error
  const genRegEdit = await festivalStore.registerTeamStudentForProgramme({
    teamId: 'team-1',
    programmeId: 'PRG-GEN-01',
    studentIds: [dzSubJr.id, dzJr.id, dzSr.id]
  }, dzSession);
  assert(genRegEdit.success && genRegEdit.registeredCount === 1, 'Edit added Senior cleanly without crashing on already-enrolled delegates');

  // Verify persistence via simulated Firebase scoped reload
  festivalStore.data.studentProgrammeAllocations = [];
  festivalStore._rebuildProgrammeParticipantsFromAllocations(festivalStore.data);
  await festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'TEAM_LEADER', teamId: 'team-1' });
  const dzProgsAfterRefresh = festivalStore.getTeamProgrammesForRegistration('team-1');
  const gen01 = dzProgsAfterRefresh.find(p => p.id === 'PRG-GEN-01');
  assert(gen01 && gen01.isRegistered && gen01.registrationDetails.studentIds.length === 3, 'All 3 General delegates persisted across Firebase refresh');

  // Verify Cancel removes ONLY Dazzlers allocations for that programme
  const dyGen = await festivalStore.registerTeamStudentForProgramme({
    teamId: 'team-2',
    programmeId: 'PRG-GEN-01',
    studentIds: [dySubJr.id]
  }, dySession);
  assert(dyGen.success, 'Dynamos registered their own delegate cleanly');
  await festivalStore.cancelTeamProgrammeRegistration({ teamId: 'team-1', programmeId: 'PRG-GEN-01' }, dzSession);
  assert(mockCloudAllocs.has(`ALLOC-${dySubJr.id}-PRG-GEN-01`), 'Cancelling Dazzlers delegation preserved Dynamos allocation in Firebase');
  assert(!mockCloudAllocs.has(`ALLOC-${dzSubJr.id}-PRG-GEN-01`), 'Cancelling Dazzlers delegation deleted Dazzlers allocation from Firebase');

  // 5. Verify Dashboard stats, Results, Leaderboard, Schedule, Guests, Announcements, Gallery, Posters, Reports, Helpdesk getters work safely
  const stats = festivalStore.getTeamLeaderDashboardStats('team-1');
  assert(stats.teamName === 'Dazzlers' && stats.totalTeamMembers === 23, 'Dashboard stats valid for Dazzlers (23)');
  const sched = festivalStore.getTeamLeaderSchedule('team-1');
  assert(Array.isArray(sched.confirmedEvents) && sched.confirmedEvents.length >= 7, 'Master Schedule loaded confirmed events');
  const rep = festivalStore.getTeamReportsData('team-1');
  assert(rep.students.length === 23 && Array.isArray(rep.programmes) && Array.isArray(rep.results), 'Reports data valid and team-scoped');
  const lb = festivalStore.getTeams();
  assert(lb.length === 2, 'Leaderboard shows official 2 squads');
  assert(Array.isArray(festivalStore.getPublicGuests()), 'Guests getter safe');
  assert(Array.isArray(festivalStore.getTeamAnnouncements('team-1')), 'Announcements getter safe');
  assert(Array.isArray(festivalStore.getPublicGalleryAlbums()) && Array.isArray(festivalStore.getPublicGalleryMedia()), 'Gallery getters safe');
  assert(Array.isArray(festivalStore.getPosters()) && Array.isArray(festivalStore.getPublishedResultPosters()), 'Posters getters safe');

  const swSrc = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert(swSrc.includes("dalenzia-fest-v2k26-v5") && swSrc.includes("url.pathname === '/sw.js'"), 'Service worker bumped and excludes /sw.js and stale HTML');
  assert(appSrc.includes("hash.startsWith('#teamleader/') || path === '/teamleader'"), 'App.jsx handles Team Leader sub-routes safely without bouncing home');

  console.log('ALL TEAM LEADER PORTAL AUDIT & SECURITY TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
