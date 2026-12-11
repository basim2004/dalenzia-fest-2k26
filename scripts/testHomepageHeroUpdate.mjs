import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();

function sha256(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

const pairs = [
  ['asset/home page/nueva_era_poster.jpg', 'public/assets/home-hero/nueva_era_poster.jpg'],
  ['asset/home page/nueva_era_hero.html', 'public/assets/home-hero/nueva_era_hero.html'],
  ['asset/home page/nueva_era_hero.mp4', 'public/assets/home-hero/nueva_era_hero.mp4']
];

for (const [srcRel, dstRel] of pairs) {
  const srcAbs = path.join(root, srcRel);
  const dstAbs = path.join(root, dstRel);
  assert.ok(fs.existsSync(srcAbs), `Missing source asset: ${srcRel}`);
  assert.ok(fs.existsSync(dstAbs), `Missing public copy: ${dstRel}`);
  assert.equal(sha256(srcAbs), sha256(dstAbs), `Checksum mismatch for ${dstRel}`);
}

const heroSrc = fs.readFileSync(path.join(root, 'src/components/CinematicHero.jsx'), 'utf8');
assert.ok(heroSrc.includes('DALAILUSSUNNA DARS PRESENTS · 2K26 EDITION'));
assert.ok(heroSrc.includes('A New Era of Ideas, Learning and Creative Expression'));
assert.ok(heroSrc.includes('Three Days, One Era'));
assert.ok(heroSrc.includes('OfficialFestivalDateVenue'));
assert.ok(heroSrc.includes('href="#about"') && heroSrc.includes('Explore Festival'));
assert.ok(heroSrc.includes('onOpenTeaser') && heroSrc.includes('Watch Teaser'));
assert.ok(heroSrc.includes('/assets/home-hero/nueva_era_poster.jpg'));
assert.ok(heroSrc.includes('/assets/home-hero/nueva_era_hero.html'));
assert.ok(heroSrc.includes('aspect-[9/16]'));
assert.ok(!heroSrc.includes('grayscale') && !heroSrc.includes('hue-rotate'));

console.log('ALL HOMEPAGE HERO UPDATE CHECKS PASSED!');
