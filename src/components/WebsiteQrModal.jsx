import React, { useState, useEffect } from 'react';
import { QrCode, Download, Printer, Copy, Check, X, ExternalLink, Globe } from 'lucide-react';
import QRCode from 'qrcode';

export const OFFICIAL_WEBSITE_URL = 'https://dalenziafest.in';

async function generateWebsiteQrDataUrl(size = 900) {
  return QRCode.toDataURL(OFFICIAL_WEBSITE_URL, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#1c1917',
      light: '#ffffff'
    }
  });
}

async function renderBrandedQrCardDataUrl() {
  const qrUrl = await generateWebsiteQrDataUrl(760);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top crimson banner
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 280);
  grad.addColorStop(0, '#A91F35');
  grad.addColorStop(1, '#731221');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, 265);

  // Gold accent strip
  ctx.fillStyle = '#E6A916';
  ctx.fillRect(0, 265, canvas.width, 12);

  // Header text
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E6A916';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('DALAILUSSUNNA DARS • AYIROOR', canvas.width / 2, 84);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 68px Georgia, serif';
  ctx.fillText('DALENZIA FEST 2K26', canvas.width / 2, 168);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('NUEVA ERA  •  OFFICIAL WEBSITE QR', canvas.width / 2, 224);

  // White QR container card
  const boxX = 165;
  const boxY = 335;
  const boxW = 750;
  const boxH = 750;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E6A916';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 36);
  ctx.fill();
  ctx.stroke();

  // Draw QR image
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = qrUrl;
  });
  ctx.drawImage(img, boxX + 45, boxY + 45, boxW - 90, boxH - 90);

  // Footer text
  ctx.fillStyle = '#A91F35';
  ctx.font = '900 40px Georgia, serif';
  ctx.fillText('SCAN TO OPEN OFFICIAL WEBSITE', canvas.width / 2, 1168);

  ctx.fillStyle = '#292524';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(OFFICIAL_WEBSITE_URL, canvas.width / 2, 1226);

  ctx.fillStyle = '#78716c';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('21, 22, 23 DECEMBER 2026 • LIVE RESULTS, SCHEDULES & PORTALS', canvas.width / 2, 1288);

  return canvas.toDataURL('image/png', 1.0);
}

function triggerDownload(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function WebsiteQrCard({ compact = false }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let mounted = true;
    generateWebsiteQrDataUrl(700)
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleDownloadCard = async () => {
    setDownloading(true);
    try {
      const cardUrl = await renderBrandedQrCardDataUrl();
      triggerDownload(cardUrl, 'DALENZIA_2K26_Website_QR_Card.png');
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadPlainQr = async () => {
    const plainUrl = qrDataUrl || (await generateWebsiteQrDataUrl(900));
    triggerDownload(plainUrl, 'DALENZIA_2K26_Website_QR_Only.png');
  };

  const handlePrint = async () => {
    const cardUrl = await renderBrandedQrCardDataUrl();
    const w = window.open('', '_blank', 'width=820,height=960');
    if (!w) return;
    w.document.write(`
      <html>
        <head><title>DALENZIA FEST 2K26 - Official Website QR</title></head>
        <body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff;">
          <img src="${cardUrl}" style="max-width:92vw;max-height:94vh;object-fit:contain;" onload="window.print()" />
        </body>
      </html>
    `);
    w.document.close();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_WEBSITE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Official Website URL:', OFFICIAL_WEBSITE_URL);
    }
  };

  return (
    <div className={`rounded-3xl bg-white border border-[#E6A916]/40 shadow-sm overflow-hidden ${compact ? '' : 'max-w-3xl'}`}>
      <div className="bg-gradient-to-r from-[#A91F35] to-[#7a1324] px-6 py-4 text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E6A916] text-[#A91F35] flex items-center justify-center shadow-xs">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#E6A916]">
              DALENZIA FEST 2K26 • OFFICIAL SCANNER
            </div>
            <h3 className="font-serif font-black text-base sm:text-lg leading-tight">
              Official Website QR Code
            </h3>
          </div>
        </div>
        <a
          href={OFFICIAL_WEBSITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-[#E6A916]" />
          <span>dalenziafest.in</span>
          <ExternalLink className="w-3 h-3 opacity-80" />
        </a>
      </div>

      <div className="p-6 bg-[#FAF7F0]/60 flex flex-col sm:flex-row items-center gap-6">
        <div className="shrink-0 bg-white p-4 rounded-2xl border-2 border-[#E6A916]/60 shadow-sm text-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="DALENZIA FEST 2K26 Official Website QR Code"
              className="w-44 h-44 sm:w-48 sm:h-48 object-contain"
            />
          ) : (
            <div className="w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center text-xs text-stone-400">
              Generating QR...
            </div>
          )}
          <div className="mt-2 text-[10px] font-mono font-bold text-[#A91F35]">
            {OFFICIAL_WEBSITE_URL}
          </div>
        </div>

        <div className="flex-1 space-y-3 text-center sm:text-left">
          <p className="text-xs sm:text-sm text-stone-700 font-medium leading-relaxed">
            Scan this official QR code with any mobile camera to open the live <strong>DALENZIA FEST 2K26</strong> website — including live results, schedules, posters, and all festival portals.
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadCard}
              disabled={downloading}
              className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8c182a] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5 text-[#E6A916]" />
              <span>{downloading ? 'Preparing...' : 'Download QR Card (PNG)'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPlainQr}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#A91F35]" />
              <span>QR Only</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-stone-600" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-xl bg-[#E6A916]/15 hover:bg-[#E6A916]/25 border border-[#E6A916]/40 text-[#A91F35] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WebsiteQrModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Website QR Modal"
          className="absolute -top-3 -right-3 z-10 w-9 h-9 rounded-full bg-white text-stone-700 hover:text-[#A91F35] shadow-lg border border-stone-200 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <WebsiteQrCard compact />
      </div>
    </div>
  );
}

export function WebsiteQrButton({ className = '', label = 'Website QR', variant = 'light' }) {
  const [open, setOpen] = useState(false);

  const variantClasses =
    variant === 'dark'
      ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
      : variant === 'gold'
      ? 'bg-[#E6A916] hover:bg-[#d69c10] text-[#A91F35] border border-[#E6A916]'
      : 'bg-[#FAF7F0] hover:bg-[#E6A916]/20 text-[#A91F35] border border-[#E6A916]/50';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Open & Download Official DALENZIA 2K26 Website QR Code"
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ${variantClasses} ${className}`}
      >
        <QrCode className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">{label}</span>
      </button>
      <WebsiteQrModal isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}

export default WebsiteQrModal;
