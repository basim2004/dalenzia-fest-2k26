/**
 * DALENZIA FEST 2K26 – CENTRALIZED VECTOR PDF REPORT GENERATION ENGINE
 *
 * Strictly produces genuine, searchable, selectable vector-text A4 PDFs via jsPDF
 * using the original Official DALENZIA FEST logo (preserved natural 2335x478 ratio)
 * and approved DALENZIA brand palette (#A91F35, #E6A916, #F7F3E9, #FFFFFF).
 *
 * ZERO screenshot capture, ZERO rasterized webpage flattening, ZERO fabricated data.
 */

import { jsPDF } from 'jspdf';

export const BRAND_COLORS = {
  crimson: [169, 31, 53],      // #A91F35
  crimsonDark: [122, 19, 36],  // #7A1324
  crimsonLight: [190, 48, 70], // #BE3046
  crimsonSoft: [252, 242, 244],
  gold: [230, 169, 22],        // #E6A916
  goldSoft: [253, 247, 226],
  cream: [247, 243, 233],      // #F7F3E9
  white: [255, 255, 255],      // #FFFFFF
  ink: [28, 25, 23],           // #1C1917
  muted: [94, 88, 82],         // #5E5852
  border: [225, 217, 201],     // #E1D9C9
  emerald: [6, 95, 70],
  emeraldSoft: [236, 253, 245]
};

// Official Dalenzia Fest Logo dimensions: 2335 x 478 (aspect ratio = 4.884937)
const LOGO_NATURAL_WIDTH = 2335;
const LOGO_NATURAL_HEIGHT = 478;
const LOGO_ASPECT = LOGO_NATURAL_WIDTH / LOGO_NATURAL_HEIGHT;

let cachedLogoDataUrl = null;

/**
 * Strip non-WinAnsi glyphs (e.g. Malayalam parentheticals) so jsPDF built-in fonts
 * render crisp, selectable typography without encoding artifacts.
 */
export function normalizeOfficialPdfTeamName(rawName, teamId = '') {
  const s = String(rawName || '').trim().toLowerCase();
  const idLow = String(teamId || '').trim().toLowerCase();
  if (idLow === 'team-1' || s.includes('dazzler') || s.includes('victoria') || s.includes('najmova') || s === 'team 1') {
    return 'NAJMOVA';
  }
  if (idLow === 'team-2' || s.includes('dynamo') || s.includes('phoenix') || s.includes('hikmora') || s === 'team 2') {
    return 'HIKMORA';
  }
  return String(rawName || '')
    .replace(/\b(dazzlers|victoria)\b/gi, 'NAJMOVA')
    .replace(/\b(dynamos|phoenix)\b/gi, 'HIKMORA')
    .trim();
}

export function normalizeOfficialPdfStageName(rawVenue, stageId = '') {
  const s = String(rawVenue || '').trim();
  const low = s.toLowerCase();
  const idUp = String(stageId || '').trim().toUpperCase();
  if (low === 'fajr' || low === 'fajr (فجر)' || low === 'فجر' || low === 'giza' || low === 'giza (الجيزة)') {
    return 'Giza';
  }
  if (low === 'ufuq' || low === 'ufuq (أفق)' || low === 'أفق' || low === 'saqqara' || low === 'saqqara (سقارة)') {
    return 'Saqqara';
  }
  if (!s && idUp === 'STG-01') return 'Giza';
  if (!s && idUp === 'STG-02') return 'Saqqara';
  return s
    .replace(/\bfajr\b/gi, 'Giza')
    .replace(/\bufuq\b/gi, 'Saqqara')
    .trim();
}

export function pdfSafeText(val, fallback = '') {
  if (val === null || val === undefined) return fallback;
  let str = String(val)
    .replace(/\([^)]*[\u0D00-\u0D7F][^)]*\)/g, '')
    .replace(/[\u0D00-\u0D7F]+/g, '')
    .replace(/\b(dazzlers|victoria)\b/gi, 'NAJMOVA')
    .replace(/\b(dynamos|phoenix)\b/gi, 'HIKMORA')
    .replace(/\bfajr\b/gi, 'Giza')
    .replace(/\bufuq\b/gi, 'Saqqara')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return str || fallback;
}

/**
 * Load official logo PNG as Data URL across both Browser & Node test environments.
 */
export async function loadOfficialLogoDataUrl() {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;

  // Browser environment
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const resp = await fetch('/assets/dalenzia_fest_logo.png');
      if (resp.ok) {
        const blob = await resp.blob();
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        cachedLogoDataUrl = dataUrl;
        return cachedLogoDataUrl;
      }
    } catch {
      // Fallback safely below
    }
  }

  // Node test verification environment
  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const logoPath = path.resolve(process.cwd(), 'public', 'assets', 'dalenzia_fest_logo.png');
      if (fs.existsSync(logoPath)) {
        const buf = fs.readFileSync(logoPath);
        cachedLogoDataUrl = `data:image/png;base64,${buf.toString('base64')}`;
        return cachedLogoDataUrl;
      }
    } catch {
      // Safe fallback if logo cannot be resolved
    }
  }

  return null;
}

function formatGenerationTimestamp() {
  try {
    return new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }
}

/**
 * Draw the official first-page or running compact vector header.
 */
function drawPageHeader(doc, opts, isFirstPage = false) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = opts.margin ?? 13;
  const {
    title = 'OFFICIAL REPORT',
    department = 'CENTRAL CONTROL CENTRE',
    subtitle = '',
    dateRange = 'DECEMBER 21-23, 2026',
    generatedAt = formatGenerationTimestamp(),
    logoDataUrl = null
  } = opts;

  if (isFirstPage) {
    const headerH = 38;

    // Warm cream canvas backing band at top
    doc.setFillColor(...BRAND_COLORS.cream);
    doc.rect(0, 0, pageWidth, headerH + 3, 'F');

    // Main Deep Crimson header container
    doc.setFillColor(...BRAND_COLORS.crimson);
    doc.rect(0, 0, pageWidth, headerH, 'F');

    // Creative heritage vector shapes (overlapping geometric accents)
    doc.setFillColor(...BRAND_COLORS.crimsonDark);
    doc.triangle(pageWidth - 62, 0, pageWidth, 0, pageWidth, headerH, 'F');
    doc.setFillColor(...BRAND_COLORS.crimsonLight);
    doc.circle(pageWidth - 18, 9, 22, 'F');
    doc.setFillColor(...BRAND_COLORS.crimsonDark);
    doc.rect(0, 0, 5.5, headerH, 'F');

    // Subtle geometric border motif inspired by heritage festival schedule banner
    doc.setDrawColor(...BRAND_COLORS.gold);
    doc.setLineWidth(0.35);
    for (let x = pageWidth - 54; x < pageWidth - 8; x += 7.5) {
      doc.line(x, 3, x + 4, 7);
    }

    // Golden Yellow dual bottom trim bar
    doc.setFillColor(...BRAND_COLORS.gold);
    doc.rect(0, headerH, pageWidth, 2.2, 'F');
    doc.setFillColor(...BRAND_COLORS.crimsonDark);
    doc.rect(0, headerH + 2.2, pageWidth, 0.5, 'F');

    // Logo shield (White rounded rectangle so both Gold & Crimson in logo remain crisp)
    const badgeW = 46;
    const badgeH = 12.2;
    const badgeX = margin;
    const badgeY = 5.5;
    doc.setFillColor(...BRAND_COLORS.white);
    doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2.2, 2.2, 'F');
    doc.setDrawColor(...BRAND_COLORS.gold);
    doc.setLineWidth(0.4);
    doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2.2, 2.2, 'S');

    if (logoDataUrl) {
      const targetH = 8.2;
      const targetW = targetH * LOGO_ASPECT; // 40.05 mm inside 46mm pill -> zero distortion
      const logoX = badgeX + (badgeW - targetW) / 2;
      const logoY = badgeY + (badgeH - targetH) / 2;
      doc.addImage(logoDataUrl, 'PNG', logoX, logoY, targetW, targetH, 'DALENZIA_LOGO', 'FAST');
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...BRAND_COLORS.crimson);
      doc.text('DALENZIA FEST', badgeX + 5, badgeY + 7.8);
    }

    // Eyebrow & Main Report Title
    const textX = margin;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND_COLORS.gold);
    doc.text('DALENZIA FEST 2K26 - NUEVA ERA  |  DALAILUSSUNNA DARS, AYIROOR', textX, 23.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15.5);
    doc.setTextColor(...BRAND_COLORS.white);
    doc.text(pdfSafeText(title).toUpperCase(), textX, 30.8);

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(253, 230, 180);
      const subLines = doc.splitTextToSize(pdfSafeText(subtitle), pageWidth - margin * 2 - 58);
      doc.text(subLines[0] || '', textX, 35.4);
    }

    // Right metadata column inside header
    const metaX = pageWidth - margin;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...BRAND_COLORS.gold);
    doc.text(pdfSafeText(department).toUpperCase(), metaX, 9.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...BRAND_COLORS.white);
    doc.text(pdfSafeText(dateRange), metaX, 15.2, { align: 'right' });
    doc.text(`Generated: ${pdfSafeText(generatedAt)}`, metaX, 20.6, { align: 'right' });

    return headerH + 8.5;
  }

  // Subsequent Pages: Compact Running Header (prevents content overlap)
  const compactH = 16;
  doc.setFillColor(...BRAND_COLORS.crimson);
  doc.rect(0, 0, pageWidth, compactH, 'F');
  doc.setFillColor(...BRAND_COLORS.gold);
  doc.rect(0, compactH, pageWidth, 1.2, 'F');

  if (logoDataUrl) {
    const pillW = 28;
    const pillH = 7.8;
    doc.setFillColor(...BRAND_COLORS.white);
    doc.roundedRect(margin, 4.1, pillW, pillH, 1.4, 1.4, 'F');
    const logoH = 5.0;
    const logoW = logoH * LOGO_ASPECT;
    doc.addImage(logoDataUrl, 'PNG', margin + (pillW - logoW) / 2, 4.1 + (pillH - logoH) / 2, logoW, logoH, 'DALENZIA_LOGO', 'FAST');
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BRAND_COLORS.white);
  doc.text(pdfSafeText(title).toUpperCase(), margin + (logoDataUrl ? 32 : 0), 9.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND_COLORS.gold);
  doc.text(`DALENZIA FEST 2K26 - NUEVA ERA  |  ${pdfSafeText(department)}`, pageWidth - margin, 9.5, { align: 'right' });

  return compactH + 6.5;
}

/**
 * Draw consistent footer across ALL pages with Page X of Y numbering.
 */
