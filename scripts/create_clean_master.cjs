const fs = require('fs');
const zlib = require('zlib');

// 1. Read original AI file
const originalAiBuf = fs.readFileSync('asset/Dalenzia2K26_IDCard_Front.ai');
const aiContent = originalAiBuf.toString('latin1');

// Extract clean stream directly from original AI file
const sIdx = originalAiBuf.indexOf('stream', originalAiBuf.indexOf('37 0 obj'));
let start = sIdx + 6;
if (originalAiBuf[start] === 13) start++;
if (originalAiBuf[start] === 10) start++;
const end = originalAiBuf.indexOf('endstream', start);
let stream = zlib.inflateSync(originalAiBuf.slice(start, end)).toString('latin1');

// 1. Remove Name from BT0 (keep date & venue text intact)
const bt0Target = /1 1 1  scn\s*\/T1_2 1 Tf\s*12\.3455 0 0 12\.3455 38\.2417 80\.3003 Tm\s*\([^)]*\)Tj\s*ET/;
stream = stream.replace(bt0Target, 'ET');

// 2. Remove entire BT1 block (TEAM, Category, SCAN FOR VERIFICATION - these will be rendered as explicit vectors)
const bt1Target = /BT\s*0\.349 0\.016 0\.039  scn\s*\/T1_3 1 Tf[\s\S]*?\[\(SC\)15 \(AN F\)8 \(OR V\)15 \(ERIFIC\)15 \(A\)35 \(TION\)\]TJ\s*ET/;
stream = stream.replace(bt1Target, '');

// 3. Remove entire BT2 block (CHEST NO. and 226 - these will be rendered as explicit vectors)
const bt2Target = /BT\s*0\.349 0\.016 0\.039  scn\s*\/T1_2 1 Tf[\s\S]*?\[\(2\)-1 \(26\)\]TJ\s*ET/;
stream = stream.replace(bt2Target, '');

// 4. Remove /Im0 Do (sample QR image)
const im0Target = /q\s*52\.9835319 0 0 52\.6662652 164\.978653 65\.5684378 cm\s*\/Im0 Do\s*Q/;
stream = stream.replace(im0Target, '');

console.log('Clean master stream length:', stream.length);

const deflatedStream = zlib.deflateSync(Buffer.from(stream, 'latin1'));

// Find 37 0 obj in original file
const obj37Start = aiContent.indexOf('37 0 obj');
const streamKeyword = aiContent.indexOf('stream', obj37Start);
let dataStart = streamKeyword + 6;
if (originalAiBuf[dataStart] === 13) dataStart++;
if (originalAiBuf[dataStart] === 10) dataStart++;
const endStreamKeyword = aiContent.indexOf('endstream', dataStart);
const endObjKeyword = aiContent.indexOf('endobj', endStreamKeyword);

const newObj37Header = `37 0 obj<</Filter/FlateDecode/Length ${deflatedStream.length}>>stream\r\n`;
const newObj37Footer = `\r\nendstream\r\nendobj`;

const part1 = originalAiBuf.slice(0, obj37Start);
const part3 = originalAiBuf.slice(endObjKeyword + 6);

const cleanMasterBuf = Buffer.concat([
  part1,
  Buffer.from(newObj37Header, 'latin1'),
  deflatedStream,
  Buffer.from(newObj37Footer, 'latin1'),
  part3
]);

fs.writeFileSync('asset/Dalenzia2K26_IDCard_CleanMaster.pdf', cleanMasterBuf);
console.log('Saved asset/Dalenzia2K26_IDCard_CleanMaster.pdf size:', cleanMasterBuf.length);
