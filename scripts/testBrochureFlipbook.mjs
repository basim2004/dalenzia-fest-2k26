import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';

const ROOT = process.cwd();
const PUBLIC_PDF = path.join(ROOT, 'public', 'assets', 'brochure', 'DALENZIA_2K26_NUEVA_ERA_Theme_Brochure.pdf');
const FLIPBOOK_FILE = path.join(ROOT, 'src', 'components', 'NuevaEraBrochureFlipbook.jsx');
const ABOUT_FILE = path.join(ROOT, 'src', 'components', 'AboutSection.jsx');

async function main() {
  // 1. Original brochure PDF integrity check
  assert.ok(fs.existsSync(PUBLIC_PDF), 'Brochure PDF must exist in public/assets/brochure/');
  const pdfBytes = fs.readFileSync(PUBLIC_PDF);
  const sha256 = crypto.createHash('sha256').update(pdfBytes).digest('hex').toUpperCase();
  assert.equal(
    sha256,
    '0509E7AE975411461606725F0B68B3B232D1B3849D22C2CFBC6413F9A220B96B',
    'Brochure PDF must be byte-for-byte identical to the original uploaded PDF'
  );

  const pdfDoc = await PDFDocument.load(pdfBytes);
  assert.equal(pdfDoc.getPageCount(), 20, 'Brochure PDF must preserve all 20 original pages');
  const p1 = pdfDoc.getPage(0).getSize();
  assert.ok(p1.width > 1700 && p1.height > 2400, 'Original high-res brochure page dimensions must be preserved');

  // 2. Placement inside AboutSection.jsx
  const aboutSrc = fs.readFileSync(ABOUT_FILE, 'utf8');
  const themeBannerIdx = aboutSrc.indexOf('NUEVA ERA · A New Era');
  const flipbookIdx = aboutSrc.indexOf('<NuevaEraBrochureFlipbook />');
  const visionIdx = aboutSrc.indexOf('OUR VISION');
  assert.ok(themeBannerIdx > 0, 'Official Theme banner must remain intact');
  assert.ok(flipbookIdx > 0, 'NuevaEraBrochureFlipbook must be rendered inside AboutSection');
  assert.ok(visionIdx > 0, 'Our Vision block must remain intact');
  assert.ok(
    themeBannerIdx < flipbookIdx && flipbookIdx < visionIdx,
    'Flipbook must sit strictly below the Official Theme banner and above Our Vision'
  );

  // 3. Flipbook component required UI copy, controls & lazy pdfjs-dist rendering
  const flipSrc = fs.readFileSync(FLIPBOOK_FILE, 'utf8');
  assert.ok(flipSrc.includes('THE OFFICIAL THEME BROCHURE'), 'Must display required eyebrow heading');
  assert.ok(flipSrc.includes('NUEVA ERA – '), 'Must display NUEVA ERA – A New Era heading');
  assert.ok(flipSrc.includes('Explore the vision, identity and creative concept behind NUEVA ERA.'), 'Must display supporting text');
  assert.ok(flipSrc.includes('OPEN BROCHURE'), 'Must display OPEN BROCHURE button');
  assert.ok(flipSrc.includes('Close Book'), 'Must provide Close Book control');
  assert.ok(flipSrc.includes('Fullscreen'), 'Must provide Fullscreen control');
  assert.ok(flipSrc.includes('pdfjs-dist'), 'Must render pages directly from the actual PDF using pdfjs-dist');
  assert.ok(flipSrc.includes('onPointerDown') && flipSrc.includes('onPointerUp'), 'Must support mouse drag / touch swipe');
  assert.ok(flipSrc.includes('rotateY(-180deg)') && flipSrc.includes('rotateY(180deg)'), 'Must support 3D page-turn animations');
  assert.ok(flipSrc.includes('/assets/brochure/DALENZIA_2K26_NUEVA_ERA_Theme_Brochure.pdf'), 'Must reference exact brochure PDF path');

  console.log('ALL BROCHURE FLIPBOOK CHECKS PASSED (20 pages, SHA-256 verified, placement & 3D controls verified)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
