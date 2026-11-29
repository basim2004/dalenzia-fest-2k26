const fs = require('fs');
const path = require('path');
const { jsPDF } = require('jspdf');
const sharp = require('sharp');
const QRCode = require('qrcode');
const jsQR = require('jsqr');

// Helper to extract registration number
function getStudentRegistrationNo(student) {
  if (!student) return '';
  return String(
    student.registrationNo || 
    student.regNo || 
    student.id || 
    student['Student ID'] || 
    student.studentId || 
    ''
  ).trim();
}

// Natural numerical sort preserving displayed format
function naturalSortStudents(students) {
  return [...students].sort((a, b) => {
    const regA = getStudentRegistrationNo(a);
    const regB = getStudentRegistrationNo(b);
    return regA.localeCompare(regB, undefined, { numeric: true, sensitivity: 'base' });
  });
}

// Pre-flight check & summary
function generatePreFlightSummary(students) {
  const sorted = naturalSortStudents(students);
  const total = sorted.length;
  const seenRegs = new Set();
  const duplicates = [];
  const missingRegs = [];
  const recordsWithIssues = [];

  sorted.forEach((s, idx) => {
    const reg = getStudentRegistrationNo(s);
    if (!reg) {
      missingRegs.push({ index: idx + 1, name: s.fullName || s.name || 'Unknown' });
      recordsWithIssues.push({ student: s, reason: 'Missing Registration Number' });
    } else {
      if (seenRegs.has(reg)) {
        duplicates.push({ reg, name: s.fullName || s.name || 'Unknown' });
        recordsWithIssues.push({ student: s, reason: `Duplicate Registration Number ${reg}` });
      }
      seenRegs.add(reg);
    }

    if (!s.fullName && !s.name) {
      recordsWithIssues.push({ student: s, reason: 'Missing Candidate Name' });
    }
    if (!s.chestNo) {
      recordsWithIssues.push({ student: s, reason: 'Missing Chest Number' });
    }
    if (!s.team && !s.teamName) {
      recordsWithIssues.push({ student: s, reason: 'Missing Team' });
    }
  });

  const cardsPerPage = 21; // 3 cols x 7 rows
  const totalPages = Math.ceil(total / cardsPerPage);

  return {
    totalEligibleStudents: total,
    totalCardsGenerated: total,
    totalPages,
    firstRegNo: total > 0 ? getStudentRegistrationNo(sorted[0]) : 'N/A',
    lastRegNo: total > 0 ? getStudentRegistrationNo(sorted[total - 1]) : 'N/A',
    missingRecordsCount: missingRegs.length,
    missingRecords: missingRegs,
    duplicateRecordsCount: duplicates.length,
    duplicateRecords: duplicates,
    recordsWithIssuesCount: recordsWithIssues.length,
    recordsWithIssues,
    isCompleteAndValid: missingRegs.length === 0 && duplicates.length === 0 && recordsWithIssues.length === 0,
    sortedStudents: sorted
  };
}

async function renderCardImage(student, masterBuffer) {
  const verifyUrl = `https://dalenziafest.in/#verify?chest=${encodeURIComponent(student.chestNo || '')}&id=${encodeURIComponent(getStudentRegistrationNo(student))}`;
  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    errorCorrectionLevel: 'Q',
    margin: 3,
    width: 206
  });

  const rawCat = student.category || student.classCategory || 'Senior';
  const isSub = rawCat.toLowerCase().includes('sub');
  const catFontSize = isSub ? 13 : 14;
  const cleanChest = String(student.chestNo || '').replace(/^C-/, '');

  const svg = `
<svg width="1024" height="585" viewBox="0 0 1024 585" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&amp;display=swap');
      .name-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 40px; fill: #FFFFFF; dominant-baseline: alphabetic; }
      .team-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 16.5px; fill: #1C1917; text-anchor: middle; dominant-baseline: central; letter-spacing: 0.3px; }
      .cat-text { font-family: 'Montserrat', sans-serif; font-weight: 700; font-size: ${catFontSize}px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
      .chest-num { font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 38px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
    </style>
  </defs>
  <text x="159" y="255" class="name-text">${student.fullName || student.name || 'Candidate'}</text>
  <text x="245" y="285" class="team-text">TEAM: ${(student.team || student.teamName || 'DYNAMOS').toUpperCase()}</text>
  <text x="418.5" y="285" class="cat-text">Category: ${rawCat}</text>
  <text x="378" y="334.5" class="chest-num">${cleanChest}</text>
</svg>
`;

  return sharp(masterBuffer)
    .composite([
      { input: qrBuffer, left: 677, top: 111 },
      { input: Buffer.from(svg), left: 0, top: 0 }
    ])
    .png()
    .toBuffer();
}

