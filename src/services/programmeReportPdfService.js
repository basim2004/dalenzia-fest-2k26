// Printable PDF & CSV Export Service for Central Programme Management & Allocations
import { jsPDF } from 'jspdf';
import { normalizeOfficialPdfTeamName, pdfSafeText } from './dalenziaPdfReportService.js';

function addHeader(doc, title, subtitle) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(169, 31, 53); // Deep Crimson #A91F35
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(230, 169, 22); // Golden Yellow #E6A916
  doc.rect(0, 24, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('DALENZIA FEST 2K26 — OFFICIAL PROGRAMME REPORT', 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(253, 230, 138);
  doc.text(pdfSafeText(title), 14, 18);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 95, 90);
  doc.text(`${pdfSafeText(subtitle)} | Generated: ${new Date().toLocaleString()}`, 14, 31);
  return 37;
}

function checkPageBreak(doc, y, needed = 18) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + needed > pageHeight - 14) {
    doc.addPage();
    return 18;
  }
  return y;
}

export function exportStudentProgrammesPdf({
  title = 'Student-Wise Programme Allocations',
  subtitle = 'Official Team & Category Order',
  studentRows = [],
  filename = 'Dalenzia_2K26_Student_Programme_Allocations.pdf'
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addHeader(doc, title, subtitle);

  let currentTeam = '';
  let currentCat = '';

  studentRows.forEach((row) => {
    const cleanRowTeam = normalizeOfficialPdfTeamName(row.teamName, row.teamId) || row.teamName || '';
    if (cleanRowTeam !== currentTeam) {
      y = checkPageBreak(doc, y, 16);
      currentTeam = cleanRowTeam;
      currentCat = '';
      doc.setFillColor(169, 31, 53);
      doc.roundedRect(14, y, 182, 7, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      doc.text(`TEAM: ${String(currentTeam || '').toUpperCase()}`, 18, y + 4.8);
      y += 10;
    }

    if (row.category !== currentCat) {
      y = checkPageBreak(doc, y, 12);
      currentCat = row.category;
      doc.setFillColor(247, 243, 233);
      doc.roundedRect(14, y, 182, 6, 1, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(169, 31, 53);
      doc.text(`CATEGORY: ${String(currentCat || '').toUpperCase()}`, 17, y + 4.2);
      y += 8;
    }

    const onText = row.onStage?.length
      ? row.onStage.map((p) => p.officialName).join(', ')
      : (row.isExplicitNilOnStage ? 'Nil (Official)' : 'None');
    const offText = row.offStage?.length ? row.offStage.map((p) => p.officialName).join(', ') : 'None';
    const genText = row.general?.length ? row.general.map((p) => p.officialName).join(', ') : 'No programme marked';

    const onLines = doc.splitTextToSize(`ON STAGE (${row.onStage?.length || 0}): ${onText}`, 174);
    const offLines = doc.splitTextToSize(`OFF STAGE (${row.offStage?.length || 0}): ${offText}`, 174);
    const genLines = doc.splitTextToSize(`GENERAL (${row.general?.length || 0}): ${genText}`, 174);
    const boxHeight = 9 + (onLines.length + offLines.length + genLines.length) * 4 + 3;

    y = checkPageBreak(doc, y, boxHeight + 3);
    doc.setDrawColor(225, 220, 212);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, y, 182, boxHeight, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(28, 25, 23);
    doc.text(`${row.chestNo || row.studentId} · ${row.name}`, 17, y + 5.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    let innerY = y + 9.5;

    doc.setTextColor(169, 31, 53);
    doc.text(onLines, 17, innerY);
    innerY += onLines.length * 4;

    doc.setTextColor(55, 65, 81);
    doc.text(offLines, 17, innerY);
    innerY += offLines.length * 4;

    doc.setTextColor(146, 64, 14);
    doc.text(genLines, 17, innerY);

    y += boxHeight + 2.5;
  });

  doc.save(filename);
}

export function exportProgrammeDirectoryPdf({
  title = 'Programme-Wise Student Allocation Directory',
  subtitle = 'Central Programme Management System',
  programmes = [],
  filename = 'Dalenzia_2K26_Programme_Directory.pdf'
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addHeader(doc, title, subtitle);

  programmes.forEach((p, idx) => {
    const typeLabel = p.programmeType === 'ON_STAGE' ? 'ON STAGE' : p.programmeType === 'OFF_STAGE' ? 'OFF STAGE' : 'GENERAL';
    const studentText = (p.assignedStudents || []).length > 0
      ? p.assignedStudents.map((s) => `${s.studentName} (${normalizeOfficialPdfTeamName(s.teamName, s.teamId) || '-'}, ${s.chestNo})`).join(', ')
      : 'No students assigned yet';

    const lines = doc.splitTextToSize(studentText, 174);
    const boxHeight = 12 + lines.length * 3.9 + 3;
    y = checkPageBreak(doc, y, boxHeight + 3);

    doc.setDrawColor(225, 220, 212);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, y, 182, boxHeight, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(28, 25, 23);
    doc.text(`${idx + 1}. ${p.officialName}`, 17, y + 5.2);

    doc.setFontSize(7.5);
    doc.setTextColor(169, 31, 53);
    doc.text(
      `${typeLabel} | ${p.applicableCategory} | ${p.teamScope === 'team-1' ? 'NAJMOVA' : p.teamScope === 'team-2' ? 'HIKMORA' : 'All Teams'} | ${p.publicationStatus} | ${(p.assignedStudents || []).length} Students`,
      17,
      y + 9.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(68, 64, 60);
    doc.text(lines, 17, y + 13.8);

    y += boxHeight + 2.5;
  });

  doc.save(filename);
}

export function exportGeneralRosterPdf({
  teamName = 'Team',
  rosterRows = [],
  filename = 'Dalenzia_2K26_General_Programmes_Roster.pdf'
}) {
  const cleanTeam = normalizeOfficialPdfTeamName(teamName) || teamName;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addHeader(doc, `${cleanTeam} — General Programmes Roster (${rosterRows.length} Members)`, 'Official Serial Order');

  rosterRows.forEach((r) => {
    const text = r.assignedGeneralProgrammes?.length
      ? r.assignedGeneralProgrammes.map((g) => g.officialName).join(', ')
      : 'No programme marked';
    const lines = doc.splitTextToSize(text, 120);
    const h = Math.max(8, lines.length * 4 + 3.5);
    y = checkPageBreak(doc, y, h + 2);

    doc.setDrawColor(230, 225, 215);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, y, 182, h, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(169, 31, 53);
    doc.text(`${r.serialNo}`, 17, y + 5.2);

    doc.setTextColor(28, 25, 23);
    doc.text(`${r.officialName} (${r.category})`, 25, y + 5.2);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(r.assignedGeneralProgrammes?.length ? 55 : 150, 65, 81);
    doc.text(lines, 82, y + 5.2);

    y += h + 1.5;
  });

  doc.save(filename);
}
