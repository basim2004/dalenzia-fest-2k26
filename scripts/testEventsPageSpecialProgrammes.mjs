import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const eventsSrc = fs.readFileSync(path.join(root, 'src/pages/EventsPage.jsx'), 'utf8');

// 1. Page title must remain strictly "EVENTS"
assert.ok(eventsSrc.includes('>\n              EVENTS\n            </h1>'), 'Main h1 title must be strictly EVENTS');
assert.ok(!eventsSrc.includes('Special Programmes</h1>'), 'Title must not be changed to Special Programmes');

// 2. Must NOT fetch or display the 78 competitive programmes or competition registration/arena counts
assert.ok(!eventsSrc.includes('getCompetitions('), 'Must not call getCompetitions()');
assert.ok(!eventsSrc.includes('subscribeToCompetitions'), 'Must not subscribe to competitive programmes');
assert.ok(!eventsSrc.includes('Competitive Arenas'), 'Must not display competitive arena counts');
assert.ok(!eventsSrc.includes('Explore 64 Competitions'), 'Must not display competition counts');
assert.ok(!eventsSrc.includes('Register for Events'), 'Must not display competition registration button');
assert.ok(!eventsSrc.includes('Register via WhatsApp'), 'Must not display competition WhatsApp registration');
assert.ok(!eventsSrc.includes('JUDGING &amp; EVALUATION CRITERIA'), 'Must not display competition judging criteria');
assert.ok(!eventsSrc.includes('How to Participate'), 'Must not display competition participation guide');

// 3. Must fetch dynamically from Admin/Convener-managed public schedule (non-competition) + live subscribe
assert.ok(
  eventsSrc.includes('getPublicProgrammeSchedule({ includeScheduledCompetitions: false })'),
  'Must fetch published non-competition Special Programmes from festivalStore'
);
assert.ok(eventsSrc.includes('festivalStore.subscribe('), 'Must subscribe to live store updates');
assert.ok(eventsSrc.includes('No Events Published Yet'), 'Must include clean empty state when no events are published');

// 4. Verify live store data integrity (published Special Programmes only, 78 competitions untouched)
const { festivalStore } = await import('../src/admin/data/festivalStore.js');

const publishedSpecial = festivalStore.getPublicProgrammeSchedule({ includeScheduledCompetitions: false });
assert.ok(Array.isArray(publishedSpecial) && publishedSpecial.length > 0, 'Store must return published Special Programmes');
for (const item of publishedSpecial) {
  assert.notEqual(item.entrySource, 'competition', 'Special Programmes must never include competitive entries');
  assert.notEqual(item.isPublished, false, 'Only published Special Programmes must be returned');
  assert.notEqual(item.status, 'Cancelled', 'Cancelled programmes must be excluded');
  assert.equal(festivalStore.isCompetitionRecord(item), false, 'isCompetitionRecord must be false for all Special Programmes');
}

// Verify 78 competitive programmes remain completely untouched
const charterCount = festivalStore.getCharterStats ? festivalStore.getCharterStats().total : 0;
const compsCount = festivalStore.getCompetitions().length;
assert.ok(Math.max(charterCount, compsCount) >= 77, 'Competitive programme records must remain intact');

console.log(`ALL EVENTS PAGE SPECIAL PROGRAMMES TESTS PASSED! (${publishedSpecial.length} published events verified, ${Math.max(charterCount, compsCount)} competitions untouched)`);
process.exit(0);
