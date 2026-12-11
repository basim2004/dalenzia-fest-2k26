import React, { useState, useRef, useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Download,
  ExternalLink,
  Box,
  Image as ImageIcon,
  Video as VideoIcon
} from 'lucide-react';
import {
  triggerOriginalFileDownload,
  formatFileSize,
  detectStageDesignKind
} from '../../services/stageDesignService';

export default function HighResMediaViewer({ item }) {
  const containerRef = useRef(null);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [fitMode, setFitMode] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const kind = item?.kind || detectStageDesignKind(item?.fileName, item?.mimeType);

  useEffect(() => {
    setZoomPercent(100);
    setFitMode(true);
  }, [item?.id, item?.fileUrl]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleFullscreen = async () => {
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

  const handleZoomIn = () => {
    setFitMode(false);
    setZoomPercent((prev) => Math.min(300, prev + 25));
  };

  const handleZoomOut = () => {
    setFitMode(false);
    setZoomPercent((prev) => Math.max(50, prev - 25));
  };

  const handleReset = () => {
    setFitMode(true);
    setZoomPercent(100);
  };

  const KindIcon = kind === '3d_html' ? Box : kind === 'video' ? VideoIcon : ImageIcon;

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-0 h-screen' : 'h-[72vh] min-h-[540px]'
      }`}
    >
      {/* Toolbar */}
      <div className="bg-[#FAF7F0] border-b border-stone-200 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <KindIcon className="w-4 h-4 text-[#A91F35] shrink-0" />
          <span className="text-xs font-bold text-[#1c1917] truncate max-w-[240px]" title={item?.fileName}>
            {item?.fileName}
          </span>
          <span className="text-[11px] font-semibold text-stone-500">
            ({formatFileSize(item?.fileSizeBytes)})
          </span>
          {item?.dimensions && (
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-white border border-stone-200 text-[10px] font-bold text-stone-600">
              {item.dimensions}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {kind === 'image' && (
            <>
              <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-xl p-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  className="p-1.5 rounded-lg text-stone-700 hover:bg-stone-100 transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-extrabold text-[#1c1917] min-w-[46px] text-center">
                  {fitMode ? 'Fit' : `${zoomPercent}%`}
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  className="p-1.5 rounded-lg text-stone-700 hover:bg-stone-100 transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-100 flex items-center gap-1"
                title="Reset Original Fit"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Fit Screen</span>
              </button>
            </>
          )}

          {kind === '3d_html' && (
            <a
              href={item?.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-100 flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden md:inline">New Window</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleFullscreen}
            className="p-2 rounded-xl bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 transition-colors"
            title={isFullscreen ? 'Exit Fullscreen' : 'Full-Screen Mode'}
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
            <span>{downloading ? 'Saving...' : 'Download File'}</span>
          </button>
        </div>
      </div>

      {/* Viewer Surface */}
      <div className="flex-1 bg-[#1b1817] overflow-auto flex items-center justify-center relative">
        {kind === 'image' && (
          <div className="w-full h-full overflow-auto flex items-center justify-center p-4">
            <img
              src={item?.fileUrl}
              alt={item?.title || 'Stage Design Image'}
              className={
                fitMode
                  ? 'max-w-full max-h-full w-auto h-auto object-contain select-none'
                  : 'max-w-none max-h-none object-contain select-none'
              }
              style={
                fitMode
                  ? undefined
                  : {
                      width: `${zoomPercent}%`,
                      height: 'auto'
                    }
              }
            />
          </div>
        )}

        {kind === '3d_html' && (
          <iframe
            src={item?.fileUrl}
            title={item?.title || 'DALENZIA 2K26 Interactive 3D Stage'}
            className="w-full h-full border-0 bg-[#140709]"
            allowFullScreen
          />
        )}

        {kind === 'video' && (
          <div className="w-full h-full flex items-center justify-center p-3">
            <video
              key={item?.fileUrl}
              src={item?.fileUrl}
              poster={item?.thumbnailUrl}
              controls
              playsInline
              preload="metadata"
              className="max-w-full max-h-full rounded-xl shadow-2xl bg-black"
            />
          </div>
        )}
      </div>
    </div>
  );
}
