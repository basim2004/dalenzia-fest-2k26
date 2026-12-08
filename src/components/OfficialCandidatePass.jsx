import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Printer, Download, CheckCircle, ShieldCheck, Share2 } from 'lucide-react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { ID_CARD_CONFIG } from '../config/idCardConfig';

/**
 * Determine Category Letter from student record
 * Senior -> 'S', Junior -> 'J', Sub Junior -> 'SJ'
 */
export function getCategoryLetter(category) {
  if (!category) return 'S';
  const c = typeof category === 'object' && category !== null
    ? String(category.displayName || category.name || '').trim().toLowerCase()
    : String(category).trim().toLowerCase();
  if (c.includes('sub')) return 'SJ';
  if (c.startsWith('sen')) return 'S';
  if (c.startsWith('jun')) return 'J';
  return c ? c.charAt(0).toUpperCase() : 'S';
}

function resolveText(val, fallback = '') {
  if (!val) return fallback;
  if (typeof val === 'object') {
    return val.displayName || val.name || val.title || fallback;
  }
  return String(val);
}

/**
 * Official Candidate Pass Component (Stage Entry Pass)
 * Exact locked design matching the approved Official Stage Entry Pass specification:
 * - Premium black background (#0F0D0C / obsidian)
 * - Gold & maroon gradient border
 * - DALENZIA FEST 2K26 • NUEVA ERA branding
 * - OFFICIAL STAGE ENTRY PASS heading
 * - Category Letter Badge (S / J / SJ)
 * - Chest Number
 * - Student Name & Institution
 * - Category & Assigned Squad information
 * - Dynamic QR Code & Verified Pass details
 * - Authorized Seal ("Fest Controller")
 */
