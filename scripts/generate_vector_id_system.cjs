const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const qrcode = require('qrcode');
const opentype = require('opentype.js');

// 1. Load Fonts
const fontExtraBoldBuf = fs.readFileSync('asset/fonts/Montserrat-ExtraBold.ttf');
const fontExtraBold = opentype.parse(fontExtraBoldBuf.buffer.slice(fontExtraBoldBuf.byteOffset, fontExtraBoldBuf.byteOffset + fontExtraBoldBuf.byteLength));

const fontSemiBoldBuf = fs.readFileSync('asset/fonts/Montserrat-SemiBold.ttf');
const fontSemiBold = opentype.parse(fontSemiBoldBuf.buffer.slice(fontSemiBoldBuf.byteOffset, fontSemiBoldBuf.byteOffset + fontSemiBoldBuf.byteLength));

const fontBoldBuf = fs.readFileSync('asset/fonts/Montserrat-Bold.ttf');
const fontBold = opentype.parse(fontBoldBuf.buffer.slice(fontBoldBuf.byteOffset, fontBoldBuf.byteOffset + fontBoldBuf.byteLength));

// 2. Official Student Roster (46 Registered Students sorted by Registration Number)
const festivalStoreCode = fs.readFileSync('src/admin/data/festivalStore.js', 'utf8');
const studentJsonMatch = festivalStoreCode.match(/export const INITIAL_REGISTERED_STUDENTS = (\[[\s\S]*?\]);/);
let students = JSON.parse(studentJsonMatch[1]);

// Natural sort by ID (Registration Number)
students.sort((a, b) => {
  const numA = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
  const numB = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
  return numA - numB;
});

console.log(`Loaded and sorted ${students.length} official student records: ${students[0].id} to ${students[students.length - 1].id}`);

// Layout Constants
const CARD_W = 252.0;
const CARD_H = 144.0;

// A3 Portrait Dimensions in Points (ISO A3: 297mm x 420mm)
const A3_WIDTH = 841.8897637795277;
const A3_HEIGHT = 1190.5511811023623;

// Exact Grid Coordinates (3 Columns x 7 Rows = 21 Cards per Page)
const COL_X = [
  34.4409448818897062,
  294.9448818897637352,
  555.4488188976378069
];

const ROW_Y = [
  980.7874015748031979,
  828.2834645669291831,
  675.7795275590550546,
  523.2755905511811534,
  370.7716535433071385,
  218.267716535433181,
  65.763779527559196
];

// Helper: Convert OpenType commands to pure Cubic SVG Path (avoiding pdf-lib Q parser bug)
function commandsToCubicSvgPath(cmds) {
  let currX = 0, currY = 0;
  let d = [];
  cmds.forEach(cmd => {
    if (cmd.type === 'M') {
      currX = cmd.x;
      currY = cmd.y;
      d.push(`M ${currX.toFixed(3)} ${currY.toFixed(3)}`);
    } else if (cmd.type === 'L') {
      currX = cmd.x;
      currY = cmd.y;
      d.push(`L ${currX.toFixed(3)} ${currY.toFixed(3)}`);
    } else if (cmd.type === 'C') {
      currX = cmd.x;
      currY = cmd.y;
      d.push(`C ${cmd.x1.toFixed(3)} ${cmd.y1.toFixed(3)} ${cmd.x2.toFixed(3)} ${cmd.y2.toFixed(3)} ${currX.toFixed(3)} ${currY.toFixed(3)}`);
    } else if (cmd.type === 'Q') {
      const qx = cmd.x1;
      const qy = cmd.y1;
      const endX = cmd.x;
      const endY = cmd.y;
      const cx1 = currX + (2/3) * (qx - currX);
      const cy1 = currY + (2/3) * (qy - currY);
      const cx2 = endX + (2/3) * (qx - endX);
      const cy2 = endY + (2/3) * (qy - endY);
      currX = endX;
      currY = endY;
      d.push(`C ${cx1.toFixed(3)} ${cy1.toFixed(3)} ${cx2.toFixed(3)} ${cy2.toFixed(3)} ${currX.toFixed(3)} ${currY.toFixed(3)}`);
    } else if (cmd.type === 'Z') {
      d.push('Z');
    }
  });
  return d.join(' ');
}

