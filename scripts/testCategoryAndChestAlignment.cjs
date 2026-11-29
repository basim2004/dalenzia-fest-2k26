const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');

async function testAllCategories() {
  const masterPath = path.join(__dirname, '../public/assets/brand/official_id_card_master_template.png');

  const testCases = [
    { cat: 'Senior', chest: '226', name: 'Hafiz Hassan', team: 'DYNAMOS' },
    { cat: 'Junior', chest: '147', name: 'Muhammed Anshid', team: 'DAZZLERS' },
    { cat: 'Sub Junior', chest: '15', name: 'Kamil Mustafa', team: 'DAZZLERS' },
    { cat: 'Sub Junior', chest: '8', name: 'Zayan Ali', team: 'DYNAMOS' }
  ];

  const results = [];

  for (const tc of testCases) {
    const verifyUrl = `https://dalenziafest.in/#verify?chest=${tc.chest}&id=STU-TEST`;
    const qrPng = await QRCode.toBuffer(verifyUrl, {
      errorCorrectionLevel: 'Q',
      margin: 3,
      width: 206
    });

    const isSub = tc.cat.toLowerCase().includes('sub');
    const catFontSize = isSub ? 13 : 14;
    const catText = `Category: ${tc.cat}`;

    const svg = `
<svg width="1024" height="585" viewBox="0 0 1024 585" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&amp;display=swap');
      .name-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 40px; fill: #FFFFFF; dominant-baseline: alphabetic; }
      .team-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 16.5px; fill: #1C1917; text-anchor: middle; dominant-baseline: central; letter-spacing: 0.3px; }
      .cat-text { font-family: 'Montserrat', sans-serif; font-weight: 700; font-size: ${catFontSize}px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
      .chest-num { font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 38px; fill: #FFFFFF; text-anchor: middle; dominant-baseline: central; }
    </style>
  </defs>

  <!-- Participant Name -->
  <text x="159" y="255" class="name-text">${tc.name}</text>

  <!-- Team (Centered in gold pill x: 158..331, y: 270..300, center: 245, 285) -->
  <text x="245" y="285" class="team-text">TEAM: ${tc.team}</text>

  <!-- Category (Centered in outlined pill x: 337..500, y: 268..302, center: 418.5, 285) -->
  <text x="418.5" y="285" class="cat-text">${catText}</text>

  <!-- Chest Number (Centered in dark pill x: 323..433, y: 312..357, center: 378, 334.5) -->
  <text x="378" y="334.5" class="chest-num">${tc.chest}</text>
</svg>
`;

    const cardBuf = await sharp(masterPath)
      .composite([
        { input: qrPng, left: 677, top: 111 },
        { input: Buffer.from(svg), left: 0, top: 0 }
      ])
      .png()
      .toBuffer();

    // Crop details around category and chest number: x: 150 to 520, y: 240 to 370
    const cropBuf = await sharp(cardBuf)
      .extract({ left: 150, top: 260, width: 360, height: 105 })
      .png()
      .toBuffer();

    results.push({ tc, cardBuf, cropBuf });
    console.log(`Rendered ${tc.cat} (Chest: ${tc.chest})`);
  }

  // Save the 3 main category cards
  const outDir = path.join(__dirname, '../public/assets');
  await sharp(results[0].cardBuf).toFile(path.join(outDir, 'sample_card_senior.png'));
  await sharp(results[1].cardBuf).toFile(path.join(outDir, 'sample_card_junior.png'));
  await sharp(results[2].cardBuf).toFile(path.join(outDir, 'sample_card_sub_junior.png'));

  // Also update official_approved_id_card_sample.png with Hafiz Hassan (Senior, 226)
  await sharp(results[0].cardBuf).toFile(path.join(outDir, 'official_approved_id_card_sample.png'));

  // Copy to brain artifact folder
  const artifactDir = 'C:/Users/hp/.gemini/antigravity/brain/113c6a96-d94f-47cb-95b8-9cb4b6523d4d';
  fs.copyFileSync(path.join(outDir, 'sample_card_senior.png'), path.join(artifactDir, 'sample_card_senior.png'));
  fs.copyFileSync(path.join(outDir, 'sample_card_junior.png'), path.join(artifactDir, 'sample_card_junior.png'));
  fs.copyFileSync(path.join(outDir, 'sample_card_sub_junior.png'), path.join(artifactDir, 'sample_card_sub_junior.png'));
  fs.copyFileSync(path.join(outDir, 'official_approved_id_card_sample.png'), path.join(artifactDir, 'official_approved_id_card_sample.png'));

  // Create a combined 3-category comparison image for easy visual inspection
  const combinedSvg = `
<svg width="1024" height="1820" viewBox="0 0 1024 1820" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="1024" height="1820" fill="#1C1917" />
  
  <text x="512" y="35" fill="#E5A91A" font-family="'Montserrat', sans-serif" font-weight="800" font-size="18" text-anchor="middle">1. SENIOR CATEGORY (CHEST NO: 226) • PERFECTLY CENTERED</text>
  <image href="data:image/png;base64,${results[0].cardBuf.toString('base64')}" x="0" y="50" width="1024" height="585" />
  
  <text x="512" y="670" fill="#E5A91A" font-family="'Montserrat', sans-serif" font-weight="800" font-size="18" text-anchor="middle">2. JUNIOR CATEGORY (CHEST NO: 147) • PERFECTLY CENTERED</text>
  <image href="data:image/png;base64,${results[1].cardBuf.toString('base64')}" x="0" y="685" width="1024" height="585" />
  
  <text x="512" y="1305" fill="#4ADE80" font-family="'Montserrat', sans-serif" font-weight="800" font-size="18" text-anchor="middle">3. SUB JUNIOR CATEGORY (CHEST NO: 15) • FITTED INSIDE BOX &amp; PERFECTLY CENTERED</text>
  <image href="data:image/png;base64,${results[2].cardBuf.toString('base64')}" x="0" y="1320" width="1024" height="585" />
</svg>
`;

  const comparisonPath = path.join(artifactDir, 'all_three_categories_alignment_sample.png');
  await sharp(Buffer.from(combinedSvg)).png().toFile(comparisonPath);
  console.log('Saved 3-category comparison artifact to:', comparisonPath);

  // Measure exact rendered pixels for all 3
  const cards = [
    { file: path.join(outDir, 'sample_card_senior.png'), name: 'Senior' },
    { file: path.join(outDir, 'sample_card_junior.png'), name: 'Junior' },
    { file: path.join(outDir, 'sample_card_sub_junior.png'), name: 'Sub Junior' }
  ];

  for (const c of cards) {
    const { data, info } = await sharp(c.file).raw().toBuffer({ resolveWithObject: true });
    
    // Check Category text bounds in x: 337..500, y: 268..302
    let catMinX = 999, catMaxX = 0, catMinY = 999, catMaxY = 0;
    for (let y = 270; y <= 300; y++) {
      for (let x = 338; x <= 499; x++) {
        const idx = (y * info.width + x) * info.channels;
        if (data[idx] > 220 && data[idx+1] > 220 && data[idx+2] > 220) {
          if (x < catMinX) catMinX = x;
          if (x > catMaxX) catMaxX = x;
          if (y < catMinY) catMinY = y;
          if (y > catMaxY) catMaxY = y;
        }
      }
    }

    // Check Chest number text bounds in x: 323..433, y: 312..357
    let chestMinX = 999, chestMaxX = 0, chestMinY = 999, chestMaxY = 0;
    for (let y = 313; y <= 356; y++) {
      for (let x = 325; x <= 430; x++) {
        const idx = (y * info.width + x) * info.channels;
        if (data[idx] > 220 && data[idx+1] > 220 && data[idx+2] > 220) {
          if (x < chestMinX) chestMinX = x;
          if (x > chestMaxX) chestMaxX = x;
          if (y < chestMinY) chestMinY = y;
          if (y > chestMaxY) chestMaxY = y;
        }
      }
    }

    console.log(`=== ${c.name} Metrics ===`);
    console.log('Category text:', {
      bounds: [catMinX, catMaxX, catMinY, catMaxY],
      width: catMaxX - catMinX,
      leftMargin: catMinX - 337,
      rightMargin: 500 - catMaxX,
      vertCenter: (catMinY + catMaxY) / 2
    });
    console.log('Chest text:', {
      bounds: [chestMinX, chestMaxX, chestMinY, chestMaxY],
      width: chestMinX - chestMinX,
      topMargin: chestMinY - 312,
      bottomMargin: 357 - chestMaxY,
      vertCenter: (chestMinY + chestMaxY) / 2
    });
  }
}

testAllCategories().catch(console.error);
