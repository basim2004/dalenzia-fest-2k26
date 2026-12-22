/**
 * DALENZIA FEST 2K26 – OFFICIAL 1080x1440 RESULT POSTER ENGINE
 *
 * Uses the 8 authentic Photoshop templates from asset/RESULT POSTER/ (r1–r8)
 * and the original Metropolis OTF font family to render exact 1080x1440 px
 * portrait PNG result posters from live published Firebase/store results.
 */

import JSZip from 'jszip';
import { normalizeOfficialTeamName, isGroupOrGeneralProgramme } from '../admin/data/scoringEngine.js';

import { festivalStore } from '../admin/data/festivalStore';

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1440;
export const TEMPLATE_ASSIGNMENT_STORAGE_KEY = 'dalenzia_2k26_result_poster_templates_v1';

export const RESULT_POSTER_TEMPLATES = [
  {
    id: 'r1',
    name: 'Template 01 — Crimson Emblem',
    shortName: 'Template 01',
    previewUrl: '/assets/result-posters/r1_preview.png',
    bgUrl: '/assets/result-posters/r1_bg.png',
    themeColor: '#A91F35',
    layout: 'inline',
    resultNumber: { x: 741, y: 238, fontSize: 170, weight: 600, color: '#FFFFFF', align: 'center', maxWidth: 190 },
    category: { x: 620, y: 826, fontSize: 32, weight: 600, color: '#FFFFFF', align: 'left', maxWidth: 390 },
    programmeName: { x: 620, y: 868, fontSize: 38, weight: 700, color: '#FFFFFF', align: 'left', maxWidth: 420 },
    entries: {
      numX: 162,
      nameX: 225,
      ys: [626, 716, 806],
      teamOffsetY: 26,
      maxWidth: 345,
      numSize: 34,
      nameSize: 36,
      teamSize: 21,
      numColor: '#FFFFFF',
      nameColor: '#FFFFFF',
      teamColor: '#F7F3E9'
    }
  },
  {
    id: 'r2',
    name: 'Template 02 — Ivory Play Arch',
    shortName: 'Template 02',
    previewUrl: '/assets/result-posters/r2_preview.png',
    bgUrl: '/assets/result-posters/r2_bg.png',
    themeColor: '#E6A916',
    layout: 'inline',
    resultNumber: { x: 732, y: 306, fontSize: 164, weight: 600, color: '#000000', align: 'center', maxWidth: 190 },
    category: { x: 135, y: 306, fontSize: 34, weight: 600, color: '#000000', align: 'left', maxWidth: 430 },
    programmeName: { x: 135, y: 348, fontSize: 42, weight: 700, color: '#000000', align: 'left', maxWidth: 455 },
    entries: {
      numX: 152,
      nameX: 212,
      ys: [484, 569, 655],
      teamOffsetY: 24,
      maxWidth: 345,
      numSize: 33,
      nameSize: 35,
      teamSize: 20,
      numColor: '#000000',
      nameColor: '#000000',
      teamColor: '#333333'
    }
  },
  {
    id: 'r3',
    name: 'Template 03 — Crimson Play Card',
    shortName: 'Template 03',
    previewUrl: '/assets/result-posters/r3_preview.png',
    bgUrl: '/assets/result-posters/r3_bg.png',
    themeColor: '#A91F35',
    layout: 'inline',
    resultNumber: { x: 790, y: 580, fontSize: 152, weight: 600, color: '#A91F35', align: 'center', maxWidth: 165 },
    category: { x: 202, y: 380, fontSize: 34, weight: 600, color: '#000000', align: 'left', maxWidth: 430 },
    programmeName: { x: 202, y: 422, fontSize: 42, weight: 700, color: '#000000', align: 'left', maxWidth: 455 },
    entries: {
      numX: 282,
      nameX: 342,
      ys: [524, 609, 695],
      teamOffsetY: 24,
      maxWidth: 340,
      numSize: 33,
      nameSize: 35,
      teamSize: 20,
      numColor: '#000000',
      nameColor: '#000000',
      teamColor: '#333333'
    }
  },
  {
    id: 'r4',
    name: 'Template 04 — Maroon Gold Frame',
    shortName: 'Template 04',
    previewUrl: '/assets/result-posters/r4_preview.png',
    bgUrl: '/assets/result-posters/r4_bg.png',
    themeColor: '#6D1121',
    layout: 'inline',
    resultNumber: { x: 900, y: 404, fontSize: 164, weight: 600, color: '#FFFFFF', align: 'center', maxWidth: 180 },
    category: { x: 135, y: 234, fontSize: 36, weight: 600, color: '#FFFFFF', align: 'left', maxWidth: 560 },
    programmeName: { x: 135, y: 279, fontSize: 44, weight: 700, color: '#FFFFFF', align: 'left', maxWidth: 600 },
    entries: {
      numX: 150,
      nameX: 230,
      ys: [490, 602, 714],
      teamOffsetY: 30,
      maxWidth: 500,
      numSize: 40,
      nameSize: 41,
      teamSize: 24,
      numColor: '#FFFFFF',
      nameColor: '#FFFFFF',
      teamColor: '#F7F3E9'
    }
  },
  {
    id: 'r5',
    name: 'Template 05 — Golden Chain Banner',
    shortName: 'Template 05',
    previewUrl: '/assets/result-posters/r5_preview.png',
    bgUrl: '/assets/result-posters/r5_bg.png',
    themeColor: '#E6A916',
    layout: 'stacked',
    resultNumber: { x: 738, y: 718, fontSize: 255, weight: 600, color: '#FFFFFF', align: 'center', maxWidth: 310 },
    category: { x: 672, y: 320, fontSize: 30, weight: 600, color: '#FFFFFF', align: 'center', maxWidth: 182 },
    programmeName: { x: 570, y: 392, fontSize: 46, weight: 600, color: '#000000', align: 'left', maxWidth: 460 },
    entries: {
      x: 181,
      ys: [302, 495, 719],
      nameOffsetY: 42,
      teamOffsetY: 112,
      maxWidth: 330,
      numSize: 36,
      nameSize: 36,
      teamSize: 22,
      numColor: '#000000',
      nameColor: '#A91F35',
      teamColor: '#000000'
    }
  },
  {
    id: 'r6',
    name: 'Template 06 — Play Keycap Studio',
    shortName: 'Template 06',
    previewUrl: '/assets/result-posters/r6_preview.png',
    bgUrl: '/assets/result-posters/r6_bg.png',
    themeColor: '#A91F35',
    layout: 'inline',
    resultNumber: { x: 810, y: 456, fontSize: 150, weight: 600, color: '#F7E9C4', align: 'center', maxWidth: 165 },
    category: { x: 215, y: 324, fontSize: 34, weight: 600, color: '#FFFFFF', align: 'left', maxWidth: 430 },
    programmeName: { x: 215, y: 366, fontSize: 42, weight: 700, color: '#FFFFFF', align: 'left', maxWidth: 455 },
    entries: {
      numX: 292,
      nameX: 353,
      ys: [463, 548, 634],
      teamOffsetY: 24,
      maxWidth: 340,
      numSize: 33,
      nameSize: 35,
      teamSize: 20,
      numColor: '#FFFFFF',
      nameColor: '#FFFFFF',
      teamColor: '#F7F3E9'
    }
  },
  {
    id: 'r7',
    name: 'Template 07 — Open Book Heritage',
    shortName: 'Template 07',
    previewUrl: '/assets/result-posters/r7_preview.png',
    bgUrl: '/assets/result-posters/r7_bg.png',
    themeColor: '#8E182B',
    layout: 'inline',
    resultNumber: { x: 420, y: 782, fontSize: 150, weight: 600, color: '#F7E9C4', align: 'center', maxWidth: 155 },
    category: { x: 133, y: 280, fontSize: 36, weight: 600, color: '#FFFFFF', align: 'left', maxWidth: 345 },
    programmeName: { x: 133, y: 325, fontSize: 42, weight: 700, color: '#FFFFFF', align: 'left', maxWidth: 360 },
    entries: {
      numX: 542,
      nameX: 609,
      ys: [276, 370, 464],
      teamOffsetY: 26,
      maxWidth: 410,
      numSize: 37,
      nameSize: 38,
      teamSize: 22,
      numColor: '#FFFFFF',
      nameColor: '#FFFFFF',
      teamColor: '#F7F3E9'
    }
  },
  {
    id: 'r8',
    name: 'Template 08 — Golden Dars Lamp',
    shortName: 'Template 08',
    previewUrl: '/assets/result-posters/r8_preview.png',
    bgUrl: '/assets/result-posters/r8_bg.png',
    themeColor: '#E6A916',
    layout: 'stacked',
    resultNumber: { x: 675, y: 630, fontSize: 170, weight: 600, color: '#FFFFFF', align: 'center', maxWidth: 220 },
    category: { x: 656, y: 745, fontSize: 26, weight: 600, color: '#FFFFFF', align: 'center', maxWidth: 142 },
    programmeName: { x: 577, y: 804, fontSize: 44, weight: 600, color: '#000000', align: 'left', maxWidth: 455 },
    entries: {
      x: 211,
      ys: [276, 469, 693],
      nameOffsetY: 42,
      teamOffsetY: 110,
      maxWidth: 325,
      numSize: 36,
      nameSize: 36,
      teamSize: 22,
      numColor: '#000000',
      nameColor: '#A91F35',
      teamColor: '#000000'
    }
  }
];

