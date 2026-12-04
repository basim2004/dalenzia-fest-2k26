import fs from 'node:fs';
import path from 'node:path';
import { festivalStore } from '../src/admin/data/festivalStore.js';
import {
  generateCompetitionParticipationPdf,
  generateTeamWiseParticipationPdf,
  generateCategoryWiseParticipationPdf,
  generateStudentWiseParticipationPdf,
  generateStudentSelfParticipationPdf
} from '../src/services/dalenziaPdfReportService.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

function inspectPdf(res, label, requiredTokens = [], forbiddenTokens = []) {
  assert(res && res.doc && res.pageCount >= 1, `${label}: invalid PDF result`);
  const arrayBuf = res.doc.output('arraybuffer');
  const buf = Buffer.from(arrayBuf);
  const raw = buf.toString('latin1');
  assert(raw.startsWith('%PDF-'), `${label}: missing %PDF- header`);
  assert(buf.byteLength > 2000, `${label}: PDF too small (${buf.byteLength} bytes)`);

  // jsPDF escapes parentheses as \( and \) in PDF text literals
  const rawLower = raw.replace(/\\\(/g, '(').replace(/\\\)/g, ')').toLowerCase();
  const baseRequired = ['DALENZIA FEST 2K26', 'Dalailussunna Dars, Ayiroor', 'DECEMBER 21-23, 2026', 'Page 1 of'];
  for (const token of [...baseRequired, ...requiredTokens]) {
    assert(rawLower.includes(token.toLowerCase()), `${label}: missing required vector text "${token}"`);
  }
  for (const bad of forbiddenTokens) {
    assert(!rawLower.includes(bad.toLowerCase()), `${label}: LEAKED forbidden token "${bad}"`);
  }
  console.log(`PASS [${label}] -> ${res.pageCount} page(s), ${buf.byteLength} bytes, ${res.filename}`);
}

