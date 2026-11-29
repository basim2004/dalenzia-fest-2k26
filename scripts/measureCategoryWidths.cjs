const sharp = require('sharp');

async function measureText(text, fontSize, fontWeight) {
  const svg = `
  <svg width="400" height="60" xmlns="http://www.w3.org/2000/svg">
    <text x="200" y="30" font-family="'Montserrat', sans-serif" font-size="${fontSize}" font-weight="${fontWeight}" fill="#FFFFFF" text-anchor="middle" dominant-baseline="central">${text}</text>
  </svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
  let minX = 999, maxX = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * info.channels;
      if (data[idx] > 100) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  return maxX - minX;
}

async function run() {
  for (const text of ['Category: Senior', 'Category: Junior', 'Category: Sub Junior']) {
    for (const fs of [13, 13.5, 14, 14.5, 15, 16]) {
      const w = await measureText(text, fs, 700);
      const margin = ((163 - w) / 2).toFixed(1);
      console.log(`${text} @ ${fs}px: width = ${w}px (box = 163px, margin = ${margin}px)`);
    }
  }
}
run().catch(console.error);
