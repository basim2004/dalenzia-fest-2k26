import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  FileText,
  Image as ImageIcon,
  Box,
  Video as VideoIcon,
  Upload,
  RefreshCw,
  Trash2,
  Download,
  Search,
  CheckCircle2,
  AlertCircle,
  Lock,
  ShieldCheck,
  X,
  RotateCcw
} from 'lucide-react';
import {
  STAGE_FILTER_OPTIONS,
  OFFICIAL_STAGE_DESIGN_CATALOG,
  subscribeToStageDesignDocuments,
  filterStageDesignItems,
  getStageDisplayMeta,
  detectStageDesignKind,
  formatFileSize,
  uploadStageDesignDocument,
  replaceStageDesignDocument,
  deleteStageDesignDocument,
  triggerOriginalFileDownload,
  isMainAdminActor
} from '../../services/stageDesignService';
import PdfDesignViewer from './PdfDesignViewer';
import HighResMediaViewer from './HighResMediaViewer';

export default function StageDesignManagementView({
  actorSession,
  portalRole = '',
  canManage = false
}) {
  const isAdminAuthorized = Boolean(canManage && isMainAdminActor(actorSession, portalRole));

  const [items, setItems] = useState(OFFICIAL_STAGE_DESIGN_CATALOG);
  const [syncSource, setSyncSource] = useState('loading');
  const [selectedId, setSelectedId] = useState(OFFICIAL_STAGE_DESIGN_CATALOG[0]?.id || '');
  const [stageFilter, setStageFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Admin Upload / Replace Modal state
  const [modalMode, setModalMode] = useState(null); // null | 'upload' | 'replace'
  const [targetItem, setTargetItem] = useState(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formStageTag, setFormStageTag] = useState('shared');
  const [formFile, setFormFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Admin Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    const unsubscribe = subscribeToStageDesignDocuments(
      (mergedList, meta) => {
        setItems(mergedList);
        setSyncSource(meta?.source || 'firestore');
      },
      (err) => {
        showToast('error', err?.message || 'Unable to sync latest stage documents from cloud.');
      }
    );
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const filteredItems = useMemo(() => {
    const stageAndKindMatched = filterStageDesignItems(items, stageFilter, kindFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return stageAndKindMatched;
    return stageAndKindMatched.filter(
      (item) =>
        String(item.title || '').toLowerCase().includes(q) ||
        String(item.description || '').toLowerCase().includes(q) ||
        String(item.fileName || '').toLowerCase().includes(q)
    );
  }, [items, stageFilter, kindFilter, searchQuery]);

  // Keep active selection valid across filter/sync updates
  const selectedItem = useMemo(() => {
    const inFiltered = filteredItems.find((i) => i.id === selectedId);
    if (inFiltered) return inFiltered;
    const inAll = items.find((i) => i.id === selectedId);
    if (stageFilter === 'all' && kindFilter === 'all' && !searchQuery.trim() && inAll) return inAll;
    return filteredItems[0] || inAll || OFFICIAL_STAGE_DESIGN_CATALOG[0];
  }, [filteredItems, items, selectedId, stageFilter, kindFilter, searchQuery]);

  const stats = useMemo(() => {
    let pdfCount = 0;
    let imageCount = 0;
    let model3DCount = 0;
    let customCount = 0;

    items.forEach((item) => {
      const k = item.kind || detectStageDesignKind(item.fileName, item.mimeType);
      if (k === 'pdf') pdfCount += 1;
      else if (k === 'image') imageCount += 1;
      else model3DCount += 1;
      if (!item.isOfficialBase) customCount += 1;
    });

    return {
      total: items.length,
      pdfCount,
      imageCount,
      model3DCount,
      customCount
    };
  }, [items]);

  const openUploadModal = () => {
    if (!isAdminAuthorized) return;
    setModalMode('upload');
    setTargetItem(null);
    setFormTitle('');
    setFormDescription('');
    setFormStageTag(stageFilter === 'giza' || stageFilter === 'saqqara' ? stageFilter : 'shared');
    setFormFile(null);
  };

  const openReplaceModal = (item) => {
    if (!isAdminAuthorized || !item) return;
    setModalMode('replace');
    setTargetItem(item);
    setFormTitle(item.title || '');
    setFormDescription(item.description || '');
    setFormStageTag(item.stageTag || 'shared');
    setFormFile(null);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalMode(null);
    setTargetItem(null);
    setFormFile(null);
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!isAdminAuthorized) return;

    setSubmitting(true);
    try {
      if (modalMode === 'upload') {
        const created = await uploadStageDesignDocument({
          file: formFile,
          title: formTitle,
          description: formDescription,
          stageTag: formStageTag,
          actorSession,
          portalRole
        });
        setSelectedId(created.id);
        showToast('success', `"${created.title}" uploaded and synced to Convener Portal.`);
      } else if (modalMode === 'replace' && targetItem) {
        const updated = await replaceStageDesignDocument({
          existingItem: targetItem,
          file: formFile,
          title: formTitle,
          description: formDescription,
          stageTag: formStageTag,
          actorSession,
          portalRole
        });
        setSelectedId(updated.id);
        showToast('success', `"${updated.title}" updated cleanly (v${updated.version}).`);
      }
      setModalMode(null);
      setTargetItem(null);
      setFormFile(null);
    } catch (err) {
      showToast('error', err?.message || 'Unable to save stage design file.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isAdminAuthorized || !deleteTarget) return;
    setDeleting(true);
    try {
      const result = await deleteStageDesignDocument({
        item: deleteTarget,
        actorSession,
        portalRole
      });
      showToast(
        'success',
        result.restoredBase
          ? `Restored original finalized v${OFFICIAL_STAGE_DESIGN_CATALOG.find((x) => x.id === result.deletedId)?.version || 1} asset.`
          : `Deleted "${deleteTarget.title}" successfully.`
      );
      setDeleteTarget(null);
    } catch (err) {
      showToast('error', err?.message || 'Failed to delete document.');
    } finally {
      setDeleting(false);
    }
  };

  const renderKindIcon = (kind) => {
    if (kind === 'pdf') return <FileText className="w-4 h-4 text-[#A91F35]" />;
    if (kind === '3d_html') return <Box className="w-4 h-4 text-[#A91F35]" />;
    if (kind === 'video') return <VideoIcon className="w-4 h-4 text-[#A91F35]" />;
    return <ImageIcon className="w-4 h-4 text-[#A91F35]" />;
  };

  const activeKind = selectedItem
    ? selectedItem.kind || detectStageDesignKind(selectedItem.fileName, selectedItem.mimeType)
    : 'pdf';

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-bold ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="bg-gradient-to-r from-[#A91F35] via-[#8F192C] to-[#741222] rounded-3xl p-5 sm:p-7 text-white shadow-lg border border-[#E6A916]/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#E6A916]/40 text-[11px] font-extrabold uppercase tracking-wider text-[#E6A916]">
              {isAdminAuthorized ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin Studio · Full Management Access
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Convener Read-Only Viewer · Live Admin Sync
                </>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight">
              {isAdminAuthorized
                ? 'DALENZIA 2K26 — Stage Design & Documents'
                : 'DALENZIA 2K26 — Finalized Stage Design Viewer'}
            </h2>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
              {isAdminAuthorized
                ? 'Official 2D blueprints, 3D stage renders, walkthrough video, and multi-page architectural PDFs organized across Giza (STG-01 · FAJR) and Saqqara (STG-02 · UFUQ). Upload, replace versions, or download originals.'
                : 'Inspect the finalized DALENZIA 2K26 stage architecture, interactive 3D walkthrough, backdrop artwork, and full multi-page specification PDFs with zoom, fullscreen, and original download.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span className="px-3 py-2 rounded-xl bg-black/25 border border-white/15 text-xs font-bold text-white/90">
              Sync: {syncSource === 'firestore' ? 'Live Cloud Active' : 'Official Assets Ready'}
            </span>

            {isAdminAuthorized && (
              <button
                type="button"
                onClick={openUploadModal}
                className="px-4 py-2.5 rounded-xl bg-[#E6A916] hover:bg-[#d59a0c] text-[#4B0B16] font-extrabold text-xs sm:text-sm shadow-md transition-all flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                Upload Design / PDF
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Total Designs & Docs
          </div>
          <div className="text-2xl font-black text-[#A91F35] mt-1">{stats.total}</div>
          <div className="text-[11px] text-stone-500 font-semibold mt-0.5">
            {stats.customCount} Admin Uploads + {OFFICIAL_STAGE_DESIGN_CATALOG.length} Master Files
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            PDF Blueprints
          </div>
          <div className="text-2xl font-black text-[#1c1917] mt-1">{stats.pdfCount}</div>
          <div className="text-[11px] text-stone-500 font-semibold mt-0.5">
            High-DPI Multi-Page Viewer
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            2D Artwork & 3D Views
          </div>
          <div className="text-2xl font-black text-[#1c1917] mt-1">
            {stats.imageCount + stats.model3DCount}
          </div>
          <div className="text-[11px] text-stone-500 font-semibold mt-0.5">
            {stats.model3DCount} Interactive 3D / Video · {stats.imageCount} Hi-Res Images
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Stage Coverage
          </div>
          <div className="text-sm font-black text-[#1c1917] mt-1.5">Giza & Saqqara</div>
          <div className="text-[11px] text-stone-500 font-semibold mt-0.5">
            STG-01 (FAJR) · STG-02 (UFUQ)
          </div>
        </div>
      </div>

      {/* Stage & Media Filter Controls */}
      <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Stage Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {STAGE_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStageFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors border ${
                  stageFilter === opt.id
                    ? 'bg-[#A91F35] text-white border-[#A91F35] shadow-xs'
                    : 'bg-[#FAF7F0] text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search designs or PDFs..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-[#FAF7F0] text-xs font-semibold text-[#1c1917] focus:outline-none focus:border-[#A91F35]"
            />
          </div>
        </div>

        {/* Format Type Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mr-1">
            Format:
          </span>
          {[
            { id: 'all', label: 'All Files' },
            { id: 'pdf', label: 'PDF Documents' },
            { id: 'image', label: '2D Images' },
            { id: '3d', label: '3D Walkthrough & Video' }
          ].map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKindFilter(k.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                kindFilter === k.id
                  ? 'bg-[#E6A916]/25 text-[#7A5100] border border-[#E6A916]/50'
                  : 'bg-stone-50 text-stone-600 border border-stone-200 hover:bg-stone-100'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Workspace: Document List + Integrated High-Resolution Viewer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="xl:col-span-4 space-y-2.5 max-h-[76vh] overflow-y-auto pr-0.5">
          {filteredItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-xs text-stone-500 font-semibold">
              No stage designs match the selected filter.
            </div>
          ) : (
            filteredItems.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              const stageMeta = getStageDisplayMeta(item.stageTag);
              const k = item.kind || detectStageDesignKind(item.fileName, item.mimeType);

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`cursor-pointer rounded-2xl p-4 border transition-all bg-white ${
                    isSelected
                      ? 'border-[#A91F35] ring-2 ring-[#A91F35]/15 shadow-sm'
                      : 'border-stone-200 hover:border-[#A91F35]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="p-2 rounded-xl bg-[#F7F3E9] border border-[#E6A916]/30 shrink-0 mt-0.5">
                        {renderKindIcon(k)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-[#1c1917] leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-stone-500 line-clamp-2 mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Metadata Badges */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${stageMeta.badgeClass}`}
                    >
                      {stageMeta.shortLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-bold">
                      v{item.version || 1}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-semibold">
                      {formatFileSize(item.fileSizeBytes)}
                    </span>
                    {item.isOfficialBase && (
                      <span className="px-2 py-0.5 rounded-full bg-[#A91F35]/10 text-[#A91F35] text-[10px] font-bold">
                        Official Master
                      </span>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-stone-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => triggerOriginalFileDownload(item)}
                      className="text-[11px] font-bold text-[#A91F35] hover:underline inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>

                    {isAdminAuthorized && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openReplaceModal(item)}
                          className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Update / Replace
                        </button>

                        {(!item.isOfficialBase || item.hasCloudOverride) && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            {item.isOfficialBase ? (
                              <>
                                <RotateCcw className="w-3 h-3" />
                                Restore v1
                              </>
                            ) : (
                              <>
                                <Trash2 className="w-3 h-3" />
                                Delete
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Integrated Viewer */}
        <div className="xl:col-span-8 space-y-3">
          {selectedItem && (
            <>
              <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#A91F35]">
                      Active Preview
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F7F3E9] border border-[#E6A916]/40 text-[10px] font-bold text-[#7A5100]">
                      Version {selectedItem.version || 1}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                        getStageDisplayMeta(selectedItem.stageTag).badgeClass
                      }`}
                    >
                      {getStageDisplayMeta(selectedItem.stageTag).label}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-serif font-black text-[#1c1917] mt-0.5">
                    {selectedItem.title}
                  </h3>
                  <p className="text-xs text-stone-600 mt-0.5">{selectedItem.description}</p>
                </div>

                {selectedItem.updatedAtIso && (
                  <div className="text-[11px] text-stone-500 font-semibold shrink-0 text-right">
                    <div>Updated By: {selectedItem.updatedBy || 'Admin Studio'}</div>
                    <div>{new Date(selectedItem.updatedAtIso).toLocaleDateString()}</div>
                  </div>
                )}
              </div>

              {activeKind === 'pdf' ? (
                <PdfDesignViewer item={selectedItem} />
              ) : (
                <HighResMediaViewer item={selectedItem} />
              )}
            </>
          )}
        </div>
      </div>

      {/* Admin Upload / Replace Modal */}
      {isAdminAuthorized && modalMode && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-stone-200 shadow-2xl overflow-hidden">
            <div className="bg-[#A91F35] px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                {modalMode === 'upload' ? (
                  <Upload className="w-5 h-5 text-[#E6A916]" />
                ) : (
                  <RefreshCw className="w-5 h-5 text-[#E6A916]" />
                )}
                <h3 className="text-base font-serif font-black">
                  {modalMode === 'upload'
                    ? 'Upload Stage Design / Official PDF'
                    : `Update / Replace (v${targetItem?.version || 1})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Document / Design Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Giza Stage Lighting Layout Blueprint"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-[#FAF7F0] text-sm font-semibold focus:outline-none focus:border-[#A91F35]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Assigned Festival Stage *
                </label>
                <select
                  value={formStageTag}
                  onChange={(e) => setFormStageTag(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-[#FAF7F0] text-sm font-semibold focus:outline-none focus:border-[#A91F35]"
                >
                  <option value="shared">All Stages · Main Concept (Giza & Saqqara)</option>
                  <option value="giza">Giza · STG-01 (formerly FAJR)</option>
                  <option value="saqqara">Saqqara · STG-02 (formerly UFUQ)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Description & Technical Notes
                </label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Stage measurements, rigging instructions, lighting details, or revision summary..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-[#FAF7F0] text-sm font-medium focus:outline-none focus:border-[#A91F35]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  {modalMode === 'upload'
                    ? 'Select File (PDF, PNG, JPG, WEBP, MP4, HTML) *'
                    : 'Optional Replacement File (leave blank to update details only)'}
                </label>
                <input
                  type="file"
                  required={modalMode === 'upload'}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.mp4,.html,.htm"
                  onChange={(e) => setFormFile(e.target.files?.[0] || null)}
                  className="w-full text-xs font-semibold text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#A91F35] file:text-white hover:file:bg-[#8E182B]"
                />
                {formFile && (
                  <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                    Selected: {formFile.name} ({formatFileSize(formFile.size)})
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-bold shadow-sm disabled:opacity-60"
                >
                  {submitting
                    ? 'Uploading to Firebase...'
                    : modalMode === 'upload'
                    ? 'Publish Design'
                    : 'Save Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Explicit Delete / Restore Confirmation Modal */}
      {isAdminAuthorized && deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-red-50 text-red-600">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-serif font-black text-[#1c1917]">
                  {deleteTarget.isOfficialBase
                    ? 'Restore Original Master File?'
                    : 'Confirm Document Deletion'}
                </h3>
                <p className="text-xs text-stone-500">
                  {deleteTarget.isOfficialBase
                    ? 'This removes the custom Admin override and restores the original v1 file.'
                    : 'This permanently deletes the uploaded file from Firebase Storage and Convener view.'}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FAF7F0] border border-stone-200 text-xs font-bold text-[#1c1917]">
              {deleteTarget.title}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm disabled:opacity-60"
              >
                {deleting
                  ? 'Processing...'
                  : deleteTarget.isOfficialBase
                  ? 'Restore Original'
                  : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