function applyFooterToAllPages(doc, { title, department, generatedAt, margin = 13 }) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const footerLineY = pageHeight - 13;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    // Clear footer region with clean white background safety strip
    doc.setFillColor(...BRAND_COLORS.white);
    doc.rect(0, footerLineY - 1, pageWidth, 15, 'F');

    // Dual brand divider rule
    doc.setDrawColor(...BRAND_COLORS.gold);
    doc.setLineWidth(0.5);
    doc.line(margin, footerLineY, pageWidth - margin, footerLineY);
    doc.setDrawColor(...BRAND_COLORS.crimson);
    doc.setLineWidth(0.25);
    doc.line(margin, footerLineY + 1, pageWidth - margin, footerLineY + 1);

    const leftText = 'DALENZIA FEST 2K26';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND_COLORS.crimson);
    doc.text(leftText, margin, footerLineY + 6.2);
    const leftW = doc.getTextWidth(leftText);

    const rightText = `Generated: ${pdfSafeText(generatedAt)}  |  Page ${p} of ${totalPages}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND_COLORS.ink);
    doc.text(rightText, pageWidth - margin, footerLineY + 6.2, { align: 'right' });
    const rightW = doc.getTextWidth(rightText);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRAND_COLORS.muted);
    const zoneStart = margin + leftW + 4;
    const zoneEnd = pageWidth - margin - rightW - 4;
    const maxCenterW = Math.max(20, zoneEnd - zoneStart);
    const venueBase = 'Dalailussunna Dars, Ayiroor';
    let centerText = title ? `${venueBase}  |  ${pdfSafeText(title)}` : venueBase;
    while (centerText.length > 10 && doc.getTextWidth(centerText) > maxCenterW) {
      centerText = `${centerText.slice(0, -4).trimEnd()}...`;
    }
    doc.text(centerText, (zoneStart + zoneEnd) / 2, footerLineY + 6.2, { align: 'center' });
  }
}

/**
 * Create mutable page layout context for clean multi-page flow.
 */
function createLayoutContext(doc, headerOpts) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = headerOpts.margin ?? 13;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 17.5; // Keeps strict gap above footer

  const y = drawPageHeader(doc, headerOpts, true);

  return {
    doc,
    pageWidth,
    pageHeight,
    margin,
    contentWidth,
    bottomLimit,
    y,
    headerOpts,
    addNewPage() {
      doc.addPage();
      this.y = drawPageHeader(doc, headerOpts, false);
      return this.y;
    },
    ensureSpace(neededHeight) {
      if (this.y + neededHeight > this.bottomLimit) {
        this.addNewPage();
        return true;
      }
      return false;
    }
  };
}

/**
 * Draw KPI summary strip of 2-5 metric cards cleanly.
 */
function drawKpiStrip(ctx, kpis = []) {
  if (!Array.isArray(kpis) || kpis.length === 0) return;
  const cardH = 16.5;
  ctx.ensureSpace(cardH + 4);

  const count = kpis.length;
  const gap = 3;
  const cardW = (ctx.contentWidth - gap * (count - 1)) / count;

  kpis.forEach((kpi, idx) => {
    const x = ctx.margin + idx * (cardW + gap);
    const y = ctx.y;

    ctx.doc.setFillColor(...BRAND_COLORS.cream);
    ctx.doc.roundedRect(x, y, cardW, cardH, 1.8, 1.8, 'F');
    ctx.doc.setDrawColor(...BRAND_COLORS.border);
    ctx.doc.setLineWidth(0.25);
    ctx.doc.roundedRect(x, y, cardW, cardH, 1.8, 1.8, 'S');

    // Top accent bar
    const accent = kpi.accent === 'gold' ? BRAND_COLORS.gold : BRAND_COLORS.crimson;
    ctx.doc.setFillColor(...accent);
    ctx.doc.rect(x, y, cardW, 1.5, 'F');

    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(6.5);
    ctx.doc.setTextColor(...BRAND_COLORS.muted);
    ctx.doc.text(pdfSafeText(kpi.label).toUpperCase(), x + 3, y + 5.6);

    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(12);
    ctx.doc.setTextColor(...BRAND_COLORS.crimson);
    ctx.doc.text(pdfSafeText(String(kpi.value ?? '0')), x + 3, y + 12.2);

    if (kpi.sub) {
      ctx.doc.setFont('helvetica', 'normal');
      ctx.doc.setFontSize(6);
      ctx.doc.setTextColor(...BRAND_COLORS.muted);
      ctx.doc.text(pdfSafeText(kpi.sub), x + cardW - 2.5, y + 12.2, { align: 'right' });
    }
  });

  ctx.y += cardH + 5;
}

/**
 * Draw editorial section bar. Ensures at least one table header + row fits beneath it.
 */
function drawSectionHeader(ctx, title, rightBadge = '', minimumNextHeight = 20) {
  ctx.ensureSpace(9 + minimumNextHeight);
  const barH = 8.2;
  const x = ctx.margin;
  const y = ctx.y;

  ctx.doc.setFillColor(...BRAND_COLORS.crimson);
  ctx.doc.roundedRect(x, y, ctx.contentWidth, barH, 1.5, 1.5, 'F');
  ctx.doc.setFillColor(...BRAND_COLORS.gold);
  ctx.doc.rect(x, y, 2.5, barH, 'F');

  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(9);
  ctx.doc.setTextColor(...BRAND_COLORS.white);
  ctx.doc.text(pdfSafeText(title).toUpperCase(), x + 5.5, y + 5.5);

  if (rightBadge) {
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(7.5);
    ctx.doc.setTextColor(...BRAND_COLORS.gold);
    ctx.doc.text(pdfSafeText(rightBadge), x + ctx.contentWidth - 4, y + 5.5, { align: 'right' });
  }

  ctx.y += barH + 2.5;
}

/**
 * Render structured multi-page vector table:
 * - Repeats table column headings automatically on every page break
 * - Never splits any row across pages
 * - Automatically wraps long cell contents with crisp padding
 */
function drawVectorTable(ctx, { columns = [], rows = [], repeatSectionTitle = '', emptyMessage = 'No records available for the selected criteria.' }) {
  const { doc, margin, contentWidth } = ctx;
  const headerH = 7.8;

  // Normalize column widths proportionally to contentWidth
  const rawTotal = columns.reduce((sum, c) => sum + (c.width || 20), 0) || contentWidth;
  const cols = columns.map(c => ({
    ...c,
    mmWidth: ((c.width || 20) / rawTotal) * contentWidth
  }));

  const drawColumnHeader = () => {
    doc.setFillColor(...BRAND_COLORS.cream);
    doc.rect(margin, ctx.y, contentWidth, headerH, 'F');
    doc.setDrawColor(...BRAND_COLORS.crimson);
    doc.setLineWidth(0.4);
    doc.line(margin, ctx.y, margin + contentWidth, ctx.y);
    doc.line(margin, ctx.y + headerH, margin + contentWidth, ctx.y + headerH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...BRAND_COLORS.crimson);

    let cx = margin;
    cols.forEach(col => {
      const pad = 2.2;
      const align = col.align || 'left';
      const tx = align === 'right' ? cx + col.mmWidth - pad : align === 'center' ? cx + col.mmWidth / 2 : cx + pad;
      doc.text(pdfSafeText(col.label).toUpperCase(), tx, ctx.y + 5.1, { align });
      cx += col.mmWidth;
    });
    ctx.y += headerH;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    ctx.ensureSpace(headerH + 13);
    drawColumnHeader();
    doc.setFillColor(...BRAND_COLORS.white);
    doc.setDrawColor(...BRAND_COLORS.border);
    doc.rect(margin, ctx.y, contentWidth, 11, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND_COLORS.muted);
    doc.text(pdfSafeText(emptyMessage), margin + contentWidth / 2, ctx.y + 6.8, { align: 'center' });
    ctx.y += 14;
    return;
  }

  ctx.ensureSpace(headerH + 10);
  drawColumnHeader();

  rows.forEach((row, rIdx) => {
    const lineHeight = 3.9;
    const padX = 2.2;
    const padY = 2.4;

    doc.setFont('helvetica', row.isSummary ? 'bold' : 'normal');
    doc.setFontSize(row.isSummary ? 8 : 7.6);

    const wrappedCells = cols.map(col => {
      const rawVal = typeof col.accessor === 'function' ? col.accessor(row) : row[col.key];
      const text = pdfSafeText(rawVal, '-');
      return doc.splitTextToSize(text, Math.max(8, col.mmWidth - padX * 2));
    });

    const maxLines = Math.max(1, ...wrappedCells.map(lines => lines.length));
    const rowH = Math.max(6.8, maxLines * lineHeight + padY * 1.7);

    // Check page break BEFORE drawing entire row so rows never split mid-page
    if (ctx.y + rowH > ctx.bottomLimit) {
      ctx.addNewPage();
      if (repeatSectionTitle) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(...BRAND_COLORS.crimson);
        doc.text(`${pdfSafeText(repeatSectionTitle).toUpperCase()} (CONT.)`, margin, ctx.y + 3.2);
        ctx.y += 5;
      }
      drawColumnHeader();
    }

    // Row fill
    if (row.isSummary) {
      doc.setFillColor(...BRAND_COLORS.goldSoft);
    } else if (rIdx % 2 === 1) {
      doc.setFillColor(...BRAND_COLORS.cream);
    } else {
      doc.setFillColor(...BRAND_COLORS.white);
    }
    doc.rect(margin, ctx.y, contentWidth, rowH, 'F');

    // Bottom border & vertical subtle separators
    doc.setDrawColor(...BRAND_COLORS.border);
    doc.setLineWidth(row.isSummary ? 0.45 : 0.2);
    doc.line(margin, ctx.y + rowH, margin + contentWidth, ctx.y + rowH);

    // Render cell lines
    let cx = margin;
    cols.forEach((col, cIdx) => {
      const lines = wrappedCells[cIdx];
      const align = col.align || 'left';
      const tx = align === 'right' ? cx + col.mmWidth - padX : align === 'center' ? cx + col.mmWidth / 2 : cx + padX;
      const isBoldCol = Boolean(col.bold || row.isSummary);
      doc.setFont('helvetica', isBoldCol ? 'bold' : 'normal');
      doc.setFontSize(row.isSummary ? 7.9 : 7.6);
      if (col.accentColor) {
        doc.setTextColor(...col.accentColor);
      } else if (row.isSummary) {
        doc.setTextColor(...BRAND_COLORS.crimsonDark);
      } else {
        doc.setTextColor(...BRAND_COLORS.ink);
      }

      const startTextY = ctx.y + padY + 2.5;
      lines.forEach((line, lIdx) => {
        doc.text(line, tx, startTextY + lIdx * lineHeight, { align });
      });
      cx += col.mmWidth;
    });

    ctx.y += rowH;
  });

  ctx.y += 4;
}

/**
 * Helper to trigger download or return preview payload cleanly.
 */
function finalizePdfDocument(doc, filename, footerMeta) {
  applyFooterToAllPages(doc, footerMeta);
  const pageCount = doc.getNumberOfPages();
  let blob = null;
  let blobUrl = null;
  try {
    blob = doc.output('blob');
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      blobUrl = URL.createObjectURL(blob);
    }
  } catch {
    // Non-browser environment may inspect doc.output('arraybuffer')
  }
  return { doc, filename, blob, blobUrl, pageCount };
}

/**
 * Trigger direct print for a generated vector jsPDF result without printing raw HTML UI chrome.
 */
export function printVectorPdf(pdfResult) {
  if (!pdfResult || !pdfResult.doc || typeof window === 'undefined') {
    return false;
  }
  try {
    pdfResult.doc.autoPrint();
    const printBlob = pdfResult.doc.output('blob');
    const url = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(printBlob)
      : pdfResult.blobUrl;
    if (!url) {
      pdfResult.doc.save(pdfResult.filename || 'DALENZIA_2K26_Report.pdf');
      return true;
    }

    // Open in a new tab/window or fallback to hidden iframe print dialog
    const win = window.open(url, '_blank');
    if (win) {
      return true;
    }

    if (typeof document !== 'undefined') {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = url;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          // Safe fallback if browser restricts iframe PDF print
        }
        setTimeout(() => {
          iframe.remove();
          if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
            URL.revokeObjectURL(url);
          }
        }, 60000);
      };
      document.body.appendChild(iframe);
      return true;
    }
  } catch {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }
  return false;
}

/**
 * ============================================================================
 * PART 2: DEDICATED PROGRAMME SCHEDULE PDF
 * ============================================================================
 */
export async function generateProgrammeSchedulePdf({
  scheduleItems = [],
  dayFilter = 'all',
  categoryFilter = 'all',
  generatedBy = 'OFFICIAL TIMETABLE',
  download = false,
  filename = 'DALENZIA_2K26_Programme_Schedule.pdf'
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();

  const dayMeta = [
    { key: 'day1', tag: 'DAY 01', match: '21', label: 'DAY 01 - MONDAY, DECEMBER 21, 2026', shortDate: 'Dec 21, 2026' },
    { key: 'day2', tag: 'DAY 02', match: '22', label: 'DAY 02 - TUESDAY, DECEMBER 22, 2026', shortDate: 'Dec 22, 2026' },
    { key: 'day3', tag: 'DAY 03', match: '23', label: 'DAY 03 - WEDNESDAY, DECEMBER 23, 2026', shortDate: 'Dec 23, 2026' }
  ];

  const activeDays = dayFilter && dayFilter !== 'all'
    ? dayMeta.filter(d => d.key === dayFilter || String(dayFilter).includes(d.match))
    : dayMeta;

  let scopedItems = Array.isArray(scheduleItems) ? [...scheduleItems] : [];
  if (categoryFilter && categoryFilter !== 'all') {
    scopedItems = scopedItems.filter(item =>
      String(item.category || '').toLowerCase() === String(categoryFilter).toLowerCase()
    );
  }

  const headerSubtitleParts = [];
  if (dayFilter && dayFilter !== 'all' && activeDays[0]) headerSubtitleParts.push(activeDays[0].shortDate);
  if (categoryFilter && categoryFilter !== 'all') headerSubtitleParts.push(`Category: ${categoryFilter}`);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const headerOpts = {
    title: 'PROGRAMME SCHEDULE',
    department: generatedBy,
    subtitle: headerSubtitleParts.length > 0 ? headerSubtitleParts.join(' | ') : 'Complete Official Festival Notice Board Schedule',
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  };

  const ctx = createLayoutContext(doc, headerOpts);

  // KPI summary bar strictly from real schedule items
  const configuredVenuesCount = scopedItems.filter(s => s.venue || s.stage).length;
  const scheduledCompetitionsCount = scopedItems.filter(s => s.entrySource === 'competition').length;
  drawKpiStrip(ctx, [
    { label: 'Total Sessions', value: scopedItems.length, sub: 'Confirmed Entries', accent: 'crimson' },
    { label: 'Festival Days', value: activeDays.length, sub: 'Dec 21-23, 2026', accent: 'gold' },
    { label: 'Main Events', value: scopedItems.length - scheduledCompetitionsCount, sub: 'Confirmed Charter', accent: 'crimson' },
    { label: 'Competitions', value: scheduledCompetitionsCount, sub: 'Scheduled Slots', accent: 'gold' },
    { label: 'Venues Assigned', value: configuredVenuesCount, sub: `of ${scopedItems.length}`, accent: 'crimson' }
  ]);

  const scheduleColumns = [
    { label: 'Date / Day', key: 'dayDate', width: 32, bold: true },
    { label: 'Time', key: 'timeText', width: 28, bold: true, accentColor: BRAND_COLORS.crimson },
    { label: 'Programme Name', key: 'nameText', width: 58, bold: true },
    { label: 'Category', key: 'categoryText', width: 30 },
    { label: 'Stage / Venue', key: 'venueText', width: 36 }
  ];

  activeDays.forEach((dayInfo) => {
    const dayRows = scopedItems
      .filter(s => String(s.date || '').includes(dayInfo.match))
      .map(s => ({
        dayDate: `${dayInfo.tag} (${dayInfo.shortDate})`,
        timeText: s.endTime ? `${s.startTime || s.time} - ${s.endTime}` : (s.startTime || s.timeRange || s.time || 'TBA'),
        nameText: s.programmeTitle || s.title || 'Untitled Programme',
        categoryText: s.entrySource === 'competition'
          ? `${s.category || 'Competition'} (${s.classification || 'Stage'})`
          : (s.category || 'Festival Event'),
        venueText: s.venue || s.stage || 'Not Configured'
      }));

    drawSectionHeader(ctx, dayInfo.label, `${dayRows.length} Programme(s)`, 22);
    drawVectorTable(ctx, {
      columns: scheduleColumns,
      rows: dayRows,
      repeatSectionTitle: dayInfo.label,
      emptyMessage: 'No official programmes scheduled for this day.'
    });
  });

  const result = finalizePdfDocument(doc, filename, {
    title: 'Programme Schedule',
    department: generatedBy,
    generatedAt
  });

  if (download) {
    doc.save(filename);
  }
  return result;
}

/**
 * ============================================================================
 * PART 3: CENTRALIZED PORTAL PDF REPORT BUILDER
 * ============================================================================
 */
export async function generateDalenziaPortalReportPdf({
  reportType = 'teams',
  role = 'MAIN_ADMIN',
  title = '',
  subtitle = '',
  filters = {},
  data = {},
  download = false,
  filename = ''
} = {}) {
  if (reportType === 'schedule' || reportType === 'programmes') {
    return generateProgrammeSchedulePdf({
      scheduleItems: data.scheduleItems || [],
      dayFilter: filters.day || 'all',
      categoryFilter: filters.category || 'all',
      generatedBy: role.replace(/_/g, ' '),
      download,
      filename: filename || 'DALENZIA_2K26_Programme_Schedule.pdf'
    });
  }

  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();

  const roleLabels = {
    MAIN_ADMIN: 'MAIN ADMIN CONTROL CENTRE',
    CONVENER: 'FESTIVAL CONVENER OFFICE',
    TEAM_LEADER: `TEAM LEADER PORTAL${data.team?.name ? ` (${data.team.name.toUpperCase()})` : ''}`,
    JUDGE: `ADJUDICATOR PANEL${data.judge?.name ? ` (${data.judge.name.toUpperCase()})` : ''}`,
    STAGE_CONTROLLER: `STAGE CONTROLLER${data.stage?.name ? ` (${data.stage.name.toUpperCase()})` : ''}`,
    REGISTRATION_DESK: 'REGISTRATION & ADMISSIONS DESK',
    STUDENT: `STUDENT PORTAL${data.student?.chestNo ? ` (${data.student.chestNo})` : ''}`
  };
  const department = roleLabels[role] || 'DALENZIA PORTAL REPORT';

  const filterSummaryParts = [];
  if (filters.teamName) filterSummaryParts.push(`Team: ${filters.teamName}`);
  if (filters.category && filters.category !== 'all') filterSummaryParts.push(`Category: ${filters.category}`);
  if (filters.competitionTitle) filterSummaryParts.push(`Competition: ${filters.competitionTitle}`);
  if (filters.search) filterSummaryParts.push(`Search: "${filters.search}"`);
  const effectiveSubtitle = subtitle || filterSummaryParts.join('  |  ') || 'Authorized Verified Festival Records';

  // Use landscape for wide competition/student/results matrices cleanly when helpful
  const isLandscape = reportType === 'competitions' || reportType === 'competitions_detail' || reportType === 'registrations';
  const doc = new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });

  const defaultTitles = {
    teams: 'TEAM CHAMPIONSHIP & SQUAD REPORT',
    students: 'REGISTERED STUDENTS REPORT',
    team_students: `${String(data.team?.name || 'TEAM').toUpperCase()} - STUDENT ROSTER REPORT`,
    competitions: 'COMPETITIONS & PARTICIPATION REPORT',
    team_competitions: `${String(data.team?.name || 'TEAM').toUpperCase()} - PARTICIPATION REPORT`,
    results: 'OFFICIAL RESULTS & LAUREATES REPORT',
    team_results: `${String(data.team?.name || 'TEAM').toUpperCase()} - OFFICIAL RESULTS REPORT`,
    judges: 'ADJUDICATOR ACTIVITY & PROGRESS REPORT',
    judge_marksheet: 'ADJUDICATOR PARTICIPANT & EVALUATION SHEET',
    judge_results: 'JUDGE SUBMITTED EVALUATIONS SUMMARY',
    registrations: 'REGISTERED CANDIDATES & DESK REPORT',
    id_verification: 'ID CARD ISSUANCE & VERIFICATION REPORT',
    stage_calling: 'STAGE PARTICIPANT & CALLING LIST REPORT',
    stage_attendance: 'STAGE ATTENDANCE & COMPLETION REPORT',
    attendance: 'STAGE CALLING & ATTENDANCE SUMMARY REPORT',
    student_dossier: `STUDENT DOSSIER - ${String(data.student?.name || '').toUpperCase()}`
  };

  const resolvedTitle = title || defaultTitles[reportType] || 'OFFICIAL FESTIVAL REPORT';
  const defaultFilename = `DALENZIA_2K26_${reportType.replace(/[^a-z0-9]+/gi, '_')}_Report.pdf`;
  const resolvedFilename = filename || defaultFilename;

  const ctx = createLayoutContext(doc, {
    title: resolvedTitle,
    department,
    subtitle: effectiveSubtitle,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  // --------------------------------------------------------------------------
  // LAYOUT ROUTERS BY REPORT TYPE
  // --------------------------------------------------------------------------

  if (reportType === 'teams') {
    const teams = data.teams || [];
    const totalStudents = teams.reduce((s, t) => s + (t.totalStudents ?? t.members ?? 0), 0);
    const totalPoints = teams.reduce((s, t) => s + (t.totalPoints ?? t.points ?? 0), 0);
    const totalAwards = teams.reduce((s, t) => s + (t.totalPrizesWon ?? ((t.firstPositions || 0) + (t.secondPositions || 0) + (t.thirdPositions || 0))), 0);

    drawKpiStrip(ctx, [
      { label: 'Official Teams', value: teams.length, sub: 'Competing Squads', accent: 'crimson' },
      { label: 'Total Scholars', value: totalStudents, sub: 'Active Roster', accent: 'gold' },
      { label: 'Total Laurels', value: totalAwards, sub: '1st / 2nd / 3rd', accent: 'crimson' },
      { label: 'Total Points', value: totalPoints, sub: 'Verified Standings', accent: 'gold' }
    ]);

    drawSectionHeader(ctx, 'Official Team Standings & Allocations', `${teams.length} Team(s)`);
    const rows = teams.map(t => ({
      rank: `#${t.currentRank || t.rank || '-'}`,
      code: t.teamCode || t.code || '-',
      name: t.teamName || t.name || '-',
      leader: t.leaderName || t.leader || '-',
      scholars: `${t.totalStudents ?? t.members ?? 0}`,
      entries: `${t.totalParticipations ?? t.participationsCount ?? 0}`,
      medals: `${t.firstPositions || 0}G / ${t.secondPositions || 0}S / ${t.thirdPositions || 0}B`,
      points: `${t.totalPoints ?? t.points ?? 0}`
    }));
    if (rows.length > 0) {
      rows.push({
        isSummary: true,
        rank: 'TOTAL',
        code: `${teams.length} Teams`,
        name: 'Combined Festival Championship Total',
        leader: '-',
        scholars: `${totalStudents}`,
        entries: `${teams.reduce((s, t) => s + (t.totalParticipations ?? 0), 0)}`,
        medals: `${totalAwards} Medals`,
        points: `${totalPoints}`
      });
    }

    drawVectorTable(ctx, {
      columns: [
        { label: 'Rank', key: 'rank', width: 14, bold: true },
        { label: 'Code', key: 'code', width: 16, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Team Squad', key: 'name', width: 42, bold: true },
        { label: 'Squad Leader', key: 'leader', width: 34 },
        { label: 'Scholars', key: 'scholars', width: 18, align: 'right' },
        { label: 'Entries', key: 'entries', width: 18, align: 'right' },
        { label: '1st / 2nd / 3rd', key: 'medals', width: 26, align: 'center' },
        { label: 'Points', key: 'points', width: 18, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
      ],
      rows,
      repeatSectionTitle: 'Official Team Standings'
    });
  } else if (reportType === 'students' || reportType === 'team_students') {
    const students = data.students || [];
    const subJr = students.filter(s => String(s.classCategory || s.category).toLowerCase().includes('sub')).length;
    const jr = students.filter(s => String(s.classCategory || s.category).toLowerCase() === 'junior').length;
    const sr = students.filter(s => String(s.classCategory || s.category).toLowerCase() === 'senior').length;

    drawKpiStrip(ctx, [
      { label: 'Total Students', value: students.length, sub: 'Verified Registry', accent: 'crimson' },
      { label: 'Sub Junior', value: subJr, sub: 'Class 5-9', accent: 'gold' },
      { label: 'Junior', value: jr, sub: 'Class 10 & +1', accent: 'crimson' },
      { label: 'Senior', value: sr, sub: '+2 & Degree', accent: 'gold' }
    ]);

    drawSectionHeader(ctx, 'Authorized Student Directory', `${students.length} Candidate(s)`);
    const rows = students.map(s => ({
      regId: s.studentId || s.id || '-',
      chest: s.chestNo || '-',
      name: s.name || '-',
      team: s.teamName || data.team?.name || '-',
      category: s.classCategory || s.category || '-',
      entries: `${s.competitionsEnteredCount ?? s.registeredCompetitionsCount ?? (Array.isArray(s.events) ? s.events.length : '-')}`,
      points: `${s.pointsEarned ?? s.points ?? 0}`
    }));

    drawVectorTable(ctx, {
      columns: [
        { label: 'Reg ID', key: 'regId', width: 22, bold: true },
        { label: 'Chest No', key: 'chest', width: 20, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Candidate Name', key: 'name', width: 52, bold: true },
        { label: 'Team Squad', key: 'team', width: 28 },
        { label: 'Category', key: 'category', width: 26 },
        { label: 'Entries', key: 'entries', width: 18, align: 'right' },
        { label: 'Points', key: 'points', width: 18, align: 'right', bold: true }
      ],
      rows,
      repeatSectionTitle: 'Authorized Student Directory'
    });
  } else if (reportType === 'competitions' || reportType === 'team_competitions') {
    const comps = data.competitions || [];
    const stageCnt = comps.filter(c => (c.classification || '').toLowerCase() === 'stage').length;
    const offCnt = comps.filter(c => (c.classification || '').toLowerCase() === 'off stage').length;
    const genCnt = comps.filter(c => (c.classification || '').toLowerCase() === 'general').length;
    const totalEnrolled = comps.reduce((s, c) => s + (c.teamParticipants ? c.teamParticipants.length : (c.registeredParticipantsCount ?? c.participants?.length ?? c.registeredCount ?? 0)), 0);

    drawKpiStrip(ctx, [
      { label: 'Competitions', value: comps.length, sub: 'Official Charter', accent: 'crimson' },
      { label: 'ON STAGE', value: stageCnt, sub: 'Stage Items', accent: 'gold' },
      { label: 'OFF STAGE', value: offCnt, sub: 'Off-Stage Items', accent: 'crimson' },
      { label: 'GENERAL', value: genCnt, sub: 'Team Items', accent: 'gold' },
      { label: 'Participations', value: totalEnrolled, sub: 'Total Entries', accent: 'crimson' }
    ]);

    drawSectionHeader(ctx, 'Official Competition Roster & Schedule Status', `${comps.length} Competition(s)`);
    const rows = comps.map(c => {
      const ptsList = c.teamParticipants || c.participants || [];
      const participantSummary = ptsList.length > 0
        ? ptsList.map(p => `${p.chestNo || p.studentId} ${p.name}`).join(', ')
        : 'None Enrolled';
      const scheduleText = c.venue || c.date
        ? `${c.venue || 'Venue TBA'}${c.date ? ` (${c.date}${c.time ? ` ${c.time}` : ''})` : ''}`
        : 'Not Configured';

      return {
        code: c.competitionCode || c.code || '-',
        title: c.competitionTitle || c.title || '-',
        cls: c.classification || (c.category === 'General' ? 'General' : 'Stage'),
        cat: `${c.category || '-'} (${c.type || 'Individual'})`,
        count: `${c.teamParticipants ? c.teamParticipants.length : (c.registeredParticipantsCount ?? ptsList.length)}`,
        roster: participantSummary,
        schedule: scheduleText,
        status: c.isPublished ? 'Published' : (c.status || c.evaluationStatus || 'Upcoming')
      };
    });

    drawVectorTable(ctx, {
      columns: [
        { label: 'Code', key: 'code', width: 26, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Official Competition Name', key: 'title', width: 52, bold: true },
        { label: 'Class', key: 'cls', width: 22 },
        { label: 'Category', key: 'cat', width: 32 },
        { label: 'Enrolled', key: 'count', width: 16, align: 'right', bold: true },
        { label: 'Participants / Roster', key: 'roster', width: 68 },
        { label: 'Venue / Schedule', key: 'schedule', width: 32 },
        { label: 'Status', key: 'status', width: 22 }
      ],
      rows,
      repeatSectionTitle: 'Official Competition Roster'
    });
  } else if (reportType === 'results' || reportType === 'team_results' || reportType === 'judge_results') {
    const winners = data.winnersList || data.results || [];
    const totalPts = winners.reduce((s, w) => s + Number(w.points ?? w.pointsAwarded ?? 0), 0);

    drawKpiStrip(ctx, [
      { label: 'Published Entries', value: winners.length, sub: 'Certified Placements', accent: 'crimson' },
      { label: '1st Positions', value: winners.filter(w => String(w.position).includes('1')).length, sub: 'Gold Honors', accent: 'gold' },
      { label: '2nd Positions', value: winners.filter(w => String(w.position).includes('2')).length, sub: 'Silver Honors', accent: 'crimson' },
      { label: 'Total Points', value: totalPts, sub: 'Verified Scoring', accent: 'gold' }
    ]);

    drawSectionHeader(ctx, 'Certified Official Results & Laureates', `${winners.length} Placement(s)`);
    const rows = winners.map(w => ({
      code: w.competitionCode || '-',
      comp: w.competitionTitle || '-',
      cat: w.category || '-',
      pos: w.position || (w.rank ? `${w.rank}` : '-'),
      name: w.name || w.studentName || '-',
      chest: w.chestNo || '-',
      team: w.teamName || '-',
      score: `${w.score ?? w.totalMarks ?? '-'}`,
      pts: `${w.points ?? w.pointsAwarded ?? 0}`
    }));

    drawVectorTable(ctx, {
      columns: [
        { label: 'Code', key: 'code', width: 20, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Competition', key: 'comp', width: 42, bold: true },
        { label: 'Category', key: 'cat', width: 20 },
        { label: 'Pos', key: 'pos', width: 14, align: 'center', bold: true },
        { label: 'Winner / Candidate', key: 'name', width: 36, bold: true },
        { label: 'Chest', key: 'chest', width: 15 },
        { label: 'Team', key: 'team', width: 20 },
        { label: 'Score', key: 'score', width: 13, align: 'right' },
        { label: 'Pts', key: 'pts', width: 12, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
      ],
      rows,
      repeatSectionTitle: 'Official Results & Laureates'
    });
  } else if (reportType === 'judges') {
    const judges = data.judges || [];
    drawKpiStrip(ctx, [
      { label: 'Panel Judges', value: judges.length, sub: 'Authorized Jury', accent: 'crimson' },
      { label: 'Total Assigned', value: judges.reduce((s, j) => s + (j.assignedCount || 0), 0), sub: 'Competitions', accent: 'gold' },
      { label: 'Submitted', value: judges.reduce((s, j) => s + (j.submittedCount || 0), 0), sub: 'Mark Sheets', accent: 'crimson' },
      { label: 'Pending', value: judges.reduce((s, j) => s + (j.pendingCount || 0), 0), sub: 'Remaining', accent: 'gold' }
    ]);
    drawSectionHeader(ctx, 'Adjudicator Panel Activity Matrix', `${judges.length} Adjudicator(s)`);
    drawVectorTable(ctx, {
      columns: [
        { label: 'Judge ID', key: 'judgeId', width: 22, bold: true },
        { label: 'Name', key: 'name', width: 44, bold: true },
        { label: 'Designation', key: 'designation', width: 42 },
        { label: 'Assigned', key: 'assignedCount', width: 18, align: 'right' },
        { label: 'Submitted', key: 'submittedCount', width: 18, align: 'right' },
        { label: 'Pending', key: 'pendingCount', width: 18, align: 'right' },
        { label: 'Progress', key: 'completion', width: 22, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
      ],
      rows: judges.map(j => ({
        judgeId: j.judgeId || j.id || '-',
        name: j.name || '-',
        designation: j.designation || '-',
        assignedCount: `${j.assignedCount ?? 0}`,
        submittedCount: `${j.submittedCount ?? 0}`,
        pendingCount: `${j.pendingCount ?? 0}`,
        completion: `${j.completionPercentage ?? 0}%`
      })),
      repeatSectionTitle: 'Adjudicator Panel Activity'
    });
  } else if (reportType === 'judge_marksheet') {
    const comps = data.assignedCompetitions || [];
    drawKpiStrip(ctx, [
      { label: 'Assigned Events', value: comps.length, sub: 'Scoped to Judge', accent: 'crimson' },
      { label: 'Total Candidates', value: comps.reduce((s, c) => s + (c.participants?.length || 0), 0), sub: 'Registered Roster', accent: 'gold' },
      { label: 'Evaluated', value: (data.submittedEvaluations || []).length, sub: 'Submitted Sheets', accent: 'crimson' }
    ]);

    if (comps.length === 0) {
      drawSectionHeader(ctx, 'Assigned Competitions & Mark Sheet', '0 Assigned');
      drawVectorTable(ctx, {
        columns: [
          { label: 'Code', key: 'code', width: 28 },
          { label: 'Competition', key: 'title', width: 70 },
          { label: 'Participants', key: 'count', width: 40 },
          { label: 'Status', key: 'status', width: 46 }
        ],
        rows: [],
        emptyMessage: 'No competitions currently assigned to this adjudicator.'
      });
    } else {
      comps.forEach(c => {
        const pts = c.participants || [];
        drawSectionHeader(
          ctx,
          `${c.competitionCode || c.code} - ${c.competitionTitle || c.title} (${c.category})`,
          `${pts.length} Candidate(s)`,
          20
        );
        const rows = pts.map((pt, idx) => {
          const evalRecord = (data.submittedEvaluations || []).find(
            ev => (ev.competitionId === c.competitionId || ev.assignmentId === c.id) && ev.studentId === pt.studentId
          );
          return {
            sl: `${idx + 1}`,
            reg: pt.studentId || '-',
            chest: pt.chestNo || '-',
            name: pt.name || '-',
            team: pt.teamName || '-',
            marks: evalRecord ? `${evalRecord.totalScore ?? evalRecord.score ?? '-'}` : '_____ / 100',
            remarks: evalRecord ? (evalRecord.grade || 'Evaluated') : 'Pending Scoring'
          };
        });
        drawVectorTable(ctx, {
          columns: [
            { label: '#', key: 'sl', width: 10, align: 'center' },
            { label: 'Reg ID', key: 'reg', width: 24 },
            { label: 'Chest No', key: 'chest', width: 22, bold: true, accentColor: BRAND_COLORS.crimson },
            { label: 'Candidate Name', key: 'name', width: 50, bold: true },
            { label: 'Team', key: 'team', width: 28 },
            { label: 'Marks', key: 'marks', width: 24, align: 'right', bold: true },
            { label: 'Status / Grade', key: 'remarks', width: 26 }
          ],
          rows,
          repeatSectionTitle: `${c.competitionCode || c.code} Roster`
        });
      });
    }
  } else if (reportType === 'registrations' || reportType === 'id_verification') {
    const regs = data.registrations || [];
    const students = data.students || [];
    drawKpiStrip(ctx, [
      { label: 'Issued Tickets', value: regs.length, sub: 'Admission Desk', accent: 'crimson' },
      { label: 'Confirmed', value: regs.filter(r => r.status === 'Completed' || r.status === 'Confirmed').length, sub: 'Verified Entry', accent: 'gold' },
      { label: 'Official Students', value: students.length, sub: 'ID Card Registry', accent: 'crimson' },
      { label: 'Cards / Active', value: students.filter(s => s.status !== 'Inactive').length, sub: 'Verification Ready', accent: 'gold' }
    ]);

    if (reportType === 'id_verification') {
      drawSectionHeader(ctx, 'Student ID Card & Verification Status', `${students.length} Official Student(s)`);
      drawVectorTable(ctx, {
        columns: [
          { label: 'Reg ID', key: 'id', width: 24, bold: true },
          { label: 'Chest No', key: 'chest', width: 20, bold: true, accentColor: BRAND_COLORS.crimson },
          { label: 'Participant Name', key: 'name', width: 50, bold: true },
          { label: 'Team Squad', key: 'team', width: 28 },
          { label: 'Category', key: 'category', width: 26 },
          { label: 'Verification Token / Status', key: 'verify', width: 36 }
        ],
        rows: students.map(s => ({
          id: s.id || '-',
          chest: s.chestNo || '-',
          name: s.name || '-',
          team: s.teamName || '-',
          category: s.classCategory || '-',
          verify: s.verificationToken ? `Verified (${String(s.verificationToken).slice(0, 12)})` : (s.status || 'Active')
        })),
        repeatSectionTitle: 'Student ID Verification Status'
      });
    } else {
      drawSectionHeader(ctx, 'Registration Desk Participant Registry', `${regs.length} Ticket(s)`);
      drawVectorTable(ctx, {
        columns: [
          { label: 'Ticket ID', key: 'ticket', width: 34, bold: true, accentColor: BRAND_COLORS.crimson },
          { label: 'Participant Name', key: 'name', width: 54, bold: true },
          { label: 'Chest / ID', key: 'idRef', width: 28 },
          { label: 'Type', key: 'type', width: 32 },
          { label: 'Institution / Place', key: 'inst', width: 64 },
          { label: 'Status', key: 'status', width: 28, bold: true },
          { label: 'Registered', key: 'date', width: 30 }
        ],
        rows: regs.map(r => ({
          ticket: r.ticketId || r.id || '-',
          name: r.participantName || '-',
          idRef: r.chestNo || r.studentId || '-',
          type: r.type || 'Participant',
          inst: r.institution || r.place || '-',
          status: r.status || 'Pending',
          date: r.registeredAt ? String(r.registeredAt).slice(0, 10) : '-'
        })),
        repeatSectionTitle: 'Registration Desk Registry'
      });
    }
  } else if (reportType === 'stage_calling' || reportType === 'stage_attendance' || reportType === 'attendance') {
    const records = data.callingRecords || [];
    const presentCnt = records.filter(r => r.status === 'Completed' || r.status === 'On Stage' || r.status === 'Called').length;
    const absentCnt = records.filter(r => r.status === 'Absent' || r.status === 'Skipped').length;

    drawKpiStrip(ctx, [
      { label: 'Total Records', value: records.length, sub: 'Stage Calling Log', accent: 'crimson' },
      { label: 'Reported / Done', value: presentCnt, sub: 'Verified Attendance', accent: 'gold' },
      { label: 'Absent / Skipped', value: absentCnt, sub: 'Logged Exceptions', accent: 'crimson' },
      { label: 'Pending / Drawn', value: Math.max(0, records.length - presentCnt - absentCnt), sub: 'In Queue', accent: 'gold' }
    ]);

    drawSectionHeader(ctx, 'Stage Calling & Attendance Log', `${records.length} Entry(ies)`);
    drawVectorTable(ctx, {
      columns: [
        { label: 'Order', key: 'order', width: 14, align: 'center', bold: true },
        { label: 'Code', key: 'code', width: 16, align: 'center', bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Chest No', key: 'chest', width: 20 },
        { label: 'Participant Name', key: 'name', width: 44, bold: true },
        { label: 'Team', key: 'team', width: 24 },
        { label: 'Competition', key: 'comp', width: 38 },
        { label: 'Status', key: 'status', width: 28, bold: true }
      ],
      rows: records.map((r, i) => ({
        order: `${r.callOrder ?? r.drawOrder ?? i + 1}`,
        code: r.codeLetter || r.code || '-',
        chest: r.admissionNo || r.chestNo || '-',
        name: r.studentName || '-',
        team: r.teamName || '-',
        comp: r.competitionTitle || '-',
        status: r.status || 'Drawn'
      })),
      repeatSectionTitle: 'Stage Calling & Attendance Log',
      emptyMessage: 'No stage calling or attendance logs recorded yet.'
    });
  } else if (reportType === 'student_dossier') {
    const stu = data.student || {};
    const comps = data.competitions || [];
    const results = data.results || [];
    const stats = data.stats || {};

    const onStage = comps.filter(c => (c.classification || '').toLowerCase() === 'stage');
    const offStage = comps.filter(c => (c.classification || '').toLowerCase() === 'off stage');
    const general = comps.filter(c => (c.classification || '').toLowerCase() === 'general');

    drawKpiStrip(ctx, [
      { label: 'Reg / Chest No', value: `${stu.chestNo || stu.id || '-'}`, sub: stu.id || '', accent: 'crimson' },
      { label: 'Team & Category', value: `${stu.teamName || '-'}`, sub: stu.classCategory || '', accent: 'gold' },
      { label: 'Total Entries', value: comps.length, sub: `On:${onStage.length} Off:${offStage.length} Gen:${general.length}`, accent: 'crimson' },
      { label: 'Published Awards', value: results.length, sub: `${stats.totalPointsContributed || 0} Points`, accent: 'gold' }
    ]);

    const buildDossierRows = (list) => list.map(c => ({
      code: c.code || '-',
      title: c.title || '-',
      type: `${c.category || '-'} (${c.type || 'Individual'})`,
      venue: c.venue || 'Not Configured',
      dateTime: c.date ? `${c.date}${c.time ? ` ${c.time}` : ''}` : 'Not Scheduled',
      status: c.status || 'Upcoming'
    }));

    const dossierCols = [
      { label: 'Code', key: 'code', width: 24, bold: true, accentColor: BRAND_COLORS.crimson },
      { label: 'Official Programme', key: 'title', width: 58, bold: true },
      { label: 'Category', key: 'type', width: 32 },
      { label: 'Stage / Venue', key: 'venue', width: 30 },
      { label: 'Schedule', key: 'dateTime', width: 22 },
      { label: 'Status', key: 'status', width: 18 }
    ];

    drawSectionHeader(ctx, 'ON STAGE PROGRAMMES', stu.id === 'STU-1036' && onStage.length === 0 ? 'Nil' : `${onStage.length} Item(s)`, 18);
    drawVectorTable(ctx, {
      columns: dossierCols,
      rows: buildDossierRows(onStage),
      repeatSectionTitle: 'ON STAGE PROGRAMMES',
      emptyMessage: stu.id === 'STU-1036' ? 'Nil (As recorded in Official Team Programme Book).' : 'No ON STAGE programmes assigned.'
    });

    drawSectionHeader(ctx, 'OFF STAGE PROGRAMMES', `${offStage.length} Item(s)`, 18);
    drawVectorTable(ctx, {
      columns: dossierCols,
      rows: buildDossierRows(offStage),
      repeatSectionTitle: 'OFF STAGE PROGRAMMES',
      emptyMessage: 'No OFF STAGE programmes assigned.'
    });

    drawSectionHeader(ctx, 'GENERAL PROGRAMMES', `${general.length} Item(s)`, 18);
    drawVectorTable(ctx, {
      columns: dossierCols,
      rows: buildDossierRows(general),
      repeatSectionTitle: 'GENERAL PROGRAMMES',
      emptyMessage: 'No GENERAL programmes assigned.'
    });

    if (results.length > 0) {
      drawSectionHeader(ctx, 'PUBLISHED OFFICIAL RESULTS', `${results.length} Award(s)`, 18);
      drawVectorTable(ctx, {
        columns: [
          { label: 'Competition', key: 'comp', width: 70, bold: true },
          { label: 'Position', key: 'pos', width: 28, align: 'center', bold: true, accentColor: BRAND_COLORS.crimson },
          { label: 'Score', key: 'score', width: 26, align: 'right' },
          { label: 'Points', key: 'points', width: 26, align: 'right', bold: true },
          { label: 'Published', key: 'pub', width: 34 }
        ],
        rows: results.map(r => ({
          comp: r.competitionTitle || '-',
          pos: r.position || '-',
          score: `${r.score ?? '-'}`,
          points: `${r.points ?? 0}`,
          pub: r.publishedAt || 'Published'
        })),
        repeatSectionTitle: 'PUBLISHED OFFICIAL RESULTS'
      });
    }
  }

  const result = finalizePdfDocument(doc, resolvedFilename, {
    title: resolvedTitle,
    department,
    generatedAt
  });

  if (download) {
    doc.save(resolvedFilename);
  }
  return result;
}

/**
 * ============================================================================
 * PART 4: INTEGRATED PORTAL PARTICIPATION & ROLE-SCOPED REPORTS
 * ============================================================================
 */

const normalizeTeamScope = (participants = [], teamId = null) => {
  const list = Array.isArray(participants) ? participants : [];
  const mapped = list.map((p) => ({
    ...p,
    teamName: normalizeOfficialPdfTeamName(p?.teamName, p?.teamId) || p?.teamName || ''
  }));
  if (!teamId) return mapped;
  const target = String(teamId).trim().toLowerCase();
  const targetTeamName = normalizeOfficialPdfTeamName('', target);
  return mapped.filter((p) => {
    const pTeamId = String(p.teamId || '').trim().toLowerCase();
    if (pTeamId === target) return true;
    return targetTeamName && normalizeOfficialPdfTeamName(p.teamName, p.teamId) === targetTeamName;
  });
};

const formatClassLabel = (comp = {}) => {
  const raw = String(comp.classification || comp.format || 'Stage').trim().toLowerCase();
  if (raw === 'off stage' || raw === 'off_stage') return 'OFF STAGE';
  if (raw === 'general') return 'GENERAL';
  return 'ON STAGE';
};

/**
 * Generate Competition Participation PDF (Overall, Filtered, Competition-wise, Individual Competition, or Team-Scoped).
 */
export async function generateCompetitionParticipationPdf({
  competitions = [],
  role = 'CONVENER',
  mode = 'full', // 'full' | 'filtered' | 'individual' | 'overall' | 'competition_wise' | 'team_complete'
  title = '',
  subtitle = '',
  filters = {},
  teamId = null,
  teamName = '',
  download = true,
  print = false,
  filename = ''
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();

  const roleDepartments = {
    MAIN_ADMIN: 'MAIN ADMIN CONTROL CENTRE',
    CONVENER: 'FESTIVAL CONVENER OFFICE',
    TEAM_LEADER: `TEAM LEADER PORTAL${teamName ? ` (${String(teamName).toUpperCase()})` : ''}`
  };
  const department = roleDepartments[role] || 'OFFICIAL FESTIVAL OFFICE';

  const scopedComps = (Array.isArray(competitions) ? competitions : []).map((c) => {
    const pts = normalizeTeamScope(c.participants || c.teamParticipants || [], teamId);
    return {
      ...c,
      _scopedParticipants: pts,
      _code: c.code || c.competitionCode || '-',
      _title: c.title || c.competitionTitle || c.name || '-',
      _cls: formatClassLabel(c),
      _category: c.category || '-'
    };
  });

  const totalParticipations = scopedComps.reduce((sum, c) => sum + c._scopedParticipants.length, 0);
  const populatedComps = scopedComps.filter((c) => c._scopedParticipants.length > 0);
  const emptyComps = scopedComps.filter((c) => c._scopedParticipants.length === 0);

  const filterSummaryParts = [];
  if (teamName) filterSummaryParts.push(`Team Scope: ${teamName}`);
  if (filters.classification && filters.classification !== 'all') filterSummaryParts.push(`Classification: ${filters.classification}`);
  if (filters.category && filters.category !== 'all') filterSummaryParts.push(`Category: ${filters.category}`);
  if (filters.search) filterSummaryParts.push(`Search: "${filters.search}"`);
  const effectiveSubtitle = subtitle || filterSummaryParts.join('  |  ') || 'Authorized Live Competition & Enrollment Records';

  let defaultTitle = 'COMPETITION PARTICIPATION REPORT';
  if (mode === 'individual' && scopedComps[0]) {
    defaultTitle = `PARTICIPANT ROSTER - ${scopedComps[0]._code}`;
  } else if (mode === 'filtered') {
    defaultTitle = 'FILTERED COMPETITION PARTICIPATION REPORT';
  } else if (mode === 'overall') {
    defaultTitle = 'OVERALL COMPETITION PARTICIPATION REPORT';
  } else if (mode === 'competition_wise') {
    defaultTitle = teamName
      ? `${String(teamName).toUpperCase()} - COMPETITION PARTICIPANTS`
      : 'COMPETITION-WISE PARTICIPANT REPORT';
  } else if (mode === 'team_complete' && teamName) {
    defaultTitle = `${String(teamName).toUpperCase()} - COMPLETE PARTICIPATION REPORT`;
  }

  const resolvedTitle = title || defaultTitle;
  const safeCode = scopedComps[0] ? String(scopedComps[0]._code).replace(/[^a-z0-9_-]+/gi, '_') : 'Roster';
  const resolvedFilename =
    filename ||
    (mode === 'individual'
      ? `DALENZIA_2K26_${safeCode}_Participants.pdf`
      : teamName
        ? `DALENZIA_2K26_${String(teamName).replace(/[^a-z0-9]+/gi, '_')}_${mode}_Participation.pdf`
        : `DALENZIA_2K26_Competitions_${mode}_Report.pdf`);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title: resolvedTitle,
    department,
    subtitle: effectiveSubtitle,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  if (mode === 'individual' && scopedComps.length === 1) {
    const comp = scopedComps[0];
    const pts = comp._scopedParticipants;
    const dazzlersCnt = pts.filter((p) => p.teamId === 'team-1' || (String(p.teamName || '').toLowerCase().includes('victoria') || String(p.teamName || '').toLowerCase().includes('najmova')) || String(p.teamName || '').toLowerCase().includes('dazzler')).length;
    const dynamosCnt = pts.filter((p) => p.teamId === 'team-2' || (String(p.teamName || '').toLowerCase().includes('phoenix') || String(p.teamName || '').toLowerCase().includes('hikmora')) || String(p.teamName || '').toLowerCase().includes('dynamo')).length;

    drawKpiStrip(ctx, [
      { label: 'Event Code', value: comp._code, sub: comp._cls, accent: 'crimson' },
      { label: 'Category', value: comp._category, sub: comp.type || 'Individual', accent: 'gold' },
      { label: 'Total Participants', value: pts.length, sub: teamName || 'Verified Enrollment', accent: 'crimson' },
      teamId
        ? { label: 'Team Squad', value: teamName || teamId, sub: 'Team-Scoped Roster', accent: 'gold' }
        : { label: 'Squad Split', value: `${dazzlersCnt} / ${dynamosCnt}`, sub: 'NAJMOVA / HIKMORA', accent: 'gold' }
    ]);

    const cleanVenue = normalizeOfficialPdfStageName(comp.venue || comp.stage, comp.stageId);
    const venueInfo = cleanVenue || comp.date
      ? `${cleanVenue || 'Venue TBA'}${comp.date ? ` • ${comp.date}${comp.time ? ` (${comp.time})` : ''}` : ''}`
      : 'Schedule Pending';
    drawSectionHeader(ctx, `${comp._title} (${comp._code})`, `${pts.length} Participant(s)  |  ${venueInfo}`);

    drawVectorTable(ctx, {
      columns: [
        { label: '#', key: 'sl', width: 12, align: 'center' },
        { label: 'Chest No', key: 'chest', width: 24, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Participant Name', key: 'name', width: 66, bold: true },
        { label: 'Team', key: 'team', width: 32 },
        { label: 'Category', key: 'category', width: 26 },
        { label: 'Status', key: 'status', width: 24 }
      ],
      rows: pts.map((pt, idx) => {
        const isGrpComp = String(comp._category || '').toLowerCase() === 'general' && String(comp.type || 'Group').toLowerCase() !== 'individual';
        const teamLbl = normalizeOfficialPdfTeamName(pt.teamName || teamName, pt.teamId) || '-';
        return {
          sl: `${idx + 1}`,
          chest: pt.chestNo || pt.studentId || '-',
          name: isGrpComp ? `${teamLbl} - Group Leader: ${pt.name || '-'}` : (pt.name || '-'),
          team: teamLbl,
          category: isGrpComp ? 'Team Entry' : (pt.category || pt.classCategory || comp._category || '-'),
          status: isGrpComp ? 'Team Entry' : (pt.status || 'Enrolled')
        };
      }),
      repeatSectionTitle: `${comp._code} Enrolled Participants`,
      emptyMessage: 'No participants currently enrolled in this competition.'
    });
  } else {
    const uniqueStudents = new Set();
    scopedComps.forEach((c) => {
      c._scopedParticipants.forEach((p) => uniqueStudents.add(p.studentId || p.chestNo || p.name));
    });

    drawKpiStrip(ctx, [
      { label: 'Competitions', value: scopedComps.length, sub: `${populatedComps.length} With Entries`, accent: 'crimson' },
      { label: 'Participations', value: totalParticipations, sub: teamName ? `${teamName} Entries` : 'Total Enrollments', accent: 'gold' },
      { label: 'Unique Scholars', value: uniqueStudents.size, sub: 'Participating Students', accent: 'crimson' },
      { label: 'Scope', value: teamName || 'Full Roster', sub: mode.replace(/_/g, ' ').toUpperCase(), accent: 'gold' }
    ]);

    if (mode === 'overall') {
      drawSectionHeader(ctx, 'Overall Competition Participation Summary', `${scopedComps.length} Competition(s)`);
      drawVectorTable(ctx, {
        columns: [
          { label: 'Code', key: 'code', width: 24, bold: true, accentColor: BRAND_COLORS.crimson },
          { label: 'Competition Name', key: 'title', width: 64, bold: true },
          { label: 'Class', key: 'cls', width: 24 },
          { label: 'Category', key: 'category', width: 26 },
          { label: 'Participants', key: 'total', width: 22, align: 'right', bold: true },
          { label: 'Breakdown', key: 'split', width: 24, align: 'center' }
        ],
        rows: [
          ...scopedComps.map((c) => {
            const dz = c._scopedParticipants.filter((p) => p.teamId === 'team-1' || normalizeOfficialPdfTeamName(p.teamName, p.teamId) === 'NAJMOVA').length;
            const dy = c._scopedParticipants.filter((p) => p.teamId === 'team-2' || normalizeOfficialPdfTeamName(p.teamName, p.teamId) === 'HIKMORA').length;
            return {
              code: c._code,
              title: c._title,
              cls: c._cls,
              category: c._category,
              total: `${c._scopedParticipants.length}`,
              split: teamId ? `${c._scopedParticipants.length}` : `${dz} NAJ / ${dy} HIK`
            };
          }),
          {
            isSummary: true,
            code: 'TOTAL',
            title: `${scopedComps.length} Official Competitions`,
            cls: '-',
            category: '-',
            total: `${totalParticipations}`,
            split: `${uniqueStudents.size} Scholars`
          }
        ],
        repeatSectionTitle: 'Overall Competition Summary'
      });
    } else {
      const compsToDetail = scopedComps.length <= 5 ? scopedComps : populatedComps;

      if (compsToDetail.length === 0) {
        drawSectionHeader(ctx, 'Competition Participant Rosters', '0 Enrolled');
        drawVectorTable(ctx, {
          columns: [
            { label: 'Code', key: 'code', width: 26 },
            { label: 'Competition', key: 'title', width: 80 },
            { label: 'Class', key: 'cls', width: 32 },
            { label: 'Category', key: 'category', width: 26 },
            { label: 'Total', key: 'total', width: 20, align: 'right' }
          ],
          rows: [],
          emptyMessage: 'No competition enrollments match the selected scope/filters.'
        });
      } else {
        compsToDetail.forEach((comp) => {
          const pts = comp._scopedParticipants;
          drawSectionHeader(
            ctx,
            `${comp._code} - ${comp._title}`,
            `${comp._cls}  |  ${comp._category}  |  Total: ${pts.length}`,
            22
          );
          drawVectorTable(ctx, {
            columns: [
              { label: '#', key: 'sl', width: 12, align: 'center' },
              { label: 'Chest No', key: 'chest', width: 24, bold: true, accentColor: BRAND_COLORS.crimson },
              { label: 'Participant Name', key: 'name', width: 70, bold: true },
              { label: 'Team', key: 'team', width: 42 },
              { label: 'Category', key: 'category', width: 36 }
            ],
            rows: pts.map((pt, idx) => {
              const isGrpComp = String(comp._category || '').toLowerCase() === 'general' && String(comp.type || 'Group').toLowerCase() !== 'individual';
              const teamLbl = normalizeOfficialPdfTeamName(pt.teamName || teamName, pt.teamId) || '-';
              return {
                sl: `${idx + 1}`,
                chest: pt.chestNo || pt.studentId || '-',
                name: isGrpComp ? `${teamLbl} (Group Leader: ${pt.name || '-'})` : (pt.name || '-'),
                team: teamLbl,
                category: isGrpComp ? 'Team Entry' : (pt.category || pt.classCategory || comp._category || '-')
              };
            }),
            repeatSectionTitle: `${comp._code} - ${comp._title}`,
            emptyMessage: 'No participants enrolled in this competition yet.'
          });
        });

        if (scopedComps.length > 5 && emptyComps.length > 0) {
          drawSectionHeader(ctx, 'Competitions Without Active Participants in Current Scope', `${emptyComps.length} Competition(s)`, 20);
          drawVectorTable(ctx, {
            columns: [
              { label: 'Code', key: 'code', width: 28, bold: true, accentColor: BRAND_COLORS.crimson },
              { label: 'Competition Name', key: 'title', width: 84, bold: true },
              { label: 'Class', key: 'cls', width: 28 },
              { label: 'Category', key: 'category', width: 26 },
              { label: 'Total', key: 'total', width: 18, align: 'right' }
            ],
            rows: emptyComps.map((c) => ({
              code: c._code,
              title: c._title,
              cls: c._cls,
              category: c._category,
              total: '0'
            })),
            repeatSectionTitle: 'Competitions Without Active Participants'
          });
        }
      }
    }
  }

  const result = finalizePdfDocument(doc, resolvedFilename, {
    title: resolvedTitle,
    department,
    generatedAt
  });
  if (print) printVectorPdf(result);
  if (download) doc.save(resolvedFilename);
  return result;
}

/**
 * Generate Admin Team-Wise Participation Report (Squad Totals + Member Participation Matrix).
 */
export async function generateTeamWiseParticipationPdf({
  teams = [],
  students = [],
  competitions = [],
  role = 'MAIN_ADMIN',
  download = true,
  print = false,
  filename = 'DALENZIA_2K26_Team_Wise_Participation_Report.pdf'
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();
  const department = role === 'CONVENER' ? 'FESTIVAL CONVENER OFFICE' : 'MAIN ADMIN CONTROL CENTRE';
  const title = 'TEAM-WISE PARTICIPATION REPORT';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    department,
    subtitle: 'Official Team Squad Participation Breakdown across Registered Scholars & Competitions',
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  const teamRows = (teams || []).map((team) => {
    const canonTeamName = normalizeOfficialPdfTeamName(team.name || team.teamName, team.id);
    const tStudents = (students || []).filter(
      (s) => s.teamId === team.id || normalizeOfficialPdfTeamName(s.teamName, s.teamId) === canonTeamName
    );
    let entries = 0;
    let stage = 0;
    let offStage = 0;
    let general = 0;
    (competitions || []).forEach((c) => {
      const pts = normalizeTeamScope(c.participants || [], team.id);
      entries += pts.length;
      const cls = formatClassLabel(c);
      if (cls === 'OFF STAGE') offStage += pts.length;
      else if (cls === 'GENERAL') general += pts.length;
      else stage += pts.length;
    });
    return { team: { ...team, name: canonTeamName, displayName: canonTeamName }, tStudents, entries, stage, offStage, general };
  });

  const grandStudents = teamRows.reduce((s, r) => s + r.tStudents.length, 0);
  const grandEntries = teamRows.reduce((s, r) => s + r.entries, 0);

  drawKpiStrip(ctx, [
    { label: 'Teams', value: teamRows.length, sub: 'Competing Squads', accent: 'crimson' },
    { label: 'Total Scholars', value: grandStudents, sub: 'Verified Roster', accent: 'gold' },
    { label: 'Total Entries', value: grandEntries, sub: 'Combined Participations', accent: 'crimson' },
    { label: 'Competitions', value: (competitions || []).length, sub: 'Festival Directory', accent: 'gold' }
  ]);

  drawSectionHeader(ctx, 'Team Participation Overview', `${teamRows.length} Team(s)`);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Code', key: 'code', width: 20, bold: true, accentColor: BRAND_COLORS.crimson },
      { label: 'Team Name', key: 'name', width: 42, bold: true },
      { label: 'Leader', key: 'leader', width: 38 },
      { label: 'Scholars', key: 'scholars', width: 18, align: 'right' },
      { label: 'On Stage', key: 'stage', width: 18, align: 'right' },
      { label: 'Off Stage', key: 'offStage', width: 18, align: 'right' },
      { label: 'General', key: 'general', width: 14, align: 'right' },
      { label: 'Total', key: 'total', width: 16, align: 'right', bold: true }
    ],
    rows: [
      ...teamRows.map(({ team, tStudents, entries, stage, offStage, general }) => ({
        code: team.code || team.teamCode || '-',
        name: team.name || team.teamName || '-',
        leader: team.leader || team.leaderName || '-',
        scholars: `${tStudents.length}`,
        stage: `${stage}`,
        offStage: `${offStage}`,
        general: `${general}`,
        total: `${entries}`
      })),
      {
        isSummary: true,
        code: 'TOTAL',
        name: 'All Teams Combined',
        leader: '-',
        scholars: `${grandStudents}`,
        stage: `${teamRows.reduce((s, r) => s + r.stage, 0)}`,
        offStage: `${teamRows.reduce((s, r) => s + r.offStage, 0)}`,
        general: `${teamRows.reduce((s, r) => s + r.general, 0)}`,
        total: `${grandEntries}`
      }
    ],
    repeatSectionTitle: 'Team Participation Overview'
  });

  teamRows.forEach(({ team, tStudents, entries }) => {
    drawSectionHeader(
      ctx,
      `${team.name || team.teamName} Squad Participation`,
      `${tStudents.length} Scholar(s)  |  ${entries} Entries`,
      22
    );
    const memberRows = [...tStudents]
      .sort((a, b) => String(a.chestNo || '').localeCompare(String(b.chestNo || ''), undefined, { numeric: true }))
      .map((stu, idx) => {
        const enrolledComps = (competitions || []).filter((c) =>
          (c.participants || []).some((p) => p.studentId === stu.id || (p.chestNo && p.chestNo === stu.chestNo))
        );
        return {
          sl: `${idx + 1}`,
          chest: stu.chestNo || '-',
          name: stu.name || '-',
          cat: stu.classCategory || stu.category || '-',
          cnt: `${enrolledComps.length}`,
          items: enrolledComps.length > 0
            ? enrolledComps.map((c) => `${c.code || c.competitionCode} ${c.title || c.competitionTitle}`).join(', ')
            : 'No competitions enrolled'
        };
      });

    drawVectorTable(ctx, {
      columns: [
        { label: '#', key: 'sl', width: 10, align: 'center' },
        { label: 'Chest No', key: 'chest', width: 20, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Student Name', key: 'name', width: 40, bold: true },
        { label: 'Category', key: 'cat', width: 22 },
        { label: 'Items', key: 'cnt', width: 14, align: 'right', bold: true },
        { label: 'Assigned Competitions', key: 'items', width: 78 }
      ],
      rows: memberRows,
      repeatSectionTitle: `${team.name || team.teamName} Squad Participation`,
      emptyMessage: 'No students assigned to this team.'
    });
  });

  const result = finalizePdfDocument(doc, filename, { title, department, generatedAt });
  if (print) printVectorPdf(result);
  if (download) doc.save(filename);
  return result;
}

/**
 * Generate Admin Category-Wise Participation Report (Sub Junior, Junior, Senior, General).
 */
export async function generateCategoryWiseParticipationPdf({
  competitions = [],
  students = [],
  role = 'MAIN_ADMIN',
  categoryFilter = 'all',
  download = true,
  print = false,
  filename = 'DALENZIA_2K26_Category_Wise_Participation_Report.pdf'
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();
  const department = role === 'CONVENER' ? 'FESTIVAL CONVENER OFFICE' : 'MAIN ADMIN CONTROL CENTRE';
  const title = 'CATEGORY-WISE PARTICIPATION REPORT';

  const categoriesOrder = ['Sub Junior', 'Junior', 'Senior', 'General'];
  const activeCategories = categoryFilter && categoryFilter !== 'all'
    ? categoriesOrder.filter((c) => c.toLowerCase() === String(categoryFilter).trim().toLowerCase())
    : categoriesOrder;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    department,
    subtitle: categoryFilter && categoryFilter !== 'all'
      ? `Filtered Category Scope: ${categoryFilter}`
      : 'Division Breakdown across Sub Junior, Junior, Senior & General Events',
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  const summaryRows = activeCategories.map((cat) => {
    const catComps = (competitions || []).filter((c) => String(c.category || '').toLowerCase() === cat.toLowerCase());
    const catStudents = (students || []).filter((s) => String(s.classCategory || s.category || '').toLowerCase() === cat.toLowerCase());
    const pts = catComps.flatMap((c) => c.participants || []);
    const dz = pts.filter((p) => p.teamId === 'team-1' || normalizeOfficialPdfTeamName(p.teamName, p.teamId) === 'NAJMOVA').length;
    const dy = pts.filter((p) => p.teamId === 'team-2' || normalizeOfficialPdfTeamName(p.teamName, p.teamId) === 'HIKMORA').length;
    return { cat, catComps, catStudents, totalEntries: pts.length, dz, dy };
  });

  drawKpiStrip(ctx, [
    { label: 'Categories', value: activeCategories.length, sub: 'Official Divisions', accent: 'crimson' },
    { label: 'Competitions', value: summaryRows.reduce((s, r) => s + r.catComps.length, 0), sub: 'Scoped Events', accent: 'gold' },
    { label: 'Total Entries', value: summaryRows.reduce((s, r) => s + r.totalEntries, 0), sub: 'Category Enrollments', accent: 'crimson' },
    { label: 'Scholars', value: (students || []).length, sub: 'Official Registry', accent: 'gold' }
  ]);

  drawSectionHeader(ctx, 'Category Division Summary', `${activeCategories.length} Division(s)`);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Category', key: 'cat', width: 42, bold: true, accentColor: BRAND_COLORS.crimson },
      { label: 'Scholars', key: 'scholars', width: 24, align: 'right' },
      { label: 'Competitions', key: 'comps', width: 28, align: 'right' },
      { label: 'Total Entries', key: 'entries', width: 28, align: 'right', bold: true },
      { label: 'NAJMOVA', key: 'dz', width: 30, align: 'right' },
      { label: 'HIKMORA', key: 'dy', width: 32, align: 'right' }
    ],
    rows: [
      ...summaryRows.map((r) => ({
        cat: r.cat,
        scholars: r.cat === 'General' ? `${(students || []).length} (Open)` : `${r.catStudents.length}`,
        comps: `${r.catComps.length}`,
        entries: `${r.totalEntries}`,
        dz: `${r.dz}`,
        dy: `${r.dy}`
      })),
      {
        isSummary: true,
        cat: 'TOTAL',
        scholars: `${(students || []).length}`,
        comps: `${summaryRows.reduce((s, r) => s + r.catComps.length, 0)}`,
        entries: `${summaryRows.reduce((s, r) => s + r.totalEntries, 0)}`,
        dz: `${summaryRows.reduce((s, r) => s + r.dz, 0)}`,
        dy: `${summaryRows.reduce((s, r) => s + r.dy, 0)}`
      }
    ],
    repeatSectionTitle: 'Category Division Summary'
  });

  summaryRows.forEach((group) => {
    drawSectionHeader(
      ctx,
      `${group.cat.toUpperCase()} CATEGORY COMPETITIONS`,
      `${group.catComps.length} Competition(s)  |  ${group.totalEntries} Participations`,
      22
    );
    drawVectorTable(ctx, {
      columns: [
        { label: 'Code', key: 'code', width: 24, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Competition Name', key: 'title', width: 52, bold: true },
        { label: 'Class', key: 'cls', width: 22 },
        { label: 'Count', key: 'cnt', width: 16, align: 'right', bold: true },
        { label: 'Enrolled Participants', key: 'roster', width: 70 }
      ],
      rows: group.catComps.map((c) => {
        const pts = c.participants || [];
        return {
          code: c.code || c.competitionCode || '-',
          title: c.title || c.competitionTitle || '-',
          cls: formatClassLabel(c),
          cnt: `${pts.length}`,
          roster: pts.length > 0
            ? pts.map((p) => {
                const tl = normalizeOfficialPdfTeamName(p.teamName, p.teamId) || '-';
                const isGrp = String(c.category || '').toLowerCase() === 'general' && String(c.type || 'Group').toLowerCase() !== 'individual';
                return isGrp ? `${tl} [Team Entry - Leader: ${p.name} (${p.chestNo})]` : `${p.chestNo} ${p.name} (${tl})`;
              }).join(', ')
            : 'None Enrolled'
        };
      }),
      repeatSectionTitle: `${group.cat} Competitions`,
      emptyMessage: `No competitions under ${group.cat} category.`
    });
  });

  const result = finalizePdfDocument(doc, filename, { title, department, generatedAt });
  if (print) printVectorPdf(result);
  if (download) doc.save(filename);
  return result;
}

/**
 * Generate Student-Wise Participation Report (All students, Team-scoped students, or Single Student for Team Leader).
 */
export async function generateStudentWiseParticipationPdf({
  students = [],
  competitions = [],
  results = [],
  teamId = null,
  teamName = '',
  role = 'MAIN_ADMIN',
  download = true,
  print = false,
  filename = ''
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();
  const department =
    role === 'TEAM_LEADER'
      ? `TEAM LEADER PORTAL${teamName ? ` (${String(teamName).toUpperCase()})` : ''}`
      : role === 'CONVENER'
        ? 'FESTIVAL CONVENER OFFICE'
        : 'MAIN ADMIN CONTROL CENTRE';

  const scopedStudents = teamId
    ? (students || []).filter((s) => String(s.teamId || '').trim().toLowerCase() === String(teamId).trim().toLowerCase())
    : [...(students || [])];

  const sortedStudents = [...scopedStudents].sort((a, b) =>
    String(a.chestNo || '').localeCompare(String(b.chestNo || ''), undefined, { numeric: true })
  );

  const isSingle = sortedStudents.length === 1;
  const singleStudent = isSingle ? sortedStudents[0] : null;
  const resolvedTitle = isSingle
    ? `STUDENT PARTICIPATION REPORT - ${String(singleStudent.chestNo || singleStudent.name || '').toUpperCase()}`
    : teamName
      ? `${String(teamName).toUpperCase()} - STUDENT PARTICIPATION REPORT`
      : 'STUDENT-WISE PARTICIPATION REPORT';

  const resolvedFilename =
    filename ||
    (isSingle
      ? `DALENZIA_2K26_${String(singleStudent.chestNo || singleStudent.id || 'Student').replace(/[^a-z0-9_-]+/gi, '_')}_Participation.pdf`
      : teamName
        ? `DALENZIA_2K26_${String(teamName).replace(/[^a-z0-9]+/gi, '_')}_Student_Participation.pdf`
        : 'DALENZIA_2K26_Student_Wise_Participation_Report.pdf');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title: resolvedTitle,
    department,
    subtitle: isSingle
      ? `${singleStudent.name}  |  Chest: ${singleStudent.chestNo}  |  Team: ${singleStudent.teamName || teamName || '-'}  |  ${singleStudent.classCategory || singleStudent.category || '-'}`
      : `${sortedStudents.length} Verified Student(s)${teamName ? `  |  Squad: ${teamName}` : '  |  NAJMOVA & HIKMORA'}`,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  if (isSingle && singleStudent) {
    const stuComps = (competitions || []).filter((c) =>
      (c.participants || []).some((p) => p.studentId === singleStudent.id || (p.chestNo && p.chestNo === singleStudent.chestNo))
    );
    const stuResults = (results || []).filter(
      (r) => r.studentId === singleStudent.id || (r.chestNo && r.chestNo === singleStudent.chestNo)
    );

    drawKpiStrip(ctx, [
      { label: 'Student Name', value: singleStudent.name || '-', sub: `ID: ${singleStudent.id || '-'}`, accent: 'crimson' },
      { label: 'Chest No', value: singleStudent.chestNo || '-', sub: singleStudent.classCategory || singleStudent.category || '-', accent: 'gold' },
      { label: 'Team Squad', value: singleStudent.teamName || teamName || '-', sub: 'Verified Allocation', accent: 'crimson' },
      { label: 'Assigned Events', value: stuComps.length, sub: `${stuResults.length} Published Award(s)`, accent: 'gold' }
    ]);

    drawSectionHeader(ctx, 'Assigned Competitions & Participation Status', `${stuComps.length} Competition(s)`);
    drawVectorTable(ctx, {
      columns: [
        { label: 'Code', key: 'code', width: 24, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Competition Name', key: 'title', width: 58, bold: true },
        { label: 'Class', key: 'cls', width: 24 },
        { label: 'Category', key: 'category', width: 24 },
        { label: 'Schedule / Venue', key: 'venue', width: 28 },
        { label: 'Status / Result', key: 'status', width: 26 }
      ],
      rows: stuComps.map((c) => {
        const res = stuResults.find((r) => r.competitionId === (c.competitionId || c.id) || r.competitionCode === (c.code || c.competitionCode));
        const resultLabel = res
          ? `${res.position || 'Ranked'}${res.grade ? ` (${res.grade})` : ''}`
          : c.isPublished ? 'Published (Participated)' : (c.status || 'Enrolled');
        return {
          code: c.code || c.competitionCode || '-',
          title: c.title || c.competitionTitle || '-',
          cls: formatClassLabel(c),
          category: c.category || '-',
          venue: normalizeOfficialPdfStageName(c.venue || c.stage, c.stageId) || c.date || 'TBA',
          status: resultLabel
        };
      }),
      repeatSectionTitle: 'Assigned Competitions',
      emptyMessage: 'No competitions currently assigned to this student.'
    });
  } else {
    const rows = sortedStudents.map((stu, idx) => {
      const stuComps = (competitions || []).filter((c) =>
        (c.participants || []).some((p) => p.studentId === stu.id || (p.chestNo && p.chestNo === stu.chestNo))
      );
      return {
        sl: `${idx + 1}`,
        chest: stu.chestNo || '-',
        name: stu.name || '-',
        team: normalizeOfficialPdfTeamName(stu.teamName || teamName, stu.teamId) || '-',
        cat: stu.classCategory || stu.category || '-',
        cnt: `${stuComps.length}`,
        items: stuComps.length > 0
          ? stuComps.map((c) => `${c.code || c.competitionCode} ${c.title || c.competitionTitle} (${formatClassLabel(c)})`).join(', ')
          : 'None Enrolled'
      };
    });

    const totalEntries = rows.reduce((s, r) => s + Number(r.cnt || 0), 0);
    drawKpiStrip(ctx, [
      { label: 'Students', value: sortedStudents.length, sub: teamName || 'Verified Registry', accent: 'crimson' },
      { label: 'Total Entries', value: totalEntries, sub: 'Student Participations', accent: 'gold' },
      { label: 'Active Scholars', value: rows.filter((r) => Number(r.cnt) > 0).length, sub: '>= 1 Competition', accent: 'crimson' },
      { label: 'Competitions', value: (competitions || []).length, sub: 'Official Charter', accent: 'gold' }
    ]);

    drawSectionHeader(ctx, 'Student-Wise Competition Participation Matrix', `${sortedStudents.length} Student(s)`);
    drawVectorTable(ctx, {
      columns: [
        { label: '#', key: 'sl', width: 10, align: 'center' },
        { label: 'Chest No', key: 'chest', width: 18, bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Student Name', key: 'name', width: 38, bold: true },
        { label: 'Team', key: 'team', width: 22 },
        { label: 'Category', key: 'cat', width: 20 },
        { label: 'Items', key: 'cnt', width: 12, align: 'right', bold: true },
        { label: 'Assigned Competitions', key: 'items', width: 64 }
      ],
      rows,
      repeatSectionTitle: 'Student-Wise Participation Matrix',
      emptyMessage: 'No students found for the selected scope.'
    });
  }

  const result = finalizePdfDocument(doc, resolvedFilename, { title: resolvedTitle, department, generatedAt });
  if (print) printVectorPdf(result);
  if (download) doc.save(resolvedFilename);
  return result;
}

/**
 * Generate Student Self Participation Report (Strictly scoped to authenticated student).
 */
export async function generateStudentSelfParticipationPdf({
  student = {},
  competitions = [],
  programmes = [],
  results = [],
  stats = {},
  download = true,
  print = false,
  filename = ''
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();

  const stuId = student.id || '';
  const chestNo = student.chestNo || '';
  const stuName = student.name || 'Student Candidate';
  const stuTeam = student.teamName || '-';
  const stuCategory = student.classCategory || student.category || '-';

  // Merge assigned competitions + published programmes strictly for this student
  const mergedMap = new Map();
  (competitions || []).forEach((c) => {
    const key = String(c.competitionId || c.id || c.code || c.title).trim();
    mergedMap.set(key, {
      code: c.code || c.competitionCode || '-',
      title: c.title || c.competitionTitle || '-',
      classification: formatClassLabel(c),
      category: c.category || stuCategory,
      status: c.status || 'Upcoming',
      isPublished: Boolean(c.isPublished),
      venue: c.venue || '-',
      dateTime: c.date ? `${c.date}${c.time ? ` (${c.time})` : ''}` : '-',
      competitionId: c.competitionId || c.id
    });
  });

  (programmes || []).forEach((p) => {
    const key = String(p.programmeId || p.competitionId || p.code || p.officialName).trim();
    if (!mergedMap.has(key)) {
      mergedMap.set(key, {
        code: p.programmeId || p.code || '-',
        title: p.officialName || p.title || '-',
        classification: String(p.classification || 'ON STAGE').toUpperCase(),
        category: p.applicableCategory || stuCategory,
        status: p.publicationStatus || 'Active',
        isPublished: true,
        venue: p.venue || '-',
        dateTime: p.date || '-',
        competitionId: p.competitionId || p.programmeId
      });
    }
  });

  const mergedComps = Array.from(mergedMap.values());
  const pubResults = Array.isArray(results) ? results : [];

  const department = `STUDENT PORTAL (${chestNo || stuId || 'CANDIDATE'})`;
  const title = `MY OFFICIAL PARTICIPATION REPORT - ${String(stuName).toUpperCase()}`;
  const resolvedFilename =
    filename || `DALENZIA_2K26_My_Participation_${String(chestNo || stuId || 'Report').replace(/[^a-z0-9_-]+/gi, '_')}.pdf`;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title: 'MY PARTICIPATION REPORT',
    department,
    subtitle: `${stuName}  |  Chest No: ${chestNo || '-'}  |  Team: ${stuTeam}  |  Category: ${stuCategory}`,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  drawKpiStrip(ctx, [
    { label: 'Candidate', value: stuName, sub: `Chest No: ${chestNo || '-'} (${stuId || '-'})`, accent: 'crimson' },
    { label: 'Team & Category', value: stuTeam, sub: `Category: ${stuCategory}`, accent: 'gold' },
    { label: 'Assigned Items', value: mergedComps.length, sub: 'Official Enrollments', accent: 'crimson' },
    { label: 'Published Awards', value: pubResults.length, sub: `${stats.totalPointsContributed || 0} Points Earned`, accent: 'gold' }
  ]);

  drawSectionHeader(ctx, 'Assigned Competitions, Status & Published Results', `${mergedComps.length} Competition(s)`);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Code', key: 'code', width: 22, bold: true, accentColor: BRAND_COLORS.crimson },
      { label: 'Competition Name', key: 'title', width: 54, bold: true },
      { label: 'Class', key: 'cls', width: 22 },
      { label: 'Category', key: 'category', width: 22 },
      { label: 'Participation Status', key: 'status', width: 28 },
      { label: 'Published Result', key: 'result', width: 36, bold: true }
    ],
    rows: mergedComps.map((c) => {
      const matchedRes = pubResults.find(
        (r) =>
          (r.competitionId && c.competitionId && r.competitionId === c.competitionId) ||
          (r.competitionCode && c.code && r.competitionCode === c.code) ||
          (r.competitionTitle && c.title && r.competitionTitle.toLowerCase() === c.title.toLowerCase())
      );
      const resultText = matchedRes
        ? `${matchedRes.position || 'Awarded'}${matchedRes.grade ? ` (${matchedRes.grade})` : ''} - ${matchedRes.points ?? 0} pts`
        : c.isPublished
          ? 'Result Published'
          : 'Awaiting Publication';
      return {
        code: c.code,
        title: c.title,
        cls: c.classification,
        category: c.category,
        status: c.status,
        result: resultText
      };
    }),
    repeatSectionTitle: 'My Assigned Competitions',
    emptyMessage: 'No official competitions assigned to your chest number yet.'
  });

  if (pubResults.length > 0) {
    drawSectionHeader(ctx, 'Official Published Results & Honours', `${pubResults.length} Result(s)`, 20);
    drawVectorTable(ctx, {
      columns: [
        { label: 'Competition', key: 'comp', width: 72, bold: true },
        { label: 'Category', key: 'cat', width: 26 },
        { label: 'Position', key: 'pos', width: 24, align: 'center', bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Grade / Score', key: 'grade', width: 30, align: 'center' },
        { label: 'Points', key: 'pts', width: 32, align: 'right', bold: true }
      ],
      rows: pubResults.map((r) => ({
        comp: r.competitionTitle || '-',
        cat: r.category || stuCategory,
        pos: r.position || '-',
        grade: `${r.grade || '-'}${r.score !== undefined && r.score !== null ? ` (${r.score})` : ''}`,
        pts: `${r.points ?? 0}`
      })),
      repeatSectionTitle: 'Official Published Results'
    });
  }

  const result = finalizePdfDocument(doc, resolvedFilename, { title, department, generatedAt });
  if (print) printVectorPdf(result);
  if (download) doc.save(resolvedFilename);
  return result;
}

/**
 * 13. SYSTEM ACCOUNT REGISTER (MAIN ADMIN CONFIDENTIAL EXPORT)
 * Generates an institutional A4 portrait PDF directory of all registered accounts
 * across Main Admin, Convener, Team Leader, Stage Controller, Judge, Student
 * (organized by NAJMOVA & HIKMORA), and Other Registered System Users.
 * Strictly excludes passwords, password hashes, and authentication tokens.
 */
export async function generateSystemAccountRegisterPdf({
  registerData,
  categoryScope = 'ALL',
  actorRole = null,
  download = true,
  print = false,
  fileName = ''
} = {}) {
  const ADMIN_AUTHORIZED = ['super_admin', 'admin', 'developer', 'MAIN_ADMIN', 'result_mgr', 'reg_mgr'];
  if (actorRole && !ADMIN_AUTHORIZED.includes(String(actorRole))) {
    throw new Error('Access Denied: Complete System Account Register PDF export is restricted to Main Admin only.');
  }
  if (!registerData || !registerData.sections) {
    throw new Error('System Account Register data is required.');
  }

  const scopeMap = {
    ALL: { label: 'All System Accounts', fileSlug: 'Complete' },
    MAIN_ADMIN: { label: 'Main Admin Accounts', fileSlug: 'Main_Admin' },
    CONVENER: { label: 'Convener Accounts', fileSlug: 'Convener' },
    TEAM_LEADER: { label: 'Team Leader Accounts', fileSlug: 'Team_Leader' },
    STAGE_CONTROLLER: { label: 'Stage Controller Accounts', fileSlug: 'Stage_Controller' },
    JUDGE: { label: 'Judge Accounts', fileSlug: 'Judge' },
    STUDENT: { label: 'Student Accounts', fileSlug: 'Student' },
    OTHER: { label: 'Other Registered System Users', fileSlug: 'Other_Users' }
  };

  const activeScope = scopeMap[categoryScope] || scopeMap.ALL;
  const title = categoryScope === 'ALL'
    ? 'SYSTEM ACCOUNT REGISTER'
    : `SYSTEM ACCOUNT REGISTER - ${activeScope.label.toUpperCase()}`;
  const subtitle = 'Complete Administrative & User Directory  |  Confidential - Authorized Administrative Use Only';
  const department = 'CONFIDENTIAL - AUTHORIZED ADMINISTRATIVE USE ONLY';
  const dateRange = `Scope: ${activeScope.label}  |  Firebase Sync: ${registerData.firebaseSyncStatus === 'synced' ? 'Live Reconciled' : 'Store Verified'}`;
  const resolvedFilename = fileName || `DALENZIA_2K26_System_Account_Register_${activeScope.fileSlug}.pdf`;

  const selectedKeys = categoryScope === 'ALL'
    ? ['MAIN_ADMIN', 'CONVENER', 'TEAM_LEADER', 'STAGE_CONTROLLER', 'JUDGE', 'STUDENT', 'OTHER']
    : [categoryScope];

  const scopedAccounts = selectedKeys.flatMap((k) => registerData.sections[k] || []);
  const activeCount = scopedAccounts.filter((a) => a.status === 'Active').length;
  const inactiveCount = scopedAccounts.length - activeCount;
  const pwdSetCount = scopedAccounts.filter((a) => a.passwordStatus === 'Set').length;
  const resetReqCount = scopedAccounts.length - pwdSetCount;
  const vicStuCount = (registerData.sections.STUDENT || []).filter((s) => s.teamId === 'team-1' || s.assignedTeam === 'NAJMOVA').length;
  const phxStuCount = (registerData.sections.STUDENT || []).filter((s) => s.teamId === 'team-2' || s.assignedTeam === 'HIKMORA').length;

  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    subtitle,
    department,
    dateRange,
    generatedAt,
    logoDataUrl
  });

  drawKpiStrip(ctx, [
    {
      label: 'Accounts Exported',
      value: `${scopedAccounts.length}`,
      sub: activeScope.label,
      accent: 'crimson'
    },
    {
      label: 'Account Status',
      value: `${activeCount} Active`,
      sub: `${inactiveCount} Inactive`,
      accent: 'gold'
    },
    {
      label: 'Password Status',
      value: `${pwdSetCount} Set`,
      sub: `${resetReqCount} Reset Required`,
      accent: 'crimson'
    },
    {
      label: 'Student Squad Split',
      value: `${vicStuCount} / ${phxStuCount}`,
      sub: 'NAJMOVA / HIKMORA',
      accent: 'gold'
    }
  ]);

  const formatRowNotes = (acc) => {
    const parts = [acc.userRole];
    if (acc.assignedTeam && acc.assignedTeam !== '-') parts.push(`Team: ${acc.assignedTeam}`);
    if (acc.assignedStage && acc.assignedStage !== '-') parts.push(`Stage: ${acc.assignedStage}`);
    if (acc.assignedDetails && acc.assignedDetails !== '-' && acc.assignedDetails !== acc.assignedTeam) {
      parts.push(acc.assignedDetails);
    }
    if (acc.profileCompleteness && acc.profileCompleteness !== 'Complete') {
      parts.push(acc.profileCompleteness);
    }
    return parts.filter(Boolean).join(' | ');
  };

  const renderStandardSection = (sectionTitle, list, assignmentLabel = 'Role & Assignment') => {
    drawSectionHeader(ctx, sectionTitle, `${list.length} Account(s)`, 22);
    drawVectorTable(ctx, {
      columns: [
        { label: 'ID', key: 'userId', width: 20, bold: true },
        { label: 'Full Name', key: 'fullName', width: 32, bold: true },
        { label: 'Username / Email', key: 'login', width: 48 },
        { label: assignmentLabel, key: 'assignment', width: 46 },
        { label: 'Status', key: 'status', width: 16, align: 'center', bold: true },
        { label: 'Password', key: 'passwordStatus', width: 22, align: 'center' }
      ],
      rows: list.map((acc) => ({
        userId: acc.userId || '-',
        fullName: acc.fullName || 'Incomplete Profile',
        login: `${acc.username || '-'}\n${acc.email || '-'}`,
        assignment: formatRowNotes(acc),
        status: acc.status || 'Active',
        passwordStatus: acc.passwordStatus || 'Reset Required'
      })),
      repeatSectionTitle: sectionTitle,
      emptyMessage: `No registered accounts found in ${sectionTitle}.`
    });
  };

  const renderStudentTeamTable = (teamTitle, list) => {
    drawSectionHeader(ctx, teamTitle, `${list.length} Student(s)`, 22);
    drawVectorTable(ctx, {
      columns: [
        { label: 'Chest', key: 'chestNo', width: 16, align: 'center', bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Full Name', key: 'fullName', width: 36, bold: true },
        { label: 'Username / Email', key: 'login', width: 52 },
        { label: 'Category', key: 'studentCategory', width: 24, align: 'center' },
        { label: 'ID', key: 'userId', width: 20, align: 'center' },
        { label: 'Status', key: 'status', width: 15, align: 'center', bold: true },
        { label: 'Password', key: 'passwordStatus', width: 21, align: 'center' }
      ],
      rows: list.map((s) => ({
        chestNo: s.chestNo || '-',
        fullName: s.profileCompleteness && s.profileCompleteness !== 'Complete'
          ? `${s.fullName} (${s.profileCompleteness})`
          : (s.fullName || 'Incomplete Profile'),
        login: `${s.username || '-'}\n${s.email || '-'}`,
        studentCategory: s.studentCategory || '-',
        userId: s.userId || '-',
        status: s.status || 'Active',
        passwordStatus: s.passwordStatus || 'Reset Required'
      })),
      repeatSectionTitle: teamTitle,
      emptyMessage: `No student accounts found for ${teamTitle}.`
    });
  };

  if (selectedKeys.includes('MAIN_ADMIN')) {
    renderStandardSection('1. Main Admin Accounts', registerData.sections.MAIN_ADMIN || [], 'Role & Access');
  }
  if (selectedKeys.includes('CONVENER')) {
    renderStandardSection('2. Convener Accounts', registerData.sections.CONVENER || [], 'Role & Authority');
  }
  if (selectedKeys.includes('TEAM_LEADER')) {
    renderStandardSection('3. Team Leader Accounts', registerData.sections.TEAM_LEADER || [], 'Assigned Team & Role');
  }
  if (selectedKeys.includes('STAGE_CONTROLLER')) {
    renderStandardSection('4. Stage Controller Accounts', registerData.sections.STAGE_CONTROLLER || [], 'Assigned Stage');
  }
  if (selectedKeys.includes('JUDGE')) {
    renderStandardSection('5. Judge Accounts', registerData.sections.JUDGE || [], 'Judge Assignments');
  }
  if (selectedKeys.includes('STUDENT')) {
    const allStudents = registerData.sections.STUDENT || [];
    const victoriaStudents = allStudents.filter((s) => s.teamId === 'team-1' || s.assignedTeam === 'NAJMOVA');
    const phoenixStudents = allStudents.filter((s) => s.teamId === 'team-2' || s.assignedTeam === 'HIKMORA');
    const unassignedStudents = allStudents.filter((s) => s.teamId !== 'team-1' && s.assignedTeam !== 'NAJMOVA' && s.teamId !== 'team-2' && s.assignedTeam !== 'HIKMORA');

    renderStudentTeamTable('6A. Student Accounts - NAJMOVA (Leader: NOUFAL)', victoriaStudents);
    renderStudentTeamTable('6B. Student Accounts - HIKMORA (Leader: IRFAN)', phoenixStudents);
    if (unassignedStudents.length > 0) {
      renderStudentTeamTable('6C. Student Accounts - Unassigned / Incomplete Team', unassignedStudents);
    }
  }
  if (selectedKeys.includes('OTHER')) {
    renderStandardSection('7. Other Registered System Users', registerData.sections.OTHER || [], 'Role & Source');
  }

  const result = finalizePdfDocument(doc, resolvedFilename, {
    title,
    department,
    generatedAt
  });
  if (print) printVectorPdf(result);
  if (download) doc.save(resolvedFilename);
  return result;
}

/**
 * 14. DEDICATED TEAM-WISE PERFORMANCE REPORT PDF (NAJMOVA / HIKMORA)
 * Strictly scoped to a single team's verified students, competition entries,
 * Students-category vs General Programme split, and official awards.
 */
export async function generateDetailedTeamReportPdf({
  teamReport,
  teamStudents = [],
  download = false,
  print = false,
  filename = ''
} = {}) {
  if (!teamReport) throw new Error('Team report data is required.');
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();

  const teamName = String(teamReport.teamName || 'TEAM').toUpperCase();
  const resolvedFilename = filename || `DALENZIA_${teamName.replace(/[^A-Z0-9]+/g, '_')}_Team_Report.pdf`;
  const title = `${teamName} - OFFICIAL TEAM PERFORMANCE REPORT`;
  const department = `OFFICIAL FESTIVAL REPORT  |  TEAM ${teamName}`;
  const subtitle = `Team Leader: ${teamReport.leader || '-'}  |  Students: ${teamReport.totalStudents || 0}  |  Rank #${teamReport.currentRank || 1}`;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    department,
    subtitle,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  const catDist = teamReport.categoryDistribution || {};
  drawKpiStrip(ctx, [
    {
      label: 'Overall Points',
      value: `${teamReport.totalPoints || 0} pts`,
      sub: `Ind: ${teamReport.individualPoints || 0} | Grp: ${teamReport.groupGeneralPoints || 0}`,
      accent: 'crimson'
    },
    {
      label: 'Registered Students',
      value: `${teamReport.totalStudents || 0}`,
      sub: `SubJ: ${catDist['Sub Junior'] || 0} | Jr: ${catDist.Junior || 0} | Sr: ${catDist.Senior || 0}`,
      accent: 'gold'
    },
    {
      label: 'Competition Entries',
      value: `${teamReport.totalCompetitionRegistrations || 0}`,
      sub: `Ind: ${teamReport.individualEntriesCount || 0} | Grp: ${teamReport.groupEntriesCount || 0}`,
      accent: 'crimson'
    },
    {
      label: 'Published Medals',
      value: `${teamReport.totalAwards || 0}`,
      sub: `1st: ${teamReport.firstPositions || 0} | 2nd: ${teamReport.secondPositions || 0} | 3rd: ${teamReport.thirdPositions || 0}`,
      accent: 'gold'
    }
  ]);

  // Section 1: Participation Breakdown
  drawSectionHeader(ctx, '1. Team Summary & Participation Breakdown', `${teamName} (${teamReport.teamCode || ''})`, 18);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Metric', key: 'metric', width: 85, bold: true },
      { label: 'Verified Value', key: 'val', width: 99 }
    ],
    rows: [
      { metric: 'Team Name & Leader', val: `${teamName}  |  Leader: ${teamReport.leader || '-'}` },
      { metric: 'Student Category Distribution', val: `Sub Junior: ${catDist['Sub Junior'] || 0}  |  Junior: ${catDist.Junior || 0}  |  Senior: ${catDist.Senior || 0}` },
      { metric: 'Stage vs Off-Stage Participation', val: `On Stage: ${teamReport.onStageEntriesCount || 0}  |  Off Stage: ${teamReport.offStageEntriesCount || 0}` },
      { metric: 'Individual vs Group Entries', val: `Individual: ${teamReport.individualEntriesCount || 0}  |  Group: ${teamReport.groupEntriesCount || 0}` },
      { metric: 'Published Results & Points', val: `${teamReport.publishedResultsCount || 0} Published  |  Individual Pts: ${teamReport.individualPoints || 0}  |  Group Pts: ${teamReport.groupGeneralPoints || 0}  |  Total: ${teamReport.totalPoints || 0}` }
    ],
    repeatSectionTitle: '1. Team Summary'
  });

  // Section 2: Registered Students of this Team
  const scopedStudents = (teamStudents || []).filter((s) => s.teamId === teamReport.teamId || String(s.teamName || '').toUpperCase() === teamName);
  drawSectionHeader(ctx, `2. ${teamName} Registered Student Roster`, `${scopedStudents.length} Scholar(s)`, 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Chest No', key: 'chestNo', width: 20, align: 'center', bold: true, accentColor: BRAND_COLORS.crimson },
      { label: 'Student Name', key: 'name', width: 64, bold: true },
      { label: 'Category', key: 'cat', width: 32, align: 'center' },
      { label: 'Student ID', key: 'id', width: 28, align: 'center' },
      { label: 'Status', key: 'status', width: 40, align: 'center' }
    ],
    rows: scopedStudents.map((s) => ({
      chestNo: s.chestNo || '-',
      name: s.name || '-',
      cat: s.classCategory || s.category || '-',
      id: s.studentId || s.id || '-',
      status: s.status || 'Active'
    })),
    repeatSectionTitle: `${teamName} Registered Students`,
    emptyMessage: `No registered students recorded for ${teamName}.`
  });

  // Section 3: Competition-wise Performance (Students-category vs General separated)
  const compPerf = Array.isArray(teamReport.competitionPerformance) ? teamReport.competitionPerformance : [];
  const studentsCompPerf = compPerf.filter((c) => String(c.category || '').toLowerCase() !== 'general');
  const generalCompPerf = compPerf.filter((c) => String(c.category || '').toLowerCase() === 'general');

  drawSectionHeader(ctx, '3. Students-Category Competition Performance', `${studentsCompPerf.length} Event(s)`, 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Code', key: 'code', width: 24, bold: true },
      { label: 'Competition', key: 'title', width: 62, bold: true },
      { label: 'Category', key: 'cat', width: 26, align: 'center' },
      { label: 'Stage', key: 'cls', width: 24, align: 'center' },
      { label: 'Entries', key: 'entries', width: 16, align: 'center' },
      { label: 'Points', key: 'pts', width: 32, align: 'right', bold: true }
    ],
    rows: studentsCompPerf.map((c) => ({
      code: c.code || '-',
      title: c.title || '-',
      cat: c.category || '-',
      cls: c.classification || 'On Stage',
      entries: String(c.entriesCount || 0),
      pts: c.isPublished ? `${c.earnedPoints || 0} pts` : 'Pending'
    })),
    repeatSectionTitle: '3. Students-Category Competition Performance',
    emptyMessage: `No Students-category competition entries recorded for ${teamName} yet.`
  });

  if (generalCompPerf.length > 0) {
    drawSectionHeader(ctx, '4. General Programme Performance (Separate)', `${generalCompPerf.length} Event(s)`, 20);
    drawVectorTable(ctx, {
      columns: [
        { label: 'Code', key: 'code', width: 24, bold: true },
        { label: 'General Programme', key: 'title', width: 72, bold: true },
        { label: 'Classification', key: 'cls', width: 28, align: 'center' },
        { label: 'Group Entries', key: 'entries', width: 24, align: 'center' },
        { label: 'Points', key: 'pts', width: 36, align: 'right', bold: true }
      ],
      rows: generalCompPerf.map((c) => ({
        code: c.code || '-',
        title: c.title || '-',
        cls: c.classification || 'On Stage',
        entries: String(c.entriesCount || 0),
        pts: c.isPublished ? `${c.earnedPoints || 0} pts` : 'Pending'
      })),
      repeatSectionTitle: '4. General Programme Performance'
    });
  }

  // Section 5: Officially Published Results & Awards
  const awards = Array.isArray(teamReport.results) ? teamReport.results : [];
  drawSectionHeader(ctx, '5. Officially Published Awards & Honours', `${awards.length} Award(s)`, 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Competition', key: 'comp', width: 58, bold: true },
      { label: 'Category', key: 'cat', width: 24, align: 'center' },
      { label: 'Position', key: 'pos', width: 22, align: 'center', bold: true, accentColor: BRAND_COLORS.crimson },
      { label: 'Laureate / Entry', key: 'stu', width: 46 },
      { label: 'Points', key: 'pts', width: 34, align: 'right', bold: true }
    ],
    rows: awards.map((a) => ({
      comp: `${a.competitionCode ? `[${a.competitionCode}] ` : ''}${a.competitionTitle || '-'}`,
      cat: a.category || '-',
      pos: a.position || `#${a.rank || '-'}`,
      stu: `${a.studentName || '-'}${a.chestNo ? ` (${a.chestNo})` : ''}`,
      pts: `${a.points ?? 0} pts`
    })),
    repeatSectionTitle: '5. Officially Published Awards',
    emptyMessage: `No officially published awards recorded for ${teamName} yet.`
  });

  const result = finalizePdfDocument(doc, resolvedFilename, { title, department, generatedAt });
  if (print) printVectorPdf(result);
  if (download) doc.save(resolvedFilename);
  return result;
}

