import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeIdCardTeamName, parseRosterCsv } from '../src/services/idCardVerificationService.js';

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

// 3. Legacy CSV normalization safety check
const legacyCsv = [
  'Student ID,Chest No,Full Name,Category,Team,Status',
  'STU-1001,C-101,Noufal,Senior,Dazzlers,Active',
  'STU-1008,C-108,Irfan Edayyur,Senior,Dynamos,Active'
].join('\n');
const legacyParsed = parseRosterCsv(legacyCsv);
assert.equal(legacyParsed.students[0].team, 'NAJMOVA');
assert.equal(legacyParsed.students[1].team, 'HIKMORA');
assert(legacyParsed.students[0].verificationUrl.includes('chest=C-101&id=STU-1001'), 'QR URL preserved');

console.log('ALL PARTICIPANT ID CARD STUDIO TEAM NAME TESTS PASSED!');
