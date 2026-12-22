import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Image as ImageIcon,
  Download,
  Printer,
  Eye,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  Search,
  Layers,
  Package,
  X,
  Loader2,
  AlertCircle,
  PlusCircle,
  Trash2
} from 'lucide-react';
import { festivalStore } from '../data/festivalStore';
import {
  POSTER_WIDTH,
  POSTER_HEIGHT,
  RESULT_POSTER_TEMPLATES,
  getSavedTemplateMap,
  saveProgrammeTemplateChoice,
  resolveTemplateForProgramme,
  buildPosterDataPayload,
  renderResultPosterToDataUrl,
  downloadResultPosterPng,
  printResultPosterPng,
  downloadBatchResultPostersZip
} from '../../services/resultPosterRenderer';

export default function ResultPosterStudioPanel({
  posters = [],
  onToast,
  actorSession = null,
  portalRole = 'MAIN_ADMIN'
}) {
  const actorName =
    actorSession?.name ||
    actorSession?.fullName ||
    (portalRole === 'CONVENER' ? 'Festival Convener' : 'Main Admin');
  const [competitions, setCompetitions] = useState(() =>
    festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })
  );
  const [hasDemo79, setHasDemo79] = useState(() =>
    typeof festivalStore.hasDemoTestProgramme79 === 'function' ? festivalStore.hasDemoTestProgramme79() : false
  );
  const [templateMap, setTemplateMap] = useState(() => getSavedTemplateMap());
  const [selectedGalleryTemplateId, setSelectedGalleryTemplateId] = useState('r1');
  const [programmeFilter, setProgrammeFilter] = useState('published'); // 'published' | 'all'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Generated poster preview cache: { [programmeId]: { dataUrl, templateId, generatedAt } }
  const [generatedMap, setGeneratedMap] = useState({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 });
  const [batchZipBusy, setBatchZipBusy] = useState(false);
  const [busyCompId, setBusyCompId] = useState('');

  // Full Preview Modal (real published programme)
  const [previewModal, setPreviewModal] = useState(null); // { item, templateId, dataUrl }
  const [previewRendering, setPreviewRendering] = useState(false);

  // Ephemeral Demo Preview Modal (never writes to Firebase or festivalStore)
  const [demoModal, setDemoModal] = useState(null); // { templateId, mode: 'individual' | 'group', dataUrl }
  const [demoRendering, setDemoRendering] = useState(false);

  const buildDemoPayload = useCallback((mode = 'individual') => {
    if (mode === 'group') {
      return {
        resultNumber: '02',
        categoryName: 'GENERAL',
        programmeName: 'BURDA GROUP',
        isGroup: true,
        winners: [
          { rank: 1, name: 'Hashim', team: 'HIKMORA', isGroup: true },
          { rank: 2, name: 'Noufal', team: 'NAJMOVA', isGroup: true }
        ]
      };
    }
    return {
      resultNumber: '01',
      categoryName: 'SENIOR',
      programmeName: 'ELOCUTION ARABIC',
      isGroup: false,
      winners: [
        { rank: 1, name: 'Muhammed Irfan', team: 'HIKMORA', isGroup: false },
        { rank: 2, name: 'Noufal K', team: 'NAJMOVA', isGroup: false },
        { rank: 3, name: 'Aflah Tirur', team: 'NAJMOVA', isGroup: false }
      ]
    };
  }, []);

  const handleOpenDemoPreview = useCallback(
    async (templateId = selectedGalleryTemplateId, mode = 'individual') => {
      setDemoRendering(true);
      setDemoModal((prev) => ({
        templateId,
        mode,
        dataUrl: prev?.templateId === templateId && prev?.mode === mode ? prev.dataUrl : null
      }));
      try {
        const data = buildDemoPayload(mode);
        const dataUrl = await renderResultPosterToDataUrl({ templateId, data });
        setDemoModal({ templateId, mode, dataUrl });
      } catch (err) {
        onToast?.(err?.message || 'Unable to render demo poster preview.');
      } finally {
        setDemoRendering(false);
      }
    },
    [selectedGalleryTemplateId, buildDemoPayload, onToast]
  );

  const handleDownloadDemoPng = useCallback(async () => {
    if (!demoModal) return;
    try {
      const data = buildDemoPayload(demoModal.mode);
      const res = await downloadResultPosterPng({ templateId: demoModal.templateId, data });
      onToast?.(`Downloaded demo preview ${res.filename} (${POSTER_WIDTH}×${POSTER_HEIGHT} px)`);
    } catch (err) {
      onToast?.(err?.message || 'Unable to download demo PNG.');
    }
  }, [demoModal, buildDemoPayload, onToast]);

  useEffect(() => {
    const sync = () => {
      setCompetitions(festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' }));
      if (typeof festivalStore.hasDemoTestProgramme79 === 'function') {
        setHasDemo79(festivalStore.hasDemoTestProgramme79());
      }
    };
    const unsub = festivalStore.subscribe(sync);
    return () => unsub();
  }, []);

  const handleCreateDemo79 = () => {
    const res = festivalStore.createDemoTestProgramme79(actorName);
    if (res?.success) {
      setHasDemo79(true);
      setProgrammeFilter('published');
      onToast?.('Demo Programme #79 added with a published result! Check Posters, Results & Scoring, and Public Results.');
    }
  };

  const handleDeleteDemo79 = () => {
    const ok = window.confirm(
      'Delete Demo Programme #79 and its demo result/poster? All 78 official programmes and genuine records will remain untouched.'
    );
    if (!ok) return;
    festivalStore.deleteDemoTestProgramme79(actorName);
    setHasDemo79(false);
    setGeneratedMap((prev) => {
      const next = { ...prev };
      delete next['PRG-DEMO-79'];
      return next;
    });
    onToast?.('Demo Programme #79 deleted cleanly. Restored 78 official programmes.');
  };

  // Map published posters strictly in chronological publication order (01, 02, 03, ..., N)
  const publishedByCompId = useMemo(() => {
    const map = new Map();
    const parsePubTs = (p) => {
      const raw = p?.publishedAtIso || p?.publishedAt || p?.createdAt || 0;
      const ts = Date.parse(raw);
      return Number.isNaN(ts) ? 0 : ts;
    };
    const sorted = [...(posters || [])].sort((a, b) => {
      const diff = parsePubTs(a) - parsePubTs(b);
      if (diff !== 0) return diff;
      return String(a?.competitionCode || a?.competitionId || '').localeCompare(
        String(b?.competitionCode || b?.competitionId || '')
      );
    });
    let seq = 0;
    sorted.forEach((p) => {
      if (!p) return;
      const cid = p.competitionId || p.id;
      if (!cid || map.has(cid)) return;
      seq += 1;
      map.set(cid, {
        poster: p,
        resultNumber: seq
      });
    });
    return map;
  }, [posters]);

  // All 78 official programmes enriched with published result status + strict 10-per-template auto mapping
  const enrichedProgrammes = useMemo(() => {
    return (competitions || []).map((comp, idx) => {
      const compId = comp.competitionId || comp.id;
      const pubEntry =
        publishedByCompId.get(compId) ||
        publishedByCompId.get(comp.id) ||
        Array.from(publishedByCompId.values()).find(
          (v) => v.poster?.competitionCode && v.poster.competitionCode === (comp.competitionCode || comp.code)
        ) ||
        null;
      const finalResultNum = pubEntry ? pubEntry.resultNumber : idx + 1;
      const autoTemplateBlockIdx = Math.floor(Math.max(0, finalResultNum - 1) / 10);
      const assignedTpl = resolveTemplateForProgramme(compId, autoTemplateBlockIdx, templateMap);
      return {
        comp,
        compId,
        code: comp.competitionCode || comp.code || `PRG-${idx + 1}`,
        title: comp.competitionTitle || comp.title || comp.name || 'Programme',
        category: comp.category || 'Students',
        type: comp.type || 'Individual',
        isPublished: Boolean(pubEntry),
        poster: pubEntry?.poster || null,
        resultNumber: finalResultNum,
        charterIndex: idx,
        templateId: assignedTpl.id,
        templateName: assignedTpl.shortName
      };
    });
  }, [competitions, publishedByCompId, templateMap]);

  const publishedProgrammes = useMemo(
    () =>
      enrichedProgrammes
        .filter((p) => p.isPublished)
        .sort((a, b) => a.resultNumber - b.resultNumber),
    [enrichedProgrammes]
  );

  const visibleProgrammes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedProgrammes
      .filter((p) => {
        if (programmeFilter === 'published' && !p.isPublished) return false;
        if (categoryFilter !== 'all' && String(p.category).toLowerCase() !== categoryFilter.toLowerCase()) {
          return false;
        }
        if (q) {
          return (
            p.title.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPublished && b.isPublished) return a.resultNumber - b.resultNumber;
        if (a.isPublished && !b.isPublished) return -1;
        if (!a.isPublished && b.isPublished) return 1;
        return a.charterIndex - b.charterIndex;
      });
  }, [enrichedProgrammes, programmeFilter, categoryFilter, searchQuery]);

  const handleAssignTemplate = useCallback(
    (compId, templateId) => {
      const next = saveProgrammeTemplateChoice(compId, templateId);
      setTemplateMap({ ...next });
      // Clear cached preview for this programme so Regenerate/Preview uses the new template immediately
      setGeneratedMap((prev) => {
        if (!prev[compId]) return prev;
        const copy = { ...prev };
        delete copy[compId];
        return copy;
      });
    },
    []
  );

  const handleRenderSingle = useCallback(
    async (item, overrideTemplateId = null) => {
      if (!item?.isPublished || !item?.poster) return null;
      const tplId = overrideTemplateId || item.templateId;
      const payload = buildPosterDataPayload(item.poster, item.comp, item.resultNumber);
      const dataUrl = await renderResultPosterToDataUrl({ templateId: tplId, data: payload });
      setGeneratedMap((prev) => ({
        ...prev,
        [item.compId]: {
          dataUrl,
          templateId: tplId,
          generatedAt: new Date().toISOString()
        }
      }));
      return { dataUrl, payload, templateId: tplId };
    },
    []
  );

  // Automatically render live 1080x1440 thumbnails for newly published or updated posters
  useEffect(() => {
    let cancelled = false;
    const autoRender = async () => {
      for (const item of publishedProgrammes) {
        if (cancelled) return;
        const ver = item.poster?.version || item.poster?.publishedAtIso || '1';
        const existing = generatedMap[item.compId];
        if (existing && existing.templateId === item.templateId && existing.version === ver) {
          continue;
        }
        try {
          const payload = buildPosterDataPayload(item.poster, item.comp, item.resultNumber);
          const dataUrl = await renderResultPosterToDataUrl({
            templateId: item.templateId,
            data: payload
          });
          if (cancelled) return;
          setGeneratedMap((prev) => ({
            ...prev,
            [item.compId]: {
              dataUrl,
              templateId: item.templateId,
              version: ver,
              generatedAt: new Date().toISOString()
            }
          }));
        } catch {
          // non-fatal thumbnail fallback
        }
      }
    };
    if (publishedProgrammes.length > 0) {
      autoRender();
    }
    return () => {
      cancelled = true;
    };
  }, [publishedProgrammes]);

  const handlePublishReadyProgramme = (item) => {
    if (!item?.compId || item.isPublished) return;
    try {
      const res = festivalStore.approveAndPublishResult(
        item.compId,
        { role: portalRole === 'CONVENER' ? 'CONVENER' : 'MAIN_ADMIN', name: actorName },
        `Published from Posters & Templates (${item.templateId.toUpperCase()})`
      );
      if (res?.success) {
        onToast?.(`Published result & 1080×1440 poster for ${item.title}! Now live across Team Leader, Student, and QR Scan pages.`);
      } else {
        onToast?.(res?.error || 'Result must be verified in Results & Scoring before publishing.');
      }
    } catch (err) {
      onToast?.(err?.message || 'Unable to publish result from Posters & Templates.');
    }
  };

  const handleOpenPreview = async (item, overrideTemplateId = null) => {
    if (!item?.isPublished) return;
    const tplId = overrideTemplateId || item.templateId;
    setPreviewRendering(true);
    setPreviewModal({
      item,
      templateId: tplId,
      dataUrl: generatedMap[item.compId]?.templateId === tplId ? generatedMap[item.compId].dataUrl : null
    });
    try {
      const rendered = await handleRenderSingle(item, tplId);
      if (rendered) {
        setPreviewModal({
          item,
          templateId: tplId,
          dataUrl: rendered.dataUrl
        });
      }
    } catch (err) {
      onToast?.(err?.message || 'Unable to render poster preview.');
    } finally {
      setPreviewRendering(false);
    }
  };

  const handleDownloadSingle = async (item, overrideTemplateId = null) => {
    if (!item?.isPublished || !item?.poster) return;
    setBusyCompId(item.compId);
    try {
      const tplId = overrideTemplateId || item.templateId;
      const payload = buildPosterDataPayload(item.poster, item.comp, item.resultNumber);
      const res = await downloadResultPosterPng({ templateId: tplId, data: payload });
      onToast?.(`Downloaded ${res.filename} (${POSTER_WIDTH}×${POSTER_HEIGHT} px)`);
    } catch (err) {
      onToast?.(err?.message || 'Failed to download PNG poster.');
    } finally {
      setBusyCompId('');
    }
  };

  const handlePrintSingle = async (item, overrideTemplateId = null) => {
    if (!item?.isPublished || !item?.poster) return;
    setBusyCompId(item.compId);
    try {
      const tplId = overrideTemplateId || item.templateId;
      const payload = buildPosterDataPayload(item.poster, item.comp, item.resultNumber);
      await printResultPosterPng({ templateId: tplId, data: payload });
    } catch (err) {
      onToast?.(err?.message || 'Unable to open print window.');
    } finally {
      setBusyCompId('');
    }
  };

  const handleGenerateAllPosters = async () => {
    if (publishedProgrammes.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    setBulkProgress({ done: 0, total: publishedProgrammes.length });
    try {
      for (let i = 0; i < publishedProgrammes.length; i += 1) {
        await handleRenderSingle(publishedProgrammes[i]);
        setBulkProgress({ done: i + 1, total: publishedProgrammes.length });
      }
      onToast?.(`Generated ${publishedProgrammes.length} official 1080×1440 result poster(s).`);
    } catch (err) {
      onToast?.(err?.message || 'Bulk poster generation encountered an error.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (publishedProgrammes.length === 0 || batchZipBusy) return;
    setBatchZipBusy(true);
    setBulkProgress({ done: 0, total: publishedProgrammes.length });
    try {
      const batchItems = publishedProgrammes.map((item) => ({
        programmeId: item.compId,
        templateId: item.templateId,
        data: buildPosterDataPayload(item.poster, item.comp, item.resultNumber)
      }));
      const res = await downloadBatchResultPostersZip(batchItems, (done, total) => {
        setBulkProgress({ done, total });
      });
      onToast?.(`Batch downloaded ${res.count} posters (${res.filename}).`);
    } catch (err) {
      onToast?.(err?.message || 'Failed to create batch ZIP.');
    } finally {
      setBatchZipBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ================================================================= */}
      {/* HEADER & BULK GENERATION BAR                                      */}
      {/* ================================================================= */}
      <div className="rounded-3xl bg-gradient-to-r from-[#7A1426] via-[#A91F35] to-[#6D1121] text-white p-5 sm:p-6 shadow-md border border-[#E6A916]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#E6A916]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>8 OFFICIAL TEMPLATES · {competitions.length} PROGRAMMES · {POSTER_WIDTH}×{POSTER_HEIGHT} PX</span>
          </div>
          <h2 className="text-xl font-serif font-black tracking-tight">
            Official Result Poster Studio
          </h2>
          <p className="text-xs text-[#F7F3E9]/85">
            Assign any of the 8 original DALENZIA templates per programme, preview exact 1080×1440 px Metropolis-typeset posters, and export individual or batch PNGs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenDemoPreview(selectedGalleryTemplateId, 'individual')}
            className="px-4 py-2.5 rounded-xl bg-white text-[#A91F35] hover:bg-[#F7F3E9] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Demo Preview</span>
          </button>

          <button
            type="button"
            disabled={publishedProgrammes.length === 0 || bulkBusy}
            onClick={handleGenerateAllPosters}
            className="px-4 py-2.5 rounded-xl bg-[#E6A916] hover:bg-[#d89c0e] text-[#4B0B16] text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
          >
            {bulkBusy ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generating ({bulkProgress.done}/{bulkProgress.total})</span>
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5" />
                <span>Generate All Result Posters ({publishedProgrammes.length})</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={publishedProgrammes.length === 0 || batchZipBusy}
            onClick={handleDownloadAllZip}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {batchZipBusy ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E6A916]" />
                <span>Packing ZIP ({bulkProgress.done}/{bulkProgress.total})</span>
              </>
            ) : (
              <>
                <Package className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Batch Download ZIP</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* DEMO TEST PROGRAMME (#79) — ONE-CLICK ADD & ONE-CLICK DELETE BAR  */}
      {/* ================================================================= */}
      <div
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          hasDemo79
            ? 'bg-amber-50 border-amber-300 text-amber-950'
            : 'bg-white border-[#A91F35]/20 text-stone-800'
        }`}
      >
        <div className="space-y-0.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A91F35] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>
              {hasDemo79
                ? 'Demo Test Programme (#79) is Active (Testing Only)'
                : 'Test Full Result Flow — Demo Programme (#79)'}
            </span>
          </div>
          <p className="text-xs text-stone-600">
            {hasDemo79
              ? 'Programme #79 (DEMO-79) is published live for testing posters, scoring, and public results. Delete it anytime to restore the exact 78 official programmes.'
              : 'Add a temporary 79th Demo Programme with a published result to verify how real results & posters work end-to-end. You can delete #79 anytime in one click.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!hasDemo79 ? (
            <button
              type="button"
              onClick={handleCreateDemo79}
              className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <PlusCircle className="w-4 h-4 text-[#E6A916]" />
              <span>Add Demo Programme #79</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDeleteDemo79}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Demo Programme #79</span>
            </button>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 8 ORIGINAL POSTER TEMPLATES GALLERY (r1 – r8)                     */}
      {/* ================================================================= */}
      <div className="rounded-3xl bg-[#FAF7F0] border border-[#A91F35]/15 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-serif font-black text-stone-900 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#A91F35]" />
              <span>Original Result Poster Templates (8 Designs · 1080×1440)</span>
            </h3>
            <p className="text-[11px] text-stone-600 mt-0.5">
              Select a template to inspect, or assign templates individually to any of the {competitions.length} official programmes below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-white border border-[#E6A916]/50 text-[11px] font-bold text-[#A91F35]">
              Active Gallery Selection: {RESULT_POSTER_TEMPLATES.find((t) => t.id === selectedGalleryTemplateId)?.name}
            </span>
            <button
              type="button"
              onClick={() => handleOpenDemoPreview(selectedGalleryTemplateId, 'individual')}
              className="px-3.5 py-1.5 rounded-full bg-[#A91F35] hover:bg-[#8E182B] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Eye className="w-3.5 h-3.5 text-[#E6A916]" />
              <span>Test Demo Render ({selectedGalleryTemplateId.toUpperCase()})</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {RESULT_POSTER_TEMPLATES.map((tpl) => {
            const isSelected = selectedGalleryTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedGalleryTemplateId(tpl.id)}
                className={`group text-left rounded-2xl overflow-hidden border-2 transition-all cursor-pointer bg-white ${
                  isSelected
                    ? 'border-[#A91F35] ring-2 ring-[#E6A916]/60 shadow-md scale-[1.02]'
                    : 'border-stone-200 hover:border-[#A91F35]/50'
                }`}
              >
                <div className="relative aspect-[3/4] w-full bg-stone-100 overflow-hidden">
                  <img
                    src={tpl.previewUrl}
                    alt={tpl.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#A91F35] text-white flex items-center justify-center shadow">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <div className="px-2 py-1.5 text-center">
                  <div className="text-[10px] font-extrabold text-stone-800 truncate">{tpl.shortName}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 78 OFFICIAL PROGRAMMES TEMPLATE ASSIGNMENT & POSTER CONTROLS      */}
      {/* ================================================================= */}
      <div className="rounded-3xl bg-white border border-stone-200 shadow-2xs p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-stone-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setProgrammeFilter('published')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                programmeFilter === 'published'
                  ? 'bg-[#A91F35] text-white'
                  : 'bg-[#F7F3E9] text-stone-700 hover:bg-stone-200'
              }`}
            >
              Published Results ({publishedProgrammes.length})
            </button>
            <button
              type="button"
              onClick={() => setProgrammeFilter('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                programmeFilter === 'all'
                  ? 'bg-[#A91F35] text-white'
                  : 'bg-[#F7F3E9] text-stone-700 hover:bg-stone-200'
              }`}
            >
              All {competitions.length} Official Programmes
            </button>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700"
            >
              <option value="all">All Categories</option>
              <option value="Sub Junior">Sub Junior</option>
              <option value="Junior">Junior</option>
              <option value="Senior">Senior</option>
              <option value="General">General</option>
            </select>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search programme or code..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-800 focus:outline-none focus:border-[#A91F35]"
            />
          </div>
        </div>

        {visibleProgrammes.length === 0 ? (
          <div className="p-10 text-center bg-[#F7F3E9]/60 rounded-2xl border border-dashed border-stone-300 space-y-2">
            <AlertCircle className="w-8 h-8 text-[#A91F35]/50 mx-auto" />
            <h4 className="text-sm font-serif font-bold text-stone-800">
              {programmeFilter === 'published' && publishedProgrammes.length === 0
                ? 'No Published Results Yet'
                : 'No Programmes Match Your Filter'}
            </h4>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              {programmeFilter === 'published' && publishedProgrammes.length === 0
                ? 'Switch to "All Official Programmes" to pre-assign poster templates to any of the 78 programmes. Posters will automatically populate once results are officially published.'
                : 'Try clearing your search or changing the category filter.'}
            </p>
            {programmeFilter === 'published' && publishedProgrammes.length === 0 && (
              <button
                type="button"
                onClick={() => setProgrammeFilter('all')}
                className="mt-1 px-4 py-2 rounded-full bg-[#A91F35] text-white text-xs font-bold cursor-pointer"
              >
                Assign Templates Across All {competitions.length} Programmes
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleProgrammes.map((item) => {
              const cached = generatedMap[item.compId];
              const isBusy = busyCompId === item.compId;
              const previewImg =
                cached?.templateId === item.templateId
                  ? cached.dataUrl
                  : RESULT_POSTER_TEMPLATES.find((t) => t.id === item.templateId)?.previewUrl;

              return (
                <div
                  key={item.compId}
                  className="rounded-2xl border border-stone-200 hover:border-[#A91F35]/40 bg-[#FAF7F0]/50 p-4 flex flex-col justify-between gap-3 transition-all"
                >
                  <div className="flex items-start gap-3">
                    {/* 3:4 Mini Poster Thumbnail */}
                    <div
                      onClick={() => item.isPublished && handleOpenPreview(item)}
                      className={`w-20 shrink-0 aspect-[3/4] rounded-xl overflow-hidden border border-stone-200 bg-white shadow-2xs ${
                        item.isPublished ? 'cursor-pointer hover:ring-2 hover:ring-[#A91F35]' : ''
                      }`}
                    >
                      <img src={previewImg} alt={item.title} className="w-full h-full object-cover" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] font-extrabold px-2 py-0.5 rounded bg-white border border-stone-200 text-[#A91F35]">
                          {item.code}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            item.isPublished
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          {item.isPublished ? `Result #${String(item.resultNumber).padStart(2, '0')}` : 'Awaiting Result'}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-stone-900 leading-snug line-clamp-2">
                        {item.title}
                      </h4>
                      <div className="text-[11px] font-semibold text-stone-500">
                        {item.category} · {item.type}
                      </div>
                      {item.isPublished && item.poster?.publishedAt && (
                        <div className="text-[10px] font-medium text-emerald-700">
                          Generated: {item.poster.publishedAt}
                        </div>
                      )}

                      {/* Per-Programme Template Selector */}
                      <div className="pt-1 flex items-center gap-1.5">
                        <select
                          value={item.templateId}
                          onChange={(e) => handleAssignTemplate(item.compId, e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-[11px] font-bold text-stone-800 focus:outline-none focus:border-[#A91F35]"
                        >
                          {RESULT_POSTER_TEMPLATES.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAssignTemplate(item.compId, selectedGalleryTemplateId)}
                          title="Apply currently selected gallery template"
                          className="px-2 py-1.5 rounded-lg bg-[#F7F3E9] hover:bg-[#E6A916]/30 border border-[#E6A916]/40 text-[10px] font-extrabold text-[#A91F35] cursor-pointer shrink-0"
                        >
                          Use {selectedGalleryTemplateId.toUpperCase()}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Poster Actions (Enabled for Published Programmes; Publish button if Verified & Ready) */}
                  <div className="pt-2 border-t border-stone-200/70 flex flex-wrap items-center gap-1.5">
                    {!item.isPublished &&
                      (item.comp?.calculationStatus === 'Calculated' ||
                        item.comp?.status === 'VERIFIED' ||
                        item.comp?.status === 'READY_FOR_APPROVAL') && (
                        <button
                          type="button"
                          onClick={() => handlePublishReadyProgramme(item)}
                          className="w-full mb-1 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Publish Approved Poster &amp; Result</span>
                        </button>
                      )}
                    <button
                      type="button"
                      disabled={!item.isPublished || isBusy}
                      onClick={() => handleOpenPreview(item)}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-white hover:bg-[#F7F3E9] border border-[#A91F35]/25 text-[#A91F35] text-[11px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      disabled={!item.isPublished || isBusy}
                      onClick={() => handleDownloadSingle(item)}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </button>
                    <button
                      type="button"
                      disabled={!item.isPublished || isBusy}
                      onClick={() => handlePrintSingle(item)}
                      title="Print 1080×1440 Poster"
                      className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-[11px] font-bold inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!item.isPublished || isBusy}
                      onClick={() => handleRenderSingle(item)}
                      title="Regenerate poster from latest published result"
                      className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-[11px] font-bold inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* FULL-RESOLUTION 1080x1440 POSTER PREVIEW MODAL                    */}
      {/* ================================================================= */}
      {previewModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-hidden shadow-2xl border border-[#A91F35]/20 flex flex-col">
            <div className="px-5 py-3.5 bg-[#A91F35] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#E6A916]">
                  1080 × 1440 PX OFFICIAL RESULT POSTER PREVIEW
                </div>
                <h3 className="font-serif font-bold text-sm sm:text-base truncate">
                  Result #{String(previewModal.item.resultNumber).padStart(2, '0')} — {previewModal.item.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F7F3E9] grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Exact 3:4 Rendered Canvas Image */}
              <div className="lg:col-span-7 flex justify-center">
                <div className="w-full max-w-[420px] aspect-[3/4] rounded-2xl overflow-hidden shadow-xl border border-stone-300 bg-white flex items-center justify-center">
                  {previewRendering || !previewModal.dataUrl ? (
                    <div className="flex flex-col items-center gap-2 text-[#A91F35]">
                      <Loader2 className="w-7 h-7 animate-spin" />
                      <span className="text-xs font-bold">Rendering 1080×1440 PNG...</span>
                    </div>
                  ) : (
                    <img
                      src={previewModal.dataUrl}
                      alt={previewModal.item.title}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              </div>

              {/* Quick Template Switcher & Export Controls */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#A91F35]">
                    Switch Template (Instant Preview)
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {RESULT_POSTER_TEMPLATES.map((tpl) => {
                      const active = previewModal.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            handleAssignTemplate(previewModal.item.compId, tpl.id);
                            handleOpenPreview(previewModal.item, tpl.id);
                          }}
                          className={`rounded-xl overflow-hidden border-2 cursor-pointer ${
                            active ? 'border-[#A91F35] ring-2 ring-[#E6A916]/60' : 'border-stone-200'
                          }`}
                        >
                          <img src={tpl.previewUrl} alt={tpl.shortName} className="w-full aspect-[3/4] object-cover" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(previewModal.item, previewModal.templateId)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <Download className="w-4 h-4 text-[#E6A916]" />
                    <span>Download PNG (1080 × 1440 px)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintSingle(previewModal.item, previewModal.templateId)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#F7F3E9] hover:bg-[#E6A916]/25 border border-[#A91F35]/20 text-[#A91F35] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Poster</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(previewModal.item, previewModal.templateId)}
                    className="w-full py-2 px-4 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Regenerate from Latest Published Data</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ================================================================= */}
      {/* LIVE DEMO PREVIEW MODAL (EPHEMERAL — NEVER SAVED TO FIREBASE)     */}
      {/* ================================================================= */}
      {demoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setDemoModal(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-stone-200 max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#7A1426] to-[#A91F35] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#E6A916]">
                  DEMO PREVIEW ONLY · NOT SAVED TO FIREBASE · {POSTER_WIDTH}×{POSTER_HEIGHT} PX
                </div>
                <h3 className="font-serif font-bold text-sm sm:text-base truncate">
                  Template {demoModal.templateId.toUpperCase()} — {demoModal.mode === 'group' ? 'Group Item (Group Leader Only)' : 'Individual Item'} Live Render Test
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDemoModal(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F7F3E9] grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Rendered 1080x1440 Demo Canvas */}
              <div className="lg:col-span-7 flex justify-center">
                <div className="w-full max-w-[420px] aspect-[3/4] rounded-2xl overflow-hidden shadow-xl border border-stone-300 bg-white flex items-center justify-center">
                  {demoRendering || !demoModal.dataUrl ? (
                    <div className="flex flex-col items-center gap-2 text-[#A91F35]">
                      <Loader2 className="w-7 h-7 animate-spin" />
                      <span className="text-xs font-bold">Rendering 1080×1440 Demo PNG...</span>
                    </div>
                  ) : (
                    <img
                      src={demoModal.dataUrl}
                      alt={`Demo Preview ${demoModal.templateId}`}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              </div>

              {/* Demo Mode & Template Switcher */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-amber-50 border border-amber-300/70 p-3.5 text-[11px] text-amber-950 leading-relaxed">
                  <strong>Demo Preview Only:</strong> Sample names are shown purely to verify font alignment, layout, and 1080×1440 PNG quality. Nothing is saved to Firebase. Once real programme results are published, official posters auto-populate automatically.
                </div>

                {/* Individual vs Group Demo Toggle */}
                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#A91F35]">
                    Preview Layout Mode
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenDemoPreview(demoModal.templateId, 'individual')}
                      className={`py-2 px-3 rounded-xl text-xs font-extrabold border cursor-pointer transition-all ${
                        demoModal.mode === 'individual'
                          ? 'bg-[#A91F35] text-white border-[#A91F35]'
                          : 'bg-[#FAF7F0] text-stone-700 border-stone-200 hover:border-[#A91F35]/40'
                      }`}
                    >
                      Individual Item
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDemoPreview(demoModal.templateId, 'group')}
                      className={`py-2 px-3 rounded-xl text-xs font-extrabold border cursor-pointer transition-all ${
                        demoModal.mode === 'group'
                          ? 'bg-[#A91F35] text-white border-[#A91F35]'
                          : 'bg-[#FAF7F0] text-stone-700 border-stone-200 hover:border-[#A91F35]/40'
                      }`}
                    >
                      Group Item (Leader)
                    </button>
                  </div>
                </div>

                {/* All 8 Templates Switcher */}
                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#A91F35]">
                    Switch Template (All 8 Designs)
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {RESULT_POSTER_TEMPLATES.map((tpl) => {
                      const active = demoModal.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            setSelectedGalleryTemplateId(tpl.id);
                            handleOpenDemoPreview(tpl.id, demoModal.mode);
                          }}
                          className={`rounded-xl overflow-hidden border-2 cursor-pointer ${
                            active ? 'border-[#A91F35] ring-2 ring-[#E6A916]/60' : 'border-stone-200'
                          }`}
                        >
                          <img src={tpl.previewUrl} alt={tpl.shortName} className="w-full aspect-[3/4] object-cover" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
                  <button
                    type="button"
                    disabled={demoRendering}
                    onClick={handleDownloadDemoPng}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <Download className="w-4 h-4 text-[#E6A916]" />
                    <span>Download Demo PNG (1080 × 1440 px)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoModal(null)}
                    className="w-full py-2 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    Close Demo Preview
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
