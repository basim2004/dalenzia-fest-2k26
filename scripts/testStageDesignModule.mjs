import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  OFFICIAL_STAGE_DESIGN_CATALOG,
  isMainAdminActor,
  assertMainAdminActor,
  normalizeStageTag,
  getStageDisplayMeta,
  filterStageDesignItems,
  mergeStageDesignItems,
  detectStageDesignKind,
  uploadStageDesignDocument,
  replaceStageDesignDocument,
  deleteStageDesignDocument
} from '../src/services/stageDesignService.js';

const root = process.cwd();

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

console.log('1. Checking unmodified source assets in asset/stage design/ and exact production copies...');
const pairs = [
  ['asset/stage design/Dalenzia_Stage_Model_New_Design.pdf', 'public/assets/stage-design/Dalenzia_Stage_Model_New_Design.pdf'],
  ['asset/stage design/Dalenzia Stage 3D · NUEVA ERA.html', 'public/assets/stage-design/Dalenzia_Stage_3D_NUEVA_ERA.html'],
  ['asset/stage design/Dalenzia_Stage_3D_Video_v3.mp4', 'public/assets/stage-design/Dalenzia_Stage_3D_Video_v3.mp4']
];

for (const [srcRel, dstRel] of pairs) {
  const srcAbs = path.join(root, srcRel);
  const dstAbs = path.join(root, dstRel);
  assert.ok(fs.existsSync(srcAbs), `Missing original asset: ${srcRel}`);
  assert.ok(fs.existsSync(dstAbs), `Missing production asset copy: ${dstRel}`);
  assert.equal(sha256(srcAbs), sha256(dstAbs), `Checksum mismatch between ${srcRel} and ${dstRel}`);
}

const backdropPng = path.join(root, 'public/assets/stage-design/Dalenzia_Stage_Backdrop_2D_Original.png');
const podiumJpg = path.join(root, 'public/assets/stage-design/Dalenzia_Stage_Texture_Detail.jpg');
assert.ok(fs.existsSync(backdropPng), 'Missing extracted lossless 2D backdrop PNG');
assert.ok(fs.existsSync(podiumJpg), 'Missing extracted podium wrap JPG');
const pngBuf = fs.readFileSync(backdropPng);
assert.equal(pngBuf.readUInt32BE(16), 2048, 'Backdrop width must remain 2048px');
assert.equal(pngBuf.readUInt32BE(20), 862, 'Backdrop height must remain 862px');

console.log('2. Checking catalog integrity & format classification...');
assert.equal(OFFICIAL_STAGE_DESIGN_CATALOG.length, 5);
assert.equal(OFFICIAL_STAGE_DESIGN_CATALOG[0].kind, 'pdf');
assert.equal(OFFICIAL_STAGE_DESIGN_CATALOG[0].pageCount, 16);
assert.equal(detectStageDesignKind('custom.PDF', 'application/pdf'), 'pdf');
assert.equal(detectStageDesignKind('render.png', 'image/png'), 'image');
assert.equal(detectStageDesignKind('tour.mp4', 'video/mp4'), 'video');
assert.equal(detectStageDesignKind('scene.html', 'text/html'), '3d_html');

console.log('3. Checking Stage Tag normalization & filtering (Giza / FAJR & Saqqara / UFUQ)...');
assert.equal(normalizeStageTag('FAJR'), 'giza');
assert.equal(normalizeStageTag('Giza (STG-01)'), 'giza');
assert.equal(normalizeStageTag('UFUQ'), 'saqqara');
assert.equal(normalizeStageTag('Saqqara (STG-02)'), 'saqqara');
assert.equal(getStageDisplayMeta('fajr').id, 'giza');
assert.equal(getStageDisplayMeta('ufuq').id, 'saqqara');