/**
 * 15. FILTERED PROGRAMME OPERATIONS REPORT PDF
 */
export async function generateFilteredProgrammeReportPdf({
  programmes = [],
  filters = {},
  download = false,
  filename = ''
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();
  const title = 'MASTER FESTIVAL PROGRAMME OPERATIONS REPORT';
  const department = 'OFFICIAL FESTIVAL REPORT  |  PROGRAMME OPERATIONS';
  const filterParts = [];
  if (filters.classification && filters.classification !== 'all') filterParts.push(`Classification: ${filters.classification}`);
  if (filters.status && filters.status !== 'all') filterParts.push(`Status: ${filters.status}`);
  if (filters.date && filters.date !== 'all') filterParts.push(`Day: ${filters.date}`);
  if (filters.search) filterParts.push(`Search: "${filters.search}"`);
  const subtitle = filterParts.length > 0 ? filterParts.join('  |  ') : `Complete Master Festival Programme Directory (${programmes.length} items)`;
  const resolvedFilename = filename || 'DALENZIA_Programme_Report.pdf';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    department,
    subtitle,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  drawSectionHeader(ctx, 'Master Festival Programme Operations', `${programmes.length} Programme(s)`, 22);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Code', key: 'code', width: 22, bold: true },
      { label: 'Session / Programme Title', key: 'title', width: 46, bold: true },
      { label: 'Taxonomy', key: 'tax', width: 26 },
      { label: 'Date & Timing', key: 'dt', width: 30 },
      { label: 'Venue', key: 'venue', width: 24 },
      { label: 'Guest / Dignitary', key: 'guest', width: 20 },
      { label: 'Status', key: 'status', width: 16, align: 'center', bold: true }
    ],
    rows: programmes.map((p) => ({
      code: p.code || '-',
      title: p.title || '-',
      tax: `${p.category || '-'}\n${p.classification || 'On Stage'}`,
      dt: p.date || p.time ? `${p.date || 'TBA'}\n${p.time || 'TBA'}` : 'Not Scheduled',
      venue: p.venue || 'TBA',
      guest: p.guestName || 'Festival Secretariat',
      status: p.status || 'Scheduled'
    })),
    repeatSectionTitle: 'Master Festival Programme Operations',
    emptyMessage: 'No programmes match the selected filters.'
  });

  const result = finalizePdfDocument(doc, resolvedFilename, { title, department, generatedAt });
  if (download) doc.save(resolvedFilename);
  return result;
}