let fontsLoadPromise = null;
const imageCache = new Map();

export function loadMetropolisFonts() {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) {
    return Promise.resolve();
  }
  if (fontsLoadPromise) return fontsLoadPromise;

  const defs = [
    { weight: '300', file: 'Metropolis-Light.otf' },
    { weight: '400', file: 'Metropolis-Regular.otf' },
    { weight: '500', file: 'Metropolis-Medium.otf' },
    { weight: '600', file: 'Metropolis-SemiBold.otf' },
    { weight: '700', file: 'Metropolis-Bold.otf' },
    { weight: '800', file: 'Metropolis-ExtraBold.otf' },
    { family: 'Metropolis', weight: '900', file: 'Metropolis-Black.otf', format: 'opentype' },
    { family: 'Montserrat', weight: '400', file: 'Montserrat-Regular.ttf', format: 'truetype' },
    { family: 'Montserrat', weight: '600', file: 'Montserrat-SemiBold.ttf', format: 'truetype' },
    { family: 'Montserrat', weight: '700', file: 'Montserrat-Bold.ttf', format: 'truetype' },
    { family: 'Montserrat', weight: '800', file: 'Montserrat-ExtraBold.ttf', format: 'truetype' }
  ];

  fontsLoadPromise = Promise.all(
    defs.map(async (d) => {
      try {
        const ff = new FontFace(
          d.family || 'Metropolis',
          `url(/assets/result-posters/fonts/${d.file}) format("${d.format || 'opentype'}")`,
          { weight: d.weight, style: 'normal' }
        );
        const loaded = await ff.load();
        document.fonts.add(loaded);
      } catch {
        // Non-fatal fallback
      }
    })
  ).then(() => document.fonts.ready);

  return fontsLoadPromise;
}