// Helper: Generate exact Rounded Rectangle SVG Path with cubic beziers
function getRoundedRectSvgPath(x, y, w, h, r) {
  const k = r * 0.55228475;
  return `M ${(x + r).toFixed(3)} ${y.toFixed(3)} ` +
    `L ${(x + w - r).toFixed(3)} ${y.toFixed(3)} ` +
    `C ${(x + w - r + k).toFixed(3)} ${y.toFixed(3)} ${(x + w).toFixed(3)} ${(y + r - k).toFixed(3)} ${(x + w).toFixed(3)} ${(y + r).toFixed(3)} ` +
    `L ${(x + w).toFixed(3)} ${(y + h - r).toFixed(3)} ` +
    `C ${(x + w).toFixed(3)} ${(y + h - r + k).toFixed(3)} ${(x + w - r + k).toFixed(3)} ${(y + h).toFixed(3)} ${(x + w - r).toFixed(3)} ${(y + h).toFixed(3)} ` +
    `L ${(x + r).toFixed(3)} ${(y + h).toFixed(3)} ` +
    `C ${(x + r - k).toFixed(3)} ${(y + h).toFixed(3)} ${x.toFixed(3)} ${(y + h - r + k).toFixed(3)} ${x.toFixed(3)} ${(y + h - r).toFixed(3)} ` +
    `L ${x.toFixed(3)} ${(y + r).toFixed(3)} ` +
    `C ${x.toFixed(3)} ${(y + r - k).toFixed(3)} ${(x + r - k).toFixed(3)} ${y.toFixed(3)} ${(x + r).toFixed(3)} ${y.toFixed(3)} ` +
    `Z`;
}

function normalizeVectorTeamName(rawName, teamId = '') {
  const s = String(rawName || '').trim().toLowerCase();
  if (teamId === 'team-1' || s.includes('dazzler') || (s.includes('victoria') || s.includes('najmova')) || s === 'team 1') {
    return 'NAJMOVA';
  }
  if (teamId === 'team-2' || s.includes('dynamo') || (s.includes('phoenix') || s.includes('hikmora')) || s === 'team 2') {
    return 'HIKMORA';
  }
  return rawName ? String(rawName).trim().toUpperCase() : 'HIKMORA';
}