/**
 * 16. COMPLETE ALL-IN-ONE FESTIVAL REPORTS MASTER PDF
 */
export async function generateAllReportsMasterPdf({
  overviewData = {},
  teamReports = [],
  studentReports = [],
  competitionReports = [],
  judgeReports = [],
  programmeReports = [],
  resultsData = {},
  activityData = {},
  download = false,
  filename = 'DALENZIA_2K26_Complete_Festival_Reports.pdf'
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();
  const title = 'COMPLETE FESTIVAL REPORTS & ANALYTICS LEDGER';
  const department = 'CONFIDENTIAL - ADMINISTRATIVE USE ONLY';
  const subtitle = 'Unified Verified Report: Overview, Teams (NAJMOVA & HIKMORA), Students, Competitions, Judges, Programmes, Results & Activity';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    department,
    subtitle,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  drawKpiStrip(ctx, [
    { label: 'Registered Scholars', value: `${overviewData.totalStudents ?? studentReports.length}`, sub: 'NAJMOVA & HIKMORA', accent: 'crimson' },
    { label: 'Official Competitions', value: `${overviewData.totalCompetitions ?? competitionReports.length}`, sub: 'Active Festival Registry', accent: 'gold' },
    { label: 'Published Results', value: `${resultsData.publishedResultsCount ?? 0}`, sub: `${(resultsData.winnersList || []).length} Laureate Entries`, accent: 'crimson' },
    { label: 'Active Judges', value: `${judgeReports.length}`, sub: 'Adjudication Panel', accent: 'gold' }
  ]);

  // 1. Team Performance
  drawSectionHeader(ctx, '1. Team Championship & Performance (NAJMOVA vs HIKMORA)', `${teamReports.length} Teams`, 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Rank', key: 'rank', width: 14, align: 'center', bold: true },
      { label: 'Team & Leader', key: 'team', width: 46, bold: true },
      { label: 'Students', key: 'stu', width: 20, align: 'center' },
      { label: 'Entries', key: 'ent', width: 20, align: 'center' },
      { label: '1st/2nd/3rd', key: 'medals', width: 28, align: 'center' },
      { label: 'Ind / Grp Pts', key: 'split', width: 30, align: 'center' },
      { label: 'Total Pts', key: 'total', width: 26, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
    ],
    rows: teamReports.map((t) => ({
      rank: `#${t.currentRank || 1}`,
      team: `${t.teamName} (${t.leader || '-'})`,
      stu: String(t.totalStudents || 0),
      ent: String(t.totalCompetitionRegistrations || 0),
      medals: `${t.firstPositions || 0} / ${t.secondPositions || 0} / ${t.thirdPositions || 0}`,
      split: `${t.individualPoints || 0} / ${t.groupGeneralPoints || 0}`,
      total: `${t.totalPoints || 0} pts`
    })),
    repeatSectionTitle: '1. Team Performance'
  });

  // 2. Category Champions (Students On Stage & Off Stage Individual only; No Kalaprathibha)
  const champions = Array.isArray(resultsData.categoryChampions) ? resultsData.categoryChampions : [];
  drawSectionHeader(ctx, '2. Category Champions (Individual Students Only)', 'Sub Junior / Junior / Senior (5 / 3 / 1)', 18);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Champion Category', key: 'title', width: 42, bold: true },
      { label: 'Student Name / Status', key: 'name', width: 50, bold: true },
      { label: 'Chest No', key: 'chest', width: 20, align: 'center' },
      { label: 'Team', key: 'team', width: 26, align: 'center' },
      { label: 'Indiv. Pts', key: 'pts', width: 24, align: 'right', bold: true },
      { label: 'Pub. Events', key: 'events', width: 22, align: 'center' }
    ],
    rows: champions.map((c) => {
      if (c.isTied) {
        const tiedNames = (c.tiedCandidates || []).map((tc) => `${tc.name} (${tc.chestNo})`).join(' & ');
        return {
          title: c.title,
          name: `TIED - Review Required (${tiedNames})`,
          chest: (c.tiedCandidates || []).map((tc) => tc.chestNo).join(' / ') || '-',
          team: (c.tiedCandidates || []).map((tc) => tc.teamName).join(' / ') || '-',
          pts: `${c.tiedPoints || 0} pts`,
          events: String(c.eligibleCompetitionsCount ?? 0)
        };
      }
      return {
        title: c.title,
        name: c.champion ? c.champion.name : 'Awaiting Published Results',
        chest: c.champion ? c.champion.chestNo : '-',
        team: c.champion ? c.champion.teamName : '-',
        pts: c.champion ? `${c.champion.points} pts` : '0 pts',
        events: String(c.champion ? (c.champion.eligibleCompetitionsCount ?? c.eligibleCompetitionsCount ?? 0) : (c.eligibleCompetitionsCount ?? 0))
      };
    }),
    repeatSectionTitle: '2. Category Champions'
  });

  // 3. Competition Summary
  drawSectionHeader(ctx, '3. Competitions & Evaluation Status', `${competitionReports.length} Competition(s)`, 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Code', key: 'code', width: 24, bold: true },
      { label: 'Competition Title', key: 'title', width: 64, bold: true },
      { label: 'Category', key: 'cat', width: 26, align: 'center' },
      { label: 'Entries', key: 'cnt', width: 18, align: 'center' },
      { label: 'Judges', key: 'jdg', width: 18, align: 'center' },
      { label: 'Status', key: 'status', width: 34, align: 'center' }
    ],
    rows: competitionReports.map((c) => ({
      code: c.code || '-',
      title: c.title || '-',
      cat: c.category || '-',
      cnt: String(c.registeredParticipantsCount || 0),
      jdg: String(c.assignedJudgesCount || 0),
      status: c.evaluationStatus || 'Pending'
    })),
    repeatSectionTitle: '3. Competitions Summary'
  });

  // 4. Judge Activity
  drawSectionHeader(ctx, '4. Judge Activity & Submission Status', `${judgeReports.length} Judge(s)`, 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Judge Name', key: 'name', width: 52, bold: true },
      { label: 'Assigned', key: 'assigned', width: 24, align: 'center' },
      { label: 'Submitted', key: 'submitted', width: 24, align: 'center' },
      { label: 'Pending', key: 'pending', width: 24, align: 'center' },
      { label: 'Completion', key: 'pct', width: 26, align: 'center' },
      { label: 'Status', key: 'status', width: 34, align: 'center' }
    ],
    rows: judgeReports.map((j) => ({
      name: j.name || '-',
      assigned: String(j.assignedCount || 0),
      submitted: String(j.submittedCount || 0),
      pending: String(j.pendingCount || 0),
      pct: `${j.completionPercentage || 0}%`,
      status: j.completionStatus || j.status || 'Active'
    })),
    repeatSectionTitle: '4. Judge Activity'
  });

  // 5. Recent Festival Activity Audit Log
  const auditRows = (activityData.recentAuditTrail || []).slice(0, 25);
  drawSectionHeader(ctx, '5. Recent Festival Activity Log', `${auditRows.length} Record(s)`, 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Action', key: 'action', width: 44, bold: true },
      { label: 'Details', key: 'details', width: 84 },
      { label: 'Authorized User', key: 'user', width: 26 },
      { label: 'Timestamp', key: 'time', width: 30 }
    ],
    rows: auditRows.map((a) => ({
      action: a.action || '-',
      details: a.details || '-',
      user: a.performedBy || a.user || 'System',
      time: a.timestamp ? new Date(a.timestamp).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : '-'
    })),
    repeatSectionTitle: '5. Festival Activity Log',
    emptyMessage: 'No festival activity logs recorded yet.'
  });

  const result = finalizePdfDocument(doc, filename, { title, department, generatedAt });
  if (download) doc.save(filename);
  return result;
}

