const fs = require('fs');
const zlib = require('zlib');

// 1. Read original AI file
const originalAiBuf = fs.readFileSync('asset/Dalenzia2K26_IDCard_Front.ai');
const aiContent = originalAiBuf.toString('latin1');

// 2. Read clean master stream
let stream = fs.readFileSync('temp_ai_stream.txt', 'latin1');

// Remove Name from BT0:
const bt0Target = /1 1 1  scn\s*\/T1_2 1 Tf\s*12\.3455 0 0 12\.3455 38\.2417 80\.3003 Tm\s*\([^)]*\)Tj\s*ET/;
stream = stream.replace(bt0Target, 'ET');

// Remove Team and Category from BT1:
const bt1Target = /\/T1_3 1 Tf\s*4\.4456 0 0 4\.4456 40\.1621 72\.4346 Tm\s*\[[^\]]*\]TJ\s*1 1 1  scn\s*3\.9058 0 0 3\.9058 84\.5142 72\.4346 Tm\s*\[[^\]]*\]TJ/;
stream = stream.replace(bt1Target, '');

// Remove Chest number from BT2:
const bt2Target = /1 0\.984 0\.843  scn\s*-0\.001 Tc 0\.001 Tw 9\.9441 0 0 9\.9441 83\.917 58\.1826 Tm\s*\[[^\]]*\]TJ\s*ET/;
stream = stream.replace(bt2Target, 'ET');

// Remove /Im0 Do:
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