// Draw Complete 100% Vector Card on a PDF Page at (X, Y)
function drawVectorCard(page, embeddedMasterCard, student, originX, originY) {
  // 1. Draw Master Vector Artwork (Form XObject: logos, emblems, ribbons, curves, gradients, date/venue text)
  page.drawPage(embeddedMasterCard, {
    x: originX,
    y: originY,
    width: CARD_W,
    height: CARD_H
  });

  // 2. Participant Name (Montserrat ExtraBold - White)
  let nameSize = 12.35;
  let nameWidth = fontExtraBold.getAdvanceWidth(student.name, nameSize);
  const maxNameWidth = 120;
  if (nameWidth > maxNameWidth) {
    nameSize = nameSize * (maxNameWidth / nameWidth);
    nameWidth = maxNameWidth;
  }
  const nameCmds = fontExtraBold.getPath(student.name, 0, 0, nameSize).commands;
  const namePath = commandsToCubicSvgPath(nameCmds);
  page.drawSvgPath(namePath, {
    x: originX + 38.242,
    y: originY + 80.300,
    color: rgb(1, 1, 1)
  });

  // 3. Team Name (Montserrat SemiBold - Maroon inside Yellow Pill)
  const rawTeam = normalizeVectorTeamName(student.teamName || student.team, student.teamId).toUpperCase();
  const teamText = `TEAM: ${rawTeam}`;
  let teamSize = 4.45;
  let teamWidth = fontSemiBold.getAdvanceWidth(teamText, teamSize);
  const maxTeamWidth = 39;
  if (teamWidth > maxTeamWidth) {
    teamSize = teamSize * (maxTeamWidth / teamWidth);
    teamWidth = maxTeamWidth;
  }
  const teamCmds = fontSemiBold.getPath(teamText, 0, 0, teamSize).commands;
  const teamPath = commandsToCubicSvgPath(teamCmds);
  const teamX = 60.374 - teamWidth / 2;
  page.drawSvgPath(teamPath, {
    x: originX + teamX,
    y: originY + 72.435,
    color: rgb(0.349, 0.016, 0.039)
  });

  // 4. Category (Montserrat SemiBold - White inside Outlined Pill)
  const catText = `Category: ${student.classCategory || student.category || 'Senior'}`;
  let catSize = 3.90;
  let catWidth = fontSemiBold.getAdvanceWidth(catText, catSize);
  const maxCatWidth = 36;
  if (catWidth > maxCatWidth) {
    catSize = catSize * (maxCatWidth / catWidth);
    catWidth = maxCatWidth;
  }
  const catCmds = fontSemiBold.getPath(catText, 0, 0, catSize).commands;
  const catPath = commandsToCubicSvgPath(catCmds);
  const catX = 103.059 - catWidth / 2;
  page.drawSvgPath(catPath, {
    x: originX + catX,
    y: originY + 72.435,
    color: rgb(1, 1, 1)
  });

  // =========================================================================
  // 5. RESTORED: CHEST NUMBER & LABEL (Positioned inside master artwork boxes)
  // =========================================================================
  // 5a. Exact "CHEST NO." text in Deep Maroon (#59040A) inside master white box
  // Font: Montserrat ExtraBold, Size: 4.5657 pt, Baseline: Y = 59.747, Left: X = 51.748
  const chestLabelCmds = fontExtraBold.getPath('CHEST NO.', 0, 0, 4.5657).commands;
  const chestLabelPath = commandsToCubicSvgPath(chestLabelCmds);
  page.drawSvgPath(chestLabelPath, {
    x: originX + 51.748,
    y: originY + 59.747,
    color: rgb(0.349, 0.016, 0.039)
  });

  // 5b. Chest Number Digits (Montserrat ExtraBold - Cream Gold inside master Dark Box)
  const chestDigits = String(student.chestNo || '').replace(/^C-/, '') || '101';
  const chestSize = 9.9441;
  const chestWidth = fontExtraBold.getAdvanceWidth(chestDigits, chestSize);
  const chestCmds = fontExtraBold.getPath(chestDigits, 0, 0, chestSize).commands;
  const chestPath = commandsToCubicSvgPath(chestCmds);
  const chestX = 93.090 - chestWidth / 2;
  page.drawSvgPath(chestPath, {
    x: originX + chestX,
    y: originY + 58.200,
    color: rgb(1, 0.984, 0.843)
  });

  // =========================================================================
  // 6. INDIVIDUAL VECTOR QR CODE (White panel center: X = 191.470, Y = 91.901)
  // =========================================================================
  const cleanChest = String(student.chestNo || '').replace(/^C-/, '');
  const cleanId = student.id || student.studentId || 'STU-1001';
  const verifyUrl = `https://dalenziafest.in/#/verify?chest=${cleanChest}&id=${cleanId}`;
  
  const qr = qrcode.create(verifyUrl, { errorCorrectionLevel: 'M' });
  const qrSize = 41.5;
  const modSize = qrSize / qr.modules.size;
  const qrLeft = originX + 191.470 - qrSize / 2;
  const qrBottom = originY + 91.901 - qrSize / 2;

  for (let r = 0; r < qr.modules.size; r++) {
    for (let c = 0; c < qr.modules.size; c++) {
      if (qr.modules.get(r, c)) {
        const x = qrLeft + c * modSize;
        const y = qrBottom + (qr.modules.size - 1 - r) * modSize;
        page.drawRectangle({
          x,
          y,
          width: modSize,
          height: modSize,
          color: rgb(0, 0, 0)
        });
      }
    }
  }

  // =========================================================================
  // 7. RESTORED: "SCAN FOR VERIFICATION" TEXT BELOW QR CODE
  // =========================================================================
  // Centered directly below the QR code panel in Pure White (#FFFFFF)
  // Font: Montserrat Bold, Size: 3.80 pt, Baseline: Y = 53.843 pt
  const qrCaptionText = 'SCAN FOR VERIFICATION';
  const qrCaptionSize = 3.80;
  const qrCaptionWidth = fontBold.getAdvanceWidth(qrCaptionText, qrCaptionSize);
  const qrCaptionCmds = fontBold.getPath(qrCaptionText, 0, 0, qrCaptionSize).commands;
  const qrCaptionPath = commandsToCubicSvgPath(qrCaptionCmds);
  const qrCaptionX = 191.470 - qrCaptionWidth / 2;
  page.drawSvgPath(qrCaptionPath, {
    x: originX + qrCaptionX,
    y: originY + 53.843,
    color: rgb(1, 1, 1)
  });
}