/**
 * OFFICIAL DALENZIA FEST 2K26 — CATEGORY CHAMPIONS REPORT PDF
 * Covers SUB JUNIOR CHAMPION, JUNIOR CHAMPION, and SENIOR CHAMPION
 * strictly from officially published STUDENTS - ON STAGE & STUDENTS - OFF STAGE Individual items (5 / 3 / 1).
 */
export async function generateChampionsReportPdf({
  champions = [],
  generatedBy = 'PUBLIC RESULTS PORTAL',
  download = false,
  filename = 'DALENZIA_2K26_Official_Category_Champions.pdf'
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();
  const title = 'OFFICIAL CATEGORY CHAMPIONS LEDGER';
  const department = `GENERATED VIA: ${pdfSafeText(generatedBy, 'RESULTS PORTAL')}`;
  const subtitle = 'Individual Students Championship (Students On Stage & Off Stage Individual Items Only | 5 / 3 / 1 Points)';

  const normalizedList = Array.isArray(champions) && champions.length > 0
    ? champions
    : [
        { category: 'Sub Junior', title: 'SUB JUNIOR CHAMPION', status: 'AWAITING_RESULTS', champion: null, tiedCandidates: [], topCandidates: [], eligibleCompetitionsCount: 0 },
        { category: 'Junior', title: 'JUNIOR CHAMPION', status: 'AWAITING_RESULTS', champion: null, tiedCandidates: [], topCandidates: [], eligibleCompetitionsCount: 0 },
        { category: 'Senior', title: 'SENIOR CHAMPION', status: 'AWAITING_RESULTS', champion: null, tiedCandidates: [], topCandidates: [], eligibleCompetitionsCount: 0 }
      ];

  const declaredCount = normalizedList.filter((c) => Boolean(c.champion) && !c.isTied).length;
  const tiedCount = normalizedList.filter((c) => Boolean(c.isTied)).length;
  const totalEligiblePublishedEvents = normalizedList.reduce((sum, c) => sum + Number(c.eligibleCompetitionsCount || 0), 0);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    department,
    subtitle,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  drawKpiStrip(ctx, [
    { label: 'Champion Categories', value: '3', sub: 'Sub Junior | Junior | Senior', accent: 'crimson' },
    { label: 'Declared Champions', value: `${declaredCount} / 3`, sub: tiedCount > 0 ? `${tiedCount} Tied Review Req.` : 'Official Results Only', accent: 'gold' },
    { label: 'Eligible Events', value: `${totalEligiblePublishedEvents}`, sub: 'Published Individual Items', accent: 'crimson' },
    { label: 'Points Scale', value: '5 / 3 / 1', sub: '1st: 5 | 2nd: 3 | 3rd: 1', accent: 'gold' }
  ]);

  drawSectionHeader(ctx, '1. Official Individual Category Champions', 'Sub Junior | Junior | Senior', 20);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Champion Category', key: 'title', width: 42, bold: true },
      { label: 'Student Name / Status', key: 'name', width: 50, bold: true },
      { label: 'Chest No', key: 'chestNo', width: 20, align: 'center' },
      { label: 'Team Name', key: 'team', width: 26, align: 'center', bold: true },
      { label: 'Indiv. Points', key: 'points', width: 24, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson },
      { label: 'Published Events', key: 'events', width: 22, align: 'center' }
    ],
    rows: normalizedList.map((c) => {
      if (c.isTied) {
        const names = (c.tiedCandidates || []).map((tc) => `${tc.name} (${tc.chestNo})`).join(' & ');
        return {
          title: c.title || `${String(c.category || '').toUpperCase()} CHAMPION`,
          name: `TIED - Review Required: ${names}`,
          chestNo: (c.tiedCandidates || []).map((tc) => tc.chestNo).join(' / ') || '-',
          team: (c.tiedCandidates || []).map((tc) => tc.teamName).join(' / ') || '-',
          points: `${c.tiedPoints ?? 0} pts`,
          events: String(c.eligibleCompetitionsCount ?? 0)
        };
      }
      if (!c.champion) {
        return {
          title: c.title || `${String(c.category || '').toUpperCase()} CHAMPION`,
          name: 'Awaiting Published Results',
          chestNo: '-',
          team: '-',
          points: '0 pts',
          events: String(c.eligibleCompetitionsCount ?? 0)
        };
      }
      return {
        title: c.title || `${String(c.category || '').toUpperCase()} CHAMPION`,
        name: c.champion.name || '-',
        chestNo: c.champion.chestNo || '-',
        team: c.champion.teamName || '-',
        points: `${c.champion.points ?? 0} pts`,
        events: String(c.champion.eligibleCompetitionsCount ?? c.eligibleCompetitionsCount ?? 0)
      };
    }),
    repeatSectionTitle: '1. Official Individual Category Champions'
  });

  // Category-Wise Complete Student Programme Points Proof (Sub Junior, Junior, Senior)
  let sectionIdx = 2;
  normalizedList.forEach((c) => {
    const allPool = Array.isArray(c.allCandidates) && c.allCandidates.length > 0
      ? c.allCandidates
      : (c.isTied && Array.isArray(c.tiedCandidates) && c.tiedCandidates.length > 0
        ? c.tiedCandidates
        : (Array.isArray(c.topCandidates) ? c.topCandidates : []));

    if (allPool.length === 0) return;

    const catUpper = pdfSafeText(c.category || c.title || 'CATEGORY', 'CATEGORY').toUpperCase();
    const catRows = allPool.map((cand, idx) => {
      const itemsText = Array.isArray(cand.winningItems) && cand.winningItems.length > 0
        ? cand.winningItems
            .map((wi) => `${pdfSafeText(wi.programmeTitle || wi.title || 'Item')} (${wi.rankLabel || `${wi.rank}`} +${wi.points})`)
            .join(', ')
        : `${cand.eligibleCompetitionsCount ?? 0} Individual Event(s)`;
      return {
        pos: c.isTied && idx < (c.tiedCandidates || []).length ? 'TIED #1' : `#${idx + 1}`,
        chestNo: pdfSafeText(cand.chestNo || '-', '-'),
        name: pdfSafeText(cand.name || '-', '-'),
        team: normalizeOfficialPdfTeamName(cand.teamName || '', cand.teamId || ''),
        breakdown: itemsText,
        medals: `${cand.firstPlaces || 0}/${cand.secondPlaces || 0}/${cand.thirdPlaces || 0}`,
        points: `${cand.points ?? 0} pts`
      };
    });

    const secTitle = `${sectionIdx}. ${catUpper} - Complete Student Programme Points Proof`;
    drawSectionHeader(
      ctx,
      secTitle,
      `${allPool.length} Scoring Student(s) | ${c.eligibleCompetitionsCount ?? 0} Published Indiv. Items`,
      22
    );
    drawVectorTable(ctx, {
      columns: [
        { label: 'Rank', key: 'pos', width: 13, align: 'center', bold: true },
        { label: 'Chest', key: 'chestNo', width: 15, align: 'center', bold: true },
        { label: 'Student Name', key: 'name', width: 32, bold: true },
        { label: 'Team', key: 'team', width: 19, align: 'center' },
        { label: 'Programme-by-Programme Points Breakdown', key: 'breakdown', width: 73 },
        { label: '1/2/3', key: 'medals', width: 14, align: 'center' },
        { label: 'Total', key: 'points', width: 18, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
      ],
      rows: catRows,
      repeatSectionTitle: secTitle
    });
    sectionIdx += 1;
  });

  drawSectionHeader(ctx, `${sectionIdx}. Official Champion Calculation Rules`, 'Audit Compliance', 24);
  drawVectorTable(ctx, {
    columns: [
      { label: 'Policy Rule', key: 'rule', width: 52, bold: true },
      { label: 'Enforcement Summary', key: 'detail', width: 132 }
    ],
    rows: [
      { rule: 'Eligible Programmes', detail: 'Published STUDENTS - ON STAGE and STUDENTS - OFF STAGE Individual items only.' },
      { rule: 'Excluded Competitions', detail: 'All Group items, General Programmes, Pending, Unsubmitted, Cancelled & Reverted results excluded.' },
      { rule: 'Official Individual Points', detail: '1st Place = 5 Points | 2nd Place = 3 Points | 3rd Place = 1 Point (strictly separate from Team Points).' },
      { rule: 'Tie-Break Handling', detail: 'Tied top contenders are flagged for authorized Admin/Convener review per official DALENZIA charter.' }
    ],
    repeatSectionTitle: `${sectionIdx}. Official Champion Rules`
  });

  const result = finalizePdfDocument(doc, filename, { title, department, generatedAt });
  if (download) doc.save(filename);
  return result;
}

