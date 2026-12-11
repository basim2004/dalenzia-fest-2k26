// DALENZIA FEST 2K26 - Stage Design & Official Documents Service
// Uses existing finalized stage design assets (/assets/stage-design/...) and syncs
// Admin uploads, versioned replacements, and deletions via Firebase Storage & Firestore.

import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from 'firebase/firestore';
import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  getBytes
} from 'firebase/storage';
import { db, storage } from '../firebase/config.js';

export const STAGE_DESIGN_COLLECTION = 'stage_design_documents';
const LOCAL_CACHE_KEY = 'dalenzia_stage_design_docs_cache_v1';
export const MAX_STAGE_DESIGN_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export const STAGE_FILTER_OPTIONS = [
  { id: 'all', label: 'All Stages & Master Assets', shortLabel: 'All Stages' },
  { id: 'giza', label: 'Giza · STG-01 (FAJR)', shortLabel: 'Giza (FAJR)' },
  { id: 'saqqara', label: 'Saqqara · STG-02 (UFUQ)', shortLabel: 'Saqqara (UFUQ)' },
  { id: 'shared', label: 'Main Arena / Shared Concept', shortLabel: 'Shared Arena' }
];

// Official finalized 2K26 stage design package sourced verbatim from /asset/stage design/
export const OFFICIAL_STAGE_DESIGN_CATALOG = [
  {
    id: 'official-stage-spec-pdf',
    title: 'DALENZIA 2K26 Stage Design Blueprint & Specification (16 Pages)',
    description:
      'Finalized 16-page architectural specification: 2D front elevation, 3D stage perspectives, curtain & lighting notes, podium A/B layouts, dimensions (13 ft x 10 ft), and final construction checklist.',
    stageTag: 'shared',
    kind: 'pdf',
    fileName: 'Dalenzia_Stage_Model_New_Design.pdf',
    fileUrl: '/assets/stage-design/Dalenzia_Stage_Model_New_Design.pdf',
    storagePath: '',
    fileSizeBytes: 1240806,
    mimeType: 'application/pdf',
    pageCount: 16,
    version: 1,
    isOfficialBase: true,
    designer: 'Basim Aslam Edayur',
    venue: 'Taqwa Jumma Masjid, Ayiroor',
    updatedAtIso: '2026-12-11T14:30:00.000Z',
    updatedBy: 'Festival Design Studio'
  },
  {
    id: 'official-stage-3d-interactive',
    title: 'Interactive 3D Stage Model Walkthrough (NUEVA ERA)',
    description:
      'Live WebGL interactive 3D walkthrough with orbit inspection, drone zoom, judges desk alignment, podium placement, and full stage framing.',
    stageTag: 'shared',
    kind: '3d_html',
    fileName: 'Dalenzia_Stage_3D_NUEVA_ERA.html',
    fileUrl: '/assets/stage-design/Dalenzia_Stage_3D_NUEVA_ERA.html',
    thumbnailUrl: '/assets/stage-design/Dalenzia_Stage_Backdrop_2D_Original.png',
    storagePath: '',
    fileSizeBytes: 2041142,
    mimeType: 'text/html',
    version: 1,
    isOfficialBase: true,
    designer: 'Basim Aslam Edayur',
    updatedAtIso: '2026-12-11T14:30:00.000Z',
    updatedBy: 'Festival Design Studio'
  },
  {
    id: 'official-stage-3d-video',
    title: 'Finalized 3D Stage Render Video (v3)',
    description:
      'Rendered 3D animated camera tour of the finalized DALENZIA 2K26 stage build showing truss framing, lighting, podium, and backdrop proportions.',
    stageTag: 'shared',
    kind: 'video',
    fileName: 'Dalenzia_Stage_3D_Video_v3.mp4',
    fileUrl: '/assets/stage-design/Dalenzia_Stage_3D_Video_v3.mp4',
    thumbnailUrl: '/assets/stage-design/Dalenzia_Stage_Backdrop_2D_Original.png',
    storagePath: '',
    fileSizeBytes: 6386121,
    mimeType: 'video/mp4',
    version: 3,
    isOfficialBase: true,
    designer: 'Basim Aslam Edayur',
    updatedAtIso: '2026-12-11T14:30:00.000Z',
    updatedBy: 'Festival Design Studio'
  },
  {
    id: 'official-stage-2d-backdrop',
    title: 'Finalized 2D Stage Backdrop Artwork (2048 x 862)',
    description:
      'Original lossless full-width main backdrop graphic featuring the DALENZIA FEST emblem, festival dates (2026 December 21, 22, 23), venue, and NUEVA ERA insignia.',
    stageTag: 'shared',
    kind: 'image',
    fileName: 'Dalenzia_Stage_Backdrop_2D_Original.png',
    fileUrl: '/assets/stage-design/Dalenzia_Stage_Backdrop_2D_Original.png',
    storagePath: '',
    fileSizeBytes: 1500790,
    mimeType: 'image/png',
    dimensions: '2048 x 862 px',
    version: 1,
    isOfficialBase: true,
    designer: 'Basim Aslam Edayur',
    updatedAtIso: '2026-12-11T14:30:00.000Z',
    updatedBy: 'Festival Design Studio'
  },
  {
    id: 'official-podium-artwork',
    title: 'Official Stage Podium Front Wrap Artwork',
    description:
      'Original vertical speaker podium front graphic preserving official DALENZIA FEST crimson/gold brand styling and Second Edition badge.',
    stageTag: 'shared',
    kind: 'image',
    fileName: 'Dalenzia_Stage_Texture_Detail.jpg',
    fileUrl: '/assets/stage-design/Dalenzia_Stage_Texture_Detail.jpg',
    storagePath: '',
    fileSizeBytes: 23714,
    mimeType: 'image/jpeg',
    version: 1,
    isOfficialBase: true,
    designer: 'Basim Aslam Edayur',
    updatedAtIso: '2026-12-11T14:30:00.000Z',
    updatedBy: 'Festival Design Studio'
  }
];

