#!/usr/bin/env node
/**
 * DALENZIA FEST 2K26 — SAFE DEMO RESULT CLEANUP & COMPETITION STATUS RESTORATION
 *
 * Companion to `scripts/auditDemoResultData.mjs`.
 * Defaults to DRY RUN unless `--execute` is explicitly provided.
 *
 * Usage:
 *   Dry-run preview:
 *     node scripts/cleanupDemoResultData.mjs --service-account C:\path\to\service-account.json
 *   Execute verified cleanup (SUB-STG-01 & SUB-STG-02 by default, or pass --codes):
 *     node scripts/cleanupDemoResultData.mjs --service-account C:\path\to\service-account.json --execute
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getPositionPointsTable } from '../src/admin/data/scoringEngine.js';

const argv = process.argv.slice(2);
const opts = {
  project: process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'dalenziafest',
  sa: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
  codes: ['SUB-STG-01', 'SUB-STG-02'],
  out: 'output/demo_audit',
  execute: false
};
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === '--service-account' && argv[i + 1]) opts.sa = argv[++i];
  else if (argv[i] === '--project' && argv[i + 1]) opts.project = argv[++i];
  else if (argv[i] === '--codes' && argv[i + 1]) opts.codes = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
  else if (argv[i] === '--out' && argv[i + 1]) opts.out = argv[++i];
  else if (argv[i] === '--execute') opts.execute = true;
}
if (!opts.sa) {
  console.error('Missing --service-account <path>. Provide your Firebase Admin SDK service-account JSON key.');
  process.exit(1);
}

const b64u = (b) => Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
async function getToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const input = `${b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64u(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  }))}`;
  const sig = b64u(crypto.createSign('RSA-SHA256').update(input).sign(sa.private_key));
  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${input}.${sig}` })
  });
  const json = await res.json();
  if (!json.access_token) throw new Error('Token exchange failed');
  return json.access_token;
}

const fromVal = (v) => {
  if (v == null) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromVal);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromVal(x)]));
  return null;
};

const toVal = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toVal) } };
  if (typeof v === 'object') {
    const fields = {};
    Object.entries(v).forEach(([k, val]) => {
      if (val !== undefined) fields[k] = toVal(val);
    });
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
};

async function listAll(tok, collection) {
  const docs = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${opts.project}/databases/(default)/documents/${collection}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
    if (r.status === 404) break;
    const j = await r.json();
    if (!r.ok) throw new Error(`${collection}: ${JSON.stringify(j).slice(0, 200)}`);
    (j.documents || []).forEach(d => docs.push({
      id: d.name.split('/').pop(),
      name: d.name,
      createTime: d.createTime,
      data: Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, fromVal(v)]))
    }));
    pageToken = j.nextPageToken || '';
  } while (pageToken);
  return docs;
}

async function deleteDoc(tok, docName) {
  const r = await fetch(`https://firestore.googleapis.com/v1/${docName}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tok}` }
  });
  if (!r.ok && r.status !== 404) throw new Error(`Delete failed (${docName}): ${await r.text()}`);
}

async function patchDoc(tok, docName, fieldsObj) {
  const keys = Object.keys(fieldsObj);
  const qs = keys.map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const fields = {};
  keys.forEach(k => { fields[k] = toVal(fieldsObj[k]); });
  const r = await fetch(`https://firestore.googleapis.com/v1/${docName}?${qs}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields })
  });
  if (!r.ok) throw new Error(`Patch failed (${docName}): ${await r.text()}`);
}

async function run() {
  const sa = JSON.parse(fs.readFileSync(path.resolve(opts.sa), 'utf8'));
  const tok = await getToken(sa);

  const [programmes, evaluations, publishedResults, teams] = await Promise.all([
    listAll(tok, 'programmes'),
    listAll(tok, 'evaluations'),
    listAll(tok, 'published_results'),
    listAll(tok, 'teams')
  ]);

  const progKey = (p) => [p.id, p.data.competitionId, p.data.competitionCode, p.data.code].filter(Boolean).map(String);
  const targets = programmes.filter(p => opts.codes.some(c => progKey(p).includes(c)));
  const targetKeys = new Set(targets.flatMap(progKey));

  const targetEvals = evaluations.filter(e => [e.data.competitionId, e.data.programmeId, e.data.competitionCode, e.data.assignmentId].filter(Boolean).some(k => targetKeys.has(String(k))));
  const targetPubs = publishedResults.filter(r => [r.id, r.data.competitionId, r.data.competitionCode].filter(Boolean).some(k => targetKeys.has(String(k))));

  const outDir = path.resolve(opts.out);
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.writeFileSync(
    path.join(outDir, `pre_cleanup_backup_${stamp}.json`),
    JSON.stringify({ targets, targetEvals, targetPubs, teams }, null, 2)
  );

  console.log(`=== DALENZIA DEMO RESULT CLEANUP (${opts.execute ? 'EXECUTE' : 'DRY RUN'}) ===`);
  console.log(`Preserving ${targets.length} programme master(s): ${targets.map(t => t.data.competitionCode || t.id).join(', ')}`);
  console.log(`Evaluations to remove: ${targetEvals.length}`);
  console.log(`Published results/posters to remove: ${targetPubs.length}`);

  if (!opts.execute) {
    console.log('Dry run complete. Re-run with --execute to delete listed test docs and reset competition statuses.');
    return;
  }

  for (const ev of targetEvals) await deleteDoc(tok, ev.name);
  for (const pub of targetPubs) await deleteDoc(tok, pub.name);
  for (const prog of targets) {
    const hasJudges = Array.isArray(prog.data.assignedJudgeIds) && prog.data.assignedJudgeIds.length > 0;
    await patchDoc(tok, prog.name, {
      isPublished: false,
      publishedAt: null,
      publishedBy: null,
      publishVersion: 0,
      wasReverted: false,
      needsCorrectionRecalc: false,
      revertReason: '',
      revertedAt: null,
      revertedBy: null,
      convenerApproved: false,
      adminApproved: false,
      approvedByRole: null,
      approvedByName: null,
      approvedAt: null,
      scoringSessionCancelled: false,
      calculatedResults: null,
      publicationHistory: [],
      correctionHistory: [],
      calculationStatus: 'Pending Judge Marks',
      resultStatus: 'Pending Judge Marks',
      verificationStatus: 'Not Submitted',
      status: hasJudges ? 'Assigned' : 'Pending Judge Marks'
    });
  }

  // Recalculate team points solely from remaining genuine published results
  const remainingPubs = publishedResults.filter(r => !targetPubs.some(tr => tr.id === r.id) && r.data.isPublished !== false);
  const totalsByTeam = new Map(teams.map(t => [t.id, { points: 0, individualPoints: 0, generalPoints: 0, firstPlaces: 0, secondPlaces: 0, thirdPlaces: 0 }]));
  for (const pub of remainingPubs) {
    const isGroup = String(pub.data.type || '').toLowerCase() === 'group' || String(pub.data.category || '').toLowerCase() === 'general';
    const table = getPositionPointsTable(isGroup ? 'Group' : 'Individual');
    for (const [rankIdx, key] of ['firstPrize', 'secondPrize', 'thirdPrize'].entries()) {
      const winner = pub.data[key];
      if (!winner || !winner.teamId || !totalsByTeam.has(winner.teamId)) continue;
      const pts = Number(winner.points ?? table[rankIdx + 1] ?? 0);
      const bucket = totalsByTeam.get(winner.teamId);
      bucket.points += pts;
      if (isGroup) bucket.generalPoints += pts;
      else bucket.individualPoints += pts;
      if (rankIdx === 0) bucket.firstPlaces += 1;
      else if (rankIdx === 1) bucket.secondPlaces += 1;
      else bucket.thirdPlaces += 1;
    }
  }
  for (const t of teams) {
    const b = totalsByTeam.get(t.id);
    await patchDoc(tok, t.name, b);
  }

  console.log('Cleanup executed cleanly. All target programmes restored to Pending Judge Marks.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