/**
 * ============================================================================
 * 13. DAY SCHEDULE MATRIX PDF (MULTI-STAGE COLUMN GRID — DALENZIA 2K26 MODEL)
 * ============================================================================
 * Exact multi-stage day-wise matrix layout (Stage 01 | Stage 02 | Stage 03 ...),
 * alternating Cream (#F7F3E9) and DALENZIA Crimson (#A91F35) rows, category +
 * programme title + @startTime + bulleted participant names (All Teams or Team-Wise),
 * DALENZIA FEST 2K26 – NUEVA ERA header, crimson date bar, and chevron footer.
 */
export async function generateDayScheduleMatrixPdf({
  storeData = {},
  selectedDate = 'all',
  teamId = 'all',
  teamName = '',
  includeOffStage = true,
  includeEvents = true,
  download = true,
  filename
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 10;
  const contentW = pageW - marginX * 2; // 190mm

  const normTeamFilter =
    !teamId || teamId === 'all'
      ? 'all'
      : normalizeOfficialPdfTeamName(teamName || teamId, teamId);

  const rawStages = Array.isArray(storeData?.stages) && storeData.stages.length > 0
    ? storeData.stages.filter((s) => s && (s.status || 'Active') !== 'Archived')
    : [
        { id: 'STG-01', name: 'Giza', code: 'STG-01' },
        { id: 'STG-02', name: 'Saqqara', code: 'STG-02' },
        { id: 'STG-3', name: 'Buqara', code: 'STG-3' }
      ];

  const stages = rawStages.slice(0, 4).map((st, idx) => {
    const cleanName = pdfSafeText(normalizeOfficialPdfStageName(st.name || st.stageName || st.id, st.id), `Stage ${idx + 1}`);
    const stageNum = String(idx + 1).padStart(2, '0');
    return {
      id: st.id || `STG-${stageNum}`,
      name: cleanName,
      headerLabel: `Stage ${stageNum} - ${cleanName}`
    };
  });

  const matchStageIndex = (entry) => {
    const combined = `${entry?.stageId || ''} ${entry?.stageName || ''} ${entry?.stage || ''} ${entry?.venue || ''}`.toLowerCase();
    for (let i = 0; i < stages.length; i++) {
      const st = stages[i];
      if (
        combined.includes(String(st.id).toLowerCase()) ||
        combined.includes(String(st.name).toLowerCase()) ||
        (i === 0 && (combined.includes('stage 1') || combined.includes('stage 01') || combined.includes('giza') || combined.includes('fajr'))) ||
        (i === 1 && (combined.includes('stage 2') || combined.includes('stage 02') || combined.includes('saqqara') || combined.includes('ufuq'))) ||
        (i === 2 && (combined.includes('stage 3') || combined.includes('stage 03') || combined.includes('buqara')))
      ) {
        return i;
      }
    }
    return 0;
  };

  const parseDayKey = (rawDate) => {
    const s = String(rawDate || '').trim();
    if (!s) return 'Unscheduled';
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    }
    return s;
  };

  const formatDayBanner = (dayKey) => {
    const d = new Date(dayKey);
    if (!Number.isNaN(d.getTime())) {
      const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
      const wd = weekdays[d.getDay()];
      return {
        banner: `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} ${wd}`,
        weekday: wd
      };
    }
    return { banner: pdfSafeText(dayKey, 'Festival Day'), weekday: 'Festival Day' };
  };

  const parseStartMins = (t) => {
    const m = String(t || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!m) return 9999;
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    const mer = m[3].toUpperCase();
    if (mer === 'PM' && h !== 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  };

  const studentsList = Array.isArray(storeData?.students) ? storeData.students : [];
  const studentsById = new Map();
  studentsList.forEach((st) => {
    if (st?.id) studentsById.set(st.id, st);
    if (st?.chestNo) studentsById.set(String(st.chestNo).toUpperCase(), st);
  });

  const registrations = Array.isArray(storeData?.registrations) ? storeData.registrations : [];
  const competitions = Array.isArray(storeData?.competitions) ? storeData.competitions : [];
  const assignments = Array.isArray(storeData?.programmeAssignments) ? storeData.programmeAssignments : [];

  const resolveParticipants = (entry) => {
    const compId = entry.programmeId || entry.competitionId;
    const compCode = entry.programmeCode || entry.competitionCode;
    const linkedComp = competitions.find(
      (c) => (compId && c.id === compId) || (compCode && c.code === compCode)
    );
    const linkedAssign = assignments.find(
      (a) =>
        (compId && (a.competitionId === compId || a.id === compId)) ||
        (compCode && a.competitionCode === compCode)
    );

    const seen = new Set();
    const out = [];
    const pushParticipant = (rawName, rawTeam, rawTeamId, rawCategory) => {
      const cleanName = pdfSafeText(rawName, '');
      if (!cleanName) return;
      const normTeam = normalizeOfficialPdfTeamName(rawTeam || rawTeamId || '', rawTeamId || '');
      if (normTeamFilter !== 'all' && normTeam && normTeam !== normTeamFilter) return;
      const key = `${cleanName.toLowerCase()}|${normTeam}`;
      if (seen.has(key)) return;
      seen.add(key);
      const shortTeam = normTeam === 'NAJMOVA' ? 'NJM' : normTeam === 'HIKMORA' ? 'HKM' : '';
      const suffix = normTeamFilter === 'all' && shortTeam ? ` (${shortTeam})` : '';
      const catTag =
        rawCategory && String(linkedComp?.category || entry.category || '').toLowerCase().includes('&')
          ? ` (${String(rawCategory).startsWith('Jun') ? 'Jr' : String(rawCategory).startsWith('Sen') ? 'Sr' : 'SJ'})`
          : '';
      out.push(`${cleanName}${catTag}${suffix}`);
    };

    registrations.forEach((r) => {
      const matchesComp =
        (compId && (r.competitionId === compId || r.programmeId === compId)) ||
        (linkedComp?.id && r.competitionId === linkedComp.id) ||
        (compCode && r.competitionCode === compCode);
      if (!matchesComp) return;
      if (r.status && ['Cancelled', 'Rejected', 'Withdrawn'].includes(r.status)) return;

      if (Array.isArray(r.memberIds) && r.memberIds.length > 0) {
        r.memberIds.forEach((mid) => {
          const st = studentsById.get(mid);
          if (st) pushParticipant(st.name, st.teamName || st.team || r.teamName, st.teamId || r.teamId, st.category);
        });
      } else if (Array.isArray(r.members) && r.members.length > 0) {
        r.members.forEach((mem) => {
          const st = typeof mem === 'string' ? studentsById.get(mem) : mem;
          if (st) pushParticipant(st.name || mem, st.teamName || r.teamName, st.teamId || r.teamId, st.category);
        });
      } else {
        const st = studentsById.get(r.studentId) || studentsById.get(String(r.chestNo || '').toUpperCase());
        pushParticipant(
          st?.name || r.studentName || r.participantName,
          st?.teamName || st?.team || r.teamName || r.team,
          st?.teamId || r.teamId,
          st?.category || r.category
        );
      }
    });

    if (out.length === 0 && Array.isArray(linkedAssign?.participants)) {
      linkedAssign.participants.forEach((p) => {
        if (Array.isArray(p.members) && p.members.length > 0) {
          p.members.forEach((m) => pushParticipant(m.name || m, p.teamName || p.team, p.teamId, p.category));
        } else {
          pushParticipant(p.name || p.studentName, p.teamName || p.team, p.teamId, p.category);
        }
      });
    }

    return out;
  };

  const onStageList = Array.isArray(storeData?.onStageSchedules) ? storeData.onStageSchedules : [];
  const offStageList = includeOffStage && Array.isArray(storeData?.offStageSchedules) ? storeData.offStageSchedules : [];
  const masterEventsList = includeEvents && Array.isArray(storeData?.programmeSchedules) ? storeData.programmeSchedules : [];

  const allScheduled = [
    ...onStageList.map((s) => ({ ...s, _isOffStage: false, _isEvent: false })),
    ...offStageList.map((s) => ({ ...s, _isOffStage: true, _isEvent: false })),
    ...masterEventsList
      .filter((ev) => ev && ev.isPublished !== false && ev.status !== 'Cancelled')
      .map((ev) => ({
        ...ev,
        programmeName: ev.programmeTitle || ev.title || ev.name || 'Festival Event',
        category: ev.programmeCategory || ev.category || 'Official Event',
        stageName: ev.stage || ev.stageName || ev.venue || stages[0]?.name || 'Giza',
        _isOffStage: false,
        _isEvent: true
      }))
  ].filter((s) => s && s.status !== 'Cancelled');

  const discoveredDays = Array.from(new Set(allScheduled.map((s) => parseDayKey(s.date)))).filter((d) => d !== 'Unscheduled');
  const orderedDays = [...discoveredDays].sort((a, b) => {
    const ta = new Date(a).getTime();
    const tb = new Date(b).getTime();
    if (!Number.isNaN(ta) && !Number.isNaN(tb)) return ta - tb;
    return String(a).localeCompare(String(b));
  });

  const targetDays =
    selectedDate && selectedDate !== 'all'
      ? [parseDayKey(selectedDate)]
      : orderedDays.length > 0
      ? orderedDays
      : ['Dec 21, 2026', 'Dec 22, 2026', 'Dec 23, 2026'];

  const drawPageHeader = (dayBannerText) => {
    doc.setFillColor(...BRAND_COLORS.white);
    doc.rect(0, 0, pageW, pageH, 'F');

    const headerTitle = 'DALENZIA 2K26 Schedule';
    const badgeLabel = normTeamFilter === 'all' ? 'All Teams' : `Team ${normTeamFilter}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    const titleW = doc.getTextWidth(headerTitle);
    doc.setFontSize(9.5);
    const badgeW = doc.getTextWidth(badgeLabel) + 7;
    const totalTopW = titleW + 4 + badgeW;
    const topStartX = (pageW - totalTopW) / 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...BRAND_COLORS.ink);
    doc.text(headerTitle, topStartX, 13);

    doc.setDrawColor(...BRAND_COLORS.crimson);
    doc.setLineWidth(0.35);
    doc.roundedRect(topStartX + titleW + 4, 8.2, badgeW, 6.2, 1.2, 1.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...BRAND_COLORS.crimson);
    doc.text(badgeLabel, topStartX + titleW + 4 + badgeW / 2, 12.4, { align: 'center' });

    if (logoDataUrl) {
      const logoW = 54;
      const logoH = logoW / LOGO_ASPECT;
      doc.addImage(logoDataUrl, 'PNG', marginX, 17, logoW, logoH);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...BRAND_COLORS.muted);
      doc.text('CHAPTER 2K26  |  OFFICIAL DAY SCHEDULE', marginX + 1, 17 + logoH + 3.8);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(...BRAND_COLORS.crimson);
      doc.text('DALENZIA FEST', marginX, 25);
    }

    const rightX = pageW - marginX;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...BRAND_COLORS.crimson);
    doc.text('2026 Dec 21, 22, 23  Mon, Tue, Wed', rightX, 20, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND_COLORS.muted);
    doc.text('Dalailussunna Dars, Ayiroor', rightX, 24.5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    const eraText = ' ERA';
    const eraW = doc.getTextWidth(eraText);
    doc.setTextColor(...BRAND_COLORS.gold);
    doc.text(eraText, rightX, 31.2, { align: 'right' });
    doc.setTextColor(...BRAND_COLORS.crimson);
    doc.text('NUEVA', rightX - eraW, 31.2, { align: 'right' });

    doc.setFillColor(...BRAND_COLORS.crimson);
    doc.rect(marginX, 35.5, contentW, 9.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...BRAND_COLORS.white);
    doc.text(dayBannerText, pageW / 2, 41.6, { align: 'center' });

    const colW = contentW / stages.length;
    const stageHeaderY = 47.2;
    const stageHeaderH = 9.2;
    doc.setFillColor(...BRAND_COLORS.crimsonDark);
    doc.rect(marginX, stageHeaderY, contentW, stageHeaderH, 'F');
    doc.setDrawColor(...BRAND_COLORS.white);
    doc.setLineWidth(0.3);

    stages.forEach((st, idx) => {
      const cx = marginX + idx * colW;
      if (idx > 0) {
        doc.line(cx, stageHeaderY, cx, stageHeaderY + stageHeaderH);
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...BRAND_COLORS.white);
      doc.text(st.headerLabel, cx + 3, stageHeaderY + 6);
    });

    return stageHeaderY + stageHeaderH;
  };

  const drawPageFooter = (weekdayLabel) => {
    const chevronY = pageH - 13.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    const count = 24;
    const step = contentW / count;
    for (let i = 0; i < count; i++) {
      const col = i % 2 === 0 ? BRAND_COLORS.crimson : BRAND_COLORS.gold;
      doc.setTextColor(...col);
      doc.text('>', marginX + i * step + 2, chevronY);
    }

    doc.setDrawColor(...BRAND_COLORS.border);
    doc.setLineWidth(0.35);
    doc.line(marginX, pageH - 10, pageW - marginX, pageH - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...BRAND_COLORS.muted);
    const footerMsg =
      normTeamFilter !== 'all'
        ? `Participants of ${normTeamFilter} for ${weekdayLabel}'s programmes  |  DALENZIA FEST 2K26`
        : `Official Day Schedule for ${weekdayLabel}'s programmes  |  DALENZIA FEST 2K26 - NUEVA ERA`;
    doc.text(footerMsg, pageW / 2, pageH - 5.2, { align: 'center' });
  };

  let isFirstPage = true;
  const colW = contentW / stages.length;

  targetDays.forEach((dayKey) => {
    const { banner, weekday } = formatDayBanner(dayKey);
    const dayItems = allScheduled.filter((s) => parseDayKey(s.date) === dayKey);

    const columns = stages.map(() => []);
    dayItems.forEach((item) => {
      const colIdx = matchStageIndex(item);
      const compId = item.programmeId || item.competitionId;
      const compCode = item.programmeCode || item.competitionCode;
      const linkedComp = competitions.find(
        (c) => (compId && c.id === compId) || (compCode && c.code === compCode)
      );
      const participants = item._isEvent
        ? (Array.isArray(item.guests) && item.guests.length > 0
            ? item.guests.map((g) => pdfSafeText(typeof g === 'string' ? g : (g?.name || ''), '')).filter(Boolean)
            : (item.coordinatorName ? [pdfSafeText(item.coordinatorName, '')].filter(Boolean) : []))
        : resolveParticipants(item);
      columns[colIdx].push({
        category: pdfSafeText(item.category || linkedComp?.category || (item._isEvent ? 'Event' : 'General'), 'General'),
        title: pdfSafeText(item.programmeName || item.competitionName || item.title || linkedComp?.title || 'Competition', 'Competition'),
        time: pdfSafeText(item.startTime || item.time || '', ''),
        isOffStage: Boolean(item._isOffStage),
        isEvent: Boolean(item._isEvent),
        participants,
        sortMin: parseStartMins(item.startTime || item.time)
      });
    });
    columns.forEach((col) => col.sort((a, b) => a.sortMin - b.sortMin));

    const maxRows = Math.max(1, ...columns.map((c) => c.length));

    if (!isFirstPage) doc.addPage();
    isFirstPage = false;

    let curY = drawPageHeader(banner);
    const bottomLimit = pageH - 19;

    if (dayItems.length === 0) {
      doc.setFillColor(...BRAND_COLORS.cream);
      doc.rect(marginX, curY, contentW, 24, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...BRAND_COLORS.crimson);
      doc.text(`No competitions scheduled yet for ${banner}.`, pageW / 2, curY + 13.5, { align: 'center' });
      drawPageFooter(weekday);
      return;
    }

    for (let r = 0; r < maxRows; r++) {
      const isDarkRow = r % 2 === 1;

      const cellLayouts = stages.map((_, cIdx) => {
        const item = columns[cIdx][r];
        if (!item) return { item: null, titleLines: [], participantLines: [], height: 14 };

        const innerW = colW - 6;
        const headingText = item.time ? `${item.title} @${item.time}` : item.title;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        const titleLines = doc.splitTextToSize(headingText, innerW);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        const participantLines = [];
        item.participants.forEach((pName) => {
          const wrapped = doc.splitTextToSize(pName, innerW - 3.2);
          wrapped.forEach((wl, wIdx) => participantLines.push({ text: wl, bullet: wIdx === 0 }));
        });

        const h =
          3.2 +
          3.8 +
          titleLines.length * 3.8 +
          (participantLines.length > 0 ? 1.4 + participantLines.length * 3.3 : 1.0) +
          3.0;
        return { item, titleLines, participantLines, height: Math.max(16, h) };
      });

      const rowH = Math.max(...cellLayouts.map((cl) => cl.height));

      if (curY + rowH > bottomLimit) {
        drawPageFooter(weekday);
        doc.addPage();
        curY = drawPageHeader(`${banner} (Cont.)`);
      }

      doc.setFillColor(...(isDarkRow ? BRAND_COLORS.crimson : BRAND_COLORS.cream));
      doc.rect(marginX, curY, contentW, rowH, 'F');

      // Subtle dotted vertical column dividers (exact Artalive13 model)
      doc.setDrawColor(...(isDarkRow ? [225, 110, 128] : [188, 174, 154]));
      doc.setLineWidth(0.25);
      if (typeof doc.setLineDashPattern === 'function') {
        doc.setLineDashPattern([0.7, 0.7], 0);
      }
      for (let cIdx = 1; cIdx < stages.length; cIdx++) {
        const dx = marginX + cIdx * colW;
        doc.line(dx, curY, dx, curY + rowH);
      }
      if (typeof doc.setLineDashPattern === 'function') {
        doc.setLineDashPattern([], 0);
      }

      cellLayouts.forEach((cl, cIdx) => {
        if (!cl.item) return;
        const cellX = marginX + cIdx * colW + 3;
        let textY = curY + 5.2;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(...(isDarkRow ? BRAND_COLORS.gold : BRAND_COLORS.crimson));
        const catLabel = cl.item.isEvent
          ? `Event - ${cl.item.category}`
          : cl.item.isOffStage
          ? `${cl.item.category} (Off Stage)`
          : cl.item.category;
        doc.text(catLabel, cellX, textY);
        textY += 4.0;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(...(isDarkRow ? BRAND_COLORS.white : BRAND_COLORS.ink));
        cl.titleLines.forEach((line) => {
          doc.text(line, cellX, textY);
          textY += 3.8;
        });

        if (cl.participantLines.length > 0) {
          textY += 0.8;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.2);
          cl.participantLines.forEach((pl) => {
            if (pl.bullet) {
              doc.setFillColor(...(isDarkRow ? BRAND_COLORS.gold : BRAND_COLORS.crimson));
              doc.triangle(cellX, textY - 1.6, cellX, textY - 0.1, cellX + 1.35, textY - 0.85, 'F');
            }
            doc.setTextColor(...(isDarkRow ? [255, 245, 230] : [55, 50, 45]));
            doc.text(pl.text, cellX + 2.6, textY);
            textY += 3.3;
          });
        }
      });

      curY += rowH;
    }

    drawPageFooter(weekday);
  });

  const safeDay = selectedDate === 'all' ? 'All_Days' : String(selectedDate).replace(/[^a-z0-9]+/gi, '_');
  const safeTeam = normTeamFilter === 'all' ? 'All_Teams' : normTeamFilter;
  const outFilename = filename || `DALENZIA_2K26_Day_Schedule_${safeDay}_${safeTeam}.pdf`;
  const result = finalizePdfDocument(doc, outFilename, {
    title: 'DALENZIA 2K26 Day Schedule Matrix',
    department: 'MASTER SCHEDULE',
    generatedAt: new Date().toISOString()
  });
  if (download) doc.save(outFilename);
  return result;
}

