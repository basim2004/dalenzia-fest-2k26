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
import { ID_CARD_CONFIG } from '../config/idCardConfig';
import { renderStudentCardToCanvas } from './idCardCanvasRenderer';
import { normalizeIdCardTeamName } from './idCardVerificationService';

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
