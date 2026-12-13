import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();

function sha256(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

console.log('1. Checking unmodified source assets in asset/home page/ and production copies...');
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

console.log('2. Verifying Hero content, unaltered NUEVA ERA artwork integration & actions...');
const heroSrc = fs.readFileSync(path.join(root, 'src/components/CinematicHero.jsx'), 'utf8');
assert.ok(heroSrc.includes('DALAILUSSUNNA DARS PRESENTS · 2K26 EDITION'));
assert.ok(heroSrc.includes('A New Era of Ideas, Learning and Creative Expression'));
assert.ok(heroSrc.includes('Three Days, One Era'));
assert.ok(heroSrc.includes('2026 DECEMBER 21, 22, 23'));
assert.ok(heroSrc.includes('Venue : Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor.'));
assert.ok(heroSrc.includes('href="#about"') && heroSrc.includes('Explore Festival'));
assert.ok(heroSrc.includes('onOpenTeaser') && heroSrc.includes('Watch Teaser'));
assert.ok(heroSrc.includes('/assets/home-hero/nueva_era_poster.jpg'));
assert.ok(heroSrc.includes('/assets/home-hero/nueva_era_hero.html'));
assert.ok(heroSrc.includes('aspect-square'));
assert.ok(heroSrc.includes('radial-gradient(closest-side'), 'Hero artwork must fade cleanly to transparent inside closest-side');
assert.ok(!heroSrc.includes('grayscale') && !heroSrc.includes('hue-rotate'));

console.log('3. Verifying unified NUEVA ERA palette & preserved sections across entire homepage...');
const navbarSrc = fs.readFileSync(path.join(root, 'src/components/Navbar.jsx'), 'utf8');
const aboutSrc = fs.readFileSync(path.join(root, 'src/components/AboutSection.jsx'), 'utf8');
const statsSrc = fs.readFileSync(path.join(root, 'src/components/FestivalNumbers.jsx'), 'utf8');
const instaSrc = fs.readFileSync(path.join(root, 'src/components/InstagramShowcaseSection.jsx'), 'utf8');
const waSrc = fs.readFileSync(path.join(root, 'src/components/WhatsAppCommunitySection.jsx'), 'utf8');
const footerSrc = fs.readFileSync(path.join(root, 'src/components/FooterCinematic.jsx'), 'utf8');

assert.ok(!heroSrc.includes('Guests of Honour') && !heroSrc.includes('Academic Sessions'), 'Hero statistics strip must be removed');
assert.ok(navbarSrc.includes('official_dalenzia_fest_gold.png'), 'Home navbar should display gold logo');
assert.ok(aboutSrc.includes('About the') && aboutSrc.includes('Knowledge & Integrity') && !aboutSrc.includes('FESTIVAL HIGHLIGHTS'), 'Festival Highlights card must be removed while keeping About and Vision');
assert.ok(statsSrc.includes('TOTAL PARTICIPANTS') && statsSrc.includes('TOTAL PROGRAMMES') && statsSrc.includes('TOTAL TEAMS') && statsSrc.includes('FESTIVAL DAYS'));
assert.ok(statsSrc.includes('#8E182B'), 'Festival Dimensions uses continuous NUEVA ERA crimson palette');
assert.ok(!instaSrc.includes('bg-gradient-to-b from-stone-950'), 'Generic dark stone background removed from Instagram showcase');
assert.ok(instaSrc.includes('_.dalenzia_') && instaSrc.includes('_dalailusunna_ayr'));
assert.ok(waSrc.includes('dalenzia_whatsapp_qr.png') && waSrc.includes('JOIN WHATSAPP GROUP') && waSrc.includes('COPY INVITE LINK'));
assert.ok(footerSrc.includes('Newsletter') && footerSrc.includes('CONVENER') && footerSrc.includes('DEVELOPER'));

console.log('ALL COMPLETE HOMEPAGE REDESIGN CHECKS PASSED!');
