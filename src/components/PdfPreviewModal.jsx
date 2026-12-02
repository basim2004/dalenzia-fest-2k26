import React, { useEffect } from 'react';
import { X, Download, Printer, ExternalLink, FileText } from 'lucide-react';

/**
 * Genuine PDF Preview Modal displaying the actual jsPDF Blob URL (never a webpage screenshot)
 * with Download PDF, Print PDF, and Open in New Tab actions.
 */
export default function PdfPreviewModal({
  isOpen,
  onClose,
  pdfResult, // { doc, filename, blob, blobUrl, pageCount }
  title = 'Official DALENZIA PDF Report'
}) {
  useEffect(() => {
    return () => {
      if (pdfResult?.blobUrl && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(pdfResult.blobUrl);
        } catch {
          // Safe cleanup
        }
      }
    };
  }, [pdfResult]);

  if (!isOpen || !pdfResult) return null;

  const { doc, filename, blobUrl, pageCount } = pdfResult;

  const handleDownload = () => {
    if (doc && typeof doc.save === 'function') {
      doc.save(filename || 'DALENZIA_2K26_Report.pdf');
    } else if (blobUrl) {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename || 'DALENZIA_2K26_Report.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handlePrintPdf = () => {
    if (!blobUrl) return;
    const printWin = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    if (printWin) {
      setTimeout(() => {
        try {
          printWin.print();
        } catch {
          // User can trigger print directly from the opened native PDF viewer
        }
      }, 600);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
      <div className="bg-white rounded-3xl shadow-2xl border border-stone-200 w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Top Toolbar */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#A91F35] text-white flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E6A916]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-[#E6A916]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-sm sm:text-base truncate">{title}</h3>
              <p className="text-[11px] text-amber-100/90 font-mono truncate">
                {filename} • {pageCount || 1} Page(s) • Vector Searchable PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Open Tab</span>
              </a>
            )}
            <button
              onClick={handlePrintPdf}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print PDF</span>
            </button>
            <button
              onClick={handleDownload}
              className="px-3.5 py-1.5 rounded-xl bg-[#E6A916] hover:bg-[#f0b92b] text-[#1c1917] text-xs font-black flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              aria-label="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Native Embedded PDF Viewer */}
        <div className="flex-1 bg-[#F7F3E9] p-2 sm:p-4 overflow-hidden flex flex-col">
          {blobUrl ? (
            <iframe
              src={`${blobUrl}#toolbar=1&navpanes=0`}
              title={title}
              className="w-full h-full rounded-2xl border border-stone-300 bg-stone-800 shadow-inner"
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-stone-600 space-y-3">
              <FileText className="w-10 h-10 text-[#A91F35]" />
              <div className="font-bold text-sm text-stone-900">PDF Generated Successfully</div>
              <p className="text-xs max-w-md">Your browser does not inline-preview blob URLs on this device. Use Download PDF above to save {filename}.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