async function run() {
  festivalStore.loadData();
  const competitions = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
  const students = festivalStore.getStudents();
  const teams = festivalStore.getTeams();
  const results = festivalStore.getPublishedResultsHistory() || [];

  // Ensure test coverage has real participants by using live store or deterministic fixture if offline store has 0 allocations
  const totalLive = competitions.reduce((s, c) => s + (c.participants?.length || 0), 0);
  const compsForTest = totalLive > 0
    ? competitions
    : competitions.map((c, idx) => {
        if (idx === 0) {
          return {
            ...c,
            participants: [
              { studentId: 'STU-1001', chestNo: 'C-101', name: 'Sample Dazzlers Scholar', teamId: 'team-1', teamName: 'Dazzlers', category: c.category },
              { studentId: 'STU-1007', chestNo: 'C-107', name: 'Hafiz Hussain', teamId: 'team-2', teamName: 'Dynamos', category: c.category }
            ]
          };
        }
        return c;
      });

  // 1. Convener Full
  const convFull = await generateCompetitionParticipationPdf({
    competitions: compsForTest,
    role: 'CONVENER',
    mode: 'full',
    download: false
  });
  inspectPdf(convFull, 'Convener Full Competition Participation Report', ['FESTIVAL CONVENER OFFICE', 'COMPETITION PARTICIPATION REPORT']);

  // 2. Convener Filtered
  const seniorComps = compsForTest.filter((c) => c.category === 'Senior');
  const convFiltered = await generateCompetitionParticipationPdf({
    competitions: seniorComps,
    role: 'CONVENER',
    mode: 'filtered',
    filters: { category: 'Senior' },
    download: false
  });
  inspectPdf(convFiltered, 'Convener Filtered Competition Participation Report', ['FILTERED COMPETITION PARTICIPATION REPORT', 'Category: Senior']);

  // 3. Convener Individual
  const singleComp = compsForTest[0];
  const convIndiv = await generateCompetitionParticipationPdf({
    competitions: [singleComp],
    role: 'CONVENER',
    mode: 'individual',
    download: false
  });
  inspectPdf(convIndiv, 'Convener Individual Competition Participant Report', [singleComp.code || singleComp.competitionCode, singleComp.title || singleComp.competitionTitle]);

  // 4. Admin Overall
  const adminOverall = await generateCompetitionParticipationPdf({
    competitions: compsForTest,
    role: 'MAIN_ADMIN',
    mode: 'overall',
    download: false
  });
  inspectPdf(adminOverall, 'Admin Overall Competition Report', ['MAIN ADMIN CONTROL CENTRE', 'OVERALL COMPETITION PARTICIPATION REPORT']);

  // 5. Admin Competition-wise
  const adminCompWise = await generateCompetitionParticipationPdf({
    competitions: compsForTest,
    role: 'MAIN_ADMIN',
    mode: 'competition_wise',
    download: false
  });
  inspectPdf(adminCompWise, 'Admin Competition-Wise Participant Report', ['COMPETITION-WISE PARTICIPANT REPORT']);

  // 6. Admin Team-wise
  const adminTeamWise = await generateTeamWiseParticipationPdf({
    teams,
    students,
    competitions: compsForTest,
    role: 'MAIN_ADMIN',
    download: false
  });
  inspectPdf(adminTeamWise, 'Admin Team-Wise Participation Report', ['TEAM-WISE PARTICIPATION REPORT', 'Dazzlers', 'Dynamos']);

  // 7. Admin Category-wise
  const adminCatWise = await generateCategoryWiseParticipationPdf({
    competitions: compsForTest,
    students,
    role: 'MAIN_ADMIN',
    download: false
  });
  inspectPdf(adminCatWise, 'Admin Category-Wise Participation Report', ['CATEGORY-WISE PARTICIPATION REPORT', 'Sub Junior', 'Junior', 'Senior', 'General']);

  // 8. Admin Student-wise
  const adminStuWise = await generateStudentWiseParticipationPdf({
    students,
    competitions: compsForTest,
    results,
    role: 'MAIN_ADMIN',
    download: false
  });
  inspectPdf(adminStuWise, 'Admin Student-Wise Participation Report', ['STUDENT-WISE PARTICIPATION REPORT', 'Hafiz Hussain']);

  // 9. Team Leader Complete (team-1 Dazzlers ONLY - must NOT contain Dynamos/Hafiz Hussain)
  const tlDazzlersComplete = await generateCompetitionParticipationPdf({
    competitions: compsForTest,
    role: 'TEAM_LEADER',
    mode: 'team_complete',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    download: false
  });
  inspectPdf(
    tlDazzlersComplete,
    'Team Leader Dazzlers Complete Report (Strict Scope)',
    ['DAZZLERS - COMPLETE PARTICIPATION REPORT', 'Dazzlers'],
    ['Dynamos', 'Hafiz Hussain']
  );

  // 10. Team Leader Competition-Wise (team-2 Dynamos ONLY - must NOT contain Dazzlers participant sample)
  const tlDynamosComp = await generateCompetitionParticipationPdf({
    competitions: compsForTest,
    role: 'TEAM_LEADER',
    mode: 'competition_wise',
    teamId: 'team-2',
    teamName: 'Dynamos',
    download: false
  });
  inspectPdf(
    tlDynamosComp,
    'Team Leader Dynamos Competition-Wise Report (Strict Scope)',
    ['DYNAMOS - COMPETITION PARTICIPANTS', 'Dynamos'],
    ['Sample Dazzlers Scholar']
  );

  // 11. Team Leader Individual Student (Hafiz Hussain C-107, team-2)
  const hafiz = students.find((s) => s.id === 'STU-1007') || {
    id: 'STU-1007',
    chestNo: 'C-107',
    name: 'Hafiz Hussain',
    teamId: 'team-2',
    teamName: 'Dynamos',
    classCategory: 'Senior'
  };
  const tlSingleStu = await generateStudentWiseParticipationPdf({
    students: [hafiz],
    competitions: compsForTest,
    results,
    teamId: 'team-2',
    teamName: 'Dynamos',
    role: 'TEAM_LEADER',
    download: false
  });
  inspectPdf(
    tlSingleStu,
    'Team Leader Individual Student Participation Report (Hafiz Hussain)',
    ['STUDENT PARTICIPATION REPORT - C-107', 'Hafiz Hussain', 'Dynamos', 'Senior']
  );

  // 12. Student Self Participation Report (STU-1007)
  const selfComps = compsForTest.filter((c) => (c.participants || []).some((p) => p.studentId === 'STU-1007'));
  const stuSelf = await generateStudentSelfParticipationPdf({
    student: hafiz,
    competitions: selfComps,
    programmes: [],
    results: results.filter((r) => r.studentId === 'STU-1007'),
    stats: { totalPointsContributed: 0 },
    download: false,
    print: false
  });
  inspectPdf(
    stuSelf,
    'Student Self Participation Report (STU-1007)',
    ['MY PARTICIPATION REPORT', 'STUDENT PORTAL (C-107)', 'Hafiz Hussain', 'Dynamos', 'Senior']
  );

  const logoPath = path.resolve(process.cwd(), 'public', 'assets', 'dalenzia_fest_logo.png');
  assert(fs.existsSync(logoPath), 'Official logo asset missing at public/assets/dalenzia_fest_logo.png');

  console.log('\nALL 12 PDF REPORT ASSERTIONS PASSED.');
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
