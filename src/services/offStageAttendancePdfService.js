/**
 * DALENZIA FEST 2K26 - OFFICIAL OFF STAGE FESTIVAL ATTENDANCE PDF ENGINE
 *
 * Generates native, print-ready A4 portrait vector PDFs via jsPDF with:
 * - Original official DALENZIA FEST 2K26 logo on every page (preserved 2335x478 ratio)
 * - Every-page official header (Programme Name, Code, OFF STAGE, Date, Time, Stage/Venue, Stage Controller)
 * - 8-column participant table: Sl. No. | Student Name | Chest No. | Team | Category | Present | Absent | Signature
 * - Vector checkboxes & generous row height for physical handwritten signatures
 * - Repeated table column headings across multi-page participant lists
 * - Team-wise (NAJMOVA / HIKMORA) & overall Registered / Present / Absent totals
 * - Physical Signature Section ONLY at the end of each individual programme report
 * - Every-page official footer with Venue (Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor, Malappuram, Kerala),
 *   Festival Dates (December 21-23, 2026), Generated Date & Time, Confidentiality notice, and Page X of Y.
 */

import { jsPDF } from 'jspdf';
import { BRAND_COLORS, loadOfficialLogoDataUrl, pdfSafeText } from './dalenziaPdfReportService.js';

const LOGO_ASPECT = 2335 / 478;

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 12;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 186 mm
const HEADER_BOTTOM_Y = 56;
const FOOTER_TOP_Y = 275;
const SAFE_BODY_BOTTOM_Y = 271;

// Exact 8-column layout summing to 186 mm
const ATTENDANCE_COLUMNS = [
  { key: 'serialNo', label: 'Sl. No.', width: 12, align: 'center' },
  { key: 'studentName', label: 'Student Name', width: 48, align: 'left' },
  { key: 'chestNo', label: 'Chest No.', width: 18, align: 'center' },
  { key: 'teamName', label: 'Team', width: 22, align: 'center' },
  { key: 'ageCategory', label: 'Category', width: 22, align: 'center' },
  { key: 'present', label: 'Present', width: 15, align: 'center' },
  { key: 'absent', label: 'Absent', width: 15, align: 'center' },
  { key: 'signature', label: 'Signature', width: 34, align: 'center' }
];

