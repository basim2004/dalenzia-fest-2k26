/**
 * DALENZIA FEST 2K26 – OFFICIAL CONVENOR BADGE QR SERVICE
 *
 * Strictly preserves the finalized, approved 1241×1985 px (300 DPI) Convenor
 * Badge artwork pixel-for-pixel, replacing ONLY the QR code inside its exact
 * golden-yellow rounded box (#F6A91E, x=310, y=1149, 280×280 px) with the
 * official Convener Portal Login URL: https://www.dalenziafest.in/#convener
 */

import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';

export const OFFICIAL_CONVENER_PORTAL_LOGIN_URL = 'https://www.dalenziafest.in/#convener';
export const CONVENOR_BADGE_TEMPLATE_URL = '/assets/badges/dalenzia_2k26_convenor_badge_template.png';
export const CONVENOR_BADGE_OFFICIAL_PNG_URL = '/assets/badges/dalenzia_2k26_convenor_badge_official.png';

export const CONVENOR_BADGE_SPEC = {
  widthPx: 1241,
  heightPx: 1985,
  dpi: 300,
  widthMm: Number(((1241 / 300) * 25.4).toFixed(2)),
  heightMm: Number(((1985 / 300) * 25.4).toFixed(2)),
  qrBox: {
    clearX: 306,
    clearY: 1145,
    clearW: 289,
    clearH: 288,
    x: 310,
    y: 1149,
    size: 280,
    bgHex: '#F6A91E',
    darkHex: '#040707'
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

export async function renderOfficialConvenorBadgeDataUrl(
  loginUrl = OFFICIAL_CONVENER_PORTAL_LOGIN_URL
) {
  const baseImg = await loadImage(CONVENOR_BADGE_TEMPLATE_URL);
  const w = baseImg.naturalWidth || CONVENOR_BADGE_SPEC.widthPx;
  const h = baseImg.naturalHeight || CONVENOR_BADGE_SPEC.heightPx;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // 1. Draw the approved original Convenor Badge untouched
  ctx.drawImage(baseImg, 0, 0, w, h);

  // 2. Clear only the old demo QR pixels inside the golden-yellow rounded box
  const { clearX, clearY, clearW, clearH, x, y, size, bgHex, darkHex } = CONVENOR_BADGE_SPEC.qrBox;
  ctx.fillStyle = bgHex;
  ctx.fillRect(clearX, clearY, clearW, clearH);

  // 3. Generate razor-sharp QR code for the official Convener Portal Login URL
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, loginUrl, {
    width: size,
    margin: 0,
    errorCorrectionLevel: 'M',
    color: {
      dark: darkHex,
      light: bgHex
    }
  });

  // 4. Composite ONLY the new QR code at the exact original position & size
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, x, y, size, size);

  return canvas.toDataURL('image/png', 1.0);
}

export async function downloadOfficialConvenorBadgePng(
  loginUrl = OFFICIAL_CONVENER_PORTAL_LOGIN_URL
) {
  const dataUrl = await renderOfficialConvenorBadgeDataUrl(loginUrl);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'DALENZIA_2K26_Official_Convenor_Badge.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return {
    success: true,
    filename: 'DALENZIA_2K26_Official_Convenor_Badge.png',
    url: loginUrl
  };
}

export async function downloadOfficialConvenorBadgePdf(
  loginUrl = OFFICIAL_CONVENER_PORTAL_LOGIN_URL
) {
  const dataUrl = await renderOfficialConvenorBadgeDataUrl(loginUrl);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [CONVENOR_BADGE_SPEC.widthMm, CONVENOR_BADGE_SPEC.heightMm],
    compress: false
  });
  pdf.addImage(
    dataUrl,
    'PNG',
    0,
    0,
    CONVENOR_BADGE_SPEC.widthMm,
    CONVENOR_BADGE_SPEC.heightMm,
    undefined,
    'NONE'
  );
  pdf.save('DALENZIA_2K26_Official_Convenor_Badge.pdf');
  return {
    success: true,
    filename: 'DALENZIA_2K26_Official_Convenor_Badge.pdf',
    url: loginUrl
  };
}