// Draw Precision Crop Marks for a Card at (X, Y)
function drawCropMarks(page, x, y, w, h) {
  const markColor = rgb(0.71, 0.71, 0.71);
  const thickness = 0.425;
  const len = 11.34;
  const offset = 3.40;

  // Top-Left
  page.drawLine({ start: { x: x - offset - len, y: y + h }, end: { x: x - offset, y: y + h }, thickness, color: markColor });
  page.drawLine({ start: { x, y: y + h + offset + len }, end: { x, y: y + h + offset }, thickness, color: markColor });

  // Top-Right
  page.drawLine({ start: { x: x + w + offset, y: y + h }, end: { x: x + w + offset + len, y: y + h }, thickness, color: markColor });
  page.drawLine({ start: { x: x + w, y: y + h + offset + len }, end: { x: x + w, y: y + h + offset }, thickness, color: markColor });

  // Bottom-Left
  page.drawLine({ start: { x: x - offset - len, y }, end: { x: x - offset, y }, thickness, color: markColor });
  page.drawLine({ start: { x, y: y - offset - len }, end: { x, y: y - offset }, thickness, color: markColor });

  // Bottom-Right
  page.drawLine({ start: { x: x + w + offset, y }, end: { x: x + w + offset + len, y }, thickness, color: markColor });
  page.drawLine({ start: { x: x + w, y: y - offset - len }, end: { x: x + w, y: y - offset }, thickness, color: markColor });
}

