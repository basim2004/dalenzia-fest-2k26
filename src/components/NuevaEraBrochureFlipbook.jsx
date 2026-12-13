import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  X,
  Loader2,
  Sparkles,
  Hand
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const BROCHURE_PDF_URL = '/assets/brochure/DALENZIA_2K26_NUEVA_ERA_Theme_Brochure.pdf';
const TOTAL_FALLBACK_PAGES = 20;
const PAGE_ASPECT_RATIO = 1753 / 2480; // Exact original PDF proportion (~0.7069)
const FLIP_DURATION_MS = 600;

/**
 * Build desktop double-page spreads for a printed brochure:
 *   Index 0  -> Front Cover (Page 1 alone)
 *   Index 1  -> Pages 2 & 3
 *   ...
 *   Index 9  -> Pages 18 & 19
 *   Index 10 -> Back Cover (Page 20 alone)
 */
function buildSpreads(totalPages) {
  const safeTotal = Math.max(1, totalPages || TOTAL_FALLBACK_PAGES);
  const spreads = [{ left: null, right: 1, kind: 'front-cover' }];
  let page = 2;
  while (page < safeTotal) {
    spreads.push({ left: page, right: page + 1, kind: 'spread' });
    page += 2;
  }
  if (page === safeTotal) {
    spreads.push({ left: safeTotal, right: null, kind: 'back-cover' });
  }
  return spreads;
}

function PageSheet({
  pageNumber,
  imageUrl,
  side, // 'left' | 'right' | 'single'
  isCover = false,
  loading = false
}) {
  if (!pageNumber) {
    return (
      <div
        className="w-full h-full bg-[#F5EFE2] relative overflow-hidden"
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="relative w-full h-full bg-white overflow-hidden select-none">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={`NUEVA ERA Theme Brochure – Page ${pageNumber}`}
          draggable={false}
          className="w-full h-full object-contain bg-white block pointer-events-none select-none"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#FBF8F1] to-[#F3EAD8] text-[#A91F35]/70">
          <Loader2 className={`w-6 h-6 ${loading ? 'animate-spin' : ''}`} />
          <span className="text-[11px] font-bold uppercase tracking-[0.2em]">
            Page {pageNumber}
          </span>
        </div>
      )}

      {/* Subtle realistic inner spine shading & paper curvature highlight */}
      {side === 'left' && (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-14"
          style={{
            background:
              'linear-gradient(to left, rgba(28, 16, 12, 0.22) 0%, rgba(28, 16, 12, 0.08) 28%, rgba(255, 255, 255, 0.16) 56%, transparent 100%)'
          }}
        />
      )}

      {side === 'right' && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-14"
          style={{
            background:
              'linear-gradient(to right, rgba(28, 16, 12, 0.22) 0%, rgba(28, 16, 12, 0.08) 28%, rgba(255, 255, 255, 0.14) 56%, transparent 100%)'
          }}
        />
      )}

      {/* Hardcover spine groove on cover */}
      {isCover && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-6"
          style={{
            background:
              'linear-gradient(to right, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.24) 24%, rgba(255,255,255,0.16) 44%, transparent 100%)'
          }}
        />
      )}
    </div>
  );
}