export default function OfficialCandidatePass({
  student,
  showControls = true,
  className = '',
  onPrint = null,
  onDownload = null
}) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const cardRef = useRef(null);

  const cleanName = resolveText(student?.fullName || student?.name, 'Candidate Name');
  const cleanChest = String(student?.chestNo || 'C-000').replace(/^C-/, '');
  const displayChestNo = student?.chestNo ? (String(student.chestNo).startsWith('C-') ? String(student.chestNo) : `C-${student.chestNo}`) : 'C-000';
  const cleanId = String(student?.id || student?.studentId || 'STU-1001');
  const cleanCategory = resolveText(student?.classCategory || student?.category, 'Senior');
  const cleanSquad = resolveText(student?.teamName || student?.team, 'PHOENIX');
  const cleanInstitution = resolveText(student?.institution || ID_CARD_CONFIG.festival.institution, 'Dalailussunna Dars, Ayiroor');
  const categoryLetter = getCategoryLetter(cleanCategory);

  const verifyUrl = student?.verificationUrl || ID_CARD_CONFIG.qr.formatUrl(cleanChest, cleanId);

  // Generate QR code data URL
  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(verifyUrl, {
      errorCorrectionLevel: 'Q',
      margin: 1,
      width: 180,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    }).then(url => {
      if (isMounted) setQrDataUrl(url);
    }).catch(err => {
      console.error('Failed to generate pass QR code:', err);
    });

    return () => { isMounted = false; };
  }, [verifyUrl]);

  // High-Resolution Print Handler
  const handlePrint = () => {
    if (onPrint) {
      onPrint(student);
      return;
    }

    const printWin = window.open('', '_blank');
    if (!printWin) {
      window.print();
      return;
    }

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Official Stage Entry Pass - ${displayChestNo} - ${cleanName}</title>
          <style>
            @page { size: portrait; margin: 10mm; }
            body { margin: 0; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #fff; }
            .pass-card {
              width: 320px;
              background: #0d0f12;
              color: #fff;
              border-radius: 24px;
              padding: 24px;
              border: 2px solid #E6A916;
              box-shadow: 0 10px 30px rgba(0,0,0,0.4);
              position: relative;
              overflow: hidden;
            }
            .strip { position: absolute; top: 0; left: 0; right: 0; height: 6px; background: linear-gradient(90deg, #A91F35, #E6A916, #A91F35); }
            .badge-pill { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,0.1); font-size: 9px; font-weight: 900; color: #fde047; text-transform: uppercase; letter-spacing: 1px; }
            .heading { font-family: monospace; font-size: 11px; letter-spacing: 2px; color: #a8a29e; text-transform: uppercase; margin-top: 6px; }
            .avatar { width: 72px; height: 72px; border-radius: 18px; background: linear-gradient(135deg, #A91F35, #E6A916); padding: 3px; margin: 16px auto 0; }
            .avatar-inner { width: 100%; height: 100%; border-radius: 15px; background: #1c1917; display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 900; color: #fde047; }
            .chest-label { font-size: 10px; font-family: monospace; letter-spacing: 2px; color: #facc15; font-weight: 700; text-transform: uppercase; }
            .chest-num { font-size: 36px; font-weight: 900; font-family: monospace; line-height: 1; margin: 4px 0; }
            .name { font-size: 16px; font-weight: 800; color: #f5f5f4; margin-top: 4px; }
            .inst { font-size: 11px; color: #a8a29e; margin-top: 2px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.12); font-size: 10px; }
            .grid-box { background: rgba(255,255,255,0.06); padding: 8px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); text-align: left; }
            .grid-label { color: #a8a29e; display: block; font-size: 9px; }
            .grid-val { font-weight: 800; color: #fde047; font-size: 11px; margin-top: 2px; }
            .footer { display: flex; align-items: center; justify-content: space-between; margin-top: 16px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.12); }
            .qr-box { width: 48px; height: 48px; border-radius: 10px; background: #fff; padding: 3px; display: flex; align-items: center; justify-content: center; }
            .qr-box img { width: 100%; height: 100%; object-fit: contain; }
            .meta { font-size: 8px; color: #a8a29e; margin-left: 8px; text-align: left; }
            .meta-bold { font-weight: 800; color: #e7e5e4; }
            .meta-gold { font-family: monospace; color: #facc15; }
            .seal { text-align: right; font-size: 8px; color: #78716c; text-transform: uppercase; font-family: monospace; }
            .seal-sign { font-size: 9px; font-family: serif; font-style: italic; color: #fde68a; margin-top: 2px; }
          </style>
        </head>
        <body>
          <div class="pass-card">
            <div class="strip"></div>
            <div style="text-align:center;">
              <div class="badge-pill">DALENZIA FEST 2K26 • NUEVA ERA</div>
              <div class="heading">OFFICIAL STAGE ENTRY PASS</div>
            </div>
            <div style="text-align:center;">
              <div class="avatar"><div class="avatar-inner">${categoryLetter}</div></div>
              <div style="margin-top: 10px;">
                <div class="chest-label">CHEST NO</div>
                <div class="chest-num">${displayChestNo}</div>
                <div class="name">${cleanName}</div>
                <div class="inst">${cleanInstitution}</div>
              </div>
            </div>
            <div class="grid">
              <div class="grid-box">
                <span class="grid-label">Category:</span>
                <span class="grid-val">${cleanCategory}</span>
              </div>
              <div class="grid-box">
                <span class="grid-label">Assigned Squad:</span>
                <span class="grid-val" style="color:#f5f5f4;">${cleanSquad}</span>
              </div>
            </div>
            <div class="footer">
              <div style="display:flex;align-items:center;">
                <div class="qr-box"><img src="${qrDataUrl}" /></div>
                <div class="meta">
                  <div class="meta-bold">VERIFIED PASS</div>
                  <div class="meta-gold">ID: ${cleanId}</div>
                  <div>21, 22, 23 DEC 2026</div>
                </div>
              </div>
              <div class="seal">
                <div>Authorized Seal</div>
                <div class="seal-sign">Fest Controller</div>
              </div>
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  // High-Resolution PDF Download Handler
  const handleDownloadPdf = async () => {
    if (onDownload) {
      onDownload(student);
      return;
    }

    setIsDownloading(true);
    try {
      // 85 mm x 125 mm official ID pass badge format
      const passWidthMm = 85;
      const passHeightMm = 125;
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [passWidthMm, passHeightMm],
        compress: true
      });

      // Dark background
      doc.setFillColor(15, 13, 12);
      doc.rect(0, 0, passWidthMm, passHeightMm, 'F');

      // Top decorative gold/maroon gradient accent strip
      doc.setFillColor(169, 31, 53); // #A91F35
      doc.rect(0, 0, passWidthMm / 2, 2.5, 'F');
      doc.setFillColor(230, 169, 22); // #E6A916
      doc.rect(passWidthMm / 2, 0, passWidthMm / 2, 2.5, 'F');

      // Outer gold border
      doc.setDrawColor(230, 169, 22);
      doc.setLineWidth(0.6);
      doc.roundedRect(3, 4, passWidthMm - 6, passHeightMm - 8, 4, 4, 'S');

      // Header Branding
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(253, 224, 71); // amber-300
      doc.text('DALENZIA FEST 2K26 • NUEVA ERA', passWidthMm / 2, 10, { align: 'center' });

      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(168, 162, 158); // stone-400
      doc.text('OFFICIAL STAGE ENTRY PASS', passWidthMm / 2, 14.5, { align: 'center' });

      // Category Letter Badge Box
      const boxSize = 18;
      const boxX = (passWidthMm - boxSize) / 2;
      const boxY = 18;
      doc.setFillColor(28, 25, 23); // stone-900
      doc.setDrawColor(230, 169, 22);
      doc.setLineWidth(0.8);
      doc.roundedRect(boxX, boxY, boxSize, boxSize, 3, 3, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(253, 224, 71);
      doc.text(categoryLetter, passWidthMm / 2, boxY + 12.5, { align: 'center' });

      // Chest Number Section
      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(250, 204, 21); // amber-400
      doc.text('CHEST NO', passWidthMm / 2, 42, { align: 'center' });

      doc.setFont('courier', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(255, 255, 255);
      doc.text(displayChestNo, passWidthMm / 2, 50, { align: 'center' });

      // Student Name & Institution
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(245, 245, 244);
      doc.text(cleanName, passWidthMm / 2, 56.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(168, 162, 158);
      doc.text(cleanInstitution, passWidthMm / 2, 61, { align: 'center' });

      // Category & Assigned Squad Metadata Boxes
      const gridY = 66;
      const colWidth = (passWidthMm - 14) / 2;

      // Left Box: Category
      doc.setFillColor(25, 23, 22);
      doc.setDrawColor(68, 64, 60);
      doc.setLineWidth(0.3);
      doc.roundedRect(6, gridY, colWidth, 12, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(168, 162, 158);
      doc.text('Category:', 8, gridY + 4.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(253, 224, 71);
      doc.text(cleanCategory, 8, gridY + 9.5);

      // Right Box: Assigned Squad
      doc.setFillColor(25, 23, 22);
      doc.roundedRect(6 + colWidth + 2, gridY, colWidth, 12, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(168, 162, 158);
      doc.text('Assigned Squad:', 8 + colWidth + 2, gridY + 4.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(245, 245, 244);
      doc.text(cleanSquad, 8 + colWidth + 2, gridY + 9.5);

      // Divider
      doc.setDrawColor(68, 64, 60);
      doc.setLineWidth(0.3);
      doc.line(6, 83, passWidthMm - 6, 83);

      // QR Code Box & Verification Details
      if (qrDataUrl) {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(6, 86, 17, 17, 2, 2, 'F');
        doc.addImage(qrDataUrl, 'PNG', 6.5, 86.5, 16, 16);
      }

      // Verification Text Details
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(245, 245, 244);
      doc.text('VERIFIED PASS', 26, 91);

      doc.setFont('courier', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(250, 204, 21);
      doc.text(`ID: ${cleanId}`, 26, 95.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.setTextColor(168, 162, 158);
      doc.text('21, 22, 23 DECEMBER 2026', 26, 99.5);

      // Authorized Seal
      doc.setFont('courier', 'normal');
      doc.setFontSize(6);
      doc.setTextColor(120, 113, 108);
      doc.text('Authorized Seal', passWidthMm - 7, 93, { align: 'right' });

      doc.setFont('times', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(253, 230, 138);
      doc.text('Fest Controller', passWidthMm - 7, 98, { align: 'right' });

      // Bottom Gold Accent Footer
      doc.setFillColor(230, 169, 22);
      doc.rect(passWidthMm / 4, passHeightMm - 5.5, passWidthMm / 2, 0.6, 'F');

      const safeName = cleanName.replace(/[^a-zA-Z0-9_\-\u0D00-\u0D7F]/g, '_');
      doc.save(`${cleanChest}_${safeName}_OFFICIAL_ID_PASS.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Could not generate PDF pass: ' + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Official Candidate Pass Badge */}
      <div
        ref={cardRef}
        className="w-full max-w-sm mx-auto p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-stone-900 via-stone-950 to-black text-white relative shadow-2xl border-2 border-amber-500/40 overflow-hidden"
      >
        {/* Top Accent Gradient Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#A91F35] via-[#E6A916] to-[#A91F35]" />
        
        {/* Header Branding */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 text-[9px] font-black uppercase tracking-wider text-amber-300 border border-white/10 shadow-xs">
            <Sparkles className="w-3 h-3 text-[#E6A916]" />
            DALENZIA FEST 2K26 • NUEVA ERA
          </div>
          <h4 className="text-xs font-mono font-bold tracking-widest text-stone-400 uppercase">
            OFFICIAL STAGE ENTRY PASS
          </h4>
        </div>

        {/* Center Information & Category Badge */}
        <div className="mt-5 flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#A91F35] via-[#E6A916] to-[#A91F35] p-1 shadow-xl">
            <div className="w-full h-full rounded-[14px] bg-stone-900 flex items-center justify-center text-3xl font-black text-amber-300">
              {categoryLetter}
            </div>
          </div>

          <div className="mt-3">
            <span className="text-[10px] font-mono tracking-widest text-amber-400 uppercase font-black">
              CHEST NO
            </span>
            <div className="text-3xl font-black font-mono tracking-tight text-white">
              {displayChestNo}
            </div>
            <div className="text-base font-bold text-stone-100 mt-1">
              {cleanName}
            </div>
            <div className="text-[11px] font-medium text-stone-400">
              {cleanInstitution}
            </div>
          </div>
        </div>

        {/* Category & Squad Grid */}
        <div className="mt-5 pt-3.5 border-t border-white/10 grid grid-cols-2 gap-2 text-[10px]">
          <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
            <span className="text-stone-400 block text-[9px]">Category:</span>
            <span className="font-bold text-amber-300 text-xs">{cleanCategory}</span>
          </div>
          <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
            <span className="text-stone-400 block text-[9px]">Assigned Squad:</span>
            <span className="font-bold text-stone-200 text-xs">{cleanSquad}</span>
          </div>
        </div>

        {/* Dynamic QR Code & Authorized Seal */}
        <div className="mt-4 pt-3.5 border-t border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-12 h-12 rounded-xl bg-white p-1 shrink-0 flex items-center justify-center shadow-xs">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="QR Code" className="w-full h-full object-contain" />
              ) : (
                <div className="w-full h-full bg-stone-200 animate-pulse rounded" />
              )}
            </div>
            <div className="text-[8px] text-stone-400 text-left">
              <div className="font-black text-stone-100 flex items-center gap-1">
                <CheckCircle className="w-2.5 h-2.5 text-emerald-400" />
                VERIFIED PASS
              </div>
              <div className="font-mono text-amber-400 font-bold">ID: {cleanId}</div>
              <div className="text-[7.5px] text-stone-400">21, 22, 23 DECEMBER 2026</div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[8px] text-stone-500 uppercase font-mono">Authorized Seal</div>
            <div className="text-[10px] font-serif italic text-amber-200">Fest Controller</div>
          </div>
        </div>
      </div>

      {/* Action Controls */}
      {showControls && (
        <div className="flex items-center justify-center gap-2 max-w-sm mx-auto">
          <button
            onClick={handlePrint}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#851627] flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Pass
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={isDownloading}
            className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-900 text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {isDownloading ? 'Generating...' : 'Download Pass (PDF)'}
          </button>
        </div>
      )}
    </div>
  );
}
