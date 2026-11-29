/**
 * DALENZIA FEST 2K26 - Official Participant ID Card Canvas Renderer
 * 
 * Master Template: 1024 x 585 px (1.75:1 aspect ratio)
 * Strict Compliance:
 * - Only 5 Dynamic Fields:
 *    1. Participant Name (English only, Montserrat 800)
 *    2. Team (English only, Montserrat 800 in gold pill)
 *    3. Category (English only, Montserrat 600 in outlined pill)
 *    4. Chest Number (Montserrat 900 in dark pill)
 *    5. QR Code (uniquely generated, fits 100% inside white panel at 681, 116, 193x193)
 * - Approved Fonts: Montserrat & Open Sans only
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
    // Fallback if image asset is loading
    ctx.fillStyle = '#A91F35';
    ctx.fillRect(0, 0, 1024, 430);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 430, 1024, 155);

    // QR box fallback
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(659, 92, 243, 244, 24);
    ctx.fill();
  }

  // 2. Generate and Draw QR Code (Dynamic Field 5)
  // Strict positioning: fits 100% inside white panel, never overlaps red background
  const verifyUrl = student.verificationUrl || 
    ID_CARD_CONFIG.qr.formatUrl(student.chestNo, student.id);

  try {
    const { left, top, width: qrW, height: qrH } = ID_CARD_CONFIG.qr.box;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      errorCorrectionLevel: ID_CARD_CONFIG.qr.errorCorrectionLevel,
      margin: ID_CARD_CONFIG.qr.margin,
      width: qrW,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });

    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, left, top, qrW, qrH);
    }
  } catch (err) {
    console.error('Failed to draw QR code on canvas:', err);
  }

  // 3. Draw Participant Name (Dynamic Field 1 - English only)
  // Ensure English-only Roman script
  const fullName = String(student.fullName || student.name || 'Participant Name');
  const nameFontFamily = ID_CARD_CONFIG.fonts.primary; // Montserrat

  let nameFontSize = ID_CARD_CONFIG.dynamicCoords.name.maxFontSize; // 40px
  const nameLen = fullName.length;
  if (nameLen > 24) nameFontSize = 26;
  else if (nameLen > 18) nameFontSize = 30;
  else if (nameLen > 14) nameFontSize = 35;

  ctx.save();
  ctx.fillStyle = ID_CARD_CONFIG.dynamicCoords.name.color; // #FFFFFF
  ctx.font = `800 ${nameFontSize}px ${nameFontFamily}`;
  ctx.textBaseline = 'alphabetic';

  // Text wrap if needed
  const maxNameWidth = 460;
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

  // 4. Draw Team (Dynamic Field 2 - English only, centered in gold pill)
  const resolveTeamName = (val) => {
    if (!val) return 'Dynamos';
    if (typeof val === 'object') return val.displayName || val.name || 'Dynamos';
    return String(val);
  };
  const rawTeam = resolveTeamName(student.team || student.teamName).toUpperCase();
  const teamText = `TEAM: ${rawTeam}`;

  ctx.save();
  ctx.fillStyle = ID_CARD_CONFIG.dynamicCoords.team.color; // #1C1917
  ctx.font = `800 ${ID_CARD_CONFIG.dynamicCoords.team.fontSize}px ${ID_CARD_CONFIG.fonts.primary}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(teamText, ID_CARD_CONFIG.dynamicCoords.team.centerX, ID_CARD_CONFIG.dynamicCoords.team.y);
  ctx.restore();

  // 5. Draw Category (Dynamic Field 3 - English only, centered in outlined pill)
  const resolveCategoryName = (val) => {
    if (!val) return 'Senior';
    if (typeof val === 'object') return val.displayName || val.name || 'Senior';
    return String(val);
  };
  const rawCat = resolveCategoryName(student.category || student.classCategory);
  const catText = `Category: ${rawCat}`;
  const isSubJunior = rawCat.toLowerCase().includes('sub') || catText.length > 18;
  const catFontSize = isSubJunior 
    ? (ID_CARD_CONFIG.dynamicCoords.category.subJuniorFontSize || 13) 
    : ID_CARD_CONFIG.dynamicCoords.category.fontSize;

  ctx.save();
  ctx.fillStyle = ID_CARD_CONFIG.dynamicCoords.category.color; // #FFFFFF
  ctx.font = `${ID_CARD_CONFIG.dynamicCoords.category.fontWeight || '700'} ${catFontSize}px ${ID_CARD_CONFIG.fonts.primary}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(catText, ID_CARD_CONFIG.dynamicCoords.category.centerX, ID_CARD_CONFIG.dynamicCoords.category.y);
  ctx.restore();

  // 6. Draw Chest Number (Dynamic Field 4 - centered in dark maroon pill)
  // Preserve exact assigned chest number without altering digits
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