/**
 * ============================================================================
 * 14. STAGE-WISE FULL DAYS SCHEDULE PDF (STAGE 1 TABLE MODEL — ALL DAYS IN 1 PDF)
 * ============================================================================
 * Matches the clean Stage-wise Full Days table layout:
 * - One section/page per Stage (STAGE 1 · GIZA, STAGE 2 · SAQQARA, STAGE 3 · BUQARA)
 * - Stacked Day sub-headers (e.g., Monday - 21 December 2026, Tuesday - 22 December 2026)
 * - Crisp 3-column table: Time | Item | Category
 * - Automatic LUNCH BREAK divider between morning (<12:45 PM) and afternoon slots
 * - Styled in official DALENZIA FEST 2K26 (Crimson #A91F35, Gold #E6A916, Cream #F7F3E9)
 */
export async function generateStageWiseFullDaysSchedulePdf({
  storeData = {},
  selectedDate = 'all',
  includeOffStage = true,
  download = true,
  filename
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 12;
  const contentW = pageW - marginX * 2; // 186mm

  const rawStages = Array.isArray(storeData?.stages) && storeData.stages.length > 0
    ? storeData.stages.filter((s) => s && (s.status || 'Active') !== 'Archived')
    : [
        { id: 'STG-01', name: 'Giza', code: 'STG-01' },
        { id: 'STG-02', name: 'Saqqara', code: 'STG-02' },
        { id: 'STG-3', name: 'Buqara', code: 'STG-3' }
      ];

  const stages = rawStages.map((st, idx) => ({
    id: st.id || `STG-0${idx + 1}`,
    num: idx + 1,
    name: pdfSafeText(normalizeOfficialPdfStageName(st.name || st.stageName || st.id, st.id), `Stage ${idx + 1}`)
  }));

  const parseDayKey = (rawDate) => {
    const s = String(rawDate || '').trim();
    if (!s) return 'Unscheduled';
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    }
    return s;
  };

  const formatLongDate = (dayKey) => {
    const d = new Date(dayKey);
    if (!Number.isNaN(d.getTime())) {
      const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      return `${weekdays[d.getDay()]} - ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    }
    return pdfSafeText(dayKey, 'Festival Day');
  };

  const parseStartMins = (t) => {
    const m = String(t || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!m) return 9999;
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    const mer = m[3].toUpperCase();
    if (mer === 'PM' && h !== 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  };

  const matchStageIndex = (entry) => {
    const combined = `${entry?.stageId || ''} ${entry?.stageName || ''} ${entry?.stage || ''} ${entry?.venue || ''}`.toLowerCase();
    for (let i = 0; i < stages.length; i++) {
      const st = stages[i];
      if (
        combined.includes(String(st.id).toLowerCase()) ||
        combined.includes(String(st.name).toLowerCase()) ||
        (i === 0 && (combined.includes('stage 1') || combined.includes('stage 01') || combined.includes('giza') || combined.includes('fajr'))) ||
        (i === 1 && (combined.includes('stage 2') || combined.includes('stage 02') || combined.includes('saqqara') || combined.includes('ufuq'))) ||
        (i === 2 && (combined.includes('stage 3') || combined.includes('stage 03') || combined.includes('buqara')))
      ) {
        return i;
      }
    }
    return 0;
  };

  const competitions = Array.isArray(storeData?.competitions) ? storeData.competitions : [];
  const onStageList = Array.isArray(storeData?.onStageSchedules) ? storeData.onStageSchedules : [];
  const offStageList = includeOffStage && Array.isArray(storeData?.offStageSchedules) ? storeData.offStageSchedules : [];
  const allScheduled = [
    ...onStageList.map((s) => ({ ...s, _isOffStage: false })),
    ...offStageList.map((s) => ({ ...s, _isOffStage: true }))
  ].filter((s) => s && s.status !== 'Cancelled' && (selectedDate === 'all' || parseDayKey(s.date) === parseDayKey(selectedDate)));

  const drawStageTopHeader = (stageObj, isCont = false) => {
    doc.setFillColor(...BRAND_COLORS.white);
    doc.rect(0, 0, pageW, pageH, 'F');

    if (logoDataUrl) {
      const logoW = 36;
      const logoH = logoW / LOGO_ASPECT;
      doc.addImage(logoDataUrl, 'PNG', marginX, 9, logoW, logoH);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...BRAND_COLORS.crimson);
    doc.text(`STAGE ${stageObj.num} - ${stageObj.name.toUpperCase()}${isCont ? ' (CONT.)' : ''}`, pageW / 2, 16, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND_COLORS.muted);
    doc.text('DALENZIA FEST 2K26  |  NUEVA ERA  |  OFFICIAL FULL SCHEDULE', pageW / 2, 21, { align: 'center' });

    return 26;
  };

  const drawFooter = () => {
    doc.setDrawColor(...BRAND_COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageH - 11, pageW - marginX, pageH - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...BRAND_COLORS.muted);
    doc.text('DALENZIA FEST 2K26 - Dalailussunna Dars, Ayiroor  |  Official Master Schedule', pageW / 2, pageH - 6.2, { align: 'center' });
  };

  const colTimeW = 48;
  const colItemW = 94;
  const colCatW = contentW - colTimeW - colItemW; // 44mm

  let firstPage = true;
  stages.forEach((stageObj, sIdx) => {
    const stageItems = allScheduled.filter((it) => matchStageIndex(it) === sIdx);
    if (stageItems.length === 0) return;

    if (!firstPage) doc.addPage();
    firstPage = false;

    let curY = drawStageTopHeader(stageObj, false);
    const bottomLimit = pageH - 17;

    const days = Array.from(new Set(stageItems.map((it) => parseDayKey(it.date)))).sort((a, b) => {
      const ta = new Date(a).getTime();
      const tb = new Date(b).getTime();
      if (!Number.isNaN(ta) && !Number.isNaN(tb)) return ta - tb;
      return String(a).localeCompare(String(b));
    });

    days.forEach((dayKey) => {
      const dayItems = stageItems
        .filter((it) => parseDayKey(it.date) === dayKey)
        .map((it) => {
          const compId = it.programmeId || it.competitionId;
          const compCode = it.programmeCode || it.competitionCode;
          const linkedComp = competitions.find((c) => (compId && c.id === compId) || (compCode && c.code === compCode));
          const start = pdfSafeText(it.startTime || it.time || '', '');
          const end = pdfSafeText(it.endTime || '', '');
          const timeText = start && end ? `${start} - ${end}` : start || 'TBA';
          const title = pdfSafeText(it.programmeName || it.competitionName || it.title || linkedComp?.title || 'Competition', 'Competition');
          const cat = pdfSafeText(it.category || linkedComp?.category || 'General', 'General');
          return {
            timeText,
            title: it._isOffStage ? `${title} (Off Stage)` : title,
            category: cat,
            sortMin: parseStartMins(start)
          };
        })
        .sort((a, b) => a.sortMin - b.sortMin);

      if (curY + 20 > bottomLimit) {
        drawFooter();
        doc.addPage();
        curY = drawStageTopHeader(stageObj, true);
      }

      // Day heading
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...BRAND_COLORS.crimsonDark);
      doc.text(formatLongDate(dayKey), pageW / 2, curY + 4.5, { align: 'center' });
      curY += 7.5;

      // Table header bar
      const drawTableHeader = () => {
        doc.setFillColor(...BRAND_COLORS.crimson);
        doc.rect(marginX, curY, contentW, 7.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(...BRAND_COLORS.white);
        doc.text('Time', marginX + 3, curY + 5);
        doc.text('Item', marginX + colTimeW + 3, curY + 5);
        doc.text('Category', marginX + colTimeW + colItemW + 3, curY + 5);
        curY += 7.5;
      };
      drawTableHeader();

      let lunchInserted = false;
      dayItems.forEach((row, idx) => {
        // Insert LUNCH BREAK banner when transitioning from morning (<12:45 PM) to afternoon (>=12:45 PM)
        const hasMorningBefore = idx > 0 && dayItems[idx - 1].sortMin < 765;
        if (!lunchInserted && hasMorningBefore && row.sortMin >= 765 && row.sortMin < 9999) {
          lunchInserted = true;
          if (curY + 7 > bottomLimit) {
            drawFooter();
            doc.addPage();
            curY = drawStageTopHeader(stageObj, true);
            drawTableHeader();
          }
          doc.setFillColor(...BRAND_COLORS.goldSoft);
          doc.setDrawColor(...BRAND_COLORS.border);
          doc.setLineWidth(0.2);
          doc.rect(marginX, curY, contentW, 6.8, 'FD');
          doc.setFont('helvetica', 'bolditalic');
          doc.setFontSize(8.2);
          doc.setTextColor(...BRAND_COLORS.crimsonDark);
          doc.text('LUNCH BREAK', pageW / 2, curY + 4.6, { align: 'center' });
          curY += 6.8;
        }

        const rowH = 7.2;
        if (curY + rowH > bottomLimit) {
          drawFooter();
          doc.addPage();
          curY = drawStageTopHeader(stageObj, true);
          drawTableHeader();
        }

        doc.setFillColor(...(idx % 2 === 0 ? BRAND_COLORS.white : BRAND_COLORS.cream));
        doc.setDrawColor(...BRAND_COLORS.border);
        doc.setLineWidth(0.2);
        doc.rect(marginX, curY, contentW, rowH, 'FD');
        doc.line(marginX + colTimeW, curY, marginX + colTimeW, curY + rowH);
        doc.line(marginX + colTimeW + colItemW, curY, marginX + colTimeW + colItemW, curY + rowH);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(...BRAND_COLORS.ink);
        doc.text(row.timeText.slice(0, 26), marginX + 3, curY + 4.9);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.4);
        doc.text(row.title.slice(0, 50), marginX + colTimeW + 3, curY + 4.9);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.text(row.category.slice(0, 22), marginX + colTimeW + colItemW + 3, curY + 4.9);

        curY += rowH;
      });

      curY += 5.5;
    });

    drawFooter();
  });

  if (firstPage) {
    drawStageTopHeader(stages[0], false);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...BRAND_COLORS.crimson);
    doc.text('No scheduled competitions found in Firebase.', pageW / 2, 50, { align: 'center' });
    drawFooter();
  }

  const outFilename = filename || `DALENZIA_2K26_Full_Days_Schedule_${selectedDate === 'all' ? 'All_Days' : String(selectedDate).replace(/[^a-z0-9]+/gi, '_')}.pdf`;
  const result = finalizePdfDocument(doc, outFilename, {
    title: 'DALENZIA 2K26 Full Days Schedule',
    department: 'MASTER SCHEDULE',
    generatedAt: new Date().toISOString()
  });
  if (download) doc.save(outFilename);
  return result;
}

/**
 * ============================================================================
 * 15. FULL RESULT LEDGER PDF (CATEGORY-WISE + GENERAL + SCRATCH CODE LETTERS)
 * ============================================================================
 * Complete official festival results book organized strictly by:
 *   1. SUB JUNIOR
 *   2. JUNIOR
 *   3. SENIOR
 *   4. GENERAL (Individual + Group A / Group B)
 * Includes exact Scratch Card Code Letter, Chest No, clean registered name,
 * Team, Score/Grade, Points, Final Team Standings, Category Champions, and
 * official Convener / Admin signature block.
 */
export async function generateFullResultLedgerWithCodeLettersPdf({
  publishedResults = [],
  storeData = {},
  generatedBy = 'FESTIVAL CONVENER',
  download = true,
  filename = 'DALENZIA_2K26_Official_Full_Result_Ledger.pdf'
} = {}) {
  const logoDataUrl = await loadOfficialLogoDataUrl();
  const generatedAt = formatGenerationTimestamp();
  const title = 'OFFICIAL FULL RESULT LEDGER (CATEGORY-WISE & GENERAL)';
  const department = `GENERATED VIA: ${pdfSafeText(generatedBy, 'FESTIVAL CONVENER')}`;
  const subtitle = 'Complete Published Results with Scratch Card Code Letters, Chest Numbers, Scores, Team Totals & Champions';

  const canonCode = (rec) => {
    if (!rec) return '';
    const c = String(rec.competitionCode || rec.programmeCode || rec.code || '').trim().toUpperCase();
    if (c) return c.replace(/^(POSTER-|RES-|PRG-|COMP-)+/i, '');
    const id = String(rec.competitionId || rec.programmeId || rec.id || '').trim().toUpperCase();
    return id.replace(/^(POSTER-|RES-|PRG-|COMP-)+/i, '');
  };

  const cleanStudentName = (raw, isGroup = false, slot = null) => {
    const str = String(raw || '').trim();
    if (!str) return '-';
    if (isGroup) {
      const grp =
        String(slot?.groupLabel || '').trim() ||
        (str.match(/\b(Group\s+[A-Z])\b/i)?.[1] || '') ||
        (slot?.entryIndex === 1 ? 'Group A' : slot?.entryIndex === 2 ? 'Group B' : '');
      const paren = str.match(/\(([^)]+)\)\s*$/);
      const leader = paren?.[1]
        ? paren[1]
            .split(/\s*&\s*/)
            .map((p) => p.trim().replace(/\s+([A-Z]\.?\s*){1,2}$/g, '').trim())
            .join(' & ')
        : '';
      if (grp) return pdfSafeText(leader ? `${grp} - ${leader}` : grp, grp);
      return pdfSafeText(str, 'Group Entry');
    }
    let name = str;
    const bm = name.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
    if (bm) name = bm[2].trim().split(/\s+/).length >= 2 ? bm[2].trim() : bm[1].trim();
    name = name.replace(/\s+[A-Z]{1,2}\.?$/g, '').trim();
    return pdfSafeText(name || str, '-');
  };

  const drawResults = Array.isArray(storeData?.stageDrawResults) ? storeData.stageDrawResults : [];
  const codeAssignments = Array.isArray(storeData?.competitionCodeAssignments) ? storeData.competitionCodeAssignments : [];

  const lookupCodeLetter = (compRec, slot) => {
    if (!slot) return '-';
    if (slot.codeLetter || slot.code) return pdfSafeText(slot.codeLetter || slot.code, '-');
    const ck = canonCode(compRec);
    const cid = String(compRec?.competitionId || compRec?.id || '').trim();
    const sid = String(slot.studentId || slot.leaderStudentId || '').trim();
    const chest = String(slot.chestNo || '').trim().toUpperCase();

    const matchComp = (x) =>
      x &&
      ((ck && canonCode(x) === ck) ||
        (cid && (x.competitionId === cid || x.assignmentId === cid)));
    const matchStu = (x) =>
      (sid && x.studentId === sid) ||
      (chest && String(x.chestNo || '').trim().toUpperCase() === chest);

    const dm = drawResults.find((r) => matchComp(r) && matchStu(r));
    if (dm?.code || dm?.codeLetter) return pdfSafeText(dm.code || dm.codeLetter, '-');
    const cm = codeAssignments.find((c) => matchComp(c) && matchStu(c));
    if (cm?.code || cm?.codeLetter) return pdfSafeText(cm.code || cm.codeLetter, '-');
    return '-';
  };

  // Deduplicate & sort chronologically (#01, #02, ..., #N)
  const parseTs = (r) => {
    const t = Date.parse(r?.publishedAtIso || r?.publishedAt || r?.createdAt || 0);
    return Number.isNaN(t) ? 0 : t;
  };
  const seen = new Set();
  const ordered = [...(publishedResults || [])]
    .filter((r) => {
      if (!r || r.isTeamStandingsSnapshot) return false;
      const st = String(r.status || r.resultStatus || '').toUpperCase();
      if (st && ['UNPUBLISHED', 'REVERTED', 'CANCELLED', 'DRAFT', 'VERIFIED', 'APPROVED'].includes(st)) return false;
      const ck = canonCode(r);
      if (!ck || seen.has(ck)) return false;
      seen.add(ck);
      return true;
    })
    .sort((a, b) => parseTs(a) - parseTs(b) || canonCode(a).localeCompare(canonCode(b)))
    .map((r, idx) => ({ ...r, _resNo: idx + 1, _canon: canonCode(r) }));

  const normTeam = (id, name) => {
    const s = `${id || ''} ${name || ''}`.toLowerCase();
    if (s.includes('team-1') || s.includes('najmova') || s.includes('dazzler') || s.includes('victoria')) return 'NAJMOVA';
    if (s.includes('team-2') || s.includes('hikmora') || s.includes('dynamo') || s.includes('phoenix')) return 'HIKMORA';
    return pdfSafeText(name || '-', '-');
  };

  // Aggregate team totals & category champions directly from ordered published results
  const teamTotals = {
    NAJMOVA: { pts: 0, p1: 0, p2: 0, p3: 0 },
    HIKMORA: { pts: 0, p1: 0, p2: 0, p3: 0 }
  };
  const champMaps = { 'Sub Junior': new Map(), Junior: new Map(), Senior: new Map() };

  ordered.forEach((r) => {
    const cat = String(r.category || '').trim();
    const isGen = cat.toLowerCase() === 'general' || String(r.type || '').toLowerCase() === 'group';
    [
      { rank: 1, k: 'p1', defPts: isGen ? 15 : 5, slot: r.firstPrize || r.podium?.first },
      { rank: 2, k: 'p2', defPts: isGen ? 10 : 3, slot: r.secondPrize || r.podium?.second },
      { rank: 3, k: 'p3', defPts: isGen ? 5 : 1, slot: r.thirdPrize || r.podium?.third }
    ].forEach(({ rank, k, defPts, slot }) => {
      if (!slot) return;
      const tm = normTeam(slot.teamId, slot.teamName);
      const pts = Number(slot.points ?? slot.pointsAwarded ?? defPts) || defPts;
      if (teamTotals[tm]) {
        teamTotals[tm].pts += pts;
        teamTotals[tm][k] += 1;
      }
      if (!isGen && champMaps[cat]) {
        const stuKey = String(slot.studentId || slot.chestNo || slot.name || '').trim();
        if (stuKey) {
          const cur = champMaps[cat].get(stuKey) || {
            name: cleanStudentName(slot.name || slot.studentName, false, slot),
            chestNo: pdfSafeText(slot.chestNo || '-', '-'),
            team: tm,
            pts: 0,
            p1: 0,
            p2: 0,
            p3: 0
          };
          cur.pts += pts;
          cur[k] += 1;
          champMaps[cat].set(stuKey, cur);
        }
      }
    });
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ctx = createLayoutContext(doc, {
    title,
    department,
    subtitle,
    dateRange: 'DECEMBER 21-23, 2026',
    generatedAt,
    logoDataUrl
  });

  drawKpiStrip(ctx, [
    { label: 'Published Results', value: String(ordered.length), sub: 'Verified Official Ledger', accent: 'crimson' },
    { label: 'NAJMOVA Total', value: `${teamTotals.NAJMOVA.pts} pts`, sub: `${teamTotals.NAJMOVA.p1}G | ${teamTotals.NAJMOVA.p2}S | ${teamTotals.NAJMOVA.p3}B`, accent: 'gold' },
    { label: 'HIKMORA Total', value: `${teamTotals.HIKMORA.pts} pts`, sub: `${teamTotals.HIKMORA.p1}G | ${teamTotals.HIKMORA.p2}S | ${teamTotals.HIKMORA.p3}B`, accent: 'crimson' },
    { label: 'Categories', value: '4', sub: 'Sub Jr | Jr | Sr | General', accent: 'gold' }
  ]);

  const sections = [
    { key: 'Sub Junior', label: '1. SUB JUNIOR — Published Results & Code Letters' },
    { key: 'Junior', label: '2. JUNIOR — Published Results & Code Letters' },
    { key: 'Senior', label: '3. SENIOR — Published Results & Code Letters' },
    { key: 'General', label: '4. GENERAL PROGRAMMES — Published Results & Code Letters' }
  ];

  sections.forEach((sec) => {
    const secComps = ordered.filter((r) => String(r.category || '').trim().toLowerCase() === sec.key.toLowerCase());
    if (secComps.length === 0) return;

    const rows = [];
    secComps.forEach((r) => {
      const isGen = sec.key === 'General' || String(r.type || '').toLowerCase() === 'group';
      const progLabel = `${pdfSafeText(r.competitionTitle || r.title || 'Competition')} (${r._canon})`;
      [
        { rank: '1st', defPts: isGen ? 15 : 5, slot: r.firstPrize || r.podium?.first },
        { rank: '2nd', defPts: isGen ? 10 : 3, slot: r.secondPrize || r.podium?.second },
        { rank: '3rd', defPts: isGen ? 5 : 1, slot: r.thirdPrize || r.podium?.third }
      ].forEach(({ rank, defPts, slot }, sIdx) => {
        if (!slot) return;
        const pts = Number(slot.points ?? slot.pointsAwarded ?? defPts) || defPts;
        const scoreVal = slot.averageScore ?? slot.score ?? slot.totalScore;
        const scoreStr = scoreVal !== undefined && scoreVal !== null && scoreVal !== ''
          ? `${scoreVal}${slot.grade ? ` (${slot.grade})` : ''}`
          : (slot.grade || '-');
        rows.push({
          resNo: sIdx === 0 ? `#${String(r._resNo).padStart(2, '0')}` : '',
          programme: sIdx === 0 ? progLabel : '',
          rank,
          codeLetter: lookupCodeLetter(r, slot),
          chestNo: isGen ? '-' : pdfSafeText(slot.chestNo || '-', '-'),
          participant: cleanStudentName(slot.name || slot.studentName || slot.leaderName, isGen, slot),
          team: normTeam(slot.teamId, slot.teamName),
          score: pdfSafeText(scoreStr, '-'),
          points: `+${pts}`
        });
      });
    });

    drawSectionHeader(ctx, sec.label, `${secComps.length} Competition(s)`, 22);
    drawVectorTable(ctx, {
      columns: [
        { label: 'No', key: 'resNo', width: 10, align: 'center', bold: true },
        { label: 'Programme (Code)', key: 'programme', width: 42, bold: true },
        { label: 'Rank', key: 'rank', width: 11, align: 'center', bold: true },
        { label: 'Code', key: 'codeLetter', width: 12, align: 'center', bold: true, accentColor: BRAND_COLORS.crimson },
        { label: 'Chest', key: 'chestNo', width: 14, align: 'center' },
        { label: 'Student / Group Name', key: 'participant', width: 45, bold: true },
        { label: 'Team', key: 'team', width: 20, align: 'center', bold: true },
        { label: 'Score', key: 'score', width: 18, align: 'center' },
        { label: 'Pts', key: 'points', width: 12, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
      ],
      rows,
      repeatSectionTitle: sec.label
    });
  });

  // Final Summary: Team Standings + Category Champions + Signature Block
  drawSectionHeader(ctx, '5. Final Championship Standings & Category Champions Summary', 'Official Verification', 24);
  const teamRows = [
    { name: 'NAJMOVA', ...teamTotals.NAJMOVA },
    { name: 'HIKMORA', ...teamTotals.HIKMORA }
  ]
    .sort((a, b) => b.pts - a.pts)
    .map((t, idx) => ({
      rank: `#${idx + 1}`,
      team: t.name,
      p1: String(t.p1),
      p2: String(t.p2),
      p3: String(t.p3),
      total: `${t.pts} pts`
    }));

  drawVectorTable(ctx, {
    columns: [
      { label: 'Rank', key: 'rank', width: 18, align: 'center', bold: true },
      { label: 'Official Team', key: 'team', width: 64, bold: true },
      { label: '1st Places', key: 'p1', width: 24, align: 'center' },
      { label: '2nd Places', key: 'p2', width: 24, align: 'center' },
      { label: '3rd Places', key: 'p3', width: 24, align: 'center' },
      { label: 'Total Points', key: 'total', width: 30, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
    ],
    rows: teamRows,
    repeatSectionTitle: '5. Final Team Standings'
  });

  const champSummaryRows = ['Sub Junior', 'Junior', 'Senior'].map((cat) => {
    const ranked = Array.from(champMaps[cat].values()).sort(
      (a, b) => b.pts - a.pts || b.p1 - a.p1 || b.p2 - a.p2 || b.p3 - a.p3
    );
    const top = ranked[0];
    return {
      category: `${cat.toUpperCase()} CHAMPION`,
      name: top ? top.name : 'Pending',
      chestNo: top ? top.chestNo : '-',
      team: top ? top.team : '-',
      medals: top ? `${top.p1}G / ${top.p2}S / ${top.p3}B` : '-',
      points: top ? `${top.pts} pts` : '0 pts'
    };
  });

  drawVectorTable(ctx, {
    columns: [
      { label: 'Champion Title', key: 'category', width: 44, bold: true },
      { label: 'Student Name', key: 'name', width: 48, bold: true },
      { label: 'Chest No', key: 'chestNo', width: 20, align: 'center' },
      { label: 'Team', key: 'team', width: 24, align: 'center', bold: true },
      { label: '1st/2nd/3rd', key: 'medals', width: 26, align: 'center' },
      { label: 'Indiv. Pts', key: 'points', width: 22, align: 'right', bold: true, accentColor: BRAND_COLORS.crimson }
    ],
    rows: champSummaryRows,
    repeatSectionTitle: 'Official Category Champions'
  });

  // Official Signature Block
  if (ctx.y + 28 > (ctx.pageHeight || 297) - 22) {
    doc.addPage();
    ctx.y = 24;
  }
  const sigY = ctx.y + 12;
  const sigLabels = ['Festival Convener', 'Main Administrator', 'Chief Adjudicator'];
  const colW = (ctx.pageWidth - ctx.margin * 2) / 3;
  sigLabels.forEach((lbl, i) => {
    const sx = ctx.margin + i * colW + 6;
    const sw = colW - 12;
    doc.setDrawColor(...BRAND_COLORS.border);
    doc.setLineWidth(0.35);
    doc.line(sx, sigY, sx + sw, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...BRAND_COLORS.ink);
    doc.text(lbl, sx + sw / 2, sigY + 4.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND_COLORS.muted);
    doc.text('DALENZIA FEST 2K26', sx + sw / 2, sigY + 8, { align: 'center' });
  });
  ctx.y = sigY + 12;

  const result = finalizePdfDocument(doc, filename, { title, department, generatedAt });
  if (download) doc.save(filename);
  return result;
}