export function isMainAdminActor(actorSession, portalRole = '') {
  const roleStr = String(
    actorSession?.role || actorSession?.portalRole || portalRole || ''
  )
    .trim()
    .toUpperCase();
  return ['MAIN_ADMIN', 'ADMIN', 'SUPER_ADMIN', 'DEVELOPER'].includes(roleStr);
}

export function assertMainAdminActor(actorSession, portalRole = '') {
  if (!isMainAdminActor(actorSession, portalRole)) {
    throw new Error(
      'Permission Denied: Only authorized Main Admin users can upload, replace, update, or delete stage design files.'
    );
  }
}

export function normalizeStageTag(stageTag) {
  const raw = String(stageTag || '').trim().toLowerCase();
  if (!raw || raw === 'all' || raw === 'both' || raw === 'shared' || raw === 'main' || raw === 'general') {
    return 'shared';
  }
  if (raw.includes('giza') || raw.includes('fajr') || raw === 'stg-01' || raw === 'stage-1' || raw === 'stage_1') {
    return 'giza';
  }
  if (raw.includes('saqqara') || raw.includes('ufuq') || raw === 'stg-02' || raw === 'stage-2' || raw === 'stage_2') {
    return 'saqqara';
  }
  return 'shared';
}

export function getStageDisplayMeta(stageTag) {
  const normalized = normalizeStageTag(stageTag);
  if (normalized === 'giza') {
    return {
      id: 'giza',
      label: 'Giza · STG-01 (FAJR)',
      shortLabel: 'Giza (FAJR)',
      badgeClass: 'bg-[#A91F35]/10 text-[#A91F35] border-[#A91F35]/25'
    };
  }
  if (normalized === 'saqqara') {
    return {
      id: 'saqqara',
      label: 'Saqqara · STG-02 (UFUQ)',
      shortLabel: 'Saqqara (UFUQ)',
      badgeClass: 'bg-[#E6A916]/20 text-[#926100] border-[#E6A916]/40'
    };
  }
  return {
    id: 'shared',
    label: 'All Stages · Giza & Saqqara',
    shortLabel: 'All Stages',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200'
  };
}

