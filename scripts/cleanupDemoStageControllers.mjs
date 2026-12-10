#!/usr/bin/env node
/**
 * DALENZIA FEST 2K26 — SAFE DEMO STAGE CONTROLLER & PLACEHOLDER STAGE CLEANUP
 *
 * Inspects production Firebase Auth + Firestore (`staff_roles`, `stages`, `off_stage_schedules`,
 * `off_stage_attendance`) and removes ONLY confirmed demo Stage Controller accounts
 * (SC-03 Usthad Zainul Abid, SC-04 Sayyid Munir Thangal, SC-05 Usthad Basheer Hudawi)
 * and confirmed unused placeholder stages (Cordova Grand Stage, Al-Farabi Heritage Hall,
 * Ibn Khaldun Academic Hall, Media Studio Preview Room, Open Amphitheatre).
 *
 * Preserves SC-01, SC-02, FAJR, UFUQ, and all genuine competitions, students, judges, and results.
 * Defaults to DRY RUN unless `--execute` is passed explicitly.
 *
 * Usage:
 *   Dry-run audit:
 *     node scripts/cleanupDemoStageControllers.mjs --service-account C:\path\to\service-account.json
 *   Execute verified cleanup:
 *     node scripts/cleanupDemoStageControllers.mjs --service-account C:\path\to\service-account.json --execute
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'dalenziafest';
const SCOPES = [
  'https://www.googleapis.com/auth/cloud-platform',
  'https://www.googleapis.com/auth/identitytoolkit',
  'https://www.googleapis.com/auth/datastore'
].join(' ');

const DEMO_STAGE_RE = /cordova grand stage|al-farabi heritage hall|ibn khaldun academic hall|media studio preview room|open amphitheatre/i;
const DEMO_CTRL_EMAILS = new Set([
  'stage03.stagecontroller@dalenzia.internal',
  'stage04.stagecontroller@dalenzia.internal',
  'stage05.stagecontroller@dalenzia.internal',
  'stage03@stagecontroller.dalenziafest.in',
  'stage04@stagecontroller.dalenziafest.in',
  'stage05@stagecontroller.dalenziafest.in',
  'controller3@dalenziafest.in',
  'controller4@dalenziafest.in',
  'controller5@dalenziafest.in'
]);
const DEMO_CTRL_LOGINS = new Set(['stage03@stagecontroller', 'stage04@stagecontroller', 'stage05@stagecontroller']);
const DEMO_CTRL_NAMES = new Set(['usthad zainul abid', 'sayyid munir thangal', 'usthad basheer hudawi']);

function parseArgs(argv) {
  const opts = {
    project: PROJECT_ID,
    serviceAccount: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
    execute: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--service-account' && argv[i + 1]) opts.serviceAccount = argv[++i];
    else if (argv[i] === '--project' && argv[i + 1]) opts.project = argv[++i];
    else if (argv[i] === '--execute') opts.execute = true;
  }
  return opts;
}

const b64u = (v) => Buffer.from(v).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

async function getAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const input = `${b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64u(
    JSON.stringify({
      iss: sa.client_email,
      scope: SCOPES,
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now
    })
  )}`;
  const sig = b64u(crypto.createSign('RSA-SHA256').update(input).sign(sa.private_key));
  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${input}.${sig}` })
  });
  const json = await res.json();
  if (!json.access_token) throw new Error(`Token exchange failed: ${JSON.stringify(json)}`);
  return json.access_token;
}

const fromVal = (v) => {
  if (v == null) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromVal);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromVal(x)]));
  return null;
};

async function listCollection(token, project, col) {
  const docs = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${col}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 404) break;
    const json = await res.json();
    if (!res.ok) throw new Error(`Failed reading ${col}: ${JSON.stringify(json)}`);
    (json.documents || []).forEach((d) => {
      const id = d.name.split('/').pop();
      const data = {};
      Object.entries(d.fields || {}).forEach(([k, val]) => {
        data[k] = fromVal(val);
      });
      docs.push({ id, name: d.name, data });
    });
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return docs;
}

async function deleteFirestoreDoc(token, docName) {
  const res = await fetch(`https://firestore.googleapis.com/v1/${docName}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Delete doc failed (${docName}): ${await res.text()}`);
  }
}

async function listAuthUsers(token, project) {
  const users = [];
  let nextPageToken = '';
  do {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:batchGet?maxResults=500${nextPageToken ? `&nextPageToken=${encodeURIComponent(nextPageToken)}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`Auth list failed: ${JSON.stringify(json)}`);
    (json.users || []).forEach((u) => users.push(u));
    nextPageToken = json.nextPageToken || '';
  } while (nextPageToken);
  return users;
}

async function deleteAuthUser(token, project, localId) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:delete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId })
  });
  if (!res.ok) {
    throw new Error(`Delete Auth user failed (${localId}): ${await res.text()}`);
  }
}

function isConfirmedDemoStaffRole(doc) {
  const d = doc?.data || {};
  const email = String(d.email || '').trim().toLowerCase();
  const login = String(d.loginUsername || '').trim().toLowerCase();
  const name = String(d.name || '').trim().toLowerCase();
  return DEMO_CTRL_EMAILS.has(email) || DEMO_CTRL_LOGINS.has(login) || DEMO_CTRL_NAMES.has(name);
}

async function run() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.serviceAccount) {
    console.error('Missing --service-account <path>. Provide your Firebase Admin SDK service-account JSON key.');
    process.exit(1);
  }

  const sa = JSON.parse(fs.readFileSync(path.resolve(opts.serviceAccount), 'utf8'));
  const token = await getAccessToken(sa);

  const [staffDocs, stageDocs, offSchedules, offAttendance, authUsers] = await Promise.all([
    listCollection(token, opts.project, 'staff_roles'),
    listCollection(token, opts.project, 'stages'),
    listCollection(token, opts.project, 'off_stage_schedules'),
    listCollection(token, opts.project, 'off_stage_attendance'),
    listAuthUsers(token, opts.project)
  ]);

  const demoStaffDocs = staffDocs.filter(isConfirmedDemoStaffRole);
  const demoAuthUsers = authUsers.filter((u) => {
    const email = String(u.email || '').trim().toLowerCase();
    const displayName = String(u.displayName || '').trim().toLowerCase();
    return DEMO_CTRL_EMAILS.has(email) || DEMO_CTRL_NAMES.has(displayName);
  });

  const activeScheduleStageIds = new Set(offSchedules.map((d) => String(d.data.stageId || '')).filter(Boolean));
  const activeAttendanceStageIds = new Set(offAttendance.map((d) => String(d.data.stageId || '')).filter(Boolean));
  const demoStageDocsToDelete = [];
  const manualReviewStages = [];

  stageDocs.forEach((st) => {
    const nm = String(st.data.name || '');
    const vn = String(st.data.venue || '');
    const isPlaceholderName = DEMO_STAGE_RE.test(nm) || DEMO_STAGE_RE.test(vn);
    if (!isPlaceholderName) return;
    if (activeScheduleStageIds.has(st.id) || activeAttendanceStageIds.has(st.id)) {
      manualReviewStages.push({ id: st.id, name: nm, reason: 'Referenced by existing off_stage_schedules or off_stage_attendance' });
    } else {
      demoStageDocsToDelete.push(st);
    }
  });

  console.log(`=== DALENZIA STAGE CLEANUP (${opts.execute ? 'EXECUTE MODE' : 'DRY RUN'}) ===`);
  console.log(`Confirmed demo staff_roles to remove: ${demoStaffDocs.length}`);
  demoStaffDocs.forEach((d) => console.log(`  - staff_roles/${d.id} (${d.data.name || d.data.email || d.data.loginUsername})`));
  console.log(`Confirmed demo Firebase Auth users to delete: ${demoAuthUsers.length}`);
  demoAuthUsers.forEach((u) => console.log(`  - Auth uid=${u.localId} (${u.email || u.displayName})`));
  console.log(`Unused placeholder Firestore stages to delete: ${demoStageDocsToDelete.length}`);
  demoStageDocsToDelete.forEach((s) => console.log(`  - stages/${s.id} (${s.data.name})`));
  if (manualReviewStages.length > 0) {
    console.log(`Flagged for manual review (preserved): ${manualReviewStages.length}`);
    manualReviewStages.forEach((r) => console.log(`  ! stages/${r.id} (${r.name}) -> ${r.reason}`));
  }

  if (!opts.execute) {
    console.log('\nDry run complete. Re-run with --execute to apply deletions.');
    return;
  }

  for (const sDoc of demoStaffDocs) {
    await deleteFirestoreDoc(token, sDoc.name);
  }
  for (const u of demoAuthUsers) {
    await deleteAuthUser(token, opts.project, u.localId);
  }
  for (const st of demoStageDocsToDelete) {
    await deleteFirestoreDoc(token, st.name);
  }
  console.log('\nCleanup executed successfully. Genuine accounts, FAJR/UFUQ stages, students, competitions, judges, and attendance were preserved.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
