import React, { useState, useEffect, useRef } from 'react';
import {
  Printer, Download, ShieldCheck, Share2, Eye, ExternalLink, RefreshCw, Sparkles, QrCode
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import { renderStudentCardToCanvas } from '../../services/idCardCanvasRenderer';
import { ID_CARD_CONFIG } from '../../config/idCardConfig';
import { jsPDF } from 'jspdf';
import OfficialCandidatePass from '../../components/OfficialCandidatePass';

export default function StudentIdCard({ studentSession }) {
  const [credentialType, setCredentialType] = useState('pass'); // 'pass' (Stage Entry Pass) | 'card' (ID Card)
  const [student, setStudent] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isRendering, setIsRendering] = useState(true);
  const canvasRef = useRef(null);

  const studentId = studentSession?.id;

  useEffect(() => {
    if (!studentId) return;
    const syncStudentCardRecord = () => {
      try {
        const data = festivalStore.getStudentById(studentId) || festivalStore.getStudentIdCardData(studentId);
        if (data) {
          const rawTeam = data.teamName || data.team;
          const teamStr = typeof rawTeam === 'object' && rawTeam !== null
            ? (rawTeam.displayName || rawTeam.name || 'HIKMORA')
            : (typeof rawTeam === 'string' && rawTeam.trim() ? rawTeam : 'HIKMORA');

          const rawCat = data.classCategory || data.category;
          const catStr = typeof rawCat === 'object' && rawCat !== null
            ? (rawCat.displayName || rawCat.name || 'Senior')
            : (typeof rawCat === 'string' && rawCat.trim() ? rawCat : 'Senior');

          const enriched = {
            id: data.id || data.studentId || studentId,
            chestNo: data.chestNo || '',
            fullName: data.name || data.studentName || 'Candidate',
            team: teamStr,
            teamName: teamStr,
            category: catStr,
            classCategory: catStr,
            institution: typeof data.institution === 'string' ? data.institution : ID_CARD_CONFIG.festival.institution,
            verificationUrl: ID_CARD_CONFIG.qr.formatUrl(data.chestNo, data.id || studentId)
          };
          setStudent(enriched);
        }
      } catch (e) {
        console.error('Error fetching student card data:', e);
      }
    };

    syncStudentCardRecord();
    festivalStore.refreshStudentsFromFirebase().catch(() => {});
    const unsub = festivalStore.subscribe(syncStudentCardRecord);
    return () => unsub();
  }, [studentId]);

  useEffect(() => {
    if (!canvasRef.current || !student) return;
    setIsRendering(true);
    renderStudentCardToCanvas(canvasRef.current, student, { scale: 1 })
      .finally(() => setIsRendering(false));
  }, [student]);

  const handlePrint = () => {
    window.print();
  };

  const handleCopyLink = () => {
    if (student?.verificationUrl) {
      navigator.clipboard.writeText(student.verificationUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    }
  };

  const handleDownloadPng = async () => {
    if (!student) return;
    try {
      const offscreen = document.createElement('canvas');
      await renderStudentCardToCanvas(offscreen, student, { scale: 2 });
      const dataUrl = offscreen.toDataURL('image/png');
      const a = document.createElement('a');
      const cleanName = (student.fullName || 'student').replace(/[^a-zA-Z0-9_\-\u0D00-\u0D7F]/g, '_');
      a.download = `${student.chestNo || 'C-000'}_${cleanName}.png`;
      a.href = dataUrl;
      a.click();
    } catch (err) {
      console.error('Download PNG failed:', err);
    }
  };

  const handleDownloadPdf = async () => {
    if (!student) return;
    try {
      const offscreen = document.createElement('canvas');
      await renderStudentCardToCanvas(offscreen, student, { scale: 2 });
      const imgData = offscreen.toDataURL('image/jpeg', 0.96);

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: [ID_CARD_CONFIG.dimensions.widthMm, ID_CARD_CONFIG.dimensions.heightMm],
        compress: true
      });

      doc.addImage(imgData, 'JPEG', 0, 0, ID_CARD_CONFIG.dimensions.widthMm, ID_CARD_CONFIG.dimensions.heightMm);
      const cleanName = (student.fullName || 'student').replace(/[^a-zA-Z0-9_\-\u0D00-\u0D7F]/g, '_');
      doc.save(`${student.chestNo || 'C-000'}_${cleanName}_ID_Card.pdf`);
    } catch (err) {
      console.error('Download PDF failed:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Credentials Selector Tabs */}
      <div className="flex rounded-2xl bg-white p-1.5 border border-stone-200/90 shadow-2xs text-xs font-bold max-w-md mx-auto">
        <button
          type="button"
          onClick={() => setCredentialType('pass')}
          className={`flex-1 py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            credentialType === 'pass'
              ? 'bg-stone-900 text-amber-300 shadow-md font-black'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>🎟️ Official ID Pass</span>
        </button>
        <button
          type="button"
          onClick={() => setCredentialType('card')}
          className={`flex-1 py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            credentialType === 'card'
              ? 'bg-[#A91F35] text-white shadow-md font-black'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>🪪 Participant ID Card</span>
        </button>
      </div>

      {credentialType === 'pass' ? (
        <div className="bg-white p-4 sm:p-8 rounded-3xl border border-stone-200/90 shadow-lg">
          <div className="text-center mb-6">
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-stone-900 text-amber-300">
              Stage Clearance Pass
            </span>
            <h2 className="text-xl font-black text-stone-900 mt-2">
              Official Candidate Stage Entry Pass
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Approved digital pass for official stage calling, festival entry, and jury verification.
            </p>
          </div>
          <OfficialCandidatePass student={student} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Controls Bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-3xl border border-stone-200/90 shadow-2xs">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#A91F35] text-white">
                  Official Delegate
                </span>
                <span className="text-xs font-mono text-stone-500">
                  DALENZIA 2K26 • NUEVA ERA
                </span>
              </div>
              <h2 className="text-xl font-black text-stone-900 mt-1">
                Official Participant ID Card
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Verified credentials for stage clearance, festival arena access, and scoring records.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleCopyLink}
                className="px-3.5 py-2 rounded-xl border border-stone-200 hover:border-stone-300 text-stone-700 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{isCopied ? 'Link Copied!' : 'Copy Verify URL'}</span>
              </button>

              <button
                onClick={handleDownloadPng}
                className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PNG</span>
              </button>

              <button
                onClick={handleDownloadPdf}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-900 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>

              <button
                onClick={handlePrint}
                className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8e172a] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Card</span>
              </button>
            </div>
          </div>

          {/* Official Master Card Presentation */}
          <div className="bg-white p-4 sm:p-8 rounded-3xl border border-stone-200/90 shadow-lg flex flex-col items-center justify-center">
            <div className="w-full max-w-2xl relative overflow-hidden rounded-2xl shadow-2xl aspect-[1024/585] bg-stone-900">
              <canvas
                ref={canvasRef}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />

              {isRendering && (
                <div className="absolute inset-0 bg-stone-900/70 flex items-center justify-center text-amber-300 text-xs font-bold gap-2">
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  Rendering Official Credentials...
                </div>
              )}
            </div>

            {/* Verification Link Action */}
            {student?.verificationUrl && (
              <div className="mt-6 flex flex-col sm:flex-row items-center gap-3 text-xs text-stone-500">
                <span className="flex items-center gap-1.5 text-emerald-700 font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Scan QR code on mobile camera to verify live credentials
                </span>
                <span className="hidden sm:inline">•</span>
                <a
                  href={student.verificationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#A91F35] font-bold hover:underline flex items-center gap-1"
                >
                  Test Verification Page
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