function formatGeneratedTimestamp() {
  const now = new Date();
  return now.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function getModeSubtitle(mode = 'individual', meta = {}) {
  switch (mode) {
    case 'stage':
      return `STAGE-WISE ATTENDANCE REPORT${meta.stageName ? ` - ${pdfSafeText(meta.stageName)}` : ''}`;
    case 'date':
      return `DATE-WISE ATTENDANCE REPORT${meta.date ? ` - ${pdfSafeText(meta.date)}` : ''}`;
    case 'complete':
      return 'COMPLETE OFF STAGE ATTENDANCE REGISTER';
    case 'team':
      return `TEAM-WISE ATTENDANCE REPORT${meta.teamName && meta.teamName !== 'all' ? ` - TEAM ${pdfSafeText(meta.teamName)}` : ' (NAJMOVA & HIKMORA)'}`;
    case 'filtered':
      return 'FILTERED OFF STAGE ATTENDANCE REPORT';
    case 'individual':
    default:
      return 'INDIVIDUAL PROGRAMME ATTENDANCE SHEET';
  }
}

function drawEveryPageHeader(doc, logoDataUrl, programmeHeader, reportSubtitle) {
  // Top crimson institutional banner
  doc.setFillColor(...BRAND_COLORS.crimson);
  doc.rect(0, 0, PAGE_W, 24, 'F');

  // Gold accent trim
  doc.setFillColor(...BRAND_COLORS.gold);
  doc.rect(0, 24, PAGE_W, 1.4, 'F');

  // Official Logo box (white clean backing so original logo is never recoloured or distorted)
  const logoBoxX = MARGIN_X;
  const logoBoxY = 3.5;
  const logoBoxW = 42;
  const logoBoxH = 11;
  doc.setFillColor(...BRAND_COLORS.white);
  doc.roundedRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, 1.6, 1.6, 'F');

  if (logoDataUrl) {
    const imgW = 38;
    const imgH = imgW / LOGO_ASPECT;
    const imgX = logoBoxX + (logoBoxW - imgW) / 2;
    const imgY = logoBoxY + (logoBoxH - imgH) / 2;
    try {
      doc.addImage(logoDataUrl, 'PNG', imgX, imgY, imgW, imgH, undefined, 'FAST');
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...BRAND_COLORS.crimson);
      doc.text('DALENZIA FEST', logoBoxX + logoBoxW / 2, logoBoxY + 7, { align: 'center' });
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...BRAND_COLORS.crimson);
    doc.text('DALENZIA FEST', logoBoxX + logoBoxW / 2, logoBoxY + 7, { align: 'center' });
  }

  // Right / Center Festival & Official Report Titles
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...BRAND_COLORS.white);
  doc.text('DALENZIA FEST 2K26', PAGE_W - MARGIN_X, 9.2, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BRAND_COLORS.gold);
  doc.text('OFFICIAL FESTIVAL ATTENDANCE REPORT', PAGE_W - MARGIN_X, 14.8, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND_COLORS.cream);
  doc.text(pdfSafeText(reportSubtitle, 'OFF STAGE ATTENDANCE SHEET'), PAGE_W - MARGIN_X, 19.6, { align: 'right' });

  // Classification badge under logo inside crimson bar
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...BRAND_COLORS.gold);
  doc.text('Classification: OFF STAGE', logoBoxX, 19.6);

  // Warm cream metadata card (y = 27.5 to 53.5)
  const cardY = 27.5;
  const cardH = 25.5;
  doc.setFillColor(...BRAND_COLORS.cream);
  doc.setDrawColor(...BRAND_COLORS.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, cardY, CONTENT_W, cardH, 1.8, 1.8, 'FD');

  const progName = pdfSafeText(programmeHeader.programmeName, 'Unscheduled Off Stage Programme');
  const progCode = pdfSafeText(programmeHeader.programmeCode, 'N/A');
  const compDate = pdfSafeText(programmeHeader.date, 'As Scheduled');
  const startStr = programmeHeader.startingTime || programmeHeader.startTime || '';
  const endStr = programmeHeader.endingTime || programmeHeader.endTime || '';
  const timeRangeStr = startStr && endStr ? `${startStr} - ${endStr}` : startStr;
  const schedTime = pdfSafeText(
    timeRangeStr
      ? (programmeHeader.reportingTime
          ? `${programmeHeader.reportingTime} | ${timeRangeStr}`
          : timeRangeStr)
      : 'As Scheduled'
  );
  const stageVenue = pdfSafeText(
    programmeHeader.stageName
      ? (programmeHeader.venue && programmeHeader.venue !== programmeHeader.stageName
          ? `${programmeHeader.stageName} - ${programmeHeader.venue}`
          : programmeHeader.stageName)
      : (programmeHeader.venue || 'Not Configured')
  );
  const controllerName = pdfSafeText(programmeHeader.controllerName, 'Assigned Stage Controller');
  const categoryInfo = pdfSafeText(
    `${programmeHeader.competitionCategory || 'STUDENTS'}${programmeHeader.ageCategory ? ` (${programmeHeader.ageCategory})` : ''} | ${programmeHeader.participationType || 'Individual'}`
  );

  const col1X = MARGIN_X + 3.5;
  const col2X = MARGIN_X + 98;

  // Row 1: Programme Name & Programme Code
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Programme Name:', col1X, cardY + 5.6);
  doc.setTextColor(...BRAND_COLORS.ink);
  doc.setFontSize(8.5);
  const truncProg = doc.splitTextToSize(progName, 66)[0] || progName;
  doc.text(truncProg, col1X + 25, cardY + 5.6);

  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Programme Code:', col2X, cardY + 5.6);
  doc.setTextColor(...BRAND_COLORS.ink);
  doc.text(`${progCode}  |  Classification: OFF STAGE`, col2X + 25, cardY + 5.6);

  // Row 2: Competition Date & Scheduled Time
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Competition Date:', col1X, cardY + 12.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...BRAND_COLORS.ink);
  doc.text(`${compDate}  (${categoryInfo})`, col1X + 25, cardY + 12.6);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Scheduled Time:', col2X, cardY + 12.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...BRAND_COLORS.ink);
  const truncTime = doc.splitTextToSize(schedTime, 60)[0] || schedTime;
  doc.text(truncTime, col2X + 25, cardY + 12.6);

  // Row 3: Stage / Venue & Stage Controller Name
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Stage / Venue:', col1X, cardY + 19.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...BRAND_COLORS.ink);
  const truncVenue = doc.splitTextToSize(stageVenue, 66)[0] || stageVenue;
  doc.text(truncVenue, col1X + 25, cardY + 19.6);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Stage Controller:', col2X, cardY + 19.6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BRAND_COLORS.ink);
  const truncCtrl = doc.splitTextToSize(controllerName, 60)[0] || controllerName;
  doc.text(truncCtrl, col2X + 25, cardY + 19.6);
}

