/**
 * DALENZIA FEST 2K26 - Print-Ready PDF & Batch Export Service
 * 
 * Official Template Imposition:
 * - Card Aspect Ratio: 1024 x 585 (88.9 x 50.8 mm)
 * - Imposition: A3 Portrait (3 cols x 7 rows = 21 cards/sheet), Vector crop marks
 * - 300+ DPI Raster rendering with 2x canvas (2048 x 1170 px)
 * - Registration Number Order: Continuous, natural numerical sorting across page breaks
 * - Support for All-Student, Team-wise, Category-wise, and Single Card PDF generation
 */

import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import opentype from 'opentype.js';
import QRCode from 'qrcode';
import { ID_CARD_CONFIG } from '../config/idCardConfig.js';
import { renderStudentCardToCanvas } from './idCardCanvasRenderer.js';
import { normalizeIdCardTeamName } from './idCardVerificationService.js';

const VECTOR_CARD_W = 252.0;
const VECTOR_CARD_H = 144.0;
const VECTOR_A3_WIDTH = 841.8897637795277;
const VECTOR_A3_HEIGHT = 1190.5511811023623;
const VECTOR_COL_X = [34.4409448818897062, 294.9448818897637352, 555.4488188976378069];
const VECTOR_ROW_Y = [
  980.7874015748031979,
  828.2834645669291831,
  675.7795275590550546,
  523.2755905511811534,
  370.7716535433071385,
  218.267716535433181,
  65.763779527559196
];

let cachedVectorAssetsPromise = null;

