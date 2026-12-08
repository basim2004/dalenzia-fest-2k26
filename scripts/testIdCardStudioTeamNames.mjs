import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeIdCardTeamName, parseRosterCsv } from '../src/services/idCardVerificationService.js';

// 1. Legacy & new team name normalization
assert.equal(normalizeIdCardTeamName('Dazzlers'), 'VICTORIA');
assert.equal(normalizeIdCardTeamName('DAZZLERS'), 'VICTORIA');
assert.equal(normalizeIdCardTeamName('', 'team-1'), 'VICTORIA');
assert.equal(normalizeIdCardTeamName('Dynamos'), 'PHOENIX');
assert.equal(normalizeIdCardTeamName('DYNAMOS'), 'PHOENIX');
assert.equal(normalizeIdCardTeamName('', 'team-2'), 'PHOENIX');
assert.equal(normalizeIdCardTeamName({ displayName: 'Dazzlers' }), 'VICTORIA');
assert.equal(normalizeIdCardTeamName({ name: 'Dynamos' }), 'PHOENIX');

// 2. Official ID Card Studio roster CSV (public/data/dalenzia_students_roster_2026-11-28.csv)
const csvPath = path.resolve(process.cwd(), 'public', 'data', 'dalenzia_students_roster_2026-11-28.csv');
const csvText = fs.readFileSync(csvPath, 'utf8');
const parsed = parseRosterCsv(csvText);
assert.equal(parsed.students.length, 46, 'Roster CSV must contain 46 students');
assert.equal(parsed.students.filter((s) => s.team === 'VICTORIA').length, 23, 'VICTORIA must have 23 students');
assert.equal(parsed.students.filter((s) => s.team === 'PHOENIX').length, 23, 'PHOENIX must have 23 students');
assert.equal(parsed.students.filter((s) => /dazzler|dynamo/i.test(s.team)).length, 0, 'No Dazzlers/Dynamos may remain');

// 3. Legacy CSV normalization safety check
const legacyCsv = [
  'Student ID,Chest No,Full Name,Category,Team,Status',
  'STU-1001,C-101,Noufal,Senior,Dazzlers,Active',
  'STU-1008,C-108,Irfan Edayyur,Senior,Dynamos,Active'
].join('\n');
const legacyParsed = parseRosterCsv(legacyCsv);
assert.equal(legacyParsed.students[0].team, 'VICTORIA');
assert.equal(legacyParsed.students[1].team, 'PHOENIX');
assert(legacyParsed.students[0].verificationUrl.includes('chest=C-101&id=STU-1001'), 'QR URL preserved');

console.log('ALL PARTICIPANT ID CARD STUDIO TEAM NAME TESTS PASSED!');
