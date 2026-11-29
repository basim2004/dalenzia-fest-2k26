const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

async function buildMasterTemplate() {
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

  // 1. Clean QR Code box interior (x: 670 to 928, y: 80 to 354) -> pure white #FFFFFF
  for (let y = 80; y <= 354; y++) {
    for (let x = 670; x <= 928; x++) {
      setPixel(x, y, 255, 255, 255);
    }
  }

  // 2. Clean participant name area (x: 154 to 535, y: 212 to 264) -> #A91F35
  for (let y = 212; y <= 264; y++) {
    for (let x = 154; x <= 535; x++) {
      setPixel(x, y, 169, 31, 53);
    }
  }

  // 3. Clean inside of gold team pill (y: 271 to 298, x: 165 to 326) -> #E5A91A gold
  for (let y = 271; y <= 298; y++) {
    for (let x = 165; x <= 326; x++) {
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

  const outDirs = [
    path.join(__dirname, '../public/assets/brand'),
    path.join(__dirname, '../src/assets/brand')
  ];

  for (const d of outDirs) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
    const target = path.join(d, 'official_id_card_master_template.png');
    await sharp(data, { raw: info }).png().toFile(target);
    console.log('Saved master template to:', target);
  }
}

buildMasterTemplate().catch(err => {
  console.error(err);
  process.exit(1);
});