export function detectStageDesignKind(fileOrName, mimeType = '') {
  const name =
    typeof fileOrName === 'string'
      ? fileOrName.toLowerCase()
      : String(fileOrName?.name || '').toLowerCase();
  const mime = String(mimeType || fileOrName?.type || '').toLowerCase();

  if (mime.includes('pdf') || name.endsWith('.pdf')) return 'pdf';
  if (mime.includes('video') || name.endsWith('.mp4') || name.endsWith('.webm') || name.endsWith('.mov')) {
    return 'video';
  }
  if (mime.includes('html') || name.endsWith('.html') || name.endsWith('.htm')) return '3d_html';
  return 'image';
}

export function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (!num || num <= 0) return '—';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function mergeStageDesignItems(cloudDocs = []) {
  const baseById = new Map(OFFICIAL_STAGE_DESIGN_CATALOG.map((item) => [item.id, { ...item }]));
  const customItems = [];

  (cloudDocs || []).forEach((cloudItem) => {
    if (!cloudItem || !cloudItem.id) return;
    if (cloudItem.deleted) return;
    const normalizedTag = normalizeStageTag(cloudItem.stageTag);
    const mergedItem = {
      ...cloudItem,
      stageTag: normalizedTag,
      version: Number(cloudItem.version || 1)
    };

    if (baseById.has(cloudItem.id)) {
      const base = baseById.get(cloudItem.id);
      baseById.set(cloudItem.id, {
        ...base,
        ...mergedItem,
        isOfficialBase: true,
        hasCloudOverride: true
      });
    } else {
      customItems.push({
        ...mergedItem,
        isOfficialBase: false,
        hasCloudOverride: false
      });
    }
  });

  // Order: custom newly published items newest-first, followed by finalized catalog items
  customItems.sort((a, b) => String(b.updatedAtIso || '').localeCompare(String(a.updatedAtIso || '')));
  return [...OFFICIAL_STAGE_DESIGN_CATALOG.map((b) => baseById.get(b.id)), ...customItems];
}

export function filterStageDesignItems(items = [], activeStageFilter = 'all', kindFilter = 'all') {
  const normalizedFilter =
    activeStageFilter === 'all' ? 'all' : normalizeStageTag(activeStageFilter);

  const filtered = (items || []).filter((item) => {
    const itemKind = item.kind || detectStageDesignKind(item.fileName, item.mimeType);
    if (kindFilter !== 'all') {
      if (kindFilter === '3d') {
        if (itemKind !== '3d_html' && itemKind !== 'video') return false;
      } else if (itemKind !== kindFilter) {
        return false;
      }
    }

    if (normalizedFilter === 'all') return true;
    const itemStage = normalizeStageTag(item.stageTag);
    if (normalizedFilter === 'shared') return itemStage === 'shared';
    // When filtering a specific stage (Giza or Saqqara), show stage-specific items + shared arena architecture
    return itemStage === normalizedFilter || itemStage === 'shared';
  });

  if (normalizedFilter === 'giza' || normalizedFilter === 'saqqara') {
    filtered.sort((a, b) => {
      const aMatch = normalizeStageTag(a.stageTag) === normalizedFilter ? 0 : 1;
      const bMatch = normalizeStageTag(b.stageTag) === normalizedFilter ? 0 : 1;
      return aMatch - bMatch;
    });
  }

  return filtered;
}

function saveLocalCache(cloudDocs) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(cloudDocs));
  } catch {
    // ignore storage quota errors
  }
}

