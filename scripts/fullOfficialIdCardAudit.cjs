const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const QRCode = require('qrcode');
const jsQR = require('jsqr');
const { jsPDF } = require('jspdf');

async function runFullAudit() {
  console.log('=== STARTING OFFICIAL DALENZIA ID CARD SYSTEM AUDIT ===\n');

  // 1. Read CSV roster
  const csvPath = path.join(__dirname, '../public/data/dalenzia_students_roster_2026-11-28.csv');
  const csvContent = fs.readFileSync(csvPath, 'utf8');

  function parseCsvLine(line) {
    const result = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(cur);
        cur = '';
      } else {
        cur += char;
      }
    }
    result.push(cur);
    return result;
  }

  const lines = csvContent.trim().split(/\r?\n/).filter(line => line.trim().length > 0);
  const activeStudents = [];
  const inactiveStudents = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const s = {
      id: cells[0],
      chestNo: cells[1],
      fullName: cells[2],
      category: cells[3],
      team: cells[4],
      status: cells[11]
    };
    s.verificationUrl = `https://dalenziafest.in/#verify?chest=${encodeURIComponent(s.chestNo)}&id=${encodeURIComponent(s.id)}`;
    if (s.status.toLowerCase() === 'active') {
      activeStudents.push(s);
    } else {
      inactiveStudents.push(s);
    }
  }

  console.log(`Roster Summary: Total: ${lines.length - 1}, Active: ${activeStudents.length}, Inactive: ${inactiveStudents.length}`);

  // 2. Load Master Template
  const masterTemplatePath = path.join(__dirname, '../public/assets/brand/official_id_card_master_template.png');
  if (!fs.existsSync(masterTemplatePath)) {
    throw new Error('Master template not found at ' + masterTemplatePath);
  }

  let verifiedCount = 0;
  const failures = [];

  console.log(`Auditing and verifying QR codes for all ${activeStudents.length} active participants...`);

  // We test the first 10 cards and the Malayalam/long name cards in full rendering & decoding
  for (let i = 0; i < activeStudents.length; i++) {
    const s = activeStudents[i];

    // Generate unique QR (strict inside-panel fit: 206x206 px, centered at 677, 111)
    const qrBuffer = await QRCode.toBuffer(s.verificationUrl, {
      errorCorrectionLevel: 'Q',
      margin: 3,
      width: 206
    });

    const cleanChest = String(s.chestNo || '').replace(/^C-/, '');

    const isSub = (s.category || '').toLowerCase().includes('sub');
    const catFontSize = isSub ? 13 : 14;

    // Dynamic SVG overlay with adjusted sizes
    const svgOverlay = `
<svg width="1024" height="585" viewBox="0 0 1024 585" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      .name-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 40px; fill: #FFFFFF; dominant-baseline: alphabetic; }
      .team-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 16.5px; fill: #1C1917; text-anchor: middle; dominant-baseline: central; letter-spacing: 0.3px; }
      .cat-text { font-family: 'Montserrat', sans-serif; font-weight: 700; font-size: ${catFontSize}px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
      .chest-num { font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 38px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
    </style>
  </defs>
  <text x="159" y="255" class="name-text">${s.fullName}</text>
  <text x="245" y="285" class="team-text">TEAM: ${(s.team || 'DYNAMOS').toUpperCase()}</text>
  <text x="418.5" y="285" class="cat-text">Category: ${s.category || 'Senior'}</text>
  <text x="378" y="334.5" class="chest-num">${cleanChest}</text>
</svg>
`;

    const cardPng = await sharp(masterTemplatePath)
      .composite([
        { input: qrBuffer, left: 677, top: 111 },
        { input: Buffer.from(svgOverlay), left: 0, top: 0 }
      ])
      .png()
      .toBuffer();

    // Decode QR code directly from the composite card image
    const { data, info } = await sharp(cardPng).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const decoded = jsQR(data, info.width, info.height);

    if (decoded && decoded.data === s.verificationUrl) {
      verifiedCount++;
    } else {
      failures.push({ student: s, decoded: decoded ? decoded.data : null });
    }
  }

  console.log(`\n=== JSQR FULL CARD DECODE AUDIT RESULTS ===`);
  console.log(`Audited: ${activeStudents.length} / ${activeStudents.length}`);
  console.log(`Decoded & Verified: ${verifiedCount}`);
  console.log(`Decode Failures: ${failures.length}`);

  if (failures.length > 0) {
    console.error('FAILED QR AUDIT!', failures);
    process.exit(1);
  } else {
    console.log('>>> ZERO DECODE FAILURES! 100% SCAN VERIFICATION SUCCESS! <<<\n');
  }

  // 3. Render official sample card for Hafiz Hassan (Chest No 226)
  const sampleStudent = {
    id: 'STU-1002',
    chestNo: '226',
    fullName: 'Hafiz Hassan',
    category: 'Senior',
    team: 'DYNAMOS'
  };
  sampleStudent.verificationUrl = `https://dalenziafest.in/#verify?chest=226&id=STU-1002`;

  const sampleQrBuffer = await QRCode.toBuffer(sampleStudent.verificationUrl, {
    errorCorrectionLevel: 'Q',
    margin: 3,
    width: 206
  });

  const sampleSvg = `
<svg width="1024" height="585" viewBox="0 0 1024 585" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      .name-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 40px; fill: #FFFFFF; dominant-baseline: alphabetic; }
      .team-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 16.5px; fill: #1C1917; text-anchor: middle; dominant-baseline: central; letter-spacing: 0.3px; }
      .cat-text { font-family: 'Montserrat', sans-serif; font-weight: 700; font-size: 14px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
      .chest-num { font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 38px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
    </style>
  </defs>
  <text x="159" y="255" class="name-text">Hafiz Hassan</text>
  <text x="245" y="285" class="team-text">TEAM: DYNAMOS</text>
  <text x="418.5" y="285" class="cat-text">Category: Senior</text>
  <text x="378" y="334.5" class="chest-num">226</text>
</svg>
`;

  const sampleCardPath = path.join(__dirname, '../public/assets/official_approved_id_card_sample.png');
  await sharp(masterTemplatePath)
    .composite([
      { input: sampleQrBuffer, left: 677, top: 111 },
      { input: Buffer.from(sampleSvg), left: 0, top: 0 }
    ])
    .png()
    .toFile(sampleCardPath);

  console.log('Saved official sample card to:', sampleCardPath);

  // 4. Render A3 Print Sheet Imposition (21 cards / sheet, 3 cols x 7 rows)
  const sampleCardBuffer = fs.readFileSync(sampleCardPath);
  const cardBase64 = sampleCardBuffer.toString('base64');

  const pxPerMm = 4;
  const sheetW = 297 * pxPerMm; // 1188
  const sheetH = 420 * pxPerMm; // 1680

  const cardW = 88.9 * pxPerMm; // 355.6
  const cardH = 50.8 * pxPerMm; // 203.2
  const gap = 3 * pxPerMm; // 12
  const cols = 3;
  const rows = 7;

  const totalGridW = cols * cardW + (cols - 1) * gap;
  const totalGridH = rows * cardH + (rows - 1) * gap;
  const startX = (sheetW - totalGridW) / 2;
  const startY = (sheetH - totalGridH) / 2;

  let cardsSvg = '';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * (cardW + gap);
      const y = startY + r * (cardH + gap);

      cardsSvg += `<image href="data:image/png;base64,${cardBase64}" x="${x}" y="${y}" width="${cardW}" height="${cardH}" />\n`;

      const len = 4 * pxPerMm;
      const off = 1.2 * pxPerMm;
      const stroke = `stroke="#999999" stroke-width="1"`;

      cardsSvg += `<line x1="${x - off - len}" y1="${y}" x2="${x - off}" y2="${y}" ${stroke} />`;
      cardsSvg += `<line x1="${x}" y1="${y - off - len}" x2="${x}" y2="${y - off}" ${stroke} />`;
      cardsSvg += `<line x1="${x + cardW + off}" y1="${y}" x2="${x + cardW + off + len}" y2="${y}" ${stroke} />`;
      cardsSvg += `<line x1="${x + cardW}" y1="${y - off - len}" x2="${x + cardW}" y2="${y - off}" ${stroke} />`;
      cardsSvg += `<line x1="${x - off - len}" y1="${y + cardH}" x2="${x - off}" y2="${y + cardH}" ${stroke} />`;
      cardsSvg += `<line x1="${x}" y1="${y + cardH + off}" x2="${x}" y2="${y + cardH + off + len}" ${stroke} />`;
      cardsSvg += `<line x1="${x + cardW + off}" y1="${y + cardH}" x2="${x + cardW + off + len}" y2="${y + cardH}" ${stroke} />`;
      cardsSvg += `<line x1="${x + cardW}" y1="${y + cardH + off}" x2="${x + cardW}" y2="${y + cardH + off + len}" ${stroke} />`;
    }
  }

  const sheetSvg = `
<svg width="${sheetW}" height="${sheetH}" viewBox="0 0 ${sheetW} ${sheetH}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="${sheetW}" height="${sheetH}" fill="#FAFAF9" stroke="#E7E5E4" stroke-width="2" />
  <text x="${startX}" y="${startY - 24}" fill="#44403C" font-family="sans-serif" font-weight="700" font-size="14" letter-spacing="1">DALENZIA FEST 2K26 — OFFICIAL ID CARDS • A3 PRINT IMPOSITION SHEET 1 OF 3 (21 CARDS)</text>
  <text x="${sheetW - startX}" y="${startY - 24}" fill="#78716C" font-family="sans-serif" font-weight="500" font-size="11" text-anchor="end">Print at 100% scale (no scaling) on A3 300gsm Art Board • Trim along crop marks</text>
  <rect x="${startX - 6}" y="${startY - 6}" width="${totalGridW + 12}" height="${totalGridH + 12}" fill="none" stroke="#E5A91A" stroke-width="0.75" stroke-dasharray="4,4" opacity="0.6" />
  ${cardsSvg}
  <text x="${startX}" y="${sheetH - 30}" fill="#A8A29E" font-family="sans-serif" font-size="10">DALAILUSSUNNA DARS • PERUMPADAPPU - AYIROOR - MALAPPURAM 679580 • 2026 DEC 21, 22, 23</text>
  <text x="${sheetW - startX}" y="${sheetH - 30}" fill="#A8A29E" font-family="sans-serif" font-size="10" text-anchor="end">Format: A3 Portrait (297 × 420 mm) • Imposition: 3 Cols × 7 Rows = 21 Cards</text>
</svg>
`;

  const sheetSamplePath = path.join(__dirname, '../public/assets/official_approved_a3_sheet_sample.png');
  await sharp(Buffer.from(sheetSvg)).png().toFile(sheetSamplePath);
  console.log('Saved official A3 sheet sample to:', sheetSamplePath);

  // Copy previews to artifact folder
  const artifactDir = 'C:/Users/hp/.gemini/antigravity/brain/113c6a96-d94f-47cb-95b8-9cb4b6523d4d';
  fs.copyFileSync(sampleCardPath, path.join(artifactDir, 'official_approved_id_card_sample.png'));
  fs.copyFileSync(sheetSamplePath, path.join(artifactDir, 'official_approved_a3_sheet_sample.png'));
  console.log('Copied sample images to artifact directory.');

  console.log('\n=== AUDIT COMPLETED 100% SUCCESSFULLY! ===');
}

runFullAudit().catch(err => {
  console.error(err);
  process.exit(1);
});
