import assert from 'node:assert/strict';
import zlib from 'node:zlib';

const {
  generateCompetitionParticipationPdf,
  generateTeamWiseParticipationPdf,
  generateCategoryWiseParticipationPdf,
  generateStudentWiseParticipationPdf,
  generateFilteredProgrammeReportPdf,
  pdfSafeText,
  normalizeOfficialPdfTeamName,
  normalizeOfficialPdfStageName
} = await import('../src/services/dalenziaPdfReportService.js');

const { generateOffStageAttendancePdf } = await import('../src/services/offStageAttendancePdfService.js');

// 1. Direct helper normalization assertions
assert.equal(normalizeOfficialPdfTeamName('Dazzlers', ''), 'NAJMOVA');
assert.equal(normalizeOfficialPdfTeamName('Dynamos', ''), 'HIKMORA');
assert.equal(normalizeOfficialPdfTeamName('VICTORIA', 'team-1'), 'NAJMOVA');
assert.equal(normalizeOfficialPdfTeamName('PHOENIX', 'team-2'), 'HIKMORA');
assert.equal(normalizeOfficialPdfStageName('FAJR', 'STG-01'), 'Giza');
assert.equal(normalizeOfficialPdfStageName('UFUQ', 'STG-02'), 'Saqqara');

assert.equal(pdfSafeText('Dazzlers vs Dynamos at FAJR & UFUQ'), 'NAJMOVA vs HIKMORA at Giza & Saqqara');
assert.equal(pdfSafeText('VICTORIA / PHOENIX on FAJR'), 'NAJMOVA / HIKMORA on Giza');