function loadImageCached(url) {
  if (imageCache.has(url)) return imageCache.get(url);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

export function getSavedTemplateMap() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(TEMPLATE_ASSIGNMENT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveProgrammeTemplateChoice(programmeId, templateId) {
  if (typeof window === 'undefined' || !programmeId || !templateId) return {};
  const map = getSavedTemplateMap();
  map[String(programmeId)] = String(templateId);
  try {
    localStorage.setItem(TEMPLATE_ASSIGNMENT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
  return map;
}

export function resolveTemplateForProgramme(programmeId, fallbackIndex = 0, templateMap = null) {
  const map = templateMap || getSavedTemplateMap();
  const savedId = programmeId ? map[String(programmeId)] : null;
  const found = RESULT_POSTER_TEMPLATES.find((t) => t.id === savedId);
  if (found) return found;
  return RESULT_POSTER_TEMPLATES[Math.abs(Number(fallbackIndex) || 0) % RESULT_POSTER_TEMPLATES.length];
}

/**
 * Normalize a published result poster object into exact poster fields.
 * For Group Items, displays ONLY Group Leader Name + Official Team Name (NAJMOVA / HIKMORA).
 */
/**
 * Format official student name strictly for Result Posters:
 * 1. Prefer the live Student Registry name (matched by studentId / chestNo).
 * 2. If legacy "Name Initial (Name Place)" format is present (e.g. "Midlaj P (Midlaj Kadampuzha)"),
 *    use the clean "Name Place" ("Midlaj Kadampuzha") with zero initials and zero brackets.
 * 3. If brackets hold only a nickname/spelling (e.g. "Sahal (Sahl)"), drop the brackets -> "Sahal".
 * 4. Remove trailing 1-2 letter uppercase initials (e.g. "Anshid T", "Aflah AK") while preserving
 *    all real places and multi-letter names (e.g. "Irfan Edayyur", "Sinan Edakkara", "Abdul Haq").
 */
export function formatOfficialPosterStudentName(rawName, slot = null) {
  let name = String(rawName || '').trim();

  // Prefer live Student Registry name if studentId or chestNo matches
  try {
    const students = festivalStore.loadData?.()?.students || [];
    if (slot && Array.isArray(students) && students.length > 0) {
      const sid = String(slot.studentId || '').trim();
      const chest = String(slot.chestNo || '').trim().toUpperCase();
      const reg = students.find(
        (s) =>
          s &&
          ((sid && s.id === sid) ||
            (chest && String(s.chestNo || '').trim().toUpperCase() === chest))
      );
      if (reg?.name && String(reg.name).trim()) {
        name = String(reg.name).trim();
      }
    }
  } catch {
    // Fallback to rawName
  }

  if (!name) return 'Participant';

  // Handle "Name X (Name Place)" -> "Name Place", or "Name (Alias)" -> "Name"
  const bracketMatch = name.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (bracketMatch) {
    const outside = bracketMatch[1].trim();
    const inside = bracketMatch[2].trim();
    // If inside has 2+ words (Name + Place, e.g. "Midlaj Kadampuzha", "Aflah Tirur", "Midlaj Manoor"), use inside
    if (inside.split(/\s+/).length >= 2) {
      name = inside;
    } else {
      name = outside;
    }
  }

  // Strip trailing 1-2 uppercase letter initials (e.g. "Anshid T", "Aflah AK", "Midlaj P")
  name = name.replace(/\s+[A-Z]{1,2}\.?$/g, '').trim();

  return name || 'Participant';
}

export function buildPosterDataPayload(poster, competition = null, resultNumber = 1) {
  const isGroup = isGroupOrGeneralProgramme(competition || poster || {});
  const formattedNum = String(resultNumber || 1).padStart(2, '0');
  const categoryName = String(poster?.category || competition?.category || 'Students').trim();
  const programmeName = String(
    poster?.competitionTitle || competition?.competitionTitle || competition?.title || competition?.name || 'Programme'
  ).trim();

  const formatGroupPosterName = (slot, rawName, teamName) => {
    const rawStr = String(rawName || '').trim();
    const explicitGroup =
      String(slot?.groupLabel || '').trim() ||
      (rawStr.match(/\b(Group\s+[A-Z])\b/i)?.[1] || '') ||
      (slot?.entryIndex === 1 ? 'Group A' : slot?.entryIndex === 2 ? 'Group B' : '');

    // Normalize casing e.g. "Group A" / "Group B"
    const normalizedGroup = explicitGroup
      ? explicitGroup.replace(/^group\s+/i, 'Group ').replace(/\s+([a-z])$/i, (_, ch) => ` ${ch.toUpperCase()}`)
      : '';

    // Extract clean member / leader name if present inside "(...)" or after "—"
    let leaderPart = '';
    const paren = rawStr.match(/\(([^)]+)\)\s*$/);
    if (paren && paren[1]) {
      leaderPart = paren[1].trim();
    } else if (slot?.leaderName && !/^group\s+[a-z]$/i.test(String(slot.leaderName).trim())) {
      leaderPart = String(slot.leaderName).trim();
    } else if (rawStr && !/^(najmova|hikmora)(\s*[-—–]\s*group\s+[a-z])?$/i.test(rawStr)) {
      leaderPart = rawStr
        .replace(/^(najmova|hikmora)\s*[-—–:]?\s*/i, '')
        .replace(/\bgroup\s+[a-z]\b/i, '')
        .replace(/^[-—–:\s]+|[-—–:\s]+$/g, '')
        .trim();
    }

    // Clean any initials from individual names inside leaderPart (e.g. "Rayyan Razi & Aflah A. K." -> "Rayyan Razi & Aflah")
    if (leaderPart) {
      leaderPart = leaderPart
        .split(/\s*&\s*/)
        .map((part) => {
          const cleaned = part.trim().replace(/\s+([A-Z]\.?\s*){1,2}$/g, '').trim();
          return formatOfficialPosterStudentName(cleaned || part.trim(), null);
        })
        .filter(Boolean)
        .join(' & ');
    }

    if (normalizedGroup) {
      return leaderPart ? `${normalizedGroup} - ${leaderPart}` : normalizedGroup;
    }
    if (leaderPart) return leaderPart;
    return teamName && teamName !== '-' ? `${teamName} Group` : 'Group Entry';
  };

  const normalizePrizeSlot = (slot, rankNum) => {
    if (!slot) return null;
    const teamName = normalizeOfficialTeamName(slot.teamId, slot.teamName);
    const rawName = isGroup
      ? (slot.name || slot.leaderName || slot.groupLeaderName || teamName)
      : (slot.name || slot.studentName || 'Participant');
    const cleanName = isGroup
      ? formatGroupPosterName(slot, rawName, teamName)
      : formatOfficialPosterStudentName(rawName, slot);
    return {
      rank: String(rankNum).padStart(2, '0'),
      participantName: cleanName,
      teamName: teamName && teamName !== '-' ? teamName : ''
    };
  };

  const winners = [
    normalizePrizeSlot(poster?.firstPrize, 1),
    normalizePrizeSlot(poster?.secondPrize, 2),
    normalizePrizeSlot(poster?.thirdPrize, 3)
  ].filter(Boolean);

  return {
    resultNumber: formattedNum,
    categoryName,
    programmeName,
    programmeCode: poster?.competitionCode || competition?.competitionCode || competition?.code || '',
    isGroup,
    winners
  };
}

function drawFittedSingleLine(ctx, text, x, y, maxWidth, baseSize, weight, color, align = 'left', minSize = 18) {
  const clean = String(text || '').trim();
  if (!clean) return;
  let size = baseSize;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';

  while (size > minSize) {
    ctx.font = `${weight} ${size}px "Metropolis", "Inter", system-ui, sans-serif`;
    if (ctx.measureText(clean).width <= maxWidth) break;
    size -= 1;
  }
  ctx.font = `${weight} ${size}px "Metropolis", "Inter", system-ui, sans-serif`;
  ctx.fillText(clean, x, y, maxWidth);
}

function drawWrappedTwoLines(ctx, text, x, y, maxWidth, baseSize, weight, color, lineGap = 1.08) {
  const clean = String(text || '').trim();
  if (!clean) return;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  let size = baseSize;
  ctx.font = `${weight} ${size}px "Metropolis", "Inter", system-ui, sans-serif`;
  if (ctx.measureText(clean).width <= maxWidth) {
    ctx.fillText(clean, x, y, maxWidth);
    return;
  }

  // Split cleanly into 2 balanced lines for stacked templates (r5, r8)
  const words = clean.split(/\s+/);
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    const test = line1 ? `${line1} ${w}` : w;
    if (!line1 || ctx.measureText(test).width <= maxWidth) {
      line1 = test;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  if (!line2) {
    drawFittedSingleLine(ctx, clean, x, y, maxWidth, size, weight, color, 'left', 22);
    return;
  }

  while (size > 22) {
    ctx.font = `${weight} ${size}px "Metropolis", "Inter", system-ui, sans-serif`;
    if (ctx.measureText(line1).width <= maxWidth && ctx.measureText(line2).width <= maxWidth) break;
    size -= 1;
  }
  ctx.font = `${weight} ${size}px "Metropolis", "Inter", system-ui, sans-serif`;
  ctx.fillText(line1, x, y, maxWidth);
  ctx.fillText(line2, x, y + Math.round(size * lineGap), maxWidth);
}

/**
 * Render an exact 1080 x 1440 px result poster onto an HTML5 Canvas.
 */
export async function renderResultPosterCanvas({ templateId = 'r1', data }) {
  await loadMetropolisFonts();
  const tpl = RESULT_POSTER_TEMPLATES.find((t) => t.id === templateId) || RESULT_POSTER_TEMPLATES[0];
  const bgImg = await loadImageCached(tpl.bgUrl);

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Original 1080x1440 template background
  ctx.drawImage(bgImg, 0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  // 2. Result Number
  const rn = tpl.resultNumber;
  drawFittedSingleLine(
    ctx,
    data?.resultNumber || '01',
    rn.x,
    rn.y,
    rn.maxWidth,
    rn.fontSize,
    rn.weight,
    rn.color,
    rn.align,
    72
  );

  // 3. Category Name
  const cat = tpl.category;
  drawFittedSingleLine(
    ctx,
    data?.categoryName || 'Category',
    cat.x,
    cat.y,
    cat.maxWidth,
    cat.fontSize,
    cat.weight,
    cat.color,
    cat.align,
    18
  );

  // 4. Programme Name
  const prg = tpl.programmeName;
  drawFittedSingleLine(
    ctx,
    data?.programmeName || 'Programme Name',
    prg.x,
    prg.y,
    prg.maxWidth,
    prg.fontSize,
    prg.weight,
    prg.color,
    prg.align,
    22
  );

  // 5. Ranked Laureates (01, 02, 03)
  const winners = Array.isArray(data?.winners) ? data.winners.slice(0, 3) : [];
  const ent = tpl.entries;

  winners.forEach((w, idx) => {
    const baseY = ent.ys[idx];
    if (!baseY) return;

    if (tpl.layout === 'stacked') {
      // Stacked layout (r5 & r8): rank above, 1–2 line Crimson name, Team Name below
      drawFittedSingleLine(ctx, w.rank, ent.x, baseY, 80, ent.numSize, 700, ent.numColor, 'left', 24);
      drawWrappedTwoLines(
        ctx,
        w.participantName,
        ent.x,
        baseY + ent.nameOffsetY,
        ent.maxWidth,
        ent.nameSize,
        600,
        ent.nameColor,
        1.06
      );
      if (w.teamName) {
        drawFittedSingleLine(
          ctx,
          w.teamName,
          ent.x,
          baseY + ent.teamOffsetY,
          ent.maxWidth,
          ent.teamSize,
          400,
          ent.teamColor,
          'left',
          16
        );
      }
    } else {
      // Inline layout (r1, r2, r3, r4, r6, r7): rank on left, Participant Name + Team Name on right
      drawFittedSingleLine(ctx, w.rank, ent.numX, baseY, 64, ent.numSize, 600, ent.numColor, 'center', 24);
      drawFittedSingleLine(
        ctx,
        w.participantName,
        ent.nameX,
        baseY,
        ent.maxWidth,
        ent.nameSize,
        600,
        ent.nameColor,
        'left',
        20
      );
      if (w.teamName) {
        drawFittedSingleLine(
          ctx,
          w.teamName,
          ent.nameX,
          baseY + ent.teamOffsetY,
          ent.maxWidth,
          ent.teamSize,
          400,
          ent.teamColor,
          'left',
          15
        );
      }
    }
  });

  return canvas;
}

export async function renderResultPosterToDataUrl(params) {
  const canvas = await renderResultPosterCanvas(params);
  return canvas.toDataURL('image/png');
}

export async function renderResultPosterToBlob(params) {
  const canvas = await renderResultPosterCanvas(params);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export 1080x1440 PNG blob.'));
    }, 'image/png');
  });
}

export async function downloadResultPosterPng({ templateId, data, filename }) {
  const blob = await renderResultPosterToBlob({ templateId, data });
  const safeName =
    filename ||
    `DALENZIA_2K26_Result_${data?.resultNumber || '01'}_${String(data?.programmeCode || data?.programmeName || 'Poster').replace(/[^A-Za-z0-9_-]+/g, '_')}.png`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { filename: safeName, width: POSTER_WIDTH, height: POSTER_HEIGHT };
}

export async function printResultPosterPng({ templateId, data }) {
  const dataUrl = await renderResultPosterToDataUrl({ templateId, data });
  const win = window.open('', '_blank', 'width=820,height=1050');
  if (!win) throw new Error('Please allow pop-ups to print the result poster.');
  win.document.write(`<!doctype html>
<html>
<head>
  <title>DALENZIA 2K26 — Result ${data?.resultNumber || ''} ${data?.programmeName || ''}</title>
  <style>
    @page { size: portrait; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    img { width: 100%; max-width: 1080px; height: auto; display: block; }
  </style>
</head>
<body>
  <img src="${dataUrl}" alt="Result Poster" onload="window.print();" />
</body>
</html>`);
  win.document.close();
}

export async function downloadBatchResultPostersZip(items = [], onProgress = null) {
  const zip = new JSZip();
  const seenKeys = new Set();
  let count = 0;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const dedupeKey = String(item.programmeId || item.data?.programmeCode || i);
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const blob = await renderResultPosterToBlob({
      templateId: item.templateId,
      data: item.data
    });
    const file = `Result_${item.data.resultNumber}_${String(item.data.programmeCode || item.data.programmeName).replace(/[^A-Za-z0-9_-]+/g, '_')}.png`;
    zip.file(file, blob);
    count += 1;
    if (onProgress) onProgress(i + 1, items.length);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const filename = `DALENZIA_2K26_Official_Result_Posters_${count}_PNGs.zip`;
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { filename, count };
}
