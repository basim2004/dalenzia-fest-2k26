/**
 * DALENZIA FEST 2K26 – OFFICIAL TEAM LEADER & ASSISTANT LEADER BADGE QR SERVICE
 *
 * Strictly preserves both finalized, approved 1241×1985 px (300 DPI) badges
 * pixel-for-pixel, replacing ONLY each badge's QR code inside its exact rounded
 * white box with the official common Team Leader Portal Login URL:
 *   https://www.dalenziafest.in/#teamleader
 */

import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';

export const OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL = 'https://www.dalenziafest.in/#teamleader';

export const TEAM_LEADER_BADGE_TEMPLATE_URL = '/assets/badges/dalenzia_2k26_team_leader_badge_template.png';
export const TEAM_LEADER_BADGE_OFFICIAL_PNG_URL = '/assets/badges/dalenzia_2k26_team_leader_badge_official.png';

export const ASSISTANT_LEADER_BADGE_TEMPLATE_URL = '/assets/badges/dalenzia_2k26_assistant_leader_badge_template.png';
export const ASSISTANT_LEADER_BADGE_OFFICIAL_PNG_URL = '/assets/badges/dalenzia_2k26_assistant_leader_badge_official.png';

export const TEAM_LEADER_BADGE_SPEC = {
  widthPx: 1241,
  heightPx: 1985,
  dpi: 300,
  widthMm: Number(((1241 / 300) * 25.4).toFixed(2)),
  heightMm: Number(((1985 / 300) * 25.4).toFixed(2)),
  qrBox: {
    clearX: 717,
    clearY: 921,
    clearW: 289,
    clearH: 289,
    x: 721,
    y: 925,
    size: 281
  }
};

export const ASSISTANT_LEADER_BADGE_SPEC = {
  widthPx: 1241,
  heightPx: 1985,
  dpi: 300,
  widthMm: Number(((1241 / 300) * 25.4).toFixed(2)),
  heightMm: Number(((1985 / 300) * 25.4).toFixed(2)),
  qrBox: {
    clearX: 127,
    clearY: 852,
    clearW: 289,
    clearH: 288,
    x: 131,
    y: 856,
    size: 280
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

async function renderBadgeDataUrl(templateUrl, spec, loginUrl) {
  const baseImg = await loadImage(templateUrl);
  const w = baseImg.naturalWidth || spec.widthPx;
  const h = baseImg.naturalHeight || spec.heightPx;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // 1. Draw the approved original badge untouched
  ctx.drawImage(baseImg, 0, 0, w, h);

  // 2. Clear only the old demo QR pixels inside the white rounded box
  const { clearX, clearY, clearW, clearH, x, y, size } = spec.qrBox;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(clearX, clearY, clearW, clearH);

  // 3. Generate razor-sharp QR code for the common Team Leader Portal Login URL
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

export async function renderOfficialTeamLeaderBadgeDataUrl(
  loginUrl = OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL
) {
  return renderBadgeDataUrl(TEAM_LEADER_BADGE_TEMPLATE_URL, TEAM_LEADER_BADGE_SPEC, loginUrl);
}

export async function renderOfficialAssistantLeaderBadgeDataUrl(
  loginUrl = OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL
) {
  return renderBadgeDataUrl(ASSISTANT_LEADER_BADGE_TEMPLATE_URL, ASSISTANT_LEADER_BADGE_SPEC, loginUrl);
}

export async function downloadOfficialTeamLeaderBadgePng(
  loginUrl = OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL
) {
  const dataUrl = await renderOfficialTeamLeaderBadgeDataUrl(loginUrl);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'DALENZIA_2K26_Official_Team_Leader_Badge.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return {
    success: true,
    filename: 'DALENZIA_2K26_Official_Team_Leader_Badge.png',
    url: loginUrl
  };
}

export async function downloadOfficialTeamLeaderBadgePdf(
  loginUrl = OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL
) {
  const dataUrl = await renderOfficialTeamLeaderBadgeDataUrl(loginUrl);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [TEAM_LEADER_BADGE_SPEC.widthMm, TEAM_LEADER_BADGE_SPEC.heightMm],
    compress: false
  });
  pdf.addImage(
    dataUrl,
    'PNG',
    0,
    0,
    TEAM_LEADER_BADGE_SPEC.widthMm,
    TEAM_LEADER_BADGE_SPEC.heightMm,
    undefined,
    'NONE'
  );
  pdf.save('DALENZIA_2K26_Official_Team_Leader_Badge.pdf');
  return {
    success: true,
    filename: 'DALENZIA_2K26_Official_Team_Leader_Badge.pdf',
    url: loginUrl
  };
}

export async function downloadOfficialAssistantLeaderBadgePng(
  loginUrl = OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL
) {
  const dataUrl = await renderOfficialAssistantLeaderBadgeDataUrl(loginUrl);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'DALENZIA_2K26_Official_Assistant_Leader_Badge.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return {
    success: true,
    filename: 'DALENZIA_2K26_Official_Assistant_Leader_Badge.png',
    url: loginUrl
  };
}

export async function downloadOfficialAssistantLeaderBadgePdf(
  loginUrl = OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL
) {
  const dataUrl = await renderOfficialAssistantLeaderBadgeDataUrl(loginUrl);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [ASSISTANT_LEADER_BADGE_SPEC.widthMm, ASSISTANT_LEADER_BADGE_SPEC.heightMm],
    compress: false
  });
  pdf.addImage(
    dataUrl,
    'PNG',
    0,
    0,
    ASSISTANT_LEADER_BADGE_SPEC.widthMm,
    ASSISTANT_LEADER_BADGE_SPEC.heightMm,
    undefined,
    'NONE'
  );
  pdf.save('DALENZIA_2K26_Official_Assistant_Leader_Badge.pdf');
  return {
    success: true,
    filename: 'DALENZIA_2K26_Official_Assistant_Leader_Badge.pdf',
    url: loginUrl
  };
}
