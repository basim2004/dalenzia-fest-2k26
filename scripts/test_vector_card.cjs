const fs = require('fs');
const zlib = require('zlib');
const qrcode = require('qrcode');
const opentype = require('opentype.js');

// 1. Load fonts
const fontExtraBoldBuf = fs.readFileSync('asset/fonts/Montserrat-ExtraBold.ttf');
const fontExtraBold = opentype.parse(fontExtraBoldBuf.buffer.slice(fontExtraBoldBuf.byteOffset, fontExtraBoldBuf.byteOffset + fontExtraBoldBuf.byteLength));

const fontSemiBoldBuf = fs.readFileSync('asset/fonts/Montserrat-SemiBold.ttf');
const fontSemiBold = opentype.parse(fontSemiBoldBuf.buffer.slice(fontSemiBoldBuf.byteOffset, fontSemiBoldBuf.byteOffset + fontSemiBoldBuf.byteLength));

function convertCommandsToPdf(cmds, originX, originY) {
  let currX = 0, currY = 0;
  let ops = [];
  cmds.forEach(cmd => {
    if (cmd.type === 'M') {
      currX = originX + cmd.x;
      currY = originY - cmd.y;
      ops.push(currX.toFixed(3) + ' ' + currY.toFixed(3) + ' m');
    } else if (cmd.type === 'L') {
      currX = originX + cmd.x;
      currY = originY - cmd.y;
      ops.push(currX.toFixed(3) + ' ' + currY.toFixed(3) + ' l');
    } else if (cmd.type === 'C') {
      const cx1 = originX + cmd.x1;
      const cy1 = originY - cmd.y1;
      const cx2 = originX + cmd.x2;
      const cy2 = originY - cmd.y2;
      currX = originX + cmd.x;
      currY = originY - cmd.y;
      ops.push(cx1.toFixed(3) + ' ' + cy1.toFixed(3) + ' ' + cx2.toFixed(3) + ' ' + cy2.toFixed(3) + ' ' + currX.toFixed(3) + ' ' + currY.toFixed(3) + ' c');
    } else if (cmd.type === 'Q') {
      const qx = originX + cmd.x1;
      const qy = originY - cmd.y1;
      const endX = originX + cmd.x;
      const endY = originY - cmd.y;
      const cx1 = currX + (2/3) * (qx - currX);
      const cy1 = currY + (2/3) * (qy - currY);
      const cx2 = endX + (2/3) * (qx - endX);
      const cy2 = endY + (2/3) * (qy - endY);
      currX = endX;
      currY = endY;
      ops.push(cx1.toFixed(3) + ' ' + cy1.toFixed(3) + ' ' + cx2.toFixed(3) + ' ' + cy2.toFixed(3) + ' ' + currX.toFixed(3) + ' ' + currY.toFixed(3) + ' c');
    } else if (cmd.type === 'Z') {
      ops.push('h');
    }
  });
  ops.push('f');
  return ops.join('\n');
}

function generateVectorQr(url, left, bottom, size) {
  const qr = qrcode.create(url, { errorCorrectionLevel: 'M' });
  const modSize = size / qr.modules.size;
  const ops = ['0 0 0 scn'];
  for (let r = 0; r < qr.modules.size; r++) {
    for (let c = 0; c < qr.modules.size; c++) {
      if (qr.modules.get(r, c)) {
        const x = left + c * modSize;
        const y = bottom + (qr.modules.size - 1 - r) * modSize;
        ops.push(`${x.toFixed(3)} ${y.toFixed(3)} ${modSize.toFixed(3)} ${modSize.toFixed(3)} re`);
      }
    }
  }
  ops.push('f');
  return ops.join('\n');
}

// Read decompressed AI stream
const templateStream = fs.readFileSync('temp_ai_stream.txt', 'latin1');

