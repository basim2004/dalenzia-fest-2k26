/**
 * DALENZIA FEST 2K26 - Official Participant ID Card Canvas Renderer
 * 
 * Master Approved Template: 1024 x 585 px (1.75:1 aspect ratio)
 * Strict Compliance:
 * - Only 5 Dynamic Fields:
 *    1. Participant Name
 *    2. Team
 *    3. Category
 *    4. Chest Number
 *    5. QR Code (uniquely generated verification URL)
 * - Approved Fonts: Montserrat & Open Sans
 * - Unalterable locked template background with all official branding
 */

import QRCode from 'qrcode';
import { ID_CARD_CONFIG } from '../config/idCardConfig';

const imageCache = new Map();

function loadImage(src) {
  if (imageCache.has(src)) {
    return Promise.resolve(imageCache.get(src));
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      console.warn(`Could not load image asset: ${src}`);
      resolve(null);
    };
    img.src = src;
  });
}

function hasMalayalam(text) {
  return /[\u0D00-\u0D7F]/.test(text);
}

/**
 * Render single ID card to an HTML5 Canvas
 * @param {HTMLCanvasElement} canvas 
 * @param {object} student 
 * @param {object} options 
 */
export async function renderStudentCardToCanvas(canvas, student, options = {}) {
  const scale = options.scale || 1; // 1 for 1024x585, 2 for 2048x1170
  const width = ID_CARD_CONFIG.dimensions.previewWidthPx * scale;
  const height = ID_CARD_CONFIG.dimensions.previewHeightPx * scale;

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. Draw Master Template Background Image
  const masterImg = await loadImage(ID_CARD_CONFIG.assets.masterTemplate);

  if (masterImg) {
    ctx.drawImage(masterImg, 0, 0, 1024, 585);
  } else {
    // Elegant fallback if image asset is loading
    ctx.fillStyle = '#A91F35';
    ctx.fillRect(0, 0, 1024, 430);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 430, 1024, 155);

    // QR box fallback
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(659, 70, 280, 294, 24);
    ctx.fill();
  }

  // 2. Generate and Draw QR Code (Dynamic Field 5)
  const verifyUrl = student.verificationUrl || 
    ID_CARD_CONFIG.qr.formatUrl(student.chestNo, student.id);

  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      errorCorrectionLevel: ID_CARD_CONFIG.qr.errorCorrectionLevel,
      margin: ID_CARD_CONFIG.qr.margin,
      width: 256,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });

    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      // Draw QR code centered in the white container
      const { left, top, width: qrW, height: qrH } = ID_CARD_CONFIG.qr.box;
      ctx.drawImage(qrImg, left, top, qrW, qrH);
    }
  } catch (err) {
    console.error('Failed to draw QR code on canvas:', err);
  }

  // 3. Draw Participant Name (Dynamic Field 1)
  const fullName = student.fullName || student.name || 'Participant Name';
  const isMal = hasMalayalam(fullName);
  const nameFontFamily = isMal 
    ? '"Noto Sans Malayalam", "Montserrat", sans-serif' 
    : '"Montserrat", "Open Sans", sans-serif';

  // Dynamic font sizing for long names
  let nameFontSize = ID_CARD_CONFIG.dynamicCoords.name.maxFontSize; // 38px
  const nameLen = fullName.length;
  if (nameLen > 28) nameFontSize = 24;
  else if (nameLen > 22) nameFontSize = 28;
  else if (nameLen > 16) nameFontSize = 32;

  ctx.save();
  ctx.fillStyle = ID_CARD_CONFIG.dynamicCoords.name.color; // #FFFFFF
  ctx.font = `800 ${nameFontSize}px ${nameFontFamily}`;
  ctx.textBaseline = 'alphabetic';

  // Text wrap if needed
  const maxNameWidth = 470;
  const metrics = ctx.measureText(fullName);
  if (metrics.width > maxNameWidth && fullName.includes(' ')) {
    const words = fullName.split(' ');
    let line1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
    let line2 = words.slice(Math.ceil(words.length / 2)).join(' ');
    ctx.font = `800 24px ${nameFontFamily}`;
    ctx.fillText(line1, ID_CARD_CONFIG.dynamicCoords.name.x, ID_CARD_CONFIG.dynamicCoords.name.y - 12);
    ctx.fillText(line2, ID_CARD_CONFIG.dynamicCoords.name.x, ID_CARD_CONFIG.dynamicCoords.name.y + 16);
  } else {
    ctx.fillText(fullName, ID_CARD_CONFIG.dynamicCoords.name.x, ID_CARD_CONFIG.dynamicCoords.name.y);
  }
  ctx.restore();

  // 4. Draw Team (Dynamic Field 2 - in gold pill)
  const rawTeam = (student.team || student.teamName || 'Dynamos').toUpperCase();
  const teamText = `TEAM: ${rawTeam}`;

  ctx.save();
  ctx.fillStyle = ID_CARD_CONFIG.dynamicCoords.team.color; // #1C1917
  ctx.font = `800 ${ID_CARD_CONFIG.dynamicCoords.team.fontSize}px ${ID_CARD_CONFIG.fonts.primary}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(teamText, ID_CARD_CONFIG.dynamicCoords.team.centerX, ID_CARD_CONFIG.dynamicCoords.team.y);
  ctx.restore();

  // 5. Draw Category (Dynamic Field 3 - in outlined pill)
  const rawCat = student.category || student.classCategory || 'Senior';
  const catText = `Category: ${rawCat}`;

  ctx.save();
  ctx.fillStyle = ID_CARD_CONFIG.dynamicCoords.category.color; // #FFFFFF
  ctx.font = `600 ${ID_CARD_CONFIG.dynamicCoords.category.fontSize}px ${ID_CARD_CONFIG.fonts.primary}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(catText, ID_CARD_CONFIG.dynamicCoords.category.centerX, ID_CARD_CONFIG.dynamicCoords.category.y);
  ctx.restore();

  // 6. Draw Chest Number (Dynamic Field 4 - in dark maroon pill)
  const chestText = String(student.chestNo || '').replace(/^C-/, '') || '000';

  ctx.save();
  ctx.fillStyle = ID_CARD_CONFIG.dynamicCoords.chestNo.color; // #FFFFFF
  ctx.font = `900 ${ID_CARD_CONFIG.dynamicCoords.chestNo.fontSize}px ${ID_CARD_CONFIG.fonts.primary}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chestText, ID_CARD_CONFIG.dynamicCoords.chestNo.centerX, ID_CARD_CONFIG.dynamicCoords.chestNo.y);
  ctx.restore();

  ctx.restore(); // Restore initial save
}
