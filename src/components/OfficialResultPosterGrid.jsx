import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Eye,
  X,
  Trophy,
  Loader2,
  Printer,
  Calendar,
  Sparkles
} from 'lucide-react';
import {
  POSTER_WIDTH,
  POSTER_HEIGHT,
  resolveTemplateForProgramme,
  buildPosterDataPayload,
  renderResultPosterToDataUrl,
  downloadResultPosterPng,
  printResultPosterPng
} from '../services/resultPosterRenderer';
import { festivalStore } from '../admin/data/festivalStore';

// Module-level cache keyed by `${posterId}:${version}:${templateId}` so corrected/republished
// results automatically invalidate and re-render with updated names/ranks.
const posterThumbCache = new Map();

function getCacheKey(poster, templateId) {
  const ver = poster?.version || poster?.posterGeneratedAt || poster?.publishedAtIso || '1';
  return `${poster?.id || poster?.competitionId}:${ver}:${templateId}`;
}

export default function OfficialResultPosterGrid({
  posters = [],
  emptyTitle = 'No Result Posters Published Yet',
  emptyDescription = 'Official 1080 × 1440 px result posters appear here automatically once results are verified and published.',
  compact = false
}) {
  const [renderedUrls, setRenderedUrls] = useState({});
  const [busyDownloadId, setBusyDownloadId] = useState('');
  const [activePreview, setActivePreview] = useState(null); // { poster, comp, templateId, dataUrl, resultNumber }

  const competitionsById = useMemo(() => {
    const map = new Map();
    const all = festivalStore.getCompetitions ? festivalStore.getCompetitions() : [];
    for (const c of all) {
      if (c?.id) map.set(c.id, c);
      if (c?.competitionId) map.set(c.competitionId, c);
    }
    return map;
  }, [posters.length]);

  const enrichedPosters = useMemo(() => {
    return (Array.isArray(posters) ? posters : []).map((poster, idx) => {
      const comp = competitionsById.get(poster.competitionId) || null;
      const resultNumber = poster.resultNumber || (posters.length - idx);
      const resolvedTpl = poster.templateId || resolveTemplateForProgramme(poster.competitionId || poster.id, idx);
      const templateId =
        typeof resolvedTpl === 'string'
          ? resolvedTpl
          : (resolvedTpl?.id ? String(resolvedTpl.id) : 'r1');
      const cacheKey = getCacheKey(poster, templateId);
      return { poster, comp, resultNumber, templateId, cacheKey };
    });
  }, [posters, competitionsById]);

  useEffect(() => {
    let cancelled = false;

    const renderVisible = async () => {
      for (const entry of enrichedPosters) {
        if (cancelled) return;
        const { poster, comp, resultNumber, templateId, cacheKey } = entry;
        if (posterThumbCache.has(cacheKey)) {
          const cached = posterThumbCache.get(cacheKey);
          setRenderedUrls((prev) => (prev[cacheKey] === cached ? prev : { ...prev, [cacheKey]: cached }));
          continue;
        }
        try {
          const data = buildPosterDataPayload(poster, comp, resultNumber);
          const dataUrl = await renderResultPosterToDataUrl({ templateId, data });
          if (cancelled) return;
          posterThumbCache.set(cacheKey, dataUrl);
          setRenderedUrls((prev) => ({ ...prev, [cacheKey]: dataUrl }));
        } catch {
          // Graceful fallback handled in UI
        }
      }
    };

    if (enrichedPosters.length > 0) {
      renderVisible();
    }

    return () => {
      cancelled = true;
    };
  }, [enrichedPosters]);

  const handleDownload = async (entry) => {
    const key = entry.poster.id || entry.poster.competitionId;
    setBusyDownloadId(key);
    try {
      const data = buildPosterDataPayload(entry.poster, entry.comp, entry.resultNumber);
      await downloadResultPosterPng({ templateId: entry.templateId, data });
    } catch (err) {
      console.error('Failed to download result poster PNG:', err);
    } finally {
      setBusyDownloadId('');
    }
  };

  const handlePrint = async (entry) => {
    try {
      const data = buildPosterDataPayload(entry.poster, entry.comp, entry.resultNumber);
      await printResultPosterPng({ templateId: entry.templateId, data });
    } catch (err) {
      console.error('Failed to print result poster:', err);
    }
  };

  if (enrichedPosters.length === 0) {
    return (
      <div className="p-8 sm:p-10 rounded-3xl bg-white border border-dashed border-stone-300 text-center space-y-2">
        <Trophy className="w-9 h-9 text-[#A91F35]/35 mx-auto" />
        <h3 className="text-sm font-serif font-bold text-stone-900">{emptyTitle}</h3>
        <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <>
      <div
        className={`grid gap-5 ${
          compact
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {enrichedPosters.map((entry) => {
          const { poster, resultNumber, templateId, cacheKey } = entry;
          const thumbUrl = renderedUrls[cacheKey] || posterThumbCache.get(cacheKey) || null;
          const isDownloading = busyDownloadId === (poster.id || poster.competitionId);
          const positions = Array.isArray(poster.matchedPositions) ? poster.matchedPositions : [];

          return (
            <div
              key={cacheKey}
              className="bg-white rounded-3xl border border-stone-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              {/* Rendered 1080x1440 Portrait Poster Preview */}
              <div
                onClick={() => setActivePreview({ ...entry, dataUrl: thumbUrl })}
                className="relative aspect-[3/4] bg-[#F7F3E9] overflow-hidden cursor-pointer group border-b border-stone-100"
              >
                {thumbUrl ? (
                  <img
                    src={thumbUrl}
                    alt={`${poster.competitionTitle} Result Poster`}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#A91F35]/70 p-4 text-center">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span className="text-[11px] font-bold">Rendering Official Poster...</span>
                  </div>
                )}

                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-xs text-[#E6A916] text-[10px] font-extrabold uppercase tracking-wider">
                    Result #{String(resultNumber).padStart(2, '0')}
                  </span>
                  {positions.map((pos, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-0.5 rounded-full bg-[#E6A916] text-[#4B0B16] text-[10px] font-black uppercase shadow-xs"
                    >
                      {pos.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card Metadata */}
              <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[#A91F35]">
                    <span>{poster.category || 'Official Result'}</span>
                    <span className="font-mono text-stone-400">{String(templateId || 'r1').toUpperCase()}</span>
                  </div>
                  <h3 className="font-serif font-black text-sm sm:text-base text-stone-900 leading-snug">
                    {poster.competitionTitle || poster.title}
                  </h3>
                  {positions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {positions.map((pos, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F7F3E9] border border-[#A91F35]/15 text-[11px] font-bold text-stone-800"
                        >
                          <Sparkles className="w-3 h-3 text-[#E6A916]" />
                          <span>{pos.label}</span>
                          {pos.winnerName && <span className="text-stone-500">· {pos.winnerName}</span>}
                        </span>
                      ))}
                    </div>
                  )}
                  {poster.publishedAt && (
                    <div className="flex items-center gap-1 text-[10px] text-stone-400 pt-1">
                      <Calendar className="w-3 h-3" />
                      <span>Published: {poster.publishedAt}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-stone-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePreview({ ...entry, dataUrl: thumbUrl })}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#F7F3E9] hover:bg-[#E6A916]/20 text-[#A91F35] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => handleDownload(entry)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-[#E6A916]" />
                    )}
                    <span>Download PNG</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full 1080x1440 Poster Preview Modal */}
      {activePreview && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActivePreview(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-stone-200 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#7A1426] to-[#A91F35] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#E6A916]">
                  OFFICIAL RESULT POSTER · {POSTER_WIDTH}×{POSTER_HEIGHT} PX
                </div>
                <h3 className="font-serif font-bold text-sm sm:text-base truncate">
                  Result #{String(activePreview.resultNumber).padStart(2, '0')} — {activePreview.poster.competitionTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePreview(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F7F3E9] flex flex-col items-center gap-4">
              <div className="w-full max-w-[420px] aspect-[3/4] rounded-2xl overflow-hidden shadow-xl border border-stone-300 bg-white flex items-center justify-center">
                {activePreview.dataUrl || renderedUrls[activePreview.cacheKey] ? (
                  <img
                    src={activePreview.dataUrl || renderedUrls[activePreview.cacheKey]}
                    alt={activePreview.poster.competitionTitle}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-[#A91F35]">
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <span className="text-xs font-bold">Rendering 1080×1440 PNG...</span>
                  </div>
                )}
              </div>

              <div className="w-full max-w-[420px] flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDownload(activePreview)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4 text-[#E6A916]" />
                  <span>Download PNG ({POSTER_WIDTH}×{POSTER_HEIGHT})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrint(activePreview)}
                  className="py-2.5 px-4 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#A91F35]" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