export default function NuevaEraBrochureFlipbook() {
  const shouldReduceMotion = useReducedMotion();
  const sectionRef = useRef(null);
  const fullscreenShellRef = useRef(null);
  const pdfDocRef = useRef(null);
  const renderingPagesRef = useRef(new Set());
  const flipTimerRef = useRef(null);
  const pointerStartRef = useRef(null);

  const [isNearViewport, setIsNearViewport] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [numPages, setNumPages] = useState(TOTAL_FALLBACK_PAGES);
  const [pdfReady, setPdfReady] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [pageImages, setPageImages] = useState({});

  // Desktop spread index (0..spreads.length-1) & mobile single-page number (1..numPages)
  const [spreadIndex, setSpreadIndex] = useState(1);
  const [mobilePage, setMobilePage] = useState(1);

  // Active 3D page flip animation state
  // { direction: 'next'|'prev', fromSpread, toSpread, fromPage, toPage, phase: 'start'|'turn' }
  const [flipState, setFlipState] = useState(null);

  const spreads = useMemo(() => buildSpreads(numPages), [numPages]);

  // Responsive breakpoint detection (< 768px -> single page touch-friendly mode)
  useEffect(() => {
    const checkViewport = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Lazy-start PDF loading when section approaches viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '420px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load original PDF metadata once when near viewport (using full fetch -> Uint8Array to avoid Range/SW issues)
  useEffect(() => {
    if (!isNearViewport) return;
    let cancelled = false;
    let loadingTask = null;

    async function initPdf() {
      try {
        setPdfError('');
        const response = await fetch(BROCHURE_PDF_URL, {
          method: 'GET',
          credentials: 'same-origin'
        });
        if (!response.ok) {
          throw new Error(`Brochure PDF returned HTTP ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        if (cancelled) return;
        const bytes = new Uint8Array(arrayBuffer);
        if (bytes.length < 1024) {
          throw new Error('Brochure PDF response was empty or invalid.');
        }

        loadingTask = pdfjsLib.getDocument({
          data: bytes,
          disableRange: true,
          disableStream: true
        });
        const doc = await loadingTask.promise;
        if (cancelled) {
          doc.destroy?.();
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages || TOTAL_FALLBACK_PAGES);
        setPdfReady(true);
      } catch (err) {
        if (!cancelled) {
          console.error('[NuevaEraBrochureFlipbook] Failed to load PDF:', err);
          setPdfError('Unable to load the NUEVA ERA Theme Brochure.');
        }
      }
    }

    initPdf();

    return () => {
      cancelled = true;
      if (loadingTask?.destroy) {
        loadingTask.destroy();
      }
      if (pdfDocRef.current?.destroy) {
        pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
  }, [isNearViewport, reloadNonce]);

  // Lazy-render a single PDF page to a crisp data URL on demand
  const renderPageOnDemand = useCallback(async (pageNumber, highRes = false) => {
    const doc = pdfDocRef.current;
    if (!doc || !pageNumber || pageNumber < 1 || pageNumber > doc.numPages) return;

    const cacheKey = highRes ? `hd-${pageNumber}` : `std-${pageNumber}`;
    if (renderingPagesRef.current.has(cacheKey)) return;
    renderingPagesRef.current.add(cacheKey);

    try {
      const page = await doc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const desiredCssWidth = highRes ? 1020 : 720;
      const scale = Math.min(1.5, (desiredCssWidth * dpr) / baseViewport.width);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

      setPageImages((prev) => {
        // Don't overwrite an HD image with a standard one
        if (!highRes && prev[pageNumber]?.hd) return prev;
        return {
          ...prev,
          [pageNumber]: { url: dataUrl, hd: highRes }
        };
      });
    } catch (err) {
      console.error(`[NuevaEraBrochureFlipbook] Failed rendering page ${pageNumber}:`, err);
    } finally {
      renderingPagesRef.current.delete(cacheKey);
    }
  }, []);

  // Render Cover (Page 1) immediately once PDF is ready; lazy-render visible + adjacent pages when open
  useEffect(() => {
    if (!pdfReady) return;
    let cancelled = false;

    const scheduleRender = async () => {
      if (cancelled) return;
      if (!isOpen) {
        if (!pageImages[1]?.url) {
          await renderPageOnDemand(1, false);
        }
        return;
      }

      const targets = new Set();
      if (isMobile) {
        for (let offset = -1; offset <= 2; offset += 1) {
          const p = mobilePage + offset;
          if (p >= 1 && p <= numPages) targets.add(p);
        }
      } else {
        const spreadIndices = [
          spreadIndex,
          spreadIndex + 1,
          spreadIndex - 1,
          spreadIndex + 2
        ];
        for (const idx of spreadIndices) {
          const sp = spreads[idx];
          if (!sp) continue;
          if (sp.left) targets.add(sp.left);
          if (sp.right) targets.add(sp.right);
        }
      }

      for (const p of targets) {
        if (cancelled) return;
        const existing = pageImages[p];
        if (!existing?.url || (isFullscreen && !existing.hd)) {
          await renderPageOnDemand(p, isFullscreen);
        }
      }
    };

    void scheduleRender();
    return () => {
      cancelled = true;
    };
  }, [pdfReady, isOpen, isMobile, mobilePage, spreadIndex, spreads, numPages, isFullscreen, pageImages, renderPageOnDemand]);

  // Clear pending flip timer on unmount
  useEffect(() => {
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    };
  }, []);

  // Lock body scroll when fullscreen overlay is active
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  // Sync native browser fullscreen exit (e.g. pressing Esc)
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreen]);

  const handleOpenBook = useCallback(() => {
    setIsOpen(true);
    if (isMobile) {
      setMobilePage(1);
    } else {
      // Open directly to first inner spread (Pages 2–3) for immediate open-book feel
      setSpreadIndex(spreads.length > 1 ? 1 : 0);
    }
  }, [isMobile, spreads.length]);

  const handleCloseBook = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setIsFullscreen(false);
    setFlipState(null);
    setIsOpen(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        setIsOpen(true);
        // Attempt native fullscreen on desktop browsers, fallback seamlessly to full-viewport overlay
        setTimeout(() => {
          fullscreenShellRef.current?.requestFullscreen?.().catch(() => {});
        }, 40);
      } else if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      return next;
    });
  }, []);

  const canGoPrev = isMobile ? mobilePage > 1 : spreadIndex > 0;
  const canGoNext = isMobile ? mobilePage < numPages : spreadIndex < spreads.length - 1;

  const turnPage = useCallback(
    (direction) => {
      if (flipState) return;

      if (isMobile) {
        const target = direction === 'next' ? mobilePage + 1 : mobilePage - 1;
        if (target < 1 || target > numPages) return;

        if (shouldReduceMotion) {
          setMobilePage(target);
          return;
        }

        setFlipState({
          mode: 'mobile',
          direction,
          fromPage: mobilePage,
          toPage: target,
          phase: 'start'
        });

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setFlipState((cur) => (cur ? { ...cur, phase: 'turn' } : null));
          });
        });

        flipTimerRef.current = setTimeout(() => {
          setMobilePage(target);
          setFlipState(null);
        }, FLIP_DURATION_MS);
        return;
      }

      const targetSpread = direction === 'next' ? spreadIndex + 1 : spreadIndex - 1;
      if (targetSpread < 0 || targetSpread >= spreads.length) return;

      if (shouldReduceMotion) {
        setSpreadIndex(targetSpread);
        return;
      }

      setFlipState({
        mode: 'desktop',
        direction,
        fromSpread: spreadIndex,
        toSpread: targetSpread,
        phase: 'start'
      });

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlipState((cur) => (cur ? { ...cur, phase: 'turn' } : null));
        });
      });

      flipTimerRef.current = setTimeout(() => {
        setSpreadIndex(targetSpread);
        setFlipState(null);
      }, FLIP_DURATION_MS);
    },
    [flipState, isMobile, mobilePage, numPages, shouldReduceMotion, spreadIndex, spreads.length]
  );

  // Keyboard navigation while book is open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        turnPage('next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        turnPage('prev');
      } else if (e.key === 'Escape') {
        if (isFullscreen) {
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
          setIsFullscreen(false);
        } else {
          handleCloseBook();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isFullscreen, turnPage, handleCloseBook]);

  // Pointer drag / touch swipe handlers on the open book stage
  const onBookPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now()
    };
  };

  const onBookPointerUp = (e) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Horizontal drag / swipe gesture
    if (absX >= 42 && absX > absY * 1.15) {
      if (dx < 0 && canGoNext) {
        turnPage('next');
      } else if (dx > 0 && canGoPrev) {
        turnPage('prev');
      }
    }
  };

  // Compute human-readable page indicator
  const pageIndicatorText = useMemo(() => {
    if (isMobile) {
      if (mobilePage === 1) return `Front Cover · Page 1 of ${numPages}`;
      if (mobilePage === numPages) return `Back Cover · Page ${numPages} of ${numPages}`;
      return `Page ${mobilePage} of ${numPages}`;
    }
    const activeIdx = flipState?.mode === 'desktop' ? flipState.toSpread : spreadIndex;
    const current = spreads[activeIdx] || spreads[0];
    if (current.kind === 'front-cover') return `Front Cover · Page 1 of ${numPages}`;
    if (current.kind === 'back-cover') return `Back Cover · Page ${numPages} of ${numPages}`;
    return `Pages ${current.left}–${current.right} of ${numPages}`;
  }, [isMobile, mobilePage, numPages, flipState, spreadIndex, spreads]);

  // Calculate visible spread pages (handling mid-flip under-layers)
  const currentDesktopSpread = spreads[spreadIndex] || spreads[0];
  const leftBasePage =
    flipState?.mode === 'desktop' && flipState.direction === 'prev'
      ? spreads[flipState.toSpread]?.left
      : currentDesktopSpread.left;
  const rightBasePage =
    flipState?.mode === 'desktop' && flipState.direction === 'next'
      ? spreads[flipState.toSpread]?.right
      : currentDesktopSpread.right;

  // Dynamic stacked page thickness on left & right edges
  const leftStackDepth = Math.min(10, Math.max(2, Math.round((spreadIndex / Math.max(1, spreads.length - 1)) * 10)));
  const rightStackDepth = Math.min(10, Math.max(2, 12 - leftStackDepth));

  const renderOpenBookStage = (fullscreenMode = false) => (
    <div
      className={`w-full flex flex-col items-center ${
        fullscreenMode ? 'h-full justify-between px-3 sm:px-8 py-4 sm:py-6' : 'pt-2 pb-1'
      }`}
    >
      {/* Top Bar in Fullscreen Mode */}
      {fullscreenMode && (
        <div className="w-full max-w-6xl flex items-center justify-between gap-4 pb-3 border-b border-[#A91F35]/15">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#A91F35] shrink-0" />
            <div className="truncate">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#A91F35]">
                THE OFFICIAL THEME BROCHURE
              </p>
              <h4 className="text-sm sm:text-base font-serif font-bold text-[#1c1917] truncate">
                NUEVA ERA – A New Era
              </h4>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#A91F35] border border-[#A91F35]/20 hover:bg-[#A91F35] hover:text-white transition-colors cursor-pointer"
              aria-label="Exit fullscreen"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit Fullscreen</span>
            </button>
            <button
              type="button"
              onClick={handleCloseBook}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8E182B] transition-colors cursor-pointer"
              aria-label="Close brochure"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Book</span>
            </button>
          </div>
        </div>
      )}

      {/* Book Stage */}
      <div
        className={`relative w-full flex items-center justify-center ${
          fullscreenMode ? 'flex-1 min-h-0 my-3' : 'my-2 sm:my-4'
        }`}
        style={{ perspective: '2200px' }}
        onPointerDown={onBookPointerDown}
        onPointerUp={onBookPointerUp}
      >
        {/* Left Floating Arrow (Desktop) */}
        {!isMobile && (
          <button
            type="button"
            onClick={() => turnPage('prev')}
            disabled={!canGoPrev || Boolean(flipState)}
            aria-label="Previous page"
            className="hidden md:flex items-center justify-center w-11 h-11 rounded-full bg-white/95 border border-[#A91F35]/20 text-[#A91F35] shadow-md hover:bg-[#A91F35] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all mr-3 lg:mr-5 shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* DESKTOP DOUBLE-PAGE BOOK SPREAD */}
        {!isMobile ? (
          <div
            className="relative mx-auto transition-all duration-500"
            style={{
              width: fullscreenMode
                ? `min(92vw, calc((100vh - 185px) * ${PAGE_ASPECT_RATIO * 2}))`
                : 'min(100%, 880px)',
              aspectRatio: `${PAGE_ASPECT_RATIO * 2}`
            }}
          >
            {/* Realistic Soft Table Shadow Under Book */}
            <div
              className="pointer-events-none absolute -bottom-5 inset-x-4 h-10 rounded-full blur-xl opacity-35"
              style={{
                background: 'radial-gradient(ellipse at center, #3b1c12 0%, transparent 72%)'
              }}
            />

            {/* Hardcover Backing Board + Stacked Paper Depth */}
            <div className="relative w-full h-full rounded-[14px] p-[5px] bg-gradient-to-br from-[#7A1426] via-[#A91F35] to-[#6E1222] shadow-[0_22px_50px_-14px_rgba(92,18,32,0.38)]">
              {/* Left Paper Stack Edge */}
              {leftBasePage && (
                <div
                  className="pointer-events-none absolute top-[7px] bottom-[7px] rounded-l-[4px]"
                  style={{
                    left: `${Math.max(1, 5 - leftStackDepth * 0.35)}px`,
                    width: `${leftStackDepth}px`,
                    background:
                      'repeating-linear-gradient(to right, #EDE4D3 0px, #EDE4D3 1px, #FCFBF7 1px, #FCFBF7 2px)',
                    boxShadow: 'inset 2px 0 3px rgba(0,0,0,0.12)'
                  }}
                />
              )}

              {/* Right Paper Stack Edge */}
              {rightBasePage && (
                <div
                  className="pointer-events-none absolute top-[7px] bottom-[7px] rounded-r-[4px]"
                  style={{
                    right: `${Math.max(1, 5 - rightStackDepth * 0.35)}px`,
                    width: `${rightStackDepth}px`,
                    background:
                      'repeating-linear-gradient(to left, #EDE4D3 0px, #EDE4D3 1px, #FCFBF7 1px, #FCFBF7 2px)',
                    boxShadow: 'inset -2px 0 3px rgba(0,0,0,0.12)'
                  }}
                />
              )}

              {/* Open Book Interior Spread */}
              <div
                className="relative w-full h-full rounded-[9px] overflow-hidden grid grid-cols-2 bg-[#F5EFE2]"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* Left Base Page (Click to go Previous) */}
                <div
                  role="button"
                  tabIndex={canGoPrev ? 0 : -1}
                  aria-label="Turn to previous spread"
                  onClick={() => canGoPrev && turnPage('prev')}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && canGoPrev) {
                      e.preventDefault();
                      turnPage('prev');
                    }
                  }}
                  className={`relative w-full h-full overflow-hidden ${
                    canGoPrev ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <PageSheet
                    pageNumber={leftBasePage}
                    imageUrl={leftBasePage ? pageImages[leftBasePage]?.url : null}
                    side="left"
                    loading={!leftBasePage || !pageImages[leftBasePage]?.url}
                  />
                </div>

                {/* Right Base Page (Click to go Next) */}
                <div
                  role="button"
                  tabIndex={canGoNext ? 0 : -1}
                  aria-label="Turn to next spread"
                  onClick={() => canGoNext && turnPage('next')}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && canGoNext) {
                      e.preventDefault();
                      turnPage('next');
                    }
                  }}
                  className={`relative w-full h-full overflow-hidden ${
                    canGoNext ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <PageSheet
                    pageNumber={rightBasePage}
                    imageUrl={rightBasePage ? pageImages[rightBasePage]?.url : null}
                    side="right"
                    loading={!rightBasePage || !pageImages[rightBasePage]?.url}
                  />
                </div>

                {/* Center Spine Crease Shadow */}
                <div
                  className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 z-20"
                  style={{
                    background:
                      'linear-gradient(to right, transparent 0%, rgba(35,16,10,0.18) 46%, rgba(35,16,10,0.28) 50%, rgba(35,16,10,0.18) 54%, transparent 100%)'
                  }}
                />

                {/* 3D Turning Page Leaf (Next: Right -> Left) */}
                {flipState?.mode === 'desktop' && flipState.direction === 'next' && (
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 w-1/2 z-30"
                    style={{
                      transformOrigin: 'left center',
                      transformStyle: 'preserve-3d',
                      transition: `transform ${FLIP_DURATION_MS}ms cubic-bezier(0.38, 0.08, 0.22, 1)`,
                      transform: flipState.phase === 'turn' ? 'rotateY(-180deg)' : 'rotateY(0deg)'
                    }}
                  >
                    {/* Front Face of Turning Leaf (Old Right Page) */}
                    <div
                      className="absolute inset-0 overflow-hidden shadow-2xl"
                      style={{ backfaceVisibility: 'hidden' }}
                    >
                      <PageSheet
                        pageNumber={spreads[flipState.fromSpread]?.right}
                        imageUrl={
                          spreads[flipState.fromSpread]?.right
                            ? pageImages[spreads[flipState.fromSpread].right]?.url
                            : null
                        }
                        side="right"
                      />
                      <div
                        className="absolute inset-0 transition-opacity duration-500"
                        style={{
                          opacity: flipState.phase === 'turn' ? 0.3 : 0,
                          background:
                            'linear-gradient(to left, rgba(24,10,8,0.45) 0%, rgba(24,10,8,0.1) 60%, transparent 100%)'
                        }}
                      />
                    </div>

                    {/* Back Face of Turning Leaf (New Left Page) */}
                    <div
                      className="absolute inset-0 overflow-hidden shadow-2xl"
                      style={{
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)'
                      }}
                    >
                      <PageSheet
                        pageNumber={spreads[flipState.toSpread]?.left}
                        imageUrl={
                          spreads[flipState.toSpread]?.left
                            ? pageImages[spreads[flipState.toSpread].left]?.url
                            : null
                        }
                        side="left"
                      />
                      <div
                        className="absolute inset-0 transition-opacity duration-500"
                        style={{
                          opacity: flipState.phase === 'turn' ? 0 : 0.28,
                          background:
                            'linear-gradient(to right, rgba(24,10,8,0.4) 0%, transparent 65%)'
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* 3D Turning Page Leaf (Prev: Left -> Right) */}
                {flipState?.mode === 'desktop' && flipState.direction === 'prev' && (
                  <div
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 z-30"
                    style={{
                      transformOrigin: 'right center',
                      transformStyle: 'preserve-3d',
                      transition: `transform ${FLIP_DURATION_MS}ms cubic-bezier(0.38, 0.08, 0.22, 1)`,
                      transform: flipState.phase === 'turn' ? 'rotateY(180deg)' : 'rotateY(0deg)'
                    }}
                  >
                    {/* Front Face of Turning Leaf (Old Left Page) */}
                    <div
                      className="absolute inset-0 overflow-hidden shadow-2xl"
                      style={{ backfaceVisibility: 'hidden' }}
                    >
                      <PageSheet
                        pageNumber={spreads[flipState.fromSpread]?.left}
                        imageUrl={
                          spreads[flipState.fromSpread]?.left
                            ? pageImages[spreads[flipState.fromSpread].left]?.url
                            : null
                        }
                        side="left"
                      />
                      <div
                        className="absolute inset-0 transition-opacity duration-500"
                        style={{
                          opacity: flipState.phase === 'turn' ? 0.3 : 0,
                          background:
                            'linear-gradient(to right, rgba(24,10,8,0.45) 0%, rgba(24,10,8,0.1) 60%, transparent 100%)'
                        }}
                      />
                    </div>

                    {/* Back Face of Turning Leaf (New Right Page) */}
                    <div
                      className="absolute inset-0 overflow-hidden shadow-2xl"
                      style={{
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(-180deg)'
                      }}
                    >
                      <PageSheet
                        pageNumber={spreads[flipState.toSpread]?.right}
                        imageUrl={
                          spreads[flipState.toSpread]?.right
                            ? pageImages[spreads[flipState.toSpread].right]?.url
                            : null
                        }
                        side="right"
                      />
                      <div
                        className="absolute inset-0 transition-opacity duration-500"
                        style={{
                          opacity: flipState.phase === 'turn' ? 0 : 0.28,
                          background:
                            'linear-gradient(to left, rgba(24,10,8,0.4) 0%, transparent 65%)'
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* MOBILE SINGLE-PAGE TOUCH-SWIPE BOOK */
          <div
            className="relative mx-auto w-full"
            style={{
              maxWidth: fullscreenMode
                ? `min(92vw, calc((100vh - 190px) * ${PAGE_ASPECT_RATIO}))`
                : '390px',
              aspectRatio: `${PAGE_ASPECT_RATIO}`
            }}
          >
            <div className="relative w-full h-full rounded-[12px] p-[4px] bg-gradient-to-br from-[#7A1426] via-[#A91F35] to-[#6E1222] shadow-[0_18px_40px_-12px_rgba(92,18,32,0.35)]">
              <div
                className="relative w-full h-full rounded-[8px] overflow-hidden bg-white"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* Underneath Page */}
                <PageSheet
                  pageNumber={
                    flipState?.mode === 'mobile' ? flipState.toPage : mobilePage
                  }
                  imageUrl={
                    pageImages[
                      flipState?.mode === 'mobile' ? flipState.toPage : mobilePage
                    ]?.url
                  }
                  side="single"
                  isCover={mobilePage === 1}
                  loading={
                    !pageImages[
                      flipState?.mode === 'mobile' ? flipState.toPage : mobilePage
                    ]?.url
                  }
                />

                {/* Animated Turning Page on Mobile */}
                {flipState?.mode === 'mobile' && (
                  <div
                    className="pointer-events-none absolute inset-0 z-20"
                    style={{
                      transformOrigin:
                        flipState.direction === 'next' ? 'left center' : 'right center',
                      transition: `transform ${FLIP_DURATION_MS}ms cubic-bezier(0.38, 0.08, 0.22, 1), opacity ${FLIP_DURATION_MS}ms ease`,
                      transform:
                        flipState.phase === 'turn'
                          ? flipState.direction === 'next'
                            ? 'rotateY(-105deg)'
                            : 'rotateY(105deg)'
                          : 'rotateY(0deg)',
                      opacity: flipState.phase === 'turn' ? 0.15 : 1
                    }}
                  >
                    <PageSheet
                      pageNumber={flipState.fromPage}
                      imageUrl={pageImages[flipState.fromPage]?.url}
                      side="single"
                    />
                  </div>
                )}

                {/* Subtle Left/Right Tap Zones on Mobile */}
                <button
                  type="button"
                  onClick={() => canGoPrev && turnPage('prev')}
                  aria-label="Previous page"
                  className="absolute inset-y-0 left-0 w-1/4 z-10 bg-transparent cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => canGoNext && turnPage('next')}
                  aria-label="Next page"
                  className="absolute inset-y-0 right-0 w-1/4 z-10 bg-transparent cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* Right Floating Arrow (Desktop) */}
        {!isMobile && (
          <button
            type="button"
            onClick={() => turnPage('next')}
            disabled={!canGoNext || Boolean(flipState)}
            aria-label="Next page"
            className="hidden md:flex items-center justify-center w-11 h-11 rounded-full bg-white/95 border border-[#A91F35]/20 text-[#A91F35] shadow-md hover:bg-[#A91F35] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all ml-3 lg:ml-5 shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Controls & Page Indicator Bar */}
      <div className="w-full max-w-4xl mt-4 flex flex-col items-center gap-3">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-white/95 border border-[#A91F35]/15 rounded-2xl px-3 sm:px-5 py-2.5 shadow-sm">
          {/* Prev Button */}
          <button
            type="button"
            onClick={() => turnPage('prev')}
            disabled={!canGoPrev || Boolean(flipState)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#A91F35] bg-[#F7F3E9] hover:bg-[#A91F35] hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          {/* Page Number Indicator */}
          <div className="px-3 py-1 rounded-xl bg-[#F7F3E9]/70 border border-[#E6A916]/35 text-xs font-extrabold text-[#1c1917] tracking-wide min-w-[155px] text-center">
            {pageIndicatorText}
          </div>

          {/* Next Button */}
          <button
            type="button"
            onClick={() => turnPage('next')}
            disabled={!canGoNext || Boolean(flipState)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#A91F35] bg-[#F7F3E9] hover:bg-[#A91F35] hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>

          <span className="hidden sm:inline-block w-[1px] h-5 bg-[#A91F35]/15 mx-0.5" />

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1c1917] bg-[#F7F3E9] hover:bg-[#E6A916]/25 border border-[#A91F35]/10 transition-colors cursor-pointer"
            aria-label={fullscreenMode ? 'Exit fullscreen reading mode' : 'Open fullscreen reading mode'}
          >
            {fullscreenMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[#A91F35]" />
                <span>Exit Full</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[#A91F35]" />
                <span>Fullscreen</span>
              </>
            )}
          </button>

          {/* Close Book */}
          {!fullscreenMode && (
            <button
              type="button"
              onClick={handleCloseBook}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#A91F35] hover:bg-[#8E182B] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Book</span>
            </button>
          )}
        </div>

        {/* Interactive Spread / Page Progress Dots */}
        <div className="flex items-center justify-center gap-1.5 flex-wrap px-2">
          {!isMobile
            ? spreads.map((sp, idx) => {
                const active = idx === spreadIndex;
                const label =
                  sp.kind === 'front-cover'
                    ? 'Front Cover (Page 1)'
                    : sp.kind === 'back-cover'
                      ? `Back Cover (Page ${sp.left})`
                      : `Pages ${sp.left}–${sp.right}`;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => !flipState && setSpreadIndex(idx)}
                    title={label}
                    aria-label={`Jump to ${label}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      active
                        ? 'w-7 bg-[#A91F35]'
                        : 'w-2 bg-[#A91F35]/25 hover:bg-[#E6A916]'
                    }`}
                  />
                );
              })
            : Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
                const active = p === mobilePage;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => !flipState && setMobilePage(p)}
                    aria-label={`Jump to Page ${p}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      active
                        ? 'w-5 bg-[#A91F35]'
                        : 'w-1.5 bg-[#A91F35]/25 hover:bg-[#E6A916]'
                    }`}
                  />
                );
              })}
        </div>

        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1c1917]/55">
          <Hand className="w-3.5 h-3.5 text-[#E6A916]" />
          <span>
            {isMobile
              ? 'Swipe left or right, or tap page edges to flip pages'
              : 'Click pages, drag to swipe, or use arrow keys to turn pages'}
          </span>
        </p>
      </div>
    </div>
  );

  return (
    <motion.div
      ref={sectionRef}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="relative rounded-3xl bg-gradient-to-b from-white/95 via-[#FBF8F1] to-[#F3ECDD]/95 border border-[#A91F35]/15 p-6 sm:p-8 lg:p-11 shadow-sm overflow-hidden"
    >
      {/* Subtle Golden & Crimson Ambient Warmth (Light Background) */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#E6A916]/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#A91F35]/8 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center">
        {/* Section Heading */}
        <div className="max-w-2xl mx-auto text-center space-y-2.5 mb-7 sm:mb-9">
          <div className="inline-flex items-center gap-2.5">
            <span className="w-6 h-[2px] bg-[#E6A916]" />
            <span className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#A91F35]">
              THE OFFICIAL THEME BROCHURE
            </span>
            <span className="w-6 h-[2px] bg-[#E6A916]" />
          </div>

          <h3 className="text-2xl sm:text-3xl md:text-4xl font-serif font-black text-[#1c1917] tracking-tight">
            NUEVA ERA – <span className="text-[#A91F35]">A New Era</span>
          </h3>

          <p className="text-xs sm:text-sm text-[#1c1917]/75 font-medium leading-relaxed">
            Explore the vision, identity and creative concept behind NUEVA ERA.
          </p>
        </div>

        {/* Error State */}
        {pdfError ? (
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#A91F35]/20 p-6 text-center space-y-3">
            <p className="text-sm font-bold text-[#A91F35]">{pdfError}</p>
            <p className="text-xs text-[#1c1917]/65">
              Click below to retry loading the interactive brochure.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="px-4 py-2 rounded-full bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-bold cursor-pointer"
              >
                Retry Brochure
              </button>
              <a
                href={BROCHURE_PDF_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-full bg-[#F7F3E9] border border-[#A91F35]/20 text-[#A91F35] text-xs font-bold"
              >
                Open PDF
              </a>
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {!isOpen ? (
              /* CLOSED HARDCOVER BOOK PRESENTATION */
              <motion.div
                key="closed-book"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center gap-7 w-full"
              >
                <div
                  className="relative group cursor-pointer"
                  style={{ perspective: '1600px' }}
                  onClick={handleOpenBook}
                  role="button"
                  tabIndex={0}
                  aria-label="Open NUEVA ERA Theme Brochure"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenBook();
                    }
                  }}
                >
                  {/* Warm Ambient Halo Behind Cover */}
                  <div className="pointer-events-none absolute -inset-6 rounded-3xl bg-gradient-to-tr from-[#E6A916]/20 via-transparent to-[#A91F35]/15 blur-2xl opacity-70 group-hover:opacity-100 transition-opacity duration-500" />

                  {/* Realistic Ground Shadow */}
                  <div
                    className="pointer-events-none absolute -bottom-6 left-4 right-2 h-8 rounded-full blur-xl opacity-40 group-hover:opacity-50 transition-opacity duration-500"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, #3b1910 0%, transparent 72%)'
                    }}
                  />

                  {/* 3D Hardcover Book Assembly */}
                  <div
                    className="relative transition-transform duration-500 ease-out group-hover:-translate-y-1.5"
                    style={{
                      width: 'min(78vw, 310px)',
                      aspectRatio: `${PAGE_ASPECT_RATIO}`,
                      transformStyle: 'preserve-3d',
                      transform: shouldReduceMotion
                        ? 'none'
                        : 'rotateY(-10deg) rotateX(2deg)'
                    }}
                  >
                    {/* Back Hardcover Board */}
                    <div
                      className="pointer-events-none absolute inset-y-[2px] left-[6px] -right-[12px] rounded-r-[12px] bg-[#6B1020] shadow-xl"
                      style={{ transform: 'translateZ(-12px)' }}
                    />

                    {/* Stacked Paper Edges (Right Side Thickness) */}
                    <div
                      className="pointer-events-none absolute top-[6px] bottom-[6px] -right-[9px] w-[11px] rounded-r-[4px]"
                      style={{
                        background:
                          'repeating-linear-gradient(to right, #EFE7D8 0px, #EFE7D8 1px, #FFFFFF 1px, #FFFFFF 2.2px)',
                        boxShadow:
                          'inset 2px 0 4px rgba(0,0,0,0.14), 2px 0 6px rgba(0,0,0,0.12)'
                      }}
                    />

                    {/* Left Hardcover Spine Strip */}
                    <div
                      className="pointer-events-none absolute inset-y-0 -left-[7px] w-[10px] rounded-l-[5px]"
                      style={{
                        background:
                          'linear-gradient(to right, #520B17 0%, #8E182B 55%, #6A1020 100%)',
                        boxShadow: '-3px 4px 12px rgba(45,10,16,0.32)'
                      }}
                    />

                    {/* Front Cover Surface (Actual Original Page 1 PDF) */}
                    <div className="relative w-full h-full rounded-r-[10px] rounded-l-[3px] overflow-hidden border border-[#E6A916]/35 shadow-[0_20px_42px_-12px_rgba(82,11,23,0.45)] bg-white">
                      <PageSheet
                        pageNumber={1}
                        imageUrl={pageImages[1]?.url}
                        side="single"
                        isCover
                        loading={!pageImages[1]?.url}
                      />

                      {/* Subtle Page-Corner Peel Hint on Hover */}
                      <div
                        className="pointer-events-none absolute bottom-0 right-0 w-10 h-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        style={{
                          background:
                            'linear-gradient(135deg, transparent 50%, rgba(247,243,233,0.92) 52%, rgba(230,169,22,0.55) 100%)',
                          boxShadow: '-2px -2px 6px rgba(0,0,0,0.12)'
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Action Button & Metadata Pill */}
                <div className="flex flex-col items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleOpenBook}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] shadow-[0_12px_28px_-8px_rgba(169,31,53,0.55)] hover:shadow-[0_16px_32px_-8px_rgba(169,31,53,0.65)] transition-all duration-300 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[#E6A916]" />
                    <span>OPEN BROCHURE</span>
                  </button>

                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1c1917]/60">
                    <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
                    <span>{numPages} Pages · Click book cover to read</span>
                  </div>
                </div>
              </motion.div>
            ) : (
              /* OPEN INTERACTIVE FLIPBOOK */
              <motion.div
                key="open-book"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="w-full"
              >
                {renderOpenBookStage(false)}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Fullscreen Reading Overlay (Light Warm Cream Reading Environment) */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            ref={fullscreenShellRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[100] bg-[#F7F3E9]/98 backdrop-blur-md flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label="NUEVA ERA Theme Brochure Fullscreen Reader"
          >
            {renderOpenBookStage(true)}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
