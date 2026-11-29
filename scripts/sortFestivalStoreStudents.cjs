const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../src/admin/data/festivalStore.js');
let content = fs.readFileSync(filePath, 'utf8');

const startTag = 'export const INITIAL_REGISTERED_STUDENTS = [';
const startIndex = content.indexOf(startTag);
const endIndex = content.indexOf('];', startIndex);

if (startIndex === -1 || endIndex === -1) {
  console.error('Could not find INITIAL_REGISTERED_STUDENTS array bounds');
  process.exit(1);
}

const arrayCode = content.substring(startIndex + startTag.length - 1, endIndex + 1);
const students = eval(arrayCode);

// Sort naturally by ID
students.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

const formattedArray = 'export const INITIAL_REGISTERED_STUDENTS = [\n' +
  students.map(s => '  ' + JSON.stringify(s)).join(',\n') +
  '\n];';

content = content.substring(0, startIndex) + formattedArray + content.substring(endIndex + 2);
fs.writeFileSync(filePath, content, 'utf8');

console.log(`Successfully updated INITIAL_REGISTERED_STUDENTS in festivalStore.js with ${students.length} students sorted by ID.`);