const sampleMerged = mergeStageDesignItems([
  {
    id: 'official-stage-spec-pdf',
    version: 2,
    stageTag: 'shared',
    fileUrl: 'https://example.com/v2.pdf',
    updatedAtIso: '2026-12-12T00:00:00.000Z'
  },
  {
    id: 'custom-giza-1',
    title: 'Giza Acoustic Plan',
    stageTag: 'FAJR',
    kind: 'pdf',
    fileName: 'giza_acoustics.pdf',
    fileUrl: 'https://example.com/giza.pdf',
    version: 1,
    updatedAtIso: '2026-12-12T01:00:00.000Z'
  }
]);
const overriddenBase = sampleMerged.find((x) => x.id === 'official-stage-spec-pdf');
assert.equal(overriddenBase.version, 2);
assert.equal(overriddenBase.isOfficialBase, true);
assert.equal(overriddenBase.hasCloudOverride, true);
const gizaItems = filterStageDesignItems(sampleMerged, 'giza', 'pdf');
assert.equal(gizaItems[0].id, 'custom-giza-1', 'Giza-specific doc must sort first under Giza filter');

console.log('4. Verifying Admin vs Convener RBAC enforcement...');
assert.equal(isMainAdminActor({ role: 'MAIN_ADMIN' }), true);
assert.equal(isMainAdminActor({ role: 'CONVENER' }), false);
assert.throws(() => assertMainAdminActor({ role: 'CONVENER' }), /Permission Denied/);

await assert.rejects(
  uploadStageDesignDocument({
    file: { name: 'test.pdf', size: 100, type: 'application/pdf' },
    title: 'Unauthorized Upload',
    actorSession: { role: 'CONVENER' },
    portalRole: 'CONVENER'
  }),
  /Permission Denied/
);

await assert.rejects(
  replaceStageDesignDocument({
    existingItem: sampleMerged[0],
    title: 'Unauthorized Replace',
    actorSession: { role: 'CONVENER' },
    portalRole: 'CONVENER'
  }),
  /Permission Denied/
);

await assert.rejects(
  deleteStageDesignDocument({
    item: { id: 'custom-giza-1', isOfficialBase: false },
    actorSession: { role: 'CONVENER' },
    portalRole: 'CONVENER'
  }),
  /Permission Denied/
);

await assert.rejects(
  deleteStageDesignDocument({
    item: OFFICIAL_STAGE_DESIGN_CATALOG[0],
    actorSession: { role: 'MAIN_ADMIN' },
    portalRole: 'MAIN_ADMIN'
  }),
  /cannot be permanently deleted/
);

console.log('5. Verifying UI tab names and security rules...');
const adminLayout = fs.readFileSync(path.join(root, 'src/admin/components/AdminLayout.jsx'), 'utf8');
const convenerLayout = fs.readFileSync(path.join(root, 'src/convener/components/ConvenerLayout.jsx'), 'utf8');
const adminPortal = fs.readFileSync(path.join(root, 'src/admin/AdminPortal.jsx'), 'utf8');
const convenerPortal = fs.readFileSync(path.join(root, 'src/convener/ConvenerPortal.jsx'), 'utf8');
const fsRules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
const stRules = fs.readFileSync(path.join(root, 'storage.rules'), 'utf8');

assert.ok(adminLayout.includes("name: 'Stage Design & Documents'"), 'Admin sidebar must show Stage Design & Documents');
assert.ok(convenerLayout.includes("name: 'Stage Design Viewer'"), 'Convener sidebar must show Stage Design Viewer');
assert.ok(adminPortal.includes('canManage={true}'), 'AdminPortal must enable management');
assert.ok(convenerPortal.includes('canManage={false}'), 'ConvenerPortal must enforce read-only mode');
assert.ok(fsRules.includes('match /stage_design_documents/{docId}'), 'Firestore rules must protect stage_design_documents');
assert.ok(stRules.includes('match /stage_design/{allPaths=**}'), 'Storage rules must protect stage_design bucket path');

console.log('ALL STAGE DESIGN INTEGRATION CHECKS PASSED!');
