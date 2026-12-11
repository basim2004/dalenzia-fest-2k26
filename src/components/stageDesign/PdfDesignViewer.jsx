import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  FileText,
  AlertCircle,
  Loader2,
  Scan,
  Columns
} from 'lucide-react';
import {
  loadPdfBytesForViewer,
  triggerOriginalFileDownload,
  formatFileSize
} from '../../services/stageDesignService';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export default function PdfDesignViewer({ item }) {
  const containerRef = useRef(null);
  const canvasWrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [fitMode, setFitMode] = useState('width'); // 'width' | 'page' | 'manual'
  const [zoomScale, setZoomScale] = useState(1);
  const [computedScale, setComputedScale] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [containerSize, setContainerSize] = useState({ width: 900, height: 640 });
  const [downloading, setDownloading] = useState(false);

  // Track available viewport width & height for crisp Fit-to-Width & Fit-to-Page
  useEffect(() => {
    const el = canvasWrapperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 80 && height > 80) {
          setContainerSize({ width, height });
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Track browser fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Load PDF bytes whenever item changes
  useEffect(() => {
    let cancelled = false;
    let loadedTask = null;

    async function loadPdf() {
      setLoading(true);
      setError('');
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setPageInput('1');

      try {
        const bytes = await loadPdfBytesForViewer(item);
        if (cancelled) return;
        loadedTask = pdfjsLib.getDocument({ data: bytes });
        const doc = await loadedTask.promise;
        if (cancelled) {
          doc.destroy?.();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages || 1);
      } catch (err) {
        if (!cancelled) {
          console.error('[PdfDesignViewer] Error loading PDF:', err);
          setError(err?.message || 'Unable to load PDF document.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadPdf();
    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore cancellation
        }
      }
      if (loadedTask?.destroy) {
        loadedTask.destroy();
      }
    };
  }, [item?.id, item?.fileUrl, item?.version]);

  // Render active page at full retina clarity without flattening or cropping
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    async function renderPage() {
      setRendering(true);
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore
          }
        }

        const page = await pdfDoc.getPage(currentPage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const availW = Math.max(containerSize.width - 40, 260);
        const availH = Math.max(containerSize.height - 40, 280);

        let targetScale = zoomScale;
        if (fitMode === 'width') {
          targetScale = availW / baseViewport.width;
        } else if (fitMode === 'page') {
          targetScale = Math.min(availW / baseViewport.width, availH / baseViewport.height);
        }
        targetScale = Math.max(0.25, Math.min(targetScale, 4));
        setComputedScale(targetScale);

        const cssViewport = page.getViewport({ scale: targetScale });
        const outputScale = Math.min(window.devicePixelRatio || 1.5, 2.5);

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.floor(cssViewport.width * outputScale);
        canvas.height = Math.floor(cssViewport.height * outputScale);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        const ctx = canvas.getContext('2d');
        const renderContext = {
          canvasContext: ctx,
          viewport: cssViewport,
          transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined
        };

        const task = page.render(renderContext);
        renderTaskRef.current = task;
        await task.promise;
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          console.error('[PdfDesignViewer] Render error:', err);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    renderPage();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, fitMode, zoomScale, containerSize.width, containerSize.height]);

  const goToPage = useCallback(
    (next) => {
      const clamped = Math.max(1, Math.min(Number(next) || 1, numPages || 1));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [numPages]
  );

  const handleZoomIn = () => {
    const base = fitMode === 'manual' ? zoomScale : computedScale;
    setFitMode('manual');
    setZoomScale(Math.min(3, Number((base + 0.25).toFixed(2))));
  };

  const handleZoomOut = () => {
    const base = fitMode === 'manual' ? zoomScale : computedScale;
    setFitMode('manual');
    setZoomScale(Math.max(0.4, Number((base - 0.25).toFixed(2))));
  };

  const handleFullscreenToggle = async () => {
    const target = containerRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await triggerOriginalFileDownload(item);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-0 h-screen' : 'h-[72vh] min-h-[540px]'
      }`}
    >
      {/* Top Toolbar */}
      <div className="bg-[#FAF7F0] border-b border-stone-200 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Document Meta + Page Navigation */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="hidden sm:flex items-center gap-2 pr-2 border-r border-stone-200">
            <FileText className="w-4 h-4 text-[#A91F35] shrink-0" />
            <span className="text-xs font-bold text-[#1c1917] truncate max-w-[180px]" title={item?.fileName}>
              {item?.fileName}
            </span>
            <span className="text-[11px] text-stone-500 font-semibold">
              ({formatFileSize(item?.fileSizeBytes)})
            </span>
          </div>

          <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-xl p-1">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1 || loading}
              className="p-1.5 rounded-lg text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                goToPage(pageInput);
              }}
              className="flex items-center gap-1.5 px-1.5 text-xs font-bold text-[#1c1917]"
            >
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={numPages || 1}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => goToPage(pageInput)}
                className="w-11 text-center border border-stone-200 rounded-md py-0.5 text-xs font-bold bg-[#F7F3E9] focus:outline-none focus:border-[#A91F35]"
                aria-label="Current Page Number"
              />
              <span className="text-stone-500">of {numPages || '—'}</span>
            </form>

            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= numPages || loading}
              className="p-1.5 rounded-lg text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right: Zoom, Fit Modes, Fullscreen, Download */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-xl p-1">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={loading}
              className="p-1.5 rounded-lg text-stone-700 hover:bg-stone-100 transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-extrabold text-[#1c1917] min-w-[46px] text-center">
              {Math.round((fitMode === 'manual' ? zoomScale : computedScale) * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={loading}
              className="p-1.5 rounded-lg text-stone-700 hover:bg-stone-100 transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFitMode('width')}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1 ${
              fitMode === 'width'
                ? 'bg-[#A91F35] text-white border-[#A91F35]'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
            title="Fit PDF to Width"
          >
            <Columns className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Fit Width</span>
          </button>

          <button
            type="button"
            onClick={() => setFitMode('page')}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1 ${
              fitMode === 'page'
                ? 'bg-[#A91F35] text-white border-[#A91F35]'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
            title="Fit Full Page"
          >
            <Scan className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Fit Page</span>
          </button>

          <button
            type="button"
            onClick={handleFullscreenToggle}
            className="p-2 rounded-xl bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 transition-colors"
            title={isFullscreen ? 'Exit Fullscreen' : 'Full-Screen Viewer'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="px-3 py-1.5 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? 'Preparing...' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {/* PDF Canvas Viewport */}
      <div
        ref={canvasWrapperRef}
        className="flex-1 overflow-auto bg-[#2D2926]/95 p-4 sm:p-6 flex justify-center items-start relative"
      >
        {loading && (
          <div className="my-auto flex flex-col items-center justify-center gap-3 text-white py-16">
            <Loader2 className="w-8 h-8 animate-spin text-[#E6A916]" />
            <p className="text-sm font-bold">Rendering high-resolution PDF pages...</p>
          </div>
        )}

        {!loading && error && (
          <div className="my-auto max-w-md bg-white rounded-2xl p-6 text-center shadow-lg border border-red-200">
            <AlertCircle className="w-9 h-9 text-red-600 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-[#1c1917] mb-1">Could Not Render Inline PDF</h4>
            <p className="text-xs text-stone-600 mb-4">{error}</p>
            <button
              type="button"
              onClick={handleDownload}
              className="px-4 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download Original PDF
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="relative inline-block shadow-2xl bg-white rounded-sm">
            {rendering && (
              <div className="absolute top-3 right-3 z-10 bg-black/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin text-[#E6A916]" />
                Rendering page {currentPage}...
              </div>
            )}
            <canvas ref={canvasRef} className="block" />
          </div>
        )}
      </div>

      {/* Bottom Quick Page Bar when multi-page */}
      {numPages > 1 && (
        <div className="bg-[#FAF7F0] border-t border-stone-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1 shrink-0">
            Pages:
          </span>
          {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => goToPage(pageNum)}
              className={`min-w-[28px] h-7 px-2 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                currentPage === pageNum
                  ? 'bg-[#A91F35] text-white shadow-xs'
                  : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {pageNum}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
