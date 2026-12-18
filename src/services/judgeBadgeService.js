/**
 * DALENZIA FEST 2K26 – OFFICIAL JUDGE BADGE QR SERVICE
 *
 * Strictly preserves the finalized, approved 1241×1985 px (300 DPI) Judge Badge
 * artwork pixel-for-pixel, replacing ONLY the QR code inside its exact rounded
 * white box (x=778, y=1178, 279×279 px) with the official common Judge Portal
 * Login URL: https://www.dalenziafest.in/#judge
 */

import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';

export const OFFICIAL_JUDGE_PORTAL_LOGIN_URL = 'https://www.dalenziafest.in/#judge';
export const JUDGE_BADGE_TEMPLATE_URL = '/assets/badges/dalenzia_2k26_judge_badge_template.png';
export const JUDGE_BADGE_OFFICIAL_PNG_URL = '/assets/badges/dalenzia_2k26_judge_badge_official.png';

export const JUDGE_BADGE_SPEC = {
  widthPx: 1241,
  heightPx: 1985,
  dpi: 300,
  // Exact physical print size at 300 DPI (mm)
  widthMm: Number(((1241 / 300) * 25.4).toFixed(2)),
  heightMm: Number(((1985 / 300) * 25.4).toFixed(2)),
  // Exact pixel coordinates of the QR code inside the approved badge
  qrBox: {
    clearX: 774,
    clearY: 1174,
    clearSize: 287,
    x: 778,
    y: 1178,
    size: 279
  }
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Renders the pixel-preserved 1241×1985 px official Judge Badge with a live,
 * scannable QR code pointing to the common Judge Portal Login URL.
 */
export async function renderOfficialJudgeBadgeDataUrl(loginUrl = OFFICIAL_JUDGE_PORTAL_LOGIN_URL) {
  const baseImg = await loadImage(JUDGE_BADGE_TEMPLATE_URL);
  const w = baseImg.naturalWidth || JUDGE_BADGE_SPEC.widthPx;
  const h = baseImg.naturalHeight || JUDGE_BADGE_SPEC.heightPx;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // 1. Draw the approved original Judge Badge untouched
  ctx.drawImage(baseImg, 0, 0, w, h);

  // 2. Clear only the old demo QR pixels inside the white rounded box
  const { clearX, clearY, clearSize, x, y, size } = JUDGE_BADGE_SPEC.qrBox;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(clearX, clearY, clearSize, clearSize);

  // 3. Generate razor-sharp QR code for the common Judge Portal Login URL
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, loginUrl, {
    width: size,
    margin: 0,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#FFFFFF'
    }
  });

  // 4. Composite ONLY the new QR code at the exact original position & size
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, x, y, size, size);

  return canvas.toDataURL('image/png', 1.0);
}

/**
 * Downloads the exact 1241×1985 px High-Res PNG Judge Badge.
 */
export async function downloadOfficialJudgeBadgePng(loginUrl = OFFICIAL_JUDGE_PORTAL_LOGIN_URL) {
  const dataUrl = await renderOfficialJudgeBadgeDataUrl(loginUrl);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'DALENZIA_2K26_Official_Judge_Badge.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return { success: true, filename: 'DALENZIA_2K26_Official_Judge_Badge.png', url: loginUrl };
}

/**
 * Downloads a print-ready 300 DPI PDF preserving exact badge dimensions.
 */
export async function downloadOfficialJudgeBadgePdf(loginUrl = OFFICIAL_JUDGE_PORTAL_LOGIN_URL) {
  const dataUrl = await renderOfficialJudgeBadgeDataUrl(loginUrl);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [JUDGE_BADGE_SPEC.widthMm, JUDGE_BADGE_SPEC.heightMm],
    compress: false
  });
  pdf.addImage(dataUrl, 'PNG', 0, 0, JUDGE_BADGE_SPEC.widthMm, JUDGE_BADGE_SPEC.heightMm, undefined, 'NONE');
  pdf.save('DALENZIA_2K26_Official_Judge_Badge.pdf');
  return { success: true, filename: 'DALENZIA_2K26_Official_Judge_Badge.pdf', url: loginUrl };
}