async function runBulkTest() {
  console.log('=== STARTING A3 BULK ID CARD PDF GENERATION TEST ===\n');

  // Load official festivalStore
  const storePath = path.join(__dirname, '../src/admin/data/festivalStore.js');
  const storeContent = fs.readFileSync(storePath, 'utf8');
  const m = storeContent.match(/INITIAL_REGISTERED_STUDENTS\s*=\s*\[([\s\S]*?)\];/);
  if (!m) throw new Error('Could not find INITIAL_REGISTERED_STUDENTS in festivalStore.js');

  const rawStudents = eval('[' + m[1] + ']');
  console.log(`Loaded ${rawStudents.length} official candidates from festivalStore.js`);

  // Run pre-flight check
  const summary = generatePreFlightSummary(rawStudents);
  console.log('\n--- Pre-Flight Generation Summary ---');
  console.log('Total Eligible Students:', summary.totalEligibleStudents);
  console.log('Total Cards to Generate:', summary.totalCardsGenerated);
  console.log('Total A3 Pages:', summary.totalPages);
  console.log('First Registration No:', summary.firstRegNo);
  console.log('Last Registration No:', summary.lastRegNo);
  console.log('Missing Records Count:', summary.missingRecordsCount);
  console.log('Duplicate Records Count:', summary.duplicateRecordsCount);
  console.log('Records Requiring Correction:', summary.recordsWithIssuesCount);
  console.log('All Records Valid & Complete?', summary.isCompleteAndValid);

  if (!summary.isCompleteAndValid) {
    console.error('Pre-flight validation failed!', summary.recordsWithIssues);
    process.exit(1);
  }

  const sortedStudents = summary.sortedStudents;

  // Master template
  const masterPath = path.join(__dirname, '../public/assets/brand/official_id_card_master_template.png');
  const masterBuffer = fs.readFileSync(masterPath);

  // A3 dimensions in mm (Portrait: 297 x 420 mm)
  const a3WidthMm = 297;
  const a3HeightMm = 420;
  const cardWidthMm = 88.9;
  const cardHeightMm = 50.8;
  const gapMm = 3;
  const cols = 3;
  const rows = 7;
  const cardsPerPage = cols * rows; // 21

  const gridWidthMm = cols * cardWidthMm + (cols - 1) * gapMm;
  const gridHeightMm = rows * cardHeightMm + (rows - 1) * gapMm;
  const startXMm = (a3WidthMm - gridWidthMm) / 2;
  const startYMm = (a3HeightMm - gridHeightMm) / 2;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [a3WidthMm, a3HeightMm],
    compress: true
  });

  const totalPages = Math.ceil(sortedStudents.length / cardsPerPage);
  let studentIdx = 0;

  console.log(`\nGenerating ${totalPages} A3 PDF sheets (21 cards/sheet)...`);

  const pageReports = [];

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) doc.addPage([a3WidthMm, a3HeightMm], 'portrait');

    const pageStartIndex = studentIdx;
    const pageStartReg = getStudentRegistrationNo(sortedStudents[studentIdx]);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (studentIdx >= sortedStudents.length) break;

        const student = sortedStudents[studentIdx];
        const xMm = startXMm + c * (cardWidthMm + gapMm);
        const yMm = startYMm + r * (cardHeightMm + gapMm);

        const cardPng = await renderCardImage(student, masterBuffer);
        const cardBase64 = cardPng.toString('base64');

        doc.addImage(`data:image/png;base64,${cardBase64}`, 'PNG', xMm, yMm, cardWidthMm, cardHeightMm);

        // Vector Crop marks
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.15);
        const len = 4, off = 1.2;
        doc.line(xMm - off - len, yMm, xMm - off, yMm);
        doc.line(xMm, yMm - off - len, xMm, yMm - off);
        doc.line(xMm + cardWidthMm + off, yMm, xMm + cardWidthMm + off + len, yMm);
        doc.line(xMm + cardWidthMm, yMm - off - len, xMm + cardWidthMm, yMm - off);
        doc.line(xMm - off - len, yMm + cardHeightMm, xMm - off, yMm + cardHeightMm);
        doc.line(xMm, yMm + cardHeightMm + off, xMm, yMm + cardHeightMm + off + len);
        doc.line(xMm + cardWidthMm + off, yMm + cardHeightMm, xMm + cardWidthMm + off + len, yMm + cardHeightMm);
        doc.line(xMm + cardWidthMm, yMm + cardHeightMm + off, xMm + cardWidthMm, yMm + cardHeightMm + off + len);

        studentIdx++;
      }
    }

    const pageEndIndex = studentIdx - 1;
    const pageEndReg = getStudentRegistrationNo(sortedStudents[pageEndIndex]);
    const cardsOnPage = pageEndIndex - pageStartIndex + 1;

    // Header info
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    const headerTitle = `DALENZIA FEST 2K26 — OFFICIAL ID CARDS • A3 SHEET ${page + 1} OF ${totalPages} (CARDS ${pageStartIndex + 1}–${pageEndIndex + 1} • ${pageStartReg} TO ${pageEndReg})`;
    doc.text(headerTitle, startXMm, startYMm - 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(120, 120, 120);
    doc.text('Print at 100% scale (no scaling) on A3 300gsm Art Board • Trim along crop marks', a3WidthMm - startXMm, startYMm - 6, { align: 'right' });

    // Footer info
    doc.setFontSize(6.5);
    doc.setTextColor(140, 140, 140);
    doc.text('DALAILUSSUNNA DARS • PERUMPADAPPU - AYIROOR - MALAPPURAM 679580 • 2026 DEC 21, 22, 23', startXMm, a3HeightMm - 8);
    doc.text(`Registration-Order Continuous Imposition • Page ${page + 1} of ${totalPages}`, a3WidthMm - startXMm, a3HeightMm - 8, { align: 'right' });

    pageReports.push({
      page: page + 1,
      cardsCount: cardsOnPage,
      startCard: pageStartIndex + 1,
      endCard: pageEndIndex + 1,
      startReg: pageStartReg,
      endReg: pageEndReg
    });

    console.log(`Page ${page + 1}: ${cardsOnPage} cards (${pageStartReg} to ${pageEndReg})`);
  }

  // Save generated PDF
  const outputPdfPath = path.join(__dirname, '../public/assets/DALENZIA_2K26_ALL_STUDENTS_A3.pdf');
  const pdfBytes = doc.output('arraybuffer');
  fs.writeFileSync(outputPdfPath, Buffer.from(pdfBytes));
  console.log(`\nSaved complete A3 PDF to: ${outputPdfPath} (${(pdfBytes.byteLength / 1024 / 1024).toFixed(2)} MB)`);

  // Verify page continuity
  console.log('\n--- Page Continuity Verification ---');
  let continuityOk = true;
  for (let i = 0; i < pageReports.length - 1; i++) {
    const curr = pageReports[i];
    const next = pageReports[i + 1];
    const currLastNum = parseInt(curr.endReg.replace(/\D/g, ''), 10);
    const nextFirstNum = parseInt(next.startReg.replace(/\D/g, ''), 10);
    if (currLastNum + 1 !== nextFirstNum) {
      console.error(`Discontinuity detected between Page ${curr.page} and Page ${next.page}: ${curr.endReg} -> ${next.startReg}`);
      continuityOk = false;
    } else {
      console.log(`Page ${curr.page} -> Page ${next.page}: Continuous (${curr.endReg} -> ${next.startReg})`);
    }
  }

  if (!continuityOk) throw new Error('Page continuity failed!');

  // Generate Sample A3 Sheet Preview image for Sheet 1
  console.log('\nGenerating visual A3 Sheet 1 preview image...');
  const pxPerMm = 4;
  const sheetW = a3WidthMm * pxPerMm;
  const sheetH = a3HeightMm * pxPerMm;
  const cardW = cardWidthMm * pxPerMm;
  const cardH = cardHeightMm * pxPerMm;
  const gap = gapMm * pxPerMm;
  const gridW = cols * cardW + (cols - 1) * gap;
  const gridH = rows * cardH + (rows - 1) * gap;
  const startX = (sheetW - gridW) / 2;
  const startY = (sheetH - gridH) / 2;

  let sheetCardsSvg = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx >= sortedStudents.length) break;
      const s = sortedStudents[idx];
      const x = startX + c * (cardW + gap);
      const y = startY + r * (cardH + gap);

      const cardPng = await renderCardImage(s, masterBuffer);
      sheetCardsSvg += `<image href="data:image/png;base64,${cardPng.toString('base64')}" x="${x}" y="${y}" width="${cardW}" height="${cardH}" />\n`;

      const lenPx = 4 * pxPerMm;
      const offPx = 1.2 * pxPerMm;
      const stroke = `stroke="#999999" stroke-width="1"`;
      sheetCardsSvg += `<line x1="${x - offPx - lenPx}" y1="${y}" x2="${x - offPx}" y2="${y}" ${stroke} />`;
      sheetCardsSvg += `<line x1="${x}" y1="${y - offPx - lenPx}" x2="${x}" y2="${y - offPx}" ${stroke} />`;
      sheetCardsSvg += `<line x1="${x + cardW + offPx}" y1="${y}" x2="${x + cardW + offPx + lenPx}" y2="${y}" ${stroke} />`;
      sheetCardsSvg += `<line x1="${x + cardW}" y1="${y - offPx - lenPx}" x2="${x + cardW}" y2="${y - offPx}" ${stroke} />`;
      sheetCardsSvg += `<line x1="${x - offPx - lenPx}" y1="${y + cardH}" x2="${x - offPx}" y2="${y + cardH}" ${stroke} />`;
      sheetCardsSvg += `<line x1="${x}" y1="${y + cardH + offPx}" x2="${x}" y2="${y + cardH + offPx + lenPx}" ${stroke} />`;
      sheetCardsSvg += `<line x1="${x + cardW + offPx}" y1="${y + cardH}" x2="${x + cardW + offPx + lenPx}" y2="${y + cardH}" ${stroke} />`;
      sheetCardsSvg += `<line x1="${x + cardW}" y1="${y + cardH + offPx}" x2="${x + cardW}" y2="${y + cardH + offPx + lenPx}" ${stroke} />`;
    }
  }

  const p1 = pageReports[0];
  const sheetSvg = `
<svg width="${sheetW}" height="${sheetH}" viewBox="0 0 ${sheetW} ${sheetH}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="${sheetW}" height="${sheetH}" fill="#FAFAF9" stroke="#E7E5E4" stroke-width="2" />
  <text x="${startX}" y="${startY - 24}" fill="#44403C" font-family="'Montserrat', sans-serif" font-weight="700" font-size="14" letter-spacing="1">DALENZIA FEST 2K26 — OFFICIAL ID CARDS • A3 SHEET 1 OF ${totalPages} (${p1.startReg} TO ${p1.endReg})</text>
  <text x="${sheetW - startX}" y="${startY - 24}" fill="#78716C" font-family="'Montserrat', sans-serif" font-weight="500" font-size="11" text-anchor="end">Continuous Registration-Order Imposition • 100% Scale</text>
  <rect x="${startX - 6}" y="${startY - 6}" width="${gridW + 12}" height="${gridH + 12}" fill="none" stroke="#E5A91A" stroke-width="0.75" stroke-dasharray="4,4" opacity="0.6" />
  ${sheetCardsSvg}
  <text x="${startX}" y="${sheetH - 30}" fill="#A8A29E" font-family="'Montserrat', sans-serif" font-size="10">DALAILUSSUNNA DARS • PERUMPADAPPU - AYIROOR - MALAPPURAM 679580 • 2026 DEC 21, 22, 23</text>
  <text x="${sheetW - startX}" y="${sheetH - 30}" fill="#A8A29E" font-family="'Montserrat', sans-serif" font-size="10" text-anchor="end">Format: A3 Portrait (297 × 420 mm) • Imposition: 3 Cols × 7 Rows = 21 Cards</text>
</svg>
`;

  const sheetSamplePath = path.join(__dirname, '../public/assets/official_approved_a3_sheet_sample.png');
  await sharp(Buffer.from(sheetSvg)).png().toFile(sheetSamplePath);
  console.log('Saved updated official A3 sheet sample to:', sheetSamplePath);

  // Copy to brain artifact directory
  const artifactDir = 'C:/Users/hp/.gemini/antigravity/brain/113c6a96-d94f-47cb-95b8-9cb4b6523d4d';
  fs.copyFileSync(sheetSamplePath, path.join(artifactDir, 'official_approved_a3_sheet_sample.png'));

  console.log('\n=== A3 BULK TEST COMPLETED WITH 100% SUCCESS ===');
}

runBulkTest().catch(console.error);
