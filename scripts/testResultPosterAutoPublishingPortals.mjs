import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

// 1. Verify all 8 templates + Metropolis & Montserrat fonts exist in public/assets/result-posters/
for (let i = 1; i <= 8; i += 1) {
  assert.ok(fs.existsSync(path.join(root, `public/assets/result-posters/r${i}_bg.png`)), `r${i}_bg.png must exist`);
  assert.ok(fs.existsSync(path.join(root, `public/assets/result-posters/r${i}_preview.png`)), `r${i}_preview.png must exist`);
}
for (const font of ['Metropolis-Bold.otf', 'Metropolis-SemiBold.otf', 'Montserrat-Bold.ttf', 'Montserrat-Regular.ttf']) {
  assert.ok(fs.existsSync(path.join(root, `public/assets/result-posters/fonts/${font}`)), `Font ${font} must exist`);
}

// 2. Verify portal & QR integration source wiring
const tlPortalSrc = fs.readFileSync(path.join(root, 'src/teamleader/TeamLeaderPortal.jsx'), 'utf8');
assert.ok(tlPortalSrc.includes('<TeamLeaderPosters teamId={teamId} leaderSession={leaderSession} />'), 'TeamLeaderPortal must pass teamId & leaderSession');

const tlPostersSrc = fs.readFileSync(path.join(root, 'src/teamleader/components/TeamLeaderPosters.jsx'), 'utf8');
assert.ok(tlPostersSrc.includes('getTeamPublishedResultPosters('), 'TeamLeaderPosters must use team-scoped published poster query');
assert.ok(tlPostersSrc.includes('OfficialResultPosterGrid'), 'TeamLeaderPosters must render real OfficialResultPosterGrid');

const stuPortalSrc = fs.readFileSync(path.join(root, 'src/student/StudentPortal.jsx'), 'utf8');
assert.ok(stuPortalSrc.includes('<StudentPosters studentSession={studentSession} />'), 'StudentPortal must pass studentSession');

const stuPostersSrc = fs.readFileSync(path.join(root, 'src/student/components/StudentPosters.jsx'), 'utf8');
assert.ok(stuPostersSrc.includes('getStudentPublishedResultPosters('), 'StudentPosters must use student-scoped published poster query');
assert.ok(stuPostersSrc.includes('OfficialResultPosterGrid'), 'StudentPosters must render real OfficialResultPosterGrid');

const qrSrc = fs.readFileSync(path.join(root, 'src/pages/ParticipantVerificationPage.jsx'), 'utf8');
assert.ok(qrSrc.includes('On-Stage Programmes'), 'QR page must separate On-Stage Programmes');
assert.ok(qrSrc.includes('Off-Stage Programmes'), 'QR page must separate Off-Stage Programmes');
assert.ok(qrSrc.includes('General Programmes'), 'QR page must separate General Programmes');
assert.ok(qrSrc.includes('My Result Posters'), 'QR page must have dedicated My Result Posters section');
assert.ok(qrSrc.includes('getStudentPublishedResultPosters('), 'QR page must fetch strictly student-scoped published posters');

const convLayoutSrc = fs.readFileSync(path.join(root, 'src/convener/components/ConvenerLayout.jsx'), 'utf8');
assert.ok(convLayoutSrc.includes("id: 'posters', name: 'Posters & Templates'"), 'ConvenerLayout must include Posters & Templates menu item');
const convPortalSrc = fs.readFileSync(path.join(root, 'src/convener/ConvenerPortal.jsx'), 'utf8');
assert.ok(convPortalSrc.includes("hash.includes('posters')"), 'ConvenerPortal must route #convener/posters');
assert.ok(convPortalSrc.includes('<PostersModule actorSession={convenerSession} portalRole="CONVENER" />'), 'ConvenerPortal must render unified PostersModule');

// 3. Verify live store auto-publishing metadata & strict role-based scoping
const { festivalStore } = await import('../src/admin/data/festivalStore.js');

const origComps = festivalStore.getCompetitions().length;
const res = festivalStore.createDemoTestProgramme79('Main Admin');
assert.equal(res.success, true);
assert.equal(res.poster.posterWidth, 1080);
assert.equal(res.poster.posterHeight, 1440);
assert.ok(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].includes(res.poster.templateId));

// Inject a strictly unpublished/draft poster and verify it NEVER leaks to Team Leader or Student queries
festivalStore.data.resultPosters.push({
  id: 'POS-DRAFT-TEST',
  competitionId: 'PRG-SUB-STG-01',
  competitionTitle: 'Draft Hidden Programme',
  isPublished: false,
  status: 'Draft',
  firstPrize: { studentId: res.poster.firstPrize.studentId, name: res.poster.firstPrize.name, teamName: 'HIKMORA' }
});

const winnerStudentId = res.poster.firstPrize.studentId;
const winnerTeam = res.poster.firstPrize.teamName;

const winnerPosters = festivalStore.getStudentPublishedResultPosters(winnerStudentId);
assert.ok(winnerPosters.some((p) => p.id === 'POS-DEMO-79'), 'Winner student must see their published poster');
assert.ok(!winnerPosters.some((p) => p.id === 'POS-DRAFT-TEST'), 'Draft/unpublished poster must never appear for students');

const unrelatedStudent = festivalStore.data.registeredStudents.find(
  (s) =>
    s.id !== res.poster.firstPrize?.studentId &&
    s.id !== res.poster.secondPrize?.studentId &&
    s.id !== res.poster.thirdPrize?.studentId
);
if (unrelatedStudent) {
  const otherPosters = festivalStore.getStudentPublishedResultPosters(unrelatedStudent);
  assert.ok(!otherPosters.some((p) => p.id === 'POS-DEMO-79'), 'Unrelated student must NOT see another student poster');
}

const teamPosters = festivalStore.getTeamPublishedResultPosters(winnerTeam);
assert.ok(teamPosters.some((p) => p.id === 'POS-DEMO-79'), 'Winning team leader must see their team poster');
assert.ok(!teamPosters.some((p) => p.id === 'POS-DRAFT-TEST'), 'Draft/unpublished poster must never appear for team leaders');

// Cleanup test artifacts
festivalStore.data.resultPosters = festivalStore.data.resultPosters.filter((p) => p.id !== 'POS-DRAFT-TEST');
festivalStore.deleteDemoTestProgramme79('Main Admin');
assert.equal(festivalStore.getCompetitions().length, origComps, 'All original competitions must remain intact');

console.log('ALL RESULT POSTER AUTO-PUBLISHING & PORTAL INTEGRATION TESTS PASSED!');
process.exit(0);