function buildStudentCardStream(student) {
  // 1. Participant Name (Montserrat ExtraBold)
  let nameSize = 12.35;
  let nameWidth = fontExtraBold.getAdvanceWidth(student.name, nameSize);
  const maxNameWidth = 120;
  if (nameWidth > maxNameWidth) {
    nameSize = nameSize * (maxNameWidth / nameWidth);
    nameWidth = maxNameWidth;
  }
  const nameCmds = fontExtraBold.getPath(student.name, 0, 0, nameSize).commands;
  const nameOps = `1 1 1 scn\n` + convertCommandsToPdf(nameCmds, 38.242, 80.300);

  // 2. Team Name (Montserrat SemiBold)
  // Yellow pill center: X = 60.374, Y = 73.765
  const rawTeam = (student.teamName || student.team || 'Dazzlers').toUpperCase();
  const teamText = `TEAM: ${rawTeam}`;
  let teamSize = 4.45;
  let teamWidth = fontSemiBold.getAdvanceWidth(teamText, teamSize);
  const maxTeamWidth = 39; // Pill width is 43.08
  if (teamWidth > maxTeamWidth) {
    teamSize = teamSize * (maxTeamWidth / teamWidth);
    teamWidth = maxTeamWidth;
  }
  const teamCmds = fontSemiBold.getPath(teamText, 0, 0, teamSize).commands;
  const teamOriginX = 60.374 - teamWidth / 2;
  const teamOriginY = 72.435;
  const teamOps = `0.349 0.016 0.039 scn\n` + convertCommandsToPdf(teamCmds, teamOriginX, teamOriginY);

  // 3. Category (Montserrat SemiBold)
  // Outlined pill center: X = 103.059, Y = 73.765
  const catText = `Category: ${student.classCategory || student.category || 'Senior'}`;
  let catSize = 3.90;
  let catWidth = fontSemiBold.getAdvanceWidth(catText, catSize);
  const maxCatWidth = 36; // Pill width is 39.70
  if (catWidth > maxCatWidth) {
    catSize = catSize * (maxCatWidth / catWidth);
    catWidth = maxCatWidth;
  }
  const catCmds = fontSemiBold.getPath(catText, 0, 0, catSize).commands;
  const catOriginX = 103.059 - catWidth / 2;
  const catOriginY = 72.435;
  const catOps = `1 1 1 scn\n` + convertCommandsToPdf(catCmds, catOriginX, catOriginY);

  // 4. Chest Number (Montserrat ExtraBold)
  // Dark box center: X = 93.090, Y = 61.598
  const chestDigits = String(student.chestNo || '').replace(/^C-/, '') || '101';
  const chestSize = 9.94;
  const chestWidth = fontExtraBold.getAdvanceWidth(chestDigits, chestSize);
  const chestCmds = fontExtraBold.getPath(chestDigits, 0, 0, chestSize).commands;
  const chestOriginX = 93.090 - chestWidth / 2;
  const chestOriginY = 58.200;
  const chestOps = `1 0.984 0.843 scn\n` + convertCommandsToPdf(chestCmds, chestOriginX, chestOriginY);

  // 5. Individual Vector QR Code
  // White panel center: X = 191.470, Y = 91.901
  const cleanChest = String(student.chestNo || '').replace(/^C-/, '');
  const cleanId = student.id || student.studentId || 'STU-1001';
  const verifyUrl = `https://dalenziafest.in/#/verify?chest=${cleanChest}&id=${cleanId}`;
  const qrSize = 41.5; // leaving 5.7pt margin inside 52.98x52.67 panel
  const qrLeft = 191.470 - qrSize / 2;
  const qrBottom = 91.901 - qrSize / 2;
  const qrOps = generateVectorQr(verifyUrl, qrLeft, qrBottom, qrSize);

  // Replace parts in template stream:
  let stream = templateStream;

  // Replace Name in BT0:
  // In BT0, after '(.)]TJ\n', replace '1 1 1  scn\n/T1_2 1 Tf\n12.3455 0 0 12.3455 38.2417 80.3003 Tm\n(Ha\037z Hassan)Tj\nET'
  // with: 'ET\n' + nameOps
  const bt0Target = /1 1 1  scn\s*\/T1_2 1 Tf\s*12\.3455 0 0 12\.3455 38\.2417 80\.3003 Tm\s*\([^)]*\)Tj\s*ET/;
  stream = stream.replace(bt0Target, `ET\n${nameOps}`);

  // Replace Team & Category in BT1:
  // In BT1, replace:
  // '/T1_3 1 Tf\n4.4456 0 0 4.4456 40.1621 72.4346 Tm\n[(TEAM: D)30 (Y)10 (NAMOS)]TJ\n1 1 1  scn\n3.9058 0 0 3.9058 84.5142 72.4346 Tm\n[(C)5 (at)18 (egor)-14.9 (y)-5.1 (: Senior)]TJ'
  // with: 'ET\n' + teamOps + '\n' + catOps + '\nBT\n'
  const bt1Target = /\/T1_3 1 Tf\s*4\.4456 0 0 4\.4456 40\.1621 72\.4346 Tm\s*\[[^\]]*\]TJ\s*1 1 1  scn\s*3\.9058 0 0 3\.9058 84\.5142 72\.4346 Tm\s*\[[^\]]*\]TJ/;
  stream = stream.replace(bt1Target, `ET\n${teamOps}\n${catOps}\nBT`);

  // Replace Chest Number in BT2:
  // In BT2, replace:
  // '1 0.984 0.843  scn\s*-0\.001 Tc 0\.001 Tw 9\.9441 0 0 9\.9441 83\.917 58\.1826 Tm\s*\[[^\]]*\]TJ\s*ET'
  // with: 'ET\n' + chestOps
  const bt2Target = /1 0\.984 0\.843  scn\s*-0\.001 Tc 0\.001 Tw 9\.9441 0 0 9\.9441 83\.917 58\.1826 Tm\s*\[[^\]]*\]TJ\s*ET/;
  stream = stream.replace(bt2Target, `ET\n${chestOps}`);

  // Replace QR image call '/Im0 Do' with vector QR ops:
  const im0Target = /q\s*52\.9835319 0 0 52\.6662652 164\.978653 65\.5684378 cm\s*\/Im0 Do\s*Q/;
  stream = stream.replace(im0Target, `q\n${qrOps}\nQ`);

  return stream;
}

// Test generating Student STU-1001
const s1 = {
  id: 'STU-1001',
  chestNo: 'C-101',
  name: 'Noufal',
  classCategory: 'Senior',
  teamName: 'Dazzlers'
};

const resultStream = buildStudentCardStream(s1);
console.log('Result stream length:', resultStream.length);
console.log('Verified replacements:');
console.log('Has Im0 Do?', resultStream.includes('/Im0 Do'));
console.log('Has Hafiz Hassan?', resultStream.includes('Hafiz Hassan') || resultStream.includes('Ha\037z'));
console.log('Has 226 chest?', resultStream.includes('83.917 58.1826 Tm'));

fs.writeFileSync('temp_s1_stream.txt', resultStream, 'latin1');
console.log('Saved temp_s1_stream.txt');