function loadLocalCache() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function subscribeToStageDesignDocuments(onUpdate, onError) {
  // Emit cached catalog immediately so UI never stalls
  const initialMerged = mergeStageDesignItems(loadLocalCache());
  onUpdate(initialMerged, { source: 'cache' });

  try {
    const colRef = collection(db, STAGE_DESIGN_COLLECTION);
    const q = query(colRef, orderBy('updatedAtIso', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const docs = [];
        snapshot.forEach((docSnap) => {
          docs.push({ id: docSnap.id, ...docSnap.data() });
        });
        saveLocalCache(docs);
        onUpdate(mergeStageDesignItems(docs), { source: 'firestore' });
      },
      (err) => {
        console.warn('[StageDesignService] Firestore listener warning:', err?.message || err);
        if (onError) onError(err);
      }
    );
  } catch (err) {
    console.warn('[StageDesignService] Failed to attach Firestore listener:', err?.message || err);
    if (onError) onError(err);
    return () => {};
  }
}

export async function uploadStageDesignDocument({
  file,
  title,
  description = '',
  stageTag = 'shared',
  actorSession,
  portalRole = ''
}) {
  assertMainAdminActor(actorSession, portalRole);

  if (!file) {
    throw new Error('Please select a stage design image, PDF, or 3D file to upload.');
  }
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) {
    throw new Error('Please enter a document title.');
  }
  if (file.size > MAX_STAGE_DESIGN_FILE_BYTES) {
    throw new Error('File exceeds the 50 MB limit. Please compress or split the file.');
  }

  const kind = detectStageDesignKind(file);
  const allowedKinds = ['pdf', 'image', 'video', '3d_html'];
  if (!allowedKinds.includes(kind)) {
    throw new Error('Unsupported file format.');
  }

  const timestamp = Date.now();
  const safeName = String(file.name || 'stage_document').replace(/[^a-zA-Z0-9._-]/g, '_');
  const docId = `stgdoc_${timestamp}_${Math.random().toString(36).slice(2, 7)}`;
  const storagePath = `stage_design/${docId}/${safeName}`;

  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, {
    contentType: file.type || (kind === 'pdf' ? 'application/pdf' : 'application/octet-stream')
  });
  const fileUrl = await getDownloadURL(storageRef);

  const nowIso = new Date().toISOString();
  const payload = {
    id: docId,
    title: cleanTitle,
    description: String(description || '').trim(),
    stageTag: normalizeStageTag(stageTag),
    kind,
    fileName: file.name,
    fileUrl,
    storagePath,
    fileSizeBytes: Number(file.size || 0),
    mimeType: file.type || '',
    version: 1,
    isOfficialBase: false,
    deleted: false,
    updatedAtIso: nowIso,
    updatedAt: serverTimestamp(),
    updatedBy: actorSession?.name || actorSession?.username || 'Main Admin'
  };

  await setDoc(doc(db, STAGE_DESIGN_COLLECTION, docId), payload);
  return payload;
}