async function buildAllDeliverables() {
  const masterBytes = fs.readFileSync('asset/Dalenzia2K26_IDCard_CleanMaster.pdf');
  
  if (!fs.existsSync('output')) fs.mkdirSync('output', { recursive: true });
  if (!fs.existsSync('output/individual_cards')) fs.mkdirSync('output/individual_cards', { recursive: true });

  // =========================================================================
  // DELIVERABLE 1: Sample Single Card Vector PDF (Student 1: Noufal STU-1001)
  // =========================================================================
  {
    const singleDoc = await PDFDocument.create();
    const [embeddedMaster] = await singleDoc.embedPdf(await PDFDocument.load(masterBytes), [0]);
    const singlePage = singleDoc.addPage([CARD_W, CARD_H]);
    drawVectorCard(singlePage, embeddedMaster, students[0], 0, 0);

    const singlePdfBytes = await singleDoc.save();
    fs.writeFileSync('output/Dalenzia2K26_Sample_IDCard_STU-1001.pdf', singlePdfBytes);
    console.log('Saved Deliverable 1: output/Dalenzia2K26_Sample_IDCard_STU-1001.pdf');
  }

  // =========================================================================
  // DELIVERABLE 2 & 3: High-Quality Vector A3 PDF (Complete 3 Sheets, 46 Students)
  // =========================================================================
  {
    const a3Doc = await PDFDocument.create();
    const [embeddedMaster] = await a3Doc.embedPdf(await PDFDocument.load(masterBytes), [0]);
    const fontHelvetica = await a3Doc.embedFont(StandardFonts.Helvetica);
    const fontHelveticaBold = await a3Doc.embedFont(StandardFonts.HelveticaBold);

    const CARDS_PER_PAGE = 21;
    const totalPages = Math.ceil(students.length / CARDS_PER_PAGE);

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const pageNumber = pageIdx + 1;
      const startIdx = pageIdx * CARDS_PER_PAGE;
      const endIdx = Math.min(startIdx + CARDS_PER_PAGE, students.length);
      const pageStudents = students.slice(startIdx, endIdx);

      const a3Page = a3Doc.addPage([A3_WIDTH, A3_HEIGHT]);

      // Header Text
      const headerTitle = `DALENZIA FEST 2K26 — OFFICIAL CANDIDATE ID CARDS — A3 SHEET ${pageNumber} OF ${totalPages} (CARDS ${startIdx + 1}–${endIdx} • ${pageStudents[0].id} TO ${pageStudents[pageStudents.length - 1].id})`;
      a3Page.drawText(headerTitle, {
        x: COL_X[0],
        y: 1141.8,
        size: 8,
        font: fontHelveticaBold,
        color: rgb(0.235, 0.235, 0.235)
      });

      const headerSub = `Print at 100% scale (no scaling) on A3 300gsm Art Board — Trim along crop marks`;
      a3Page.drawText(headerSub, {
        x: 520,
        y: 1141.8,
        size: 7,
        font: fontHelvetica,
        color: rgb(0.471, 0.471, 0.471)
      });

      // Footer Text
      const footerLeft = `DALAILUSSUNNA DARS — PERUMPADAPPU - AYIROOR - MALAPPURAM 679580 — 2026 DEC 21, 22, 23`;
      a3Page.drawText(footerLeft, {
        x: COL_X[0],
        y: 22.7,
        size: 6.5,
        font: fontHelvetica,
        color: rgb(0.549, 0.549, 0.549)
      });

      const footerRight = `Registration-Order Continuous Imposition — Page ${pageNumber} of ${totalPages}`;
      a3Page.drawText(footerRight, {
        x: 635,
        y: 22.7,
        size: 6.5,
        font: fontHelvetica,
        color: rgb(0.549, 0.549, 0.549)
      });

      // Layout Cards & Crop Marks
      pageStudents.forEach((st, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const originX = COL_X[col];
        const originY = ROW_Y[row];

        // Draw Card
        drawVectorCard(a3Page, embeddedMaster, st, originX, originY);

        // Draw Crop Marks
        drawCropMarks(a3Page, originX, originY, CARD_W, CARD_H);
      });
    }

    const a3PdfBytes = await a3Doc.save();
    fs.writeFileSync('output/DALENZIA_2K26_Official_ID_Cards_A3_PORTRAIT_VECTOR.pdf', a3PdfBytes);
    fs.mkdirSync('public/downloads', { recursive: true });
    fs.writeFileSync('public/downloads/DALENZIA_2K26_Official_ID_Cards_A3_PORTRAIT_VECTOR.pdf', a3PdfBytes);
    console.log(`Saved Deliverable 3: output & public/downloads/DALENZIA_2K26_Official_ID_Cards_A3_PORTRAIT_VECTOR.pdf (${(a3PdfBytes.length / (1024 * 1024)).toFixed(2)} MB)`);

    // Also save Sample A3 Sheet 1 separately for immediate sample review
    const sampleSheet1Doc = await PDFDocument.create();
    const [embeddedSheet1] = await sampleSheet1Doc.copyPages(a3Doc, [0]);
    sampleSheet1Doc.addPage(embeddedSheet1);
    const sampleSheet1Bytes = await sampleSheet1Doc.save();
    fs.writeFileSync('output/Dalenzia2K26_Sample_A3_Sheet_1.pdf', sampleSheet1Bytes);
    fs.writeFileSync('public/downloads/Dalenzia2K26_Sample_A3_Sheet_1.pdf', sampleSheet1Bytes);
    console.log('Saved Deliverable 2: output & public/downloads/Dalenzia2K26_Sample_A3_Sheet_1.pdf');
  }

  // =========================================================================
  // DELIVERABLE 4: All 46 Individual Vector PDFs
  // =========================================================================
  {
    for (const st of students) {
      const doc = await PDFDocument.create();
      const [emb] = await doc.embedPdf(await PDFDocument.load(masterBytes), [0]);
      const p = doc.addPage([CARD_W, CARD_H]);
      drawVectorCard(p, emb, st, 0, 0);

      const bytes = await doc.save();
      const safeName = (st.name || 'student').replace(/[^a-zA-Z0-9_\-]/g, '_');
      const filename = `${st.chestNo}_${st.id}_${safeName}.pdf`;
      fs.writeFileSync(path.join('output/individual_cards', filename), bytes);
      if (st.id === 'STU-1001') {
        fs.writeFileSync('public/downloads/Dalenzia2K26_Sample_IDCard_STU-1001.pdf', bytes);
      }
    }
    console.log(`Saved Deliverable 4: 46 Individual Vector PDFs in output/individual_cards/`);
  }

  // =========================================================================
  // DELIVERABLE 5: Master Illustrator-Compatible Copy
  // =========================================================================
  {
    fs.copyFileSync('asset/Dalenzia2K26_IDCard_CleanMaster.pdf', 'output/Dalenzia2K26_IDCard_Master_Template.ai');
    console.log('Saved Deliverable 5: output/Dalenzia2K26_IDCard_Master_Template.ai');
  }
}

buildAllDeliverables().then(() => {
  console.log('ALL DELIVERABLES RE-GENERATED SUCCESSFULLY WITH RESTORED CHEST NO & SCAN FOR VERIFICATION!');
}).catch(console.error);