async function loadVectorIdCardAssets() {
  if (typeof fetch !== 'function') {
    throw new Error('Vector ID assets require browser fetch support.');
  }
  if (!cachedVectorAssetsPromise) {
    cachedVectorAssetsPromise = (async () => {
      const fetchBytes = async (url) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to fetch vector asset ${url} (${res.status})`);
        return new Uint8Array(await res.arrayBuffer());
      };

      const [masterBytes, extraBoldBuf, semiBoldBuf, boldBuf] = await Promise.all([
        fetchBytes('/assets/idcard/Dalenzia2K26_IDCard_CleanMaster.pdf'),
        fetchBytes('/assets/idcard/Montserrat-ExtraBold.ttf'),
        fetchBytes('/assets/idcard/Montserrat-SemiBold.ttf'),
        fetchBytes('/assets/idcard/Montserrat-Bold.ttf')
      ]);

      return {
        masterBytes,
        fontExtraBold: opentype.parse(extraBoldBuf.buffer.slice(extraBoldBuf.byteOffset, extraBoldBuf.byteOffset + extraBoldBuf.byteLength)),
        fontSemiBold: opentype.parse(semiBoldBuf.buffer.slice(semiBoldBuf.byteOffset, semiBoldBuf.byteOffset + semiBoldBuf.byteLength)),
        fontBold: opentype.parse(boldBuf.buffer.slice(boldBuf.byteOffset, boldBuf.byteOffset + boldBuf.byteLength))
      };
    })().catch((err) => {
      cachedVectorAssetsPromise = null;
      throw err;
    });
  }
  return cachedVectorAssetsPromise;
}

function commandsToCubicSvgPath(cmds) {
  let currX = 0;
  let currY = 0;
  const d = [];
  cmds.forEach((cmd) => {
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
      const cx1 = currX + (2 / 3) * (qx - currX);
      const cy1 = currY + (2 / 3) * (qy - currY);
      const cx2 = endX + (2 / 3) * (qx - endX);
      const cy2 = endY + (2 / 3) * (qy - endY);
      currX = endX;
      currY = endY;
      d.push(`C ${cx1.toFixed(3)} ${cy1.toFixed(3)} ${cx2.toFixed(3)} ${cy2.toFixed(3)} ${currX.toFixed(3)} ${currY.toFixed(3)}`);
    } else if (cmd.type === 'Z') {
      d.push('Z');
    }
  });
  return d.join(' ');
}

function drawVectorIdCard(page, embeddedMasterCard, assets, student, originX, originY) {
  const { fontExtraBold, fontSemiBold, fontBold } = assets;

  page.drawPage(embeddedMasterCard, {
    x: originX,
    y: originY,
    width: VECTOR_CARD_W,
    height: VECTOR_CARD_H
  });

  // 1. Exact Student Name from Student Database
  const displayName = String(student.fullName || student.name || 'Candidate').trim();
  let nameSize = 12.35;
  let nameWidth = fontExtraBold.getAdvanceWidth(displayName, nameSize);
  const maxNameWidth = 120;
  if (nameWidth > maxNameWidth && nameWidth > 0) {
    nameSize = nameSize * (maxNameWidth / nameWidth);
    nameWidth = maxNameWidth;
  }
  const nameCmds = fontExtraBold.getPath(displayName, 0, 0, nameSize).commands;
  const namePath = commandsToCubicSvgPath(nameCmds);
  if (namePath) {
    page.drawSvgPath(namePath, {
      x: originX + 38.242,
      y: originY + 80.300,
      color: rgb(1, 1, 1)
    });
  }

  // 2. Team Name (Montserrat SemiBold - Maroon inside Yellow Pill)
  const rawTeam = normalizeIdCardTeamName(student.team || student.teamName, student.teamId).toUpperCase();
  const teamText = `TEAM: ${rawTeam}`;
  let teamSize = 4.45;
  let teamWidth = fontSemiBold.getAdvanceWidth(teamText, teamSize);
  const maxTeamWidth = 39;
  if (teamWidth > maxTeamWidth && teamWidth > 0) {
    teamSize = teamSize * (maxTeamWidth / teamWidth);
    teamWidth = maxTeamWidth;
  }
  const teamCmds = fontSemiBold.getPath(teamText, 0, 0, teamSize).commands;
  const teamPath = commandsToCubicSvgPath(teamCmds);
  const teamX = 60.374 - teamWidth / 2;
  if (teamPath) {
    page.drawSvgPath(teamPath, {
      x: originX + teamX,
      y: originY + 72.435,
      color: rgb(0.349, 0.016, 0.039)
    });
  }

  // 3. Category (Montserrat SemiBold - White inside Outlined Pill)
  const rawCat = student.classCategory || student.category || 'Senior';
  const catText = `Category: ${typeof rawCat === 'object' ? (rawCat.displayName || rawCat.name || 'Senior') : rawCat}`;
  let catSize = 3.90;
  let catWidth = fontSemiBold.getAdvanceWidth(catText, catSize);
  const maxCatWidth = 36;
  if (catWidth > maxCatWidth && catWidth > 0) {
    catSize = catSize * (maxCatWidth / catWidth);
    catWidth = maxCatWidth;
  }
  const catCmds = fontSemiBold.getPath(catText, 0, 0, catSize).commands;
  const catPath = commandsToCubicSvgPath(catCmds);
  const catX = 103.059 - catWidth / 2;
  if (catPath) {
    page.drawSvgPath(catPath, {
      x: originX + catX,
      y: originY + 72.435,
      color: rgb(1, 1, 1)
    });
  }

  // 4. Chest Number & Label
  const chestLabelPath = commandsToCubicSvgPath(fontExtraBold.getPath('CHEST NO.', 0, 0, 4.5657).commands);
  if (chestLabelPath) {
    page.drawSvgPath(chestLabelPath, {
      x: originX + 51.748,
      y: originY + 59.747,
      color: rgb(0.349, 0.016, 0.039)
    });
  }

  const chestDigits = String(student.chestNo || '').replace(/^C-/i, '').trim() || '101';
  const chestSize = 9.9441;
  const chestWidth = fontExtraBold.getAdvanceWidth(chestDigits, chestSize);
  const chestPath = commandsToCubicSvgPath(fontExtraBold.getPath(chestDigits, 0, 0, chestSize).commands);
  const chestX = 93.090 - chestWidth / 2;
  if (chestPath) {
    page.drawSvgPath(chestPath, {
      x: originX + chestX,
      y: originY + 58.200,
      color: rgb(1, 0.984, 0.843)
    });
  }

  // 5. Individual Vector QR Code
  const regNo = getStudentRegistrationNo(student) || 'STU-1001';
  const verifyUrl = student.verificationUrl || ID_CARD_CONFIG.qr.formatUrl(student.chestNo, regNo);
  const qr = QRCode.create(verifyUrl, { errorCorrectionLevel: 'M' });
  const qrSize = 41.5;
  const modSize = qrSize / qr.modules.size;
  const qrLeft = originX + 191.470 - qrSize / 2;
  const qrBottom = originY + 91.901 - qrSize / 2;

  for (let r = 0; r < qr.modules.size; r++) {
    for (let c = 0; c < qr.modules.size; c++) {
      if (qr.modules.get(r, c)) {
        page.drawRectangle({
          x: qrLeft + c * modSize,
          y: qrBottom + (qr.modules.size - 1 - r) * modSize,
          width: modSize,
          height: modSize,
          color: rgb(0, 0, 0)
        });
      }
    }
  }

  // 6. "SCAN FOR VERIFICATION" Caption
  const qrCaptionText = 'SCAN FOR VERIFICATION';
  const qrCaptionSize = 3.80;
  const qrCaptionWidth = fontBold.getAdvanceWidth(qrCaptionText, qrCaptionSize);
  const qrCaptionPath = commandsToCubicSvgPath(fontBold.getPath(qrCaptionText, 0, 0, qrCaptionSize).commands);
  const qrCaptionX = 191.470 - qrCaptionWidth / 2;
  if (qrCaptionPath) {
    page.drawSvgPath(qrCaptionPath, {
      x: originX + qrCaptionX,
      y: originY + 53.843,
      color: rgb(1, 1, 1)
    });
  }
}

function drawVectorPdfCropMarks(page, x, y, w, h) {
  const markColor = rgb(0.71, 0.71, 0.71);
  const thickness = 0.425;
  const len = 11.34;
  const offset = 3.40;

  page.drawLine({ start: { x: x - offset - len, y: y + h }, end: { x: x - offset, y: y + h }, thickness, color: markColor });
  page.drawLine({ start: { x, y: y + h + offset + len }, end: { x, y: y + h + offset }, thickness, color: markColor });
  page.drawLine({ start: { x: x + w + offset, y: y + h }, end: { x: x + w + offset + len, y: y + h }, thickness, color: markColor });
  page.drawLine({ start: { x: x + w, y: y + h + offset + len }, end: { x: x + w, y: y + h + offset }, thickness, color: markColor });
  page.drawLine({ start: { x: x - offset - len, y }, end: { x: x - offset, y }, thickness, color: markColor });
  page.drawLine({ start: { x, y: y - offset - len }, end: { x, y: y - offset }, thickness, color: markColor });
  page.drawLine({ start: { x: x + w + offset, y }, end: { x: x + w + offset + len, y }, thickness, color: markColor });
  page.drawLine({ start: { x: x + w, y: y - offset - len }, end: { x: x + w, y: y - offset }, thickness, color: markColor });
}

function triggerPdfBytesDownload(pdfBytes, fileName) {
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generate live 100% Vector A3 Portrait PDF from the current Student Database records
 */
export async function generateVectorIdCardsPdf(rawStudents, options = {}, onProgress = null) {
  if (!rawStudents || rawStudents.length === 0) {
    throw new Error('No eligible students available for Vector PDF generation.');
  }

  const students = naturalSortStudentsByRegistrationNo(rawStudents).map((s) => {
    const resolvedTeam = normalizeIdCardTeamName(s.team || s.teamName, s.teamId);
    const resolvedName = String(s.fullName || s.name || 'Candidate').trim();
    return { ...s, fullName: resolvedName, name: resolvedName, team: resolvedTeam, teamName: resolvedTeam };
  });

  const assets = options.assets || await loadVectorIdCardAssets();
  const a3Doc = await PDFDocument.create();
  const [embeddedMaster] = await a3Doc.embedPdf(await PDFDocument.load(assets.masterBytes), [0]);
  const fontHelvetica = await a3Doc.embedFont(StandardFonts.Helvetica);
  const fontHelveticaBold = await a3Doc.embedFont(StandardFonts.HelveticaBold);

  const CARDS_PER_PAGE = 21;
  const totalPages = Math.ceil(students.length / CARDS_PER_PAGE) || 1;

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const pageNumber = pageIdx + 1;
    const startIdx = pageIdx * CARDS_PER_PAGE;
    const endIdx = Math.min(startIdx + CARDS_PER_PAGE, students.length);
    const pageStudents = students.slice(startIdx, endIdx);

    const a3Page = a3Doc.addPage([VECTOR_A3_WIDTH, VECTOR_A3_HEIGHT]);
    const firstReg = getStudentRegistrationNo(pageStudents[0]);
    const lastReg = getStudentRegistrationNo(pageStudents[pageStudents.length - 1]);

    a3Page.drawText(
      `DALENZIA FEST 2K26 - OFFICIAL CANDIDATE ID CARDS - A3 SHEET ${pageNumber} OF ${totalPages} (CARDS ${startIdx + 1}-${endIdx} | ${firstReg} TO ${lastReg})`,
      { x: VECTOR_COL_X[0], y: 1141.8, size: 8, font: fontHelveticaBold, color: rgb(0.235, 0.235, 0.235) }
    );
    a3Page.drawText(
      'Print at 100% scale (no scaling) on A3 300gsm Art Board - Trim along crop marks',
      { x: 520, y: 1141.8, size: 7, font: fontHelvetica, color: rgb(0.471, 0.471, 0.471) }
    );
    a3Page.drawText(
      'DALAILUSSUNNA DARS - PERUMPADAPPU - AYIROOR - MALAPPURAM 679580 - 2026 DEC 21, 22, 23',
      { x: VECTOR_COL_X[0], y: 22.7, size: 6.5, font: fontHelvetica, color: rgb(0.549, 0.549, 0.549) }
    );
    a3Page.drawText(
      `Registration-Order Continuous Imposition - Page ${pageNumber} of ${totalPages}`,
      { x: 635, y: 22.7, size: 6.5, font: fontHelvetica, color: rgb(0.549, 0.549, 0.549) }
    );

    pageStudents.forEach((st, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const originX = VECTOR_COL_X[col];
      const originY = VECTOR_ROW_Y[row];

      if (onProgress) {
        onProgress({
          current: startIdx + idx + 1,
          total: students.length,
          page: pageNumber,
          totalPages,
          studentName: st.fullName,
          regNo: getStudentRegistrationNo(st)
        });
      }

      drawVectorIdCard(a3Page, embeddedMaster, assets, st, originX, originY);
      drawVectorPdfCropMarks(a3Page, originX, originY, VECTOR_CARD_W, VECTOR_CARD_H);
    });
  }

  const pdfBytes = await a3Doc.save();
  if (options.download !== false && typeof document !== 'undefined') {
    const fileName = options.fileName || 'DALENZIA_2K26_Official_ID_Cards_A3_PORTRAIT_VECTOR.pdf';
    triggerPdfBytesDownload(pdfBytes, fileName);
  }
  return pdfBytes;
}

export async function generateTeamWiseVectorPdf(allStudents, teamName, options = {}, onProgress = null) {
  const targetTeam = normalizeIdCardTeamName(teamName).toLowerCase();
  const filtered = (allStudents || []).filter(
    (s) => normalizeIdCardTeamName(s.team || s.teamName, s.teamId).toLowerCase() === targetTeam
  );
  return generateVectorIdCardsPdf(
    filtered,
    {
      ...options,
      fileName: options.fileName || `DALENZIA_2K26_TEAM_${targetTeam.toUpperCase()}_A3_VECTOR.pdf`
    },
    onProgress
  );
}

export async function generateSingleVectorCardPdf(student, options = {}) {
  if (!student) throw new Error('Student record is required.');
  const assets = options.assets || await loadVectorIdCardAssets();
  const singleDoc = await PDFDocument.create();
  const [embeddedMaster] = await singleDoc.embedPdf(await PDFDocument.load(assets.masterBytes), [0]);
  const page = singleDoc.addPage([VECTOR_CARD_W, VECTOR_CARD_H]);
  const resolvedTeam = normalizeIdCardTeamName(student.team || student.teamName, student.teamId);
  const resolvedName = String(student.fullName || student.name || 'Candidate').trim();
  const normalizedStudent = { ...student, fullName: resolvedName, name: resolvedName, team: resolvedTeam, teamName: resolvedTeam };

  drawVectorIdCard(page, embeddedMaster, assets, normalizedStudent, 0, 0);
  const pdfBytes = await singleDoc.save();
  if (options.download !== false && typeof document !== 'undefined') {
    const cleanName = resolvedName.replace(/[^a-zA-Z0-9_\-\u0D00-\u0D7F]/g, '_');
    const regNo = getStudentRegistrationNo(normalizedStudent);
    const fileName = `${regNo || normalizedStudent.chestNo || 'C-000'}_${cleanName}_ID_Card_VECTOR.pdf`;
    triggerPdfBytesDownload(pdfBytes, fileName);
  }
  return pdfBytes;
}

/**
 * Extract registration number from student record
 * @param {object} student 
 * @returns {string}
 */
export function getStudentRegistrationNo(student) {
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

/**
 * Natural numerical sort for student registration numbers
 * Examples: STU-1001, STU-1002 ... STU-1010, STU-1011
 * @param {Array} students 
 * @returns {Array}
 */
export function naturalSortStudentsByRegistrationNo(students) {
  if (!Array.isArray(students)) return [];
  return [...students].sort((a, b) => {
    const regA = getStudentRegistrationNo(a);
    const regB = getStudentRegistrationNo(b);
    return regA.localeCompare(regB, undefined, { numeric: true, sensitivity: 'base' });
  });
}

/**
 * Generate Pre-Flight Summary & Validation Report
 * @param {Array} students 
 * @param {number} cardsPerPage 
 * @returns {object}
 */
export function generatePreFlightSummary(students, cardsPerPage = 21) {
  const eligible = Array.isArray(students) ? students.filter(s => {
    const status = (s.status || 'Active').toLowerCase();
    return status === 'active';
  }) : [];

  const sorted = naturalSortStudentsByRegistrationNo(eligible);
  const total = sorted.length;
  const seenRegs = new Set();
  const duplicates = [];
  const missingRegs = [];
  const recordsWithIssues = [];
  let victoriaCount = 0;
  let phoenixCount = 0;
  let legacyTeamNameCount = 0;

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
    if (!s.team && !s.teamName && !s.teamId) {
      recordsWithIssues.push({ student: s, reason: 'Missing Team' });
    } else {
      const renderedTeam = normalizeIdCardTeamName(s.team || s.teamName, s.teamId);
      if (renderedTeam === 'NAJMOVA') victoriaCount++;
      else if (renderedTeam === 'HIKMORA') phoenixCount++;
      if (/dazzler|dynamo|victoria|phoenix/i.test(String(renderedTeam))) {
        legacyTeamNameCount++;
        recordsWithIssues.push({ student: s, reason: `Legacy Team Name (${renderedTeam})` });
      }
    }
  });

  const totalPages = Math.ceil(total / cardsPerPage) || 1;

  return {
    totalEligibleStudents: total,
    totalCardsGenerated: total,
    totalPages,
    firstRegNo: total > 0 ? getStudentRegistrationNo(sorted[0]) : 'N/A',
    lastRegNo: total > 0 ? getStudentRegistrationNo(sorted[total - 1]) : 'N/A',
    victoriaCount,
    phoenixCount,
    najmovaCount: victoriaCount,
    hikmoraCount: phoenixCount,
    legacyTeamNameCount,
    missingRecordsCount: missingRegs.length,
    missingRecords: missingRegs,
    duplicateRecordsCount: duplicates.length,
    duplicateRecords: duplicates,
    recordsWithIssuesCount: recordsWithIssues.length,
    recordsWithIssues,
    isCompleteAndValid: missingRegs.length === 0 && duplicates.length === 0 && recordsWithIssues.length === 0 && legacyTeamNameCount === 0,
    sortedStudents: sorted
  };
}

/**
 * Generate Print-Ready A3 PDF for ID Cards in Registration Number Order
 * @param {Array} rawStudents Active student roster
 * @param {object} options Layout configuration options
 * @param {function} onProgress Callback for export progress
 * @returns {Promise<jsPDF>}
 */
export async function generateIdCardsPdf(rawStudents, options = {}, onProgress = null) {
  if (!rawStudents || rawStudents.length === 0) {
    throw new Error('No eligible students selected for PDF generation.');
  }

  // Strictly sort all students by Registration Number using natural sorting and normalize team names before rendering
  const students = naturalSortStudentsByRegistrationNo(rawStudents).map((s) => {
    const resolvedTeam = normalizeIdCardTeamName(s.team || s.teamName, s.teamId);
    return { ...s, team: resolvedTeam, teamName: resolvedTeam };
  });

  const presetKey = options.preset || 'A3_PORTRAIT';
  const layout = ID_CARD_CONFIG.sheets[presetKey] || ID_CARD_CONFIG.sheets.A3_PORTRAIT;

  const cardWidthMm = ID_CARD_CONFIG.dimensions.widthMm; // 88.9 mm
  const cardHeightMm = ID_CARD_CONFIG.dimensions.heightMm; // 50.8 mm
  const gapMm = layout.gapMm; // 3 mm

  const orientation = layout.pageWidthMm > layout.pageHeightMm ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [layout.pageWidthMm, layout.pageHeightMm],
    compress: true
  });

  const cols = layout.columns;
  const rows = layout.rows;
  const cardsPerPage = cols * rows;
  const totalCards = students.length;
  const totalPages = Math.ceil(totalCards / cardsPerPage);

  const totalGridWidthMm = cols * cardWidthMm + (cols - 1) * gapMm;
  const totalGridHeightMm = rows * cardHeightMm + (rows - 1) * gapMm;
  const startX = (layout.pageWidthMm - totalGridWidthMm) / 2;
  const startY = (layout.pageHeightMm - totalGridHeightMm) / 2;

  const canvas = document.createElement('canvas');
  let currentCardIndex = 0;

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) {
      doc.addPage([layout.pageWidthMm, layout.pageHeightMm], orientation);
    }

    const pageStartIndex = currentCardIndex;
    const pageStartReg = getStudentRegistrationNo(students[pageStartIndex]);
    const pageEndIndex = Math.min(pageStartIndex + cardsPerPage - 1, totalCards - 1);
    const pageEndReg = getStudentRegistrationNo(students[pageEndIndex]);

    // Page Header / Print Info (Showing continuous Registration Order)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    const headerTitle = `${ID_CARD_CONFIG.festival.title} 2K26 — OFFICIAL CANDIDATE ID CARDS • A3 SHEET ${page + 1} OF ${totalPages} (CARDS ${pageStartIndex + 1}–${pageEndIndex + 1} • ${pageStartReg} TO ${pageEndReg})`;
    doc.text(headerTitle, startX, startY - 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(120, 120, 120);
    const printNote = 'Print at 100% scale (no scaling) on A3 300gsm Art Board • Trim along crop marks';
    doc.text(printNote, layout.pageWidthMm - startX, startY - 6, { align: 'right' });

    // Page Footer
    doc.setFontSize(6.5);
    doc.setTextColor(140, 140, 140);
    doc.text(
      `DALAILUSSUNNA DARS • PERUMPADAPPU - AYIROOR - MALAPPURAM 679580 • 2026 DEC 21, 22, 23`,
      startX,
      layout.pageHeightMm - 8
    );
    doc.text(
      `Registration-Order Continuous Imposition • Page ${page + 1} of ${totalPages}`,
      layout.pageWidthMm - startX,
      layout.pageHeightMm - 8,
      { align: 'right' }
    );

    // Grid imposition
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (currentCardIndex >= totalCards) break;

        const student = students[currentCardIndex];
        const cardX = startX + c * (cardWidthMm + gapMm);
        const cardY = startY + r * (cardHeightMm + gapMm);

        if (onProgress) {
          onProgress({
            current: currentCardIndex + 1,
            total: totalCards,
            page: page + 1,
            totalPages,
            studentName: student.fullName || student.name,
            regNo: getStudentRegistrationNo(student)
          });
        }

        // Render card at 2x scale (2048 x 1170 px) for crisp 300+ DPI output
        await renderStudentCardToCanvas(canvas, student, { scale: 2 });
        const imgData = canvas.toDataURL('image/jpeg', 0.96);

        doc.addImage(imgData, 'JPEG', cardX, cardY, cardWidthMm, cardHeightMm);
        drawVectorCropMarks(doc, cardX, cardY, cardWidthMm, cardHeightMm, 4, 1.2);

        currentCardIndex++;
      }
    }
  }

  return doc;
}

/**
 * Generate Team-Wise A3 PDF (Filtered by team, naturally sorted by registration number)
 */
export async function generateTeamWisePdf(allStudents, teamName, options = {}, onProgress = null) {
  const targetTeam = normalizeIdCardTeamName(teamName).toLowerCase();
  const filtered = allStudents.filter(s => normalizeIdCardTeamName(s.team || s.teamName, s.teamId).toLowerCase() === targetTeam);
  return generateIdCardsPdf(filtered, options, onProgress);
}

/**
 * Generate Category-Wise A3 PDF (Filtered by category, naturally sorted by registration number)
 */
export async function generateCategoryWisePdf(allStudents, categoryName, options = {}, onProgress = null) {
  const filtered = allStudents.filter(s => (s.category || s.classCategory || '').toLowerCase() === categoryName.toLowerCase());
  return generateIdCardsPdf(filtered, options, onProgress);
}

/**
 * Generate Single Card PDF
 */
export async function generateSingleCardPdf(student) {
  const canvas = document.createElement('canvas');
  await renderStudentCardToCanvas(canvas, student, { scale: 2 });
  const imgData = canvas.toDataURL('image/jpeg', 0.96);

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [ID_CARD_CONFIG.dimensions.widthMm, ID_CARD_CONFIG.dimensions.heightMm],
    compress: true
  });

  doc.addImage(imgData, 'JPEG', 0, 0, ID_CARD_CONFIG.dimensions.widthMm, ID_CARD_CONFIG.dimensions.heightMm);
  const cleanName = (student.fullName || student.name || 'student').replace(/[^a-zA-Z0-9_\-\u0D00-\u0D7F]/g, '_');
  const regNo = getStudentRegistrationNo(student);
  const fileName = `${regNo || student.chestNo || 'C-000'}_${cleanName}_ID_Card.pdf`;
  doc.save(fileName);
  return doc;
}

function drawVectorCropMarks(doc, x, y, w, h, len = 4, offset = 1.2) {
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.15);

  // TL
  doc.line(x - offset - len, y, x - offset, y);
  doc.line(x, y - offset - len, x, y - offset);
  // TR
  doc.line(x + w + offset, y, x + w + offset + len, y);
  doc.line(x + w, y - offset - len, x + w, y - offset);
  // BL
  doc.line(x - offset - len, y + h, x - offset, y + h);
  doc.line(x, y + h + offset, x, y + h + offset + len);
  // BR
  doc.line(x + w + offset, y + h, x + w + offset + len, y + h);
  doc.line(x + w, y + h + offset, x + w, y + h + offset + len);
}

/**
 * Export all cards as individual 2x PNGs compressed inside a single ZIP file
 */
export async function exportAllCardsAsZip(rawStudents, onProgress = null) {
  const students = naturalSortStudentsByRegistrationNo(rawStudents);
  const zip = new JSZip();
  const folder = zip.folder('Dalenzia_2K26_Official_ID_Cards');
  const canvas = document.createElement('canvas');

  for (let i = 0; i < students.length; i++) {
    const student = students[i];
    const regNo = getStudentRegistrationNo(student);
    if (onProgress) {
      onProgress({ current: i + 1, total: students.length, studentName: student.fullName || student.name, regNo });
    }

    await renderStudentCardToCanvas(canvas, student, { scale: 2 });
    const dataUrl = canvas.toDataURL('image/png');
    const base64Data = dataUrl.split(',')[1];

    const safeName = (student.fullName || student.name || 'student').replace(/[^a-zA-Z0-9_\-\u0D00-\u0D7F]/g, '_');
    const fileName = `${regNo || student.chestNo || 'C-000'}_${safeName}.png`;
    folder.file(fileName, base64Data, { base64: true });
  }

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = url;
  a.download = `DALENZIA_2K26_Official_ID_Cards_${new Date().toISOString().slice(0, 10)}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