// 2. Deliberately dirty inputs simulating stale Firestore data (Dazzlers/Dynamos/Victoria/Phoenix + FAJR/UFUQ)
const dirtyTeams = [
  { id: 'team-1', name: 'Dazzlers', teamName: 'VICTORIA', leader: 'NOUFAL', code: 'NJM' },
  { id: 'team-2', name: 'Dynamos', teamName: 'PHOENIX', leader: 'IRFAN', code: 'HIK' }
];
const dirtyStudents = [
  { id: 'STU-1', chestNo: 'C-101', name: 'Amina', teamId: 'team-1', teamName: 'Dazzlers', classCategory: 'Sub Junior' },
  { id: 'STU-2', chestNo: 'C-201', name: 'Bilal', teamId: 'team-2', teamName: 'PHOENIX', classCategory: 'Junior' }
];
const dirtyComps = [
  {
    id: 'C1',
    code: 'SUB-STG-01',
    title: 'Tarteel',
    category: 'Sub Junior',
    classification: 'Stage',
    stageId: 'STG-01',
    venue: 'FAJR',
    date: 'Dec 21, 2026',
    participants: [
      { studentId: 'STU-1', chestNo: 'C-101', name: 'Amina', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior' },
      { studentId: 'STU-2', chestNo: 'C-201', name: 'Bilal', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior' }
    ]
  },
  {
    id: 'C2',
    code: 'JUN-OFF-01',
    title: 'Essay Malayalam',
    category: 'Junior',
    classification: 'Off Stage',
    stageId: 'STG-02',
    venue: 'UFUQ',
    date: 'Dec 18, 2026',
    participants: [
      { studentId: 'STU-2', chestNo: 'C-201', name: 'Bilal', teamId: 'team-2', teamName: 'PHOENIX', category: 'Junior' }
    ]
  }
];

function extractRawPdfBytes(pdfRes) {
  const bytes = Buffer.from(pdfRes.doc.output('arraybuffer'));
  let text = bytes.toString('latin1');
  // Inflate any zlib /FlateDecode streams (e.g. compressed Off Stage Attendance PDF)
  text = text.replace(/stream\r?\n([\s\S]*?)\r?\nendstream/g, (_, body) => {
    try {
      return zlib.inflateSync(Buffer.from(body, 'latin1')).toString('latin1');
    } catch {
      return body;
    }
  });
  return text;
}

const forbiddenRegex = /\b(dazzlers|dynamos|victoria|phoenix|fajr|ufuq)\b|Dz\s*\/\s*Dy/i;

// Check Overall Competition PDF
const overallRes = await generateCompetitionParticipationPdf({ competitions: dirtyComps, mode: 'overall', download: false });
const overallStr = extractRawPdfBytes(overallRes);
assert.equal(forbiddenRegex.test(overallStr), false, 'Overall PDF must contain zero old team/stage names or Dz/Dy');
assert.equal(/1 NAJ \/ 1 HIK/.test(overallStr), true, 'Overall PDF breakdown must use NAJ / HIK');

// Check Competition-Wise PDF
const compWiseRes = await generateCompetitionParticipationPdf({ competitions: dirtyComps, mode: 'competition_wise', download: false });
assert.equal(forbiddenRegex.test(extractRawPdfBytes(compWiseRes)), false, 'Competition-Wise PDF must not leak old names');

// Check Individual Competition PDF (check new stage name Giza)
const indRes = await generateCompetitionParticipationPdf({ competitions: [dirtyComps[0]], mode: 'individual', download: false });
const indStr = extractRawPdfBytes(indRes);
assert.equal(forbiddenRegex.test(indStr), false, 'Individual Competition PDF must not leak FAJR or old team names');
assert.equal(/Giza/.test(indStr), true, 'Individual Competition PDF must display Giza');

// Check Team-Wise PDF
const teamWiseRes = await generateTeamWiseParticipationPdf({ teams: dirtyTeams, students: dirtyStudents, competitions: dirtyComps, download: false });
const teamWiseStr = extractRawPdfBytes(teamWiseRes);
assert.equal(forbiddenRegex.test(teamWiseStr), false, 'Team-Wise PDF must not leak Dazzlers/Dynamos/Victoria/Phoenix');
assert.equal(/NAJMOVA/.test(teamWiseStr) && /HIKMORA/.test(teamWiseStr), true, 'Team-Wise PDF must show NAJMOVA & HIKMORA');

// Check Category-Wise PDF
const catWiseRes = await generateCategoryWiseParticipationPdf({ competitions: dirtyComps, students: dirtyStudents, download: false });
assert.equal(forbiddenRegex.test(extractRawPdfBytes(catWiseRes)), false, 'Category-Wise PDF must not leak old team names');

// Check Student-Wise PDF
const stuWiseRes = await generateStudentWiseParticipationPdf({ students: dirtyStudents, competitions: dirtyComps, download: false });
const stuWiseStr = extractRawPdfBytes(stuWiseRes);
assert.equal(forbiddenRegex.test(stuWiseStr), false, 'Student-Wise PDF must not leak old team or stage names');

// Check Programme Report PDF (stage venue Giza & Saqqara)
const progRes = await generateFilteredProgrammeReportPdf({
  programmes: [
    { code: 'P1', title: 'Opening', venue: 'FAJR', category: 'Inauguration', status: 'Scheduled' },
    { code: 'P2', title: 'Valedictory', venue: 'UFUQ', category: 'Closing', status: 'Scheduled' }
  ],
  download: false
});
const progStr = extractRawPdfBytes(progRes);
assert.equal(forbiddenRegex.test(progStr), false, 'Programme PDF must not leak FAJR or UFUQ');
assert.equal(/Giza/.test(progStr) && /Saqqara/.test(progStr), true, 'Programme PDF must render Giza and Saqqara');

// Check Off Stage Attendance PDF
const attRes = await generateOffStageAttendancePdf({
  mode: 'individual',
  sheets: [{
    schedule: {
      programmeId: 'C2',
      programmeCode: 'JUN-OFF-01',
      programmeName: 'Essay Malayalam',
      ageCategory: 'Junior',
      date: 'Dec 18, 2026',
      timeDisplay: '09:00 AM | 09:30 AM - 10:30 AM',
      stageName: 'UFUQ',
      venue: 'UFUQ',
      controllerName: 'aslam'
    },
    entries: [{ serialNo: 1, studentName: 'Bilal', chestNo: 'C-201', teamId: 'team-2', teamName: 'PHOENIX', ageCategory: 'Junior', attendanceStatus: 'Present' }],
    summary: { registered: 1, present: 1, absent: 0 }
  }],
  download: false
});
const attStr = extractRawPdfBytes(attRes);
assert.equal(forbiddenRegex.test(attStr), false, 'Attendance PDF must not leak UFUQ or PHOENIX');
assert.equal(/Saqqara/.test(attStr) && /HIKMORA/.test(attStr), true, 'Attendance PDF must render Saqqara & HIKMORA');

console.log('ALL PDF TEAM & STAGE NAME NORMALIZATION TESTS PASSED CLEANLY.');
process.exit(0);
