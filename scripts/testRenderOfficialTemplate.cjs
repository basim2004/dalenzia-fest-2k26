const sharp = require('sharp');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

async function testRender() {
  const refPath = path.join(__dirname, '../public/assets/brand/official_id_card_template_reference.jpg');
  const baseImg = await sharp(refPath).raw().toBuffer({ resolveWithObject: true });
  const { data, info } = baseImg;

  function setPixel(x, y, r, g, b) {
    if (x < 0 || x >= info.width || y < 0 || y >= info.height) return;
    const idx = (y * info.width + x) * info.channels;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
  }

  // 1. Clean QR Code box inside (x: 670 to 928, y: 80 to 354) -> pure white
  for (let y = 80; y <= 354; y++) {
    for (let x = 670; x <= 928; x++) {
      setPixel(x, y, 255, 255, 255);
    }
  }

  // 2. Clean name area (y: 212 to 264, x: 154 to 530) -> #A91F35
  for (let y = 212; y <= 264; y++) {
    for (let x = 154; x <= 530; x++) {
      setPixel(x, y, 169, 31, 53);
    }
  }

  // 3. Clean inside of gold team pill (y: 271 to 298, x: 165 to 325) -> #E5A91A gold
  for (let y = 271; y <= 298; y++) {
    for (let x = 165; x <= 325; x++) {
      setPixel(x, y, 229, 169, 26);
    }
  }

  // 4. Clean inside of category pill (y: 271 to 298, x: 340 to 495) -> #A91F35
  for (let y = 271; y <= 298; y++) {
    for (let x = 340; x <= 495; x++) {
      setPixel(x, y, 169, 31, 53);
    }
  }

  // 5. Clean inside of dark chest number pill (y: 317 to 356, x: 324 to 425) -> #5A040C
  for (let y = 317; y <= 356; y++) {
    for (let x = 324; x <= 425; x++) {
      setPixel(x, y, 90, 4, 12);
    }
  }

  // Save pristine master template
  const masterTemplatePath = path.join(__dirname, '../public/assets/brand/official_id_card_master_template.png');
  await sharp(data, { raw: info }).png().toFile(masterTemplatePath);
  console.log('Saved pristine official_id_card_master_template.png');

  // Generate test QR code for verification URL:
  const verifyUrl = 'https://dalenziafest.in/#verify?chest=226&id=STU-1002';
  const qrPngBuffer = await QRCode.toBuffer(verifyUrl, {
    errorCorrectionLevel: 'Q',
    margin: 2,
    width: 220,
    color: { dark: '#000000', light: '#FFFFFF' }
  });

  const svgOverlay = `
<svg width="1024" height="585" viewBox="0 0 1024 585" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      .name-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 38px; fill: #FFFFFF; }
      .team-text { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 14px; fill: #1C1917; text-anchor: middle; letter-spacing: 0.5px; }
      .cat-text { font-family: 'Montserrat', sans-serif; font-weight: 600; font-size: 13.5px; fill: #FFFFFF; text-anchor: middle; }
      .chest-num { font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 26px; fill: #FFFFFF; text-anchor: middle; }
    </style>
  </defs>

  <!-- 1. Participant Name -->
  <text x="156" y="255" class="name-text">Hafiz Hassan</text>

  <!-- 2. Team Name -->
  <text x="245" y="290" class="team-text">TEAM: DYNAMOS</text>

  <!-- 3. Category -->
  <text x="418" y="290" class="cat-text">Category: Senior</text>

  <!-- 4. Chest Number -->
  <text x="374" y="346" class="chest-num">226</text>
</svg>
`;

  const outputPath = path.join(__dirname, '../public/assets/test_rendered_official_card.png');
  await sharp(masterTemplatePath)
    .composite([
      { input: qrPngBuffer, left: 689, top: 104 },
      { input: Buffer.from(svgOverlay), left: 0, top: 0 }
    ])
    .png()
    .toFile(outputPath);

  console.log('Successfully generated:', outputPath);
}

testRender().catch(err => {
  console.error(err);
  process.exit(1);
});
