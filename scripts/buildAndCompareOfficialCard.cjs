const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const jsQR = require('jsqr');

async function buildAndCompare() {
  const refPath = 'C:/Users/hp/.gemini/antigravity/brain/113c6a96-d94f-47cb-95b8-9cb4b6523d4d/.user_uploaded/media_1795940457615_90b87eef.jpg';
  const { data: refData, info } = await sharp(refPath).raw().toBuffer({ resolveWithObject: true });

  const data = Buffer.from(refData);

  function setPixel(x, y, r, g, b) {
    if (x < 0 || x >= info.width || y < 0 || y >= info.height) return;
    const idx = (y * info.width + x) * info.channels;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
  }

  // 1. Clean QR Code box INTERIOR ONLY:
  // White panel is x: 659 to 902, y: 92 to 336.
  // The black QR pixels are within x: 680 to 874, y: 115 to 309.
  // Clean interior to pure white [255, 255, 255] strictly inside the panel:
  for (let y = 100; y <= 326; y++) {
    for (let x = 668; x <= 892; x++) {
      setPixel(x, y, 255, 255, 255);
    }
  }

  // 2. Clean participant name area ONLY (y: 218 to 262, x: 154 to 530)
  // Background is solid maroon #A91F35 [169, 31, 54]
  for (let y = 217; y <= 263; y++) {
    for (let x = 154; x <= 530; x++) {
      setPixel(x, y, 169, 31, 54);
    }
  }

  // 3. Clean inside of gold team pill (y: 271 to 299, x: 165 to 325)
  // Gold color is #E5A91A [229, 169, 26]
  for (let y = 271; y <= 299; y++) {
    for (let x = 165; x <= 325; x++) {
      setPixel(x, y, 229, 169, 26);
    }
  }

  // 4. Clean inside of category pill (y: 271 to 299, x: 340 to 495)
  // Maroon color #A91F35 [169, 31, 54]
  for (let y = 271; y <= 299; y++) {
    for (let x = 340; x <= 495; x++) {
      setPixel(x, y, 169, 31, 54);
    }
  }

  // 5. Clean inside of dark chest number pill (y: 317 to 354, x: 325 to 425)
  // Dark maroon #5A040C [90, 4, 12]
  for (let y = 317; y <= 354; y++) {
    for (let x = 325; x <= 425; x++) {
      setPixel(x, y, 90, 4, 12);
    }
  }

  // Save the master template
  const masterPath = path.join(__dirname, '../public/assets/brand/official_id_card_master_template.png');
  await sharp(data, { raw: info }).png().toFile(masterPath);
  console.log('Saved master template to:', masterPath);

  // Now, render the test card for Hafiz Hassan (Chest No: 226, Team: DYNAMOS, Category: Senior)
  // Adjusted sizes:
  // 1. QR code: 206 x 206 px, placed at x: 677, y: 111 (centered in white panel 659..902, 92..336)
  // 2. Chest Number: font-size 38px, font-weight 900 (prominent and centered in dark pill)
  // 3. Team: font-size 16.5px, Category: font-size 16px
  const verifyUrl = 'https://dalenziafest.in/#verify?chest=226&id=STU-1002';
  const qrPng = await QRCode.toBuffer(verifyUrl, {
    errorCorrectionLevel: 'Q',
    margin: 3,
    width: 206
  });

  const svgOverlay = `
<svg width="1024" height="585" viewBox="0 0 1024 585" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&amp;family=Open+Sans:wght@600;700&amp;display=swap');
      .name-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 40px; fill: #FFFFFF; }
      .team-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 16.5px; fill: #1C1917; text-anchor: middle; dominant-baseline: central; letter-spacing: 0.3px; }
      .cat-text { font-family: 'Montserrat', sans-serif; font-weight: 700; font-size: 14px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
      .chest-num { font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 38px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
    </style>
  </defs>

  <!-- 1. Participant Name -->
  <text x="159" y="255" class="name-text">Hafiz Hassan</text>

  <!-- 2. Team Name (Centered in gold pill x: 158..331) -->
  <text x="245" y="285" class="team-text">TEAM: DYNAMOS</text>

  <!-- 3. Category (Centered in outlined pill x: 337..500) -->
  <text x="418.5" y="285" class="cat-text">Category: Senior</text>

  <!-- 4. Chest Number (Centered in dark pill x: 323..433, y: 312..357) -->
  <text x="378" y="334.5" class="chest-num">226</text>
</svg>
`;

  const renderedCardPath = path.join(__dirname, '../public/assets/official_approved_id_card_sample.png');
  await sharp(masterPath)
    .composite([
      { input: qrPng, left: 677, top: 111 },
      { input: Buffer.from(svgOverlay), left: 0, top: 0 }
    ])
    .png()
    .toFile(renderedCardPath);

  console.log('Rendered test card to:', renderedCardPath);

  // Copy to brain artifact directory for display
  const artifactDir = 'C:/Users/hp/.gemini/antigravity/brain/113c6a96-d94f-47cb-95b8-9cb4b6523d4d';
  fs.copyFileSync(renderedCardPath, path.join(artifactDir, 'official_approved_id_card_sample.png'));

  // Test QR decoding directly from the rendered card image
  const { data: testData, info: testInfo } = await sharp(renderedCardPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const decoded = jsQR(testData, testInfo.width, testInfo.height);
  console.log('Decoded QR from full rendered card:', decoded ? decoded.data : 'FAILED');

  // Create Side-by-Side comparison image (Original vs Rendered)
  const sideBySideSvg = `
<svg width="2068" height="660" viewBox="0 0 2068 660" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="2068" height="660" fill="#1C1917" />
  
  <text x="522" y="36" fill="#E5A91A" font-family="'Montserrat', sans-serif" font-weight="800" font-size="18" text-anchor="middle">ORIGINAL SUPPLIED REFERENCE</text>
  <image href="data:image/jpeg;base64,${fs.readFileSync(refPath).toString('base64')}" x="10" y="55" width="1024" height="585" />
  
  <text x="1566" y="36" fill="#4ADE80" font-family="'Montserrat', sans-serif" font-weight="800" font-size="18" text-anchor="middle">CORRECTED RENDERED OFFICIAL CARD (HAFIZ HASSAN, CHEST 226)</text>
  <image href="data:image/png;base64,${fs.readFileSync(renderedCardPath).toString('base64')}" x="1044" y="55" width="1024" height="585" />
</svg>
`;

  const comparisonPath = path.join(artifactDir, 'side_by_side_comparison.png');
  await sharp(Buffer.from(sideBySideSvg)).png().toFile(comparisonPath);
  console.log('Saved side-by-side comparison to:', comparisonPath);
}

buildAndCompare().catch(err => {
  console.error(err);
  process.exit(1);
});
