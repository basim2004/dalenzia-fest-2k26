/**
 * DALENZIA FEST 2K26 - READ-ONLY AUDIT OF SUSPECTED DEMO / TEST RESULT DATA
 *
 * This script ONLY PERFORMS HTTP GET REQUESTS against Firestore. It never writes,
 * updates or deletes anything. It produces a review report (JSON + Markdown) plus a
 * raw backup snapshot of every document it inspected, so a human can decide what to remove.
 *
 * Usage (needs a Firebase service-account key that YOU provide; none is stored in the repo):
 *   node scripts/auditDemoResultData.mjs --service-account C:\path\to\service-account.json
 *   optional: --project dalenziafest  --codes SUB-STG-01,SUB-STG-02  --out output/demo_audit
 *
 * Nothing is classified as "demo" automatically. Records are listed with the EVIDENCE found
 * (timestamps, session clustering, orphaned references, test-looking actors) so you can decide.
 * Competition names/status labels alone are never treated as proof.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = { project: process.env.VITE_FIREBASE_PROJECT_ID || 'dalenziafest', sa: process.env.GOOGLE_APPLICATION_CREDENTIALS || '', codes: ['SUB-STG-01', 'SUB-STG-02'], out: 'output/demo_audit' };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--service-account') args.sa = argv[++i];
  else if (argv[i] === '--project') args.project = argv[++i];
  else if (argv[i] === '--codes') args.codes = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
  else if (argv[i] === '--out') args.out = argv[++i];
}
if (!args.sa) {
  console.error('Missing --service-account <path>. This audit is read-only but needs your own credential.');
  process.exit(1);
}

const b64u = (b) => Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
async function token(sa) {
  const now = Math.floor(Date.now() / 1000);
  const input = `${b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64u(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: sa.token_uri || 'https://oauth2.googleapis.com/token', exp: now + 3600, iat: now }))}`;
  const sig = crypto.createSign('RSA-SHA256').update(input).sign(sa.private_key).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const r = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${input}.${sig}` }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('Token exchange failed');
  return j.access_token;
}

const fromValue = (v) => {
  if (v == null) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromValue(x)]));
  return null;
};

async function listAll(tok, collection) {
  const docs = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${args.project}/databases/(default)/documents/${collection}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const r = await fetch(url, { method: 'GET', headers: { Authorization: `Bearer ${tok}` } }); // GET only
    if (r.status === 404) break;
    const j = await r.json();
    if (!r.ok) throw new Error(`${collection}: ${JSON.stringify(j).slice(0, 200)}`);
    (j.documents || []).forEach(d => docs.push({ id: d.name.split('/').pop(), createTime: d.createTime, updateTime: d.updateTime, data: Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, fromValue(v)])) }));
    pageToken = j.nextPageToken || '';
  } while (pageToken);
  return docs;
}

const sa = JSON.parse(fs.readFileSync(path.resolve(args.sa), 'utf8'));
const tok = await token(sa);
const COLS = ['programmes', 'evaluations', 'published_results', 'students', 'student_programme_allocations', 'teams', 'audit_logs', 'staff_roles', 'programme_schedules'];
const snap = {};
for (const c of COLS) { snap[c] = await listAll(tok, c); console.log(`read ${c}: ${snap[c].length}`); }

const outDir = path.resolve(args.out);
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
fs.writeFileSync(path.join(outDir, `backup_snapshot_${stamp}.json`), JSON.stringify(snap, null, 2));

const progKey = (p) => [p.id, p.data.competitionId, p.data.competitionCode, p.data.code].filter(Boolean).map(String);
const targets = snap.programmes.filter(p => args.codes.some(c => progKey(p).includes(c) || String(p.data.competitionCode || p.data.code) === c));
const targetKeys = new Set(targets.flatMap(progKey));
const studentIds = new Set(snap.students.map(s => s.id));
const judgeIds = new Set(snap.staff_roles.filter(s => s.data.role === 'judge').map(s => s.data.judgeId || s.id));
const flags = [];
const report = { generatedAt: new Date().toISOString(), project: args.project, mode: 'READ-ONLY', programmes: [], evaluations: [], publishedResults: [], auditEntries: [], teamPointsNote: '', manualReview: [] };

for (const p of targets) {
  const d = p.data;
  report.programmes.push({ docId: p.id, code: d.competitionCode || d.code, title: d.competitionTitle || d.title, status: d.status, isPublished: d.isPublished, operationalStatus: d.operationalStatus, resultStatus: d.resultStatus || d.calculationStatus || null, assignedJudgeIds: d.assignedJudgeIds || [], participantCount: (d.participants || []).length, createTime: p.createTime, updateTime: p.updateTime, note: 'MASTER RECORD - must be preserved, never deleted' });
}

const relevant = (x) => [x.data.competitionId, x.data.programmeId, x.data.competitionCode, x.data.assignmentId].filter(Boolean).some(k => targetKeys.has(String(k)));
const evals = snap.evaluations.filter(relevant);
const sorted = [...evals].sort((a, b) => String(a.createTime).localeCompare(String(b.createTime)));
const progCreate = Math.min(...targets.map(t => Date.parse(t.createTime)).filter(Number.isFinite), Infinity);
for (const e of sorted) {
  const d = e.data; const ev = [];
  const t = Date.parse(e.createTime);
  if (Number.isFinite(progCreate) && t - progCreate < 36e5) ev.push('created within 1h of programme master creation');
  if (d.judgeId && !judgeIds.has(d.judgeId)) ev.push(`judgeId ${d.judgeId} has no matching judge account`);
  const scored = d.entries || d.scores || d.marks || [];
  const orphan = (Array.isArray(scored) ? scored : []).filter(s => s.studentId && !studentIds.has(s.studentId));
  if (orphan.length) ev.push(`${orphan.length} entries reference non-existent students`);
  if (/test|demo|sample|dummy/i.test(JSON.stringify([d.judgeName, d.remarks, d.notes, d.submittedBy]))) ev.push('test/demo wording in judgeName/remarks/notes/submittedBy');
  report.evaluations.push({ docId: e.id, competitionId: d.competitionId, judgeId: d.judgeId, judgeName: d.judgeName, status: d.status, submittedAt: d.submittedAt, createTime: e.createTime, updateTime: e.updateTime, evidenceOfTestOrigin: ev, verdict: ev.length ? 'SUSPECTED - review' : 'NO EVIDENCE - treat as genuine unless you know otherwise' });
}

for (const r of snap.published_results.filter(relevant)) {
  const d = r.data; const ev = [];
  if (/test|demo|sample|dummy/i.test(JSON.stringify([d.remarks, d.publishedBy, d.approvedBy]))) ev.push('test/demo wording');
  report.publishedResults.push({ docId: r.id, competitionId: d.competitionId, status: d.status, publishedAt: d.publishedAt, createTime: r.createTime, winners: (d.entries || d.results || []).slice(0, 5).map(x => ({ name: x.studentName || x.name, rank: x.rank, score: x.finalScore ?? x.score, points: x.points ?? x.teamPoints })), evidenceOfTestOrigin: ev, verdict: 'REVIEW - tied to supposed test competitions; confirm before removal' });
}

const evalWindow = sorted.length ? { from: sorted[0].createTime, to: sorted[sorted.length - 1].createTime } : null;
report.auditEntries = snap.audit_logs.filter(l => {
  const text = JSON.stringify(l.data);
  return args.codes.some(c => text.includes(c)) || (evalWindow && l.createTime >= evalWindow.from && l.createTime <= new Date(Date.parse(evalWindow.to) + 36e5).toISOString() && /RESULT|EVALUATION|MARK|PUBLISH|VERIFY|APPROV|RETURN|CORRECT/i.test(String(l.data.action || '')));
}).map(l => ({ docId: l.id, action: l.data.action, details: l.data.details || l.data.message, actor: l.data.user || l.data.actor, createTime: l.createTime })).sort((a, b) => String(a.createTime).localeCompare(String(b.createTime)));

const pts = snap.teams.map(t => ({ team: t.data.name, id: t.id, points: t.data.points, individualPoints: t.data.individualPoints, generalPoints: t.data.generalPoints }));
report.teamPointsNote = `Current stored team points: ${JSON.stringify(pts)}. After you remove confirmed test evaluations/published results, points must be recomputed from the remaining genuine published results (do not zero them).`;

const manual = [];
if (!report.evaluations.some(e => e.evidenceOfTestOrigin.length)) manual.push('No evaluation carries objective test evidence - all need your manual judgement.');
report.manualReview = manual;

fs.writeFileSync(path.join(outDir, `demo_audit_report_${stamp}.json`), JSON.stringify(report, null, 2));
const md = [
  `# Demo/Test Result Data Audit (READ-ONLY) - ${report.generatedAt}`,
  `Project: ${args.project}. No data was modified. Backup snapshot: backup_snapshot_${stamp}.json`,
  `\n## Programme masters (PRESERVE)`, ...report.programmes.map(p => `- ${p.code} - ${p.title} (doc ${p.docId}) status=${p.status}, published=${p.isPublished}, judges=${(p.assignedJudgeIds || []).join(',') || 'none'}, participants=${p.participantCount}`),
  `\n## Evaluations / judge submissions (${report.evaluations.length})`, ...report.evaluations.map(e => `- ${e.docId} | comp ${e.competitionId} | judge ${e.judgeName || e.judgeId} | ${e.status} | created ${e.createTime}\n  - ${e.verdict}${e.evidenceOfTestOrigin.length ? ': ' + e.evidenceOfTestOrigin.join('; ') : ''}`),
  `\n## Published results (${report.publishedResults.length})`, ...report.publishedResults.map(r => `- ${r.docId} | comp ${r.competitionId} | ${r.status} | published ${r.publishedAt} | top: ${JSON.stringify(r.winners)}`),
  `\n## Related audit log entries (${report.auditEntries.length})`, ...report.auditEntries.map(a => `- ${a.createTime} | ${a.action} | ${a.actor} | ${a.details}`),
  `\n## Team points\n${report.teamPointsNote}`,
  `\n## Notes\n${manual.join('\n') || '-'}`
].join('\n');
fs.writeFileSync(path.join(outDir, `demo_audit_report_${stamp}.md`), md);
console.log(`\nAudit complete (read-only). Report: ${path.join(outDir, `demo_audit_report_${stamp}.md`)}`);