export async function replaceStageDesignDocument({
  existingItem,
  file = null,
  title,
  description,
  stageTag,
  actorSession,
  portalRole = ''
}) {
  assertMainAdminActor(actorSession, portalRole);

  if (!existingItem?.id) {
    throw new Error('Target stage design record is missing.');
  }

  const cleanTitle = String(title ?? existingItem.title ?? '').trim();
  if (!cleanTitle) {
    throw new Error('Document title cannot be empty.');
  }

  let fileUrl = existingItem.fileUrl;
  let storagePath = existingItem.storagePath || '';
  let fileName = existingItem.fileName;
  let fileSizeBytes = existingItem.fileSizeBytes || 0;
  let mimeType = existingItem.mimeType || '';
  let kind = existingItem.kind || detectStageDesignKind(fileName, mimeType);
  let nextVersion = Number(existingItem.version || 1);

  if (file) {
    if (file.size > MAX_STAGE_DESIGN_FILE_BYTES) {
      throw new Error('Replacement file exceeds the 50 MB limit.');
    }

    const oldStoragePath = existingItem.storagePath;
    const timestamp = Date.now();
    const safeName = String(file.name || 'stage_document').replace(/[^a-zA-Z0-9._-]/g, '_');
    const newStoragePath = `stage_design/${existingItem.id}/v${nextVersion + 1}_${timestamp}_${safeName}`;

    const storageRef = ref(storage, newStoragePath);
    await uploadBytes(storageRef, file, {
      contentType: file.type || 'application/octet-stream'
    });
    fileUrl = await getDownloadURL(storageRef);
    storagePath = newStoragePath;
    fileName = file.name;
    fileSizeBytes = Number(file.size || 0);
    mimeType = file.type || '';
    kind = detectStageDesignKind(file);
    nextVersion += 1;

    if (oldStoragePath) {
      try {
        await deleteObject(ref(storage, oldStoragePath));
      } catch (cleanupErr) {
        console.warn('[StageDesignService] Old storage cleanup warning:', cleanupErr?.message);
      }
    }
  }

  const nowIso = new Date().toISOString();
  const payload = {
    id: existingItem.id,
    title: cleanTitle,
    description: String(description ?? existingItem.description ?? '').trim(),
    stageTag: normalizeStageTag(stageTag ?? existingItem.stageTag),
    kind,
    fileName,
    fileUrl,
    storagePath,
    fileSizeBytes,
    mimeType,
    version: nextVersion,
    isOfficialBase: Boolean(existingItem.isOfficialBase),
    deleted: false,
    updatedAtIso: nowIso,
    updatedAt: serverTimestamp(),
    updatedBy: actorSession?.name || actorSession?.username || 'Main Admin'
  };

  await setDoc(doc(db, STAGE_DESIGN_COLLECTION, existingItem.id), payload, { merge: true });
  return payload;
}

export async function deleteStageDesignDocument({ item, actorSession, portalRole = '' }) {
  assertMainAdminActor(actorSession, portalRole);

  if (!item?.id) {
    throw new Error('Missing stage design record ID.');
  }

  if (item.isOfficialBase && !item.hasCloudOverride) {
    throw new Error(
      'Official repository master assets cannot be permanently deleted. You can upload an updated replacement version instead.'
    );
  }

  if (item.storagePath) {
    try {
      await deleteObject(ref(storage, item.storagePath));
    } catch (storageErr) {
      console.warn('[StageDesignService] Storage delete warning:', storageErr?.message);
    }
  }

  await deleteDoc(doc(db, STAGE_DESIGN_COLLECTION, item.id));
  return { deletedId: item.id, restoredBase: Boolean(item.isOfficialBase) };
}

export async function loadPdfBytesForViewer(item) {
  const url = item?.fileUrl;
  if (!url) {
    throw new Error('No PDF file URL available.');
  }

  try {
    const response = await fetch(url);
    if (response.ok) {
      const buf = await response.arrayBuffer();
      return new Uint8Array(buf);
    }
  } catch (fetchErr) {
    console.warn('[StageDesignService] Direct fetch fallback triggered:', fetchErr?.message);
  }

  if (item?.storagePath) {
    const rawBytes = await getBytes(ref(storage, item.storagePath));
    return new Uint8Array(rawBytes);
  }

  throw new Error('Unable to load PDF document stream. Please verify network access.');
}

export async function triggerOriginalFileDownload(item) {
  if (!item?.fileUrl) return;
  const filename = item.fileName || `${item.title || 'dalenzia-stage-design'}.pdf`;

  try {
    let blob;
    try {
      const response = await fetch(item.fileUrl);
      if (response.ok) {
        blob = await response.blob();
      }
    } catch {
      if (item.storagePath) {
        const bytes = await getBytes(ref(storage, item.storagePath));
        blob = new Blob([bytes], { type: item.mimeType || 'application/octet-stream' });
      }
    }

    if (blob) {
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      return;
    }
  } catch (err) {
    console.warn('[StageDesignService] Blob download fallback:', err?.message);
  }

  const link = document.createElement('a');
  link.href = item.fileUrl;
  link.download = filename;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
