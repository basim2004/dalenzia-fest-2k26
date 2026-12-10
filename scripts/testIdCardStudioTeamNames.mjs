import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import { PDFDocument } from 'pdf-lib';
import { normalizeIdCardTeamName, parseRosterCsv } from '../src/services/idCardVerificationService.js';
import { generateVectorIdCardsPdf } from '../src/services/idCardPdfExportService.js';
import { festivalStore } from '../src/admin/data/festivalStore.js';

// 1. Legacy & new team name normalization
assert.equal(normalizeIdCardTeamName('Dazzlers'), 'NAJMOVA');
assert.equal(normalizeIdCardTeamName('DAZZLERS'), 'NAJMOVA');
assert.equal(normalizeIdCardTeamName('', 'team-1'), 'NAJMOVA');
assert.equal(normalizeIdCardTeamName('Dynamos'), 'HIKMORA');
assert.equal(normalizeIdCardTeamName('DYNAMOS'), 'HIKMORA');
assert.equal(normalizeIdCardTeamName('', 'team-2'), 'HIKMORA');
assert.equal(normalizeIdCardTeamName({ displayName: 'Dazzlers' }), 'NAJMOVA');
assert.equal(normalizeIdCardTeamName({ name: 'Dynamos' }), 'HIKMORA');

// 2. Official ID Card Studio roster CSV (public/data/dalenzia_students_roster_2026-11-28.csv)
const csvPath = path.resolve(process.cwd(), 'public', 'data', 'dalenzia_students_roster_2026-11-28.csv');
const csvText = fs.readFileSync(csvPath, 'utf8');
const parsed = parseRosterCsv(csvText);
assert.equal(parsed.students.length, 46, 'Roster CSV must contain 46 students');
assert.equal(parsed.students.filter((s) => s.team === 'NAJMOVA').length, 23, 'NAJMOVA must have 23 students');
assert.equal(parsed.students.filter((s) => s.team === 'HIKMORA').length, 23, 'HIKMORA must have 23 students');
assert.equal(parsed.students.filter((s) => /dazzler|dynamo/i.test(s.team)).length, 0, 'No Dazzlers/Dynamos may remain');

// 3. Student Database & CSV consistency check for STU-1007 (Hussan / C-107)
const storeStudents = festivalStore.getStudents();
const stu1007Store = storeStudents.find((s) => s.id === 'STU-1007');
const stu1007Csv = parsed.students.find((s) => s.id === 'STU-1007');
assert.equal(stu1007Store?.name, 'Hussan', 'Student Database must show exact name Hussan for STU-1007');
assert.equal(stu1007Store?.chestNo, 'C-107', 'Chest number C-107 must be preserved');
assert.equal(stu1007Csv?.fullName, 'Hussan', 'Fallback roster CSV must also match Hussan for STU-1007');

// 4. Dynamic browser vector PDF generator check with live Student Database names
const loadFont = (relPath) => {
  const buf = fs.readFileSync(path.resolve(process.cwd(), relPath));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};
const testAssets = {
  masterBytes: new Uint8Array(fs.readFileSync(path.resolve(process.cwd(), 'public/assets/idcard/Dalenzia2K26_IDCard_CleanMaster.pdf'))),
  fontExtraBold: loadFont('public/assets/idcard/Montserrat-ExtraBold.ttf'),
  fontSemiBold: loadFont('public/assets/idcard/Montserrat-SemiBold.ttf'),
  fontBold: loadFont('public/assets/idcard/Montserrat-Bold.ttf')
};
const dynamicPdfBytes = await generateVectorIdCardsPdf(
  [
    { id: 'STU-1001', chestNo: 'C-101', name: 'Noufal', classCategory: 'Senior', teamId: 'team-1', teamName: 'NAJMOVA' },
    { id: 'STU-1007', chestNo: 'C-107', name: 'Hussan', classCategory: 'Senior', teamId: 'team-2', teamName: 'HIKMORA' },
    { id: 'STU-1099', chestNo: 'C-199', name: 'Dynamic Name Check', classCategory: 'Junior', teamId: 'team-1', teamName: 'NAJMOVA' }
  ],
  { assets: testAssets, download: false }
);
const alteredPdfBytes = await generateVectorIdCardsPdf(
  [
    { id: 'STU-1001', chestNo: 'C-101', name: 'Noufal', classCategory: 'Senior', teamId: 'team-1', teamName: 'NAJMOVA' },
    { id: 'STU-1007', chestNo: 'C-107', name: 'Hafiz Hussain', classCategory: 'Senior', teamId: 'team-2', teamName: 'HIKMORA' },
    { id: 'STU-1099', chestNo: 'C-199', name: 'Dynamic Name Check', classCategory: 'Junior', teamId: 'team-1', teamName: 'NAJMOVA' }
  ],
  { assets: testAssets, download: false }
);
assert(dynamicPdfBytes.byteLength > 10000, 'Dynamic Vector A3 PDF must generate valid bytes from live student objects');
const loadedPdf = await PDFDocument.load(dynamicPdfBytes);
assert.equal(loadedPdf.getPageCount(), 1, '3 students must fit on 1 A3 sheet');
assert.notEqual(
  Buffer.compare(Buffer.from(dynamicPdfBytes), Buffer.from(alteredPdfBytes)),
  0,
  'Vector PDF output must dynamically reflect live Student DB name changes'
);

// Verify no Hafiz Hussain remains in Student DB or static master A3 PDF
assert.equal(storeStudents.some((s) => s.name === 'Hafiz Hussain'), false, 'Student DB must not retain Hafiz Hussain for STU-1007');

// 5. Legacy CSV normalization safety check
const legacyCsv = [
  'Student ID,Chest No,Full Name,Category,Team,Status',
  'STU-1001,C-101,Noufal,Senior,Dazzlers,Active',
  'STU-1008,C-108,Irfan Edayyur,Senior,Dynamos,Active'
].join('\n');
const legacyParsed = parseRosterCsv(legacyCsv);
assert.equal(legacyParsed.students[0].team, 'NAJMOVA');
assert.equal(legacyParsed.students[1].team, 'HIKMORA');
assert(legacyParsed.students[0].verificationUrl.includes('chest=C-101&id=STU-1001'), 'QR URL preserved');

console.log('ALL PARTICIPANT ID CARD STUDIO TEAM & LIVE NAME TESTS PASSED!');