function drawEveryPageFooter(doc, pageNo, totalPages, generatedTimestamp) {
  doc.setDrawColor(...BRAND_COLORS.crimson);
  doc.setLineWidth(0.45);
  doc.line(MARGIN_X, FOOTER_TOP_Y, PAGE_W - MARGIN_X, FOOTER_TOP_Y);

  doc.setFillColor(...BRAND_COLORS.gold);
  doc.rect(MARGIN_X, FOOTER_TOP_Y + 0.5, 36, 0.8, 'F');

  // Line 1: Report name & Page X of Y
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('DALENZIA FEST 2K26 - Official Festival Report', MARGIN_X, FOOTER_TOP_Y + 4.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...BRAND_COLORS.ink);
  doc.text(`Page ${pageNo} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_TOP_Y + 4.8, { align: 'right' });

  // Line 2: Official Venue & Festival Dates
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND_COLORS.muted);
  doc.text(
    'Venue: Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor, Malappuram, Kerala  |  Official Festival Dates: December 21-23, 2026',
    MARGIN_X,
    FOOTER_TOP_Y + 9.2
  );

  // Line 3: Generated Date & Time + Confidentiality notice
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.6);
  doc.setTextColor(...BRAND_COLORS.muted);
  doc.text(`Generated Date & Time: ${pdfSafeText(generatedTimestamp)}`, MARGIN_X, FOOTER_TOP_Y + 13.4);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Confidential / Official Administrative Use Only', PAGE_W - MARGIN_X, FOOTER_TOP_Y + 13.4, { align: 'right' });
}

function drawTableColumnHeaders(doc, y) {
  const rowH = 8.2;
  doc.setFillColor(...BRAND_COLORS.crimson);
  doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'F');

  doc.setDrawColor(...BRAND_COLORS.border);
  doc.setLineWidth(0.25);

  let curX = MARGIN_X;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...BRAND_COLORS.white);

  ATTENDANCE_COLUMNS.forEach((col, idx) => {
    if (idx > 0) {
      doc.setDrawColor(200, 80, 96);
      doc.line(curX, y, curX, y + rowH);
    }
    const textX = col.align === 'left' ? curX + 2.2 : curX + col.width / 2;
    doc.text(col.label, textX, y + 5.3, { align: col.align === 'left' ? 'left' : 'center' });
    curX += col.width;
  });

  return y + rowH;
}

function drawCheckbox(doc, centerX, centerY, isChecked, checkType = 'present') {
  const boxSize = 4.2;
  const x = centerX - boxSize / 2;
  const y = centerY - boxSize / 2;

  if (isChecked) {
    if (checkType === 'present') {
      doc.setFillColor(...BRAND_COLORS.emeraldSoft);
      doc.setDrawColor(...BRAND_COLORS.emerald);
    } else {
      doc.setFillColor(...BRAND_COLORS.crimsonSoft);
      doc.setDrawColor(...BRAND_COLORS.crimson);
    }
    doc.setLineWidth(0.45);
    doc.roundedRect(x, y, boxSize, boxSize, 0.6, 0.6, 'FD');

    if (checkType === 'present') {
      // Crisp vector checkmark
      doc.setDrawColor(...BRAND_COLORS.emerald);
      doc.setLineWidth(0.65);
      doc.line(x + 0.9, y + 2.2, x + 1.8, y + 3.2);
      doc.line(x + 1.8, y + 3.2, x + 3.4, y + 1.0);
    } else {
      // Crisp vector X mark for Absent
      doc.setDrawColor(...BRAND_COLORS.crimson);
      doc.setLineWidth(0.6);
      doc.line(x + 1.0, y + 1.0, x + 3.2, y + 3.2);
      doc.line(x + 3.2, y + 1.0, x + 1.0, y + 3.2);
    }
  } else {
    // Clean empty physical checkbox
    doc.setFillColor(...BRAND_COLORS.white);
    doc.setDrawColor(140, 134, 126);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, boxSize, boxSize, 0.6, 0.6, 'FD');
  }
}

function drawParticipantRow(doc, y, row, rowIndex) {
  const rowH = 10.6; // Generous height for physical handwritten signatures
  if (rowIndex % 2 === 1) {
    doc.setFillColor(252, 250, 245);
  } else {
    doc.setFillColor(...BRAND_COLORS.white);
  }
  doc.setDrawColor(210, 202, 188);
  doc.setLineWidth(0.25);
  doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'FD');

  let curX = MARGIN_X;
  ATTENDANCE_COLUMNS.forEach((col, idx) => {
    if (idx > 0) {
      doc.setDrawColor(218, 210, 198);
      doc.line(curX, y, curX, y + rowH);
    }

    const midY = y + rowH / 2;
    const textY = y + 6.4;

    if (col.key === 'serialNo') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...BRAND_COLORS.ink);
      doc.text(String(row.serialNo ?? rowIndex + 1).padStart(2, '0'), curX + col.width / 2, textY, { align: 'center' });
    } else if (col.key === 'studentName') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.0);
      doc.setTextColor(...BRAND_COLORS.ink);
      const safeName = pdfSafeText(row.studentName, 'Registered Participant');
      const lines = doc.splitTextToSize(safeName, col.width - 4);
      if (lines.length > 1) {
        doc.text(lines[0], curX + 2.2, y + 4.6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.0);
        doc.text(lines[1], curX + 2.2, y + 8.4);
      } else {
        doc.text(lines[0] || safeName, curX + 2.2, textY);
      }
    } else if (col.key === 'chestNo') {
      doc.setFont('courier', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...BRAND_COLORS.crimson);
      doc.text(pdfSafeText(row.chestNo, '-'), curX + col.width / 2, textY, { align: 'center' });
    } else if (col.key === 'teamName') {
      const teamLabel = pdfSafeText(row.teamName, '-');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      if (teamLabel === 'NAJMOVA') doc.setTextColor(...BRAND_COLORS.crimson);
      else if (teamLabel === 'HIKMORA') doc.setTextColor(180, 83, 9);
      else doc.setTextColor(...BRAND_COLORS.ink);
      doc.text(teamLabel, curX + col.width / 2, textY, { align: 'center' });
    } else if (col.key === 'ageCategory') {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...BRAND_COLORS.muted);
      doc.text(pdfSafeText(row.ageCategory, 'Students'), curX + col.width / 2, textY, { align: 'center' });
    } else if (col.key === 'present') {
      drawCheckbox(doc, curX + col.width / 2, midY, row.attendanceStatus === 'Present', 'present');
    } else if (col.key === 'absent') {
      drawCheckbox(doc, curX + col.width / 2, midY, row.attendanceStatus === 'Absent', 'absent');
    } else if (col.key === 'signature') {
      // Subtle dotted baseline inside signature box for handwritten physical signature
      doc.setDrawColor(215, 208, 198);
      doc.setLineWidth(0.2);
      doc.line(curX + 3.5, y + rowH - 2.3, curX + col.width - 3.5, y + rowH - 2.3);
    }

    curX += col.width;
  });

  return y + rowH;
}

function drawTotalsSummaryStrip(doc, y, summary, teamBreakdown) {
  const stripH = 14.5;
  doc.setFillColor(...BRAND_COLORS.cream);
  doc.setDrawColor(...BRAND_COLORS.crimson);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, stripH, 1.5, 1.5, 'FD');

  const vic = teamBreakdown?.NAJMOVA || { registered: 0, present: 0, absent: 0 };
  const pho = teamBreakdown?.HIKMORA || { registered: 0, present: 0, absent: 0 };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text(
    `OVERALL TOTALS:  Registered: ${summary.totalRegistered || 0}   |   Present: ${summary.totalPresent || 0}   |   Absent: ${summary.totalAbsent || 0}`,
    MARGIN_X + 3.5,
    y + 5.6
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.3);
  doc.setTextColor(...BRAND_COLORS.ink);
  doc.text(
    `TEAM NAJMOVA - Registered: ${vic.registered} | Present: ${vic.present} | Absent: ${vic.absent}      ||      TEAM HIKMORA - Registered: ${pho.registered} | Present: ${pho.present} | Absent: ${pho.absent}`,
    MARGIN_X + 3.5,
    y + 11.2
  );

  return y + stripH;
}

function drawProgrammeSignatureSection(doc, y, sheet) {
  const boxH = 44;
  doc.setFillColor(...BRAND_COLORS.white);
  doc.setDrawColor(...BRAND_COLORS.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 1.8, 1.8, 'FD');

  // Section Banner
  doc.setFillColor(...BRAND_COLORS.crimsonSoft);
  doc.rect(MARGIN_X + 0.3, y + 0.3, CONTENT_W - 0.6, 6.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('OFFICIAL VERIFICATION & PHYSICAL SIGNATURES (END OF PROGRAMME REPORT)', MARGIN_X + 3.5, y + 4.9);

  // Three signature boxes with generous blank space for physical signatures
  const sigTopY = y + 9.5;
  const colW = (CONTENT_W - 14) / 3;
  const col1 = MARGIN_X + 3.5;
  const col2 = col1 + colW + 3.5;
  const col3 = col2 + colW + 3.5;
  const lineY = sigTopY + 15.5;

  doc.setDrawColor(145, 138, 128);
  doc.setLineWidth(0.3);
  doc.line(col1, lineY, col1 + colW, lineY);
  doc.line(col2, lineY, col2 + colW, lineY);
  doc.line(col3, lineY, col3 + colW, lineY);

  const ctrlName = pdfSafeText(sheet?.schedule?.controllerName, '');
  const verifiedBy = pdfSafeText(sheet?.verifiedBy, '');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND_COLORS.ink);
  doc.text('Stage Controller Name & Signature', col1, lineY + 4.2);
  doc.text('Attendance Verified By', col2, lineY + 4.2);
  doc.text('Convener Signature', col3, lineY + 4.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND_COLORS.muted);
  if (ctrlName) doc.text(`(${ctrlName})`, col1, lineY + 8.0);
  if (verifiedBy) doc.text(`(${verifiedBy})`, col2, lineY + 8.0);

  // Bottom row inside signature block: Date & Remarks
  const bottomRowY = y + 38.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Date:', col1, bottomRowY);
  doc.setDrawColor(165, 158, 148);
  doc.line(col1 + 9, bottomRowY + 0.6, col1 + 44, bottomRowY + 0.6);
  if (sheet?.schedule?.date) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BRAND_COLORS.ink);
    doc.text(pdfSafeText(sheet.schedule.date), col1 + 11, bottomRowY - 0.3);
  }

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BRAND_COLORS.crimson);
  doc.text('Remarks:', col1 + 50, bottomRowY);
  doc.line(col1 + 64, bottomRowY + 0.6, MARGIN_X + CONTENT_W - 3.5, bottomRowY + 0.6);
  if (sheet?.generalRemarks || sheet?.verificationRemarks) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BRAND_COLORS.ink);
    const rem = pdfSafeText(
      [sheet.generalRemarks, sheet.verificationRemarks].filter(Boolean).join(' | ')
    );
    const truncRem = doc.splitTextToSize(rem, CONTENT_W - 72)[0] || '';
    doc.text(truncRem, col1 + 66, bottomRowY - 0.3);
  }

  return y + boxH;
}

/**
 * Generate Official Off Stage Attendance PDF across all 6 modes:
 * - 'individual': Single Programme Attendance PDF
 * - 'stage': Stage-wise Attendance PDF
 * - 'date': Date-wise Attendance PDF
 * - 'complete': Complete Off Stage Attendance PDF
 * - 'team': Team-wise Attendance PDF (grouped by NAJMOVA / HIKMORA or filtered to one team)
 * - 'filtered': Filtered Attendance PDF
 */
export async function generateOffStageAttendancePdf({
  mode = 'individual',
  sheets = [],
  meta = {},
  groupByTeam = false,
  download = false,
  filename = null
} = {}) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedTimestamp = formatGeneratedTimestamp();
  const reportSubtitle = getModeSubtitle(mode, meta);
  const pageHeaderRegistry = [];

  const validSheets = Array.isArray(sheets) ? sheets : [];

  if (validSheets.length === 0) {
    const fallbackHeader = {
      programmeName: meta.programmeName || 'No Scheduled Off Stage Programmes Matched Current Filters',
      programmeCode: meta.programmeCode || '-',
      competitionCategory: 'STUDENTS',
      competitionType: 'OFF STAGE',
      date: meta.date || 'December 21-23, 2026',
      startingTime: '-',
      stageName: meta.stageName || 'Not Configured',
      venue: meta.stageName || 'Not Configured',
      controllerName: meta.controllerName || '-'
    };
    pageHeaderRegistry.push(fallbackHeader);
    drawEveryPageHeader(doc, logoDataUrl, fallbackHeader, reportSubtitle);

    let curY = HEADER_BOTTOM_Y;
    curY = drawTableColumnHeaders(doc, curY);
    doc.setFillColor(...BRAND_COLORS.white);
    doc.setDrawColor(...BRAND_COLORS.border);
    doc.rect(MARGIN_X, curY, CONTENT_W, 16, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.2);
    doc.setTextColor(...BRAND_COLORS.muted);
    doc.text('No scheduled Off Stage attendance records match the selected filter criteria.', PAGE_W / 2, curY + 9.5, { align: 'center' });
    curY += 19;
    drawProgrammeSignatureSection(doc, curY, { schedule: fallbackHeader });
  } else {
    validSheets.forEach((sheet, sheetIdx) => {
      if (sheetIdx > 0) {
        doc.addPage();
      }

      const schedule = sheet.schedule || {};
      const headerData = {
        programmeName: schedule.programmeName || sheet.programmeName || 'Off Stage Programme',
        programmeCode: schedule.programmeCode || sheet.programmeCode || '-',
        competitionCategory: schedule.competitionCategory || 'STUDENTS',
        ageCategory: schedule.ageCategory || '',
        participationType: schedule.participationType || 'Individual',
        date: schedule.date || '',
        startingTime: schedule.startingTime || '',
        endingTime: schedule.endingTime || schedule.endTime || '',
        reportingTime: schedule.reportingTime || '',
        stageName: schedule.stageName || '',
        venue: schedule.venue || schedule.stageName || '',
        controllerName: schedule.controllerName || 'Stage Controller'
      };

      const startNewProgrammePage = (withTableHeader = true) => {
        pageHeaderRegistry.push(headerData);
        drawEveryPageHeader(doc, logoDataUrl, headerData, reportSubtitle);
        let y = HEADER_BOTTOM_Y;
        if (withTableHeader) {
          y = drawTableColumnHeaders(doc, y);
        }
        return y;
      };

      const rows = Array.isArray(sheet.filteredParticipants)
        ? sheet.filteredParticipants
        : (Array.isArray(sheet.participants) ? sheet.participants : []);
      const summary = sheet.filteredSummary || sheet.summary || {
        totalRegistered: rows.length,
        totalPresent: rows.filter(r => r.attendanceStatus === 'Present').length,
        totalAbsent: rows.filter(r => r.attendanceStatus === 'Absent').length
      };
      const teamBreakdown = sheet.filteredTeamBreakdown || sheet.teamBreakdown || {
        NAJMOVA: { registered: 0, present: 0, absent: 0 },
        HIKMORA: { registered: 0, present: 0, absent: 0 }
      };

      const shouldGroupTeams = Boolean(groupByTeam || (mode === 'team' && (!meta.teamName || meta.teamName === 'all')));

      let curY = startNewProgrammePage(true);

      if (rows.length === 0) {
        doc.setFillColor(...BRAND_COLORS.white);
        doc.setDrawColor(...BRAND_COLORS.border);
        doc.rect(MARGIN_X, curY, CONTENT_W, 14, 'FD');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(...BRAND_COLORS.muted);
        doc.text('No enrolled participants found for this programme under the active filter.', PAGE_W / 2, curY + 8.5, { align: 'center' });
        curY += 16.5;
      } else if (shouldGroupTeams) {
        const groups = [
          { label: 'TEAM HIKMORA (Leader: IRFAN)', key: 'HIKMORA', list: rows.filter(r => r.teamName === 'HIKMORA') },
          { label: 'TEAM NAJMOVA (Leader: NOUFAL)', key: 'NAJMOVA', list: rows.filter(r => r.teamName === 'NAJMOVA') },
          { label: 'OTHER / UNASSIGNED', key: 'OTHER', list: rows.filter(r => r.teamName !== 'NAJMOVA' && r.teamName !== 'HIKMORA') }
        ].filter(g => g.list.length > 0);

        let runningIdx = 0;
        groups.forEach((grp) => {
          if (curY + 18 > SAFE_BODY_BOTTOM_Y) {
            doc.addPage();
            curY = startNewProgrammePage(true);
          }
          // Team Group Banner
          doc.setFillColor(...BRAND_COLORS.goldSoft);
          doc.setDrawColor(...BRAND_COLORS.gold);
          doc.setLineWidth(0.3);
          doc.rect(MARGIN_X, curY, CONTENT_W, 6.8, 'FD');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.4);
          doc.setTextColor(...BRAND_COLORS.crimson);
          const presCnt = grp.list.filter(x => x.attendanceStatus === 'Present').length;
          const absCnt = grp.list.filter(x => x.attendanceStatus === 'Absent').length;
          doc.text(
            `${grp.label}   [Registered: ${grp.list.length} | Present: ${presCnt} | Absent: ${absCnt}]`,
            MARGIN_X + 3,
            curY + 4.7
          );
          curY += 6.8;

          grp.list.forEach((p, idxInTeam) => {
            if (curY + 10.6 > SAFE_BODY_BOTTOM_Y) {
              doc.addPage();
              curY = startNewProgrammePage(true);
            }
            curY = drawParticipantRow(doc, curY, { ...p, serialNo: idxInTeam + 1 }, runningIdx++);
          });
        });
      } else {
        rows.forEach((p, idx) => {
          if (curY + 10.6 > SAFE_BODY_BOTTOM_Y) {
            doc.addPage();
            curY = startNewProgrammePage(true);
          }
          curY = drawParticipantRow(doc, curY, { ...p, serialNo: idx + 1 }, idx);
        });
      }

      // Totals Summary Strip
      curY += 2.5;
      if (curY + 15.5 > SAFE_BODY_BOTTOM_Y) {
        doc.addPage();
        curY = startNewProgrammePage(false);
      }
      curY = drawTotalsSummaryStrip(doc, curY, summary, teamBreakdown);

      // End-of-Programme Signature Section (kept strictly at the end of each programme report, never split)
      curY += 3.5;
      if (curY + 44.5 > SAFE_BODY_BOTTOM_Y) {
        doc.addPage();
        curY = startNewProgrammePage(false);
      }
      drawProgrammeSignatureSection(doc, curY, sheet);
    });
  }

  // Stamp Every-Page Footer with accurate Page X of Y
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawEveryPageFooter(doc, p, totalPages, generatedTimestamp);
  }

  const defaultFilename = (() => {
    if (mode === 'individual' && validSheets[0]?.schedule?.programmeCode) {
      return `DALENZIA_2K26_OffStage_Attendance_${pdfSafeText(validSheets[0].schedule.programmeCode)}.pdf`;
    }
    if (mode === 'stage' && meta.stageCode) {
      return `DALENZIA_2K26_Stage_${pdfSafeText(meta.stageCode)}_Attendance.pdf`;
    }
    if (mode === 'date' && meta.date) {
      return `DALENZIA_2K26_Attendance_${pdfSafeText(meta.date).replace(/[^A-Za-z0-9]+/g, '_')}.pdf`;
    }
    if (mode === 'team') {
      const t = meta.teamName && meta.teamName !== 'all' ? pdfSafeText(meta.teamName) : 'TeamWise';
      return `DALENZIA_2K26_${t}_OffStage_Attendance.pdf`;
    }
    if (mode === 'complete') {
      return 'DALENZIA_2K26_Complete_OffStage_Attendance_Report.pdf';
    }
    return 'DALENZIA_2K26_Filtered_OffStage_Attendance_Report.pdf';
  })();

  const resolvedFilename = filename || defaultFilename;

  if (download && typeof window !== 'undefined' && typeof document !== 'undefined') {
    doc.save(resolvedFilename);
  }

  let blobUrl = null;
  if (typeof window !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      const blob = doc.output('blob');
      blobUrl = URL.createObjectURL(blob);
    } catch {
      blobUrl = null;
    }
  }

  return {
    doc,
    blobUrl,
    filename: resolvedFilename,
    pageCount: totalPages,
    programmeCount: validSheets.length,
    generatedAt: generatedTimestamp
  };
}

export default generateOffStageAttendancePdf;
