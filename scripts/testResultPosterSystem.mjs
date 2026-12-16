import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  POSTER_WIDTH,
  POSTER_HEIGHT,
  RESULT_POSTER_TEMPLATES,
  buildPosterDataPayload
} from '../src/services/resultPosterRenderer.js';

const ROOT = process.cwd();

async function main() {
  assert.equal(POSTER_WIDTH, 1080, 'Exact poster width must be 1080 px');
  assert.equal(POSTER_HEIGHT, 1440, 'Exact poster height must be 1440 px');
  assert.equal(RESULT_POSTER_TEMPLATES.length, 8, 'Must include all 8 original templates r1-r8');

  // 1. Verify all 8 previews & clean 1080x1440 backgrounds on disk
  for (let i = 1; i <= 8; i += 1) {
    const id = `r${i}`;
    const tpl = RESULT_POSTER_TEMPLATES.find((t) => t.id === id);
    assert.ok(tpl, `Missing template ${id}`);
    const bgDisk = path.join(ROOT, 'public', tpl.bgUrl.replace(/^\//, ''));
    const prevDisk = path.join(ROOT, 'public', tpl.previewUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(bgDisk), `Missing blank template background: ${bgDisk}`);
    assert.ok(fs.existsSync(prevDisk), `Missing template preview: ${prevDisk}`);
    const meta = await sharp(bgDisk).metadata();
    assert.equal(meta.width, 1080, `${id}_bg.png width must be 1080`);
    assert.equal(meta.height, 1440, `${id}_bg.png height must be 1440`);
  }

  // 2. Verify original Metropolis font files exist
  const fontsDir = path.join(ROOT, 'public', 'assets', 'result-posters', 'fonts');
  for (const fontFile of ['Metropolis-Regular.otf', 'Metropolis-SemiBold.otf', 'Metropolis-Bold.otf']) {
    assert.ok(fs.existsSync(path.join(fontsDir, fontFile)), `Missing Metropolis font: ${fontFile}`);
  }

  // 3. Verify Individual & Group Item payload generation (Group Leader Only + Official Team Names)
  const indPayload = buildPosterDataPayload(
    {
      competitionCode: 'SUB-STG-01',
      competitionTitle: 'Tarteel',
      category: 'Sub Junior',
      type: 'Individual',
      firstPrize: { name: 'Rifee', teamId: 'team-1', teamName: 'DAZZLERS' },
      secondPrize: { name: 'Faizan', teamId: 'team-2', teamName: 'PHOENIX' },
      thirdPrize: { name: 'Farhan', teamId: 'team-1', teamName: 'VICTORIA' }
    },
    { type: 'Individual', category: 'Sub Junior' },
    1
  );
  assert.equal(indPayload.resultNumber, '01');
  assert.equal(indPayload.winners.length, 3);
  assert.equal(indPayload.winners[0].teamName, 'NAJMOVA');
  assert.equal(indPayload.winners[1].teamName, 'HIKMORA');
  assert.equal(indPayload.winners[2].teamName, 'NAJMOVA');

  const grpPayload = buildPosterDataPayload(
    {
      competitionCode: 'GEN-01',
      competitionTitle: 'Spot Magazine',
      category: 'General',
      type: 'Group',
      firstPrize: { leaderName: 'Hashim', name: 'Team HIKMORA', teamId: 'team-2', teamName: 'HIKMORA' },
      secondPrize: { leaderName: 'Noufal', name: 'Team NAJMOVA', teamId: 'team-1', teamName: 'NAJMOVA' }
    },
    { type: 'Group', category: 'General' },
    14
  );
  assert.equal(grpPayload.isGroup, true);
  assert.equal(grpPayload.resultNumber, '14');
  assert.equal(grpPayload.winners[0].participantName, 'Hashim');
  assert.equal(grpPayload.winners[0].teamName, 'HIKMORA');
  assert.equal(grpPayload.winners[1].participantName, 'Noufal');
  assert.equal(grpPayload.winners[1].teamName, 'NAJMOVA');

  // 4. Verify integration inside ScoringCalculatorModule.jsx (Posters & Publishing tab)
  const modSrc = fs.readFileSync(path.join(ROOT, 'src', 'admin', 'components', 'ScoringCalculatorModule.jsx'), 'utf8');
  assert.ok(modSrc.includes('<ResultPosterStudioPanel'), 'ScoringCalculatorModule must render ResultPosterStudioPanel');

  console.log('ALL 8 RESULT POSTER SYSTEM CHECKS PASSED (1080x1440 px, Metropolis fonts, Group Leader display, UI integration)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
