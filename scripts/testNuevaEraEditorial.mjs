import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  NUEVA_ERA_EDITORIAL_ARTICLES,
  getEditorialArticleBySlug
} from '../src/data/nuevaEraEditorialArticles.js';

const ROOT = process.cwd();

assert.equal(NUEVA_ERA_EDITORIAL_ARTICLES.length, 9, 'Must contain all 9 curated Theme Book editorial articles');

const titles = new Set();
const excerpts = new Set();
const intros = new Set();

for (const art of NUEVA_ERA_EDITORIAL_ARTICLES) {
  assert.ok(art.id && art.slug && art.category && art.title && art.introduction, `Article ${art.id} missing required fields`);
  assert.ok(!titles.has(art.title), `Duplicate article title: ${art.title}`);
  assert.ok(!excerpts.has(art.excerpt), `Duplicate article excerpt: ${art.id}`);
  assert.ok(!intros.has(art.introduction), `Duplicate article introduction: ${art.id}`);
  titles.add(art.title);
  excerpts.add(art.excerpt);
  intros.add(art.introduction);

  assert.ok(art.sections.length >= 3, `Article ${art.id} must have at least 3 editorial sections`);
  assert.ok(art.wordCount >= 220, `Article ${art.id} should have substantive editorial depth (${art.wordCount} words)`);
  assert.ok(/^\d+ min read$/.test(art.readTime), `Invalid reading time format: ${art.readTime}`);

  // Verify referenced image exists on disk inside public/
  const imgDiskPath = path.join(ROOT, 'public', art.image.url.replace(/^\//, ''));
  assert.ok(fs.existsSync(imgDiskPath), `Missing editorial image file: ${imgDiskPath}`);

  // Verify related article IDs resolve cleanly
  assert.ok(Array.isArray(art.relatedIds) && art.relatedIds.length >= 2, `Article ${art.id} must have related articles`);
  for (const relId of art.relatedIds) {
    assert.ok(getEditorialArticleBySlug(relId), `Broken relatedId "${relId}" in article "${art.id}"`);
  }
}

// Verify UI components and App integration
const sectionSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'editorial', 'NuevaEraEditorialSection.jsx'), 'utf8');
const cardSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'editorial', 'EditorialArticleCard.jsx'), 'utf8');
const pageSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'editorial', 'EditorialArticlePage.jsx'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'App.jsx'), 'utf8');

assert.ok(sectionSrc.includes('NUEVA ERA – ') && sectionSrc.includes('THE EDITORIAL'), 'Missing section heading');
assert.ok(sectionSrc.includes('Ideas, Knowledge & Perspectives for a New Era.'), 'Missing section subtitle');
assert.ok(cardSrc.includes('md:col-span-2 lg:col-span-2'), 'Missing featured large editorial card layout');
assert.ok(cardSrc.includes('Read Full Article'), 'Missing Read Full Article action');
assert.ok(pageSrc.includes('Back to Editorial'), 'Missing Back to Editorial button');
assert.ok(pageSrc.includes('Related Editorial Articles'), 'Missing Related Articles section');
assert.ok(appSrc.includes('<NuevaEraEditorialSection') && appSrc.includes('<EditorialArticlePage'), 'App.jsx must integrate editorial section and reader');
assert.ok(appSrc.includes('<FestivalCountdownStage />'), 'App.jsx must preserve countdown section');

console.log('ALL NUEVA ERA EDITORIAL CHECKS PASSED (9 unique essays, images verified, reading times & routing verified)');
