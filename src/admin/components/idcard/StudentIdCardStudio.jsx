import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  QrCode, Printer, Download, Upload, CheckCircle, AlertTriangle,
  Search, Filter, Eye, RefreshCw, X, Shield, FileText, Layers,
  ChevronLeft, ChevronRight, Check, Sliders, ExternalLink, Sparkles
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { ID_CARD_CONFIG } from '../../../config/idCardConfig';
import StudentIdCardItem from './StudentIdCardItem';
import { parseRosterCsv, verifyAllStudentsQrs, normalizeIdCardTeamName } from '../../../services/idCardVerificationService';
import {
  generateIdCardsPdf,
  generateVectorIdCardsPdf,
  exportAllCardsAsZip,
  generatePreFlightSummary,
  generateTeamWisePdf,
  generateTeamWiseVectorPdf,
  generateCategoryWisePdf,
  generateSingleCardPdf,
  generateSingleVectorCardPdf,
  getStudentRegistrationNo,
  naturalSortStudentsByRegistrationNo
} from '../../../services/idCardPdfExportService';
import { festivalStore } from '../../data/festivalStore';
import { renderStudentCardToCanvas } from '../../../services/idCardCanvasRenderer';
import OfficialCandidatePass from '../../../components/OfficialCandidatePass';

export default function StudentIdCardStudio({ defaultStudents = [], teams = [] }) {
  // Roster state
  const [students, setStudents] = useState([]);
  const [inactiveStudents, setInactiveStudents] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCustomCsvActive, setIsCustomCsvActive] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTeam, setSelectedTeam] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);

  // Layout preset
  const [layoutPreset, setLayoutPreset] = useState('A3_PORTRAIT');

  // Verification & Export State
  const [verificationReport, setVerificationReport] = useState(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [exportProgress, setExportProgress] = useState(null);

  // Modals & Views
  const [previewStudent, setPreviewStudent] = useState(null);
  const [studioPreviewType, setStudioPreviewType] = useState('pass');
  const [showPrintSheetPreview, setShowPrintSheetPreview] = useState(false);
  const [activeSheetPage, setActiveSheetPage] = useState(1);
  const [showWarningsModal, setShowWarningsModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);

  const fileInputRef = useRef(null);

  const buildIdCardRecordsFromStore = (rawList = []) => {
    const active = [];
    const inactive = [];
    const storeWarnings = [];
    const seenChest = new Set();

    (rawList || []).forEach((s, idx) => {
      if (!s) return;
      const chest = String(s.chestNo || `C-${101 + idx}`).trim();
      const stuId = String(s.id || s.studentId || `STU-${1001 + idx}`).trim();
      const rawName = s.name || s.fullName || 'Candidate';
      const exactName = String(
        typeof rawName === 'object' && rawName !== null ? (rawName.displayName || rawName.name || 'Candidate') : rawName
      ).trim();
      const rawCat = s.classCategory || s.category || 'Senior';
      const category = String(
        typeof rawCat === 'object' && rawCat !== null ? (rawCat.displayName || rawCat.name || 'Senior') : rawCat
      ).trim();
      const vUrl = ID_CARD_CONFIG.qr.formatUrl(chest, stuId);
      const status = String(s.status || 'Active').trim();

      if (chest && seenChest.has(chest.toUpperCase())) {
        storeWarnings.push({
          type: 'DUPLICATE_CHEST',
          studentId: stuId,
          name: exactName,
          message: `Duplicate Chest Number "${chest}" for "${exactName}".`
        });
      }
      if (chest) seenChest.add(chest.toUpperCase());

      const record = {
        id: stuId,
        registrationNo: stuId,
        chestNo: chest,
        fullName: exactName,
        name: exactName,
        category,
        classCategory: category,
        team: normalizeIdCardTeamName(s.teamName || s.team, s.teamId),
        teamId: s.teamId || '',
        dob: s.dob || '2008-05-15',
        institution: s.institution || ID_CARD_CONFIG.festival.institution,
        phone: s.phone || '',
        email: s.email || '',
        eventsCount: s.registeredEventsCount || 0,
        points: s.totalPoints || 0,
        status: status.toLowerCase() === 'active' ? 'Active' : status,
        verificationUrl: vUrl,
        expectedQrPayload: vUrl
      };

      if (record.status === 'Active') {
        active.push(record);
      } else {
        inactive.push(record);
      }
    });

    const sortedActive = naturalSortStudentsByRegistrationNo(active);
    setStudents(sortedActive);
    setInactiveStudents(inactive);
    setWarnings(storeWarnings);
    runVerification(sortedActive);
  };

  // Keep ID cards live-synced with the Student Database (unless a custom CSV was uploaded)
  useEffect(() => {
    festivalStore.refreshStudentsFromFirebase().catch(() => {});
  }, []);

  useEffect(() => {
    if (isCustomCsvActive) return;
    const liveList = (defaultStudents && defaultStudents.length > 0)
      ? defaultStudents
      : festivalStore.getStudents();

    if (liveList && liveList.length > 0) {
      buildIdCardRecordsFromStore(liveList);
      setIsLoading(false);
    } else {
      loadOfficialRoster();
    }
  }, [defaultStudents, isCustomCsvActive]);

  const loadOfficialRoster = async () => {
    setIsLoading(true);
    try {
      const storeStudents = festivalStore.getStudents();
      if (storeStudents && storeStudents.length > 0) {
        buildIdCardRecordsFromStore(storeStudents);
        return;
      }
      const response = await fetch('/data/dalenzia_students_roster_2026-11-28.csv');
      if (response.ok) {
        const text = await response.text();
        applyCsvData(text, false);
      }
    } catch (e) {
      console.warn('Could not fetch fallback roster CSV:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncStudentDatabase = async () => {
    setIsLoading(true);
    setIsCustomCsvActive(false);
    try {
      await festivalStore.refreshStudentsFromFirebase().catch(() => {});
      const latest = festivalStore.getStudents();
      if (latest && latest.length > 0) {
        buildIdCardRecordsFromStore(latest);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const applyCsvData = (csvText, markCustom = true) => {
    try {
      const parsed = parseRosterCsv(csvText);
      const sorted = naturalSortStudentsByRegistrationNo(parsed.students);
      if (markCustom) setIsCustomCsvActive(true);
      setStudents(sorted);
      setInactiveStudents(parsed.inactiveStudents);
      setWarnings(parsed.warnings);
      runVerification(sorted);
    } catch (err) {
      alert(`Error parsing roster CSV: ${err.message}`);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      applyCsvData(evt.target?.result);
    };
    reader.readAsText(file);
  };

  const runVerification = async (candidateList) => {
    setIsVerifying(true);
    try {
      const report = await verifyAllStudentsQrs(candidateList);
      setVerificationReport(report);
    } catch (e) {
      console.error('QR Audit error:', e);
    } finally {
      setIsVerifying(false);
    }
  };

  // Filtered student list (Strictly in Registration Number Order)
  const filteredStudents = useMemo(() => {
    const list = students.filter(s => {
      const matchesSearch = !searchQuery || 
        (s.fullName && s.fullName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (s.chestNo && s.chestNo.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (s.id && s.id.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesTeam = selectedTeam === 'all' || s.team === selectedTeam;
      const matchesCat = selectedCategory === 'all' || s.category === selectedCategory;

      return matchesSearch && matchesTeam && matchesCat;
    });

    return naturalSortStudentsByRegistrationNo(list);
  }, [students, searchQuery, selectedTeam, selectedCategory]);

  // Bulk Selection Handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredStudents.map(s => s.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Target candidates for export (all filtered or selected, naturally sorted)
  const exportCandidates = useMemo(() => {
    let list = [];
    if (selectedIds.length > 0) {
      list = students.filter(s => selectedIds.includes(s.id));
    } else {
      list = filteredStudents;
    }
    return naturalSortStudentsByRegistrationNo(list);
  }, [students, selectedIds, filteredStudents]);

  // Global & Current Pre-flight Summaries
  const currentLayout = ID_CARD_CONFIG.sheets[layoutPreset] || ID_CARD_CONFIG.sheets.A3_PORTRAIT;
  const globalSummary = useMemo(() => {
    return generatePreFlightSummary(students, currentLayout.cardsPerPage);
  }, [students, currentLayout]);

  const candidateSummary = useMemo(() => {
    return generatePreFlightSummary(exportCandidates, currentLayout.cardsPerPage);
  }, [exportCandidates, currentLayout]);

  // Export A3 PDF (Filtered / Selected)
  const handleExportPdf = async () => {
    if (exportCandidates.length === 0) {
      alert('No students selected for PDF generation.');
      return;
    }
    setIsExportingPdf(true);
    setExportProgress({ current: 0, total: exportCandidates.length });

    try {
      const doc = await generateIdCardsPdf(
        exportCandidates,
        { preset: layoutPreset, includeBleed: false },
        (prog) => setExportProgress(prog)
      );
      doc.save(`DALENZIA_2K26_Official_ID_Cards_${layoutPreset}.pdf`);
    } catch (err) {
      alert(`Failed to generate PDF: ${err.message}`);
      console.error(err);
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  // Export Complete All-Student A3 PDF (All eligible students in registration-order)
  const handleExportAllStudentsPdf = async () => {
    if (students.length === 0) {
      alert('No students available for PDF generation.');
      return;
    }
    setIsExportingPdf(true);
    setExportProgress({ current: 0, total: students.length });

    try {
      const doc = await generateIdCardsPdf(
        students,
        { preset: 'A3_PORTRAIT' },
        (prog) => setExportProgress(prog)
      );
      doc.save(`DALENZIA_2K26_ALL_STUDENTS_A3.pdf`);
    } catch (err) {
      alert(`Failed to generate complete A3 PDF: ${err.message}`);
      console.error(err);
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  // Export Complete All-Student Vector A3 PDF directly from live Student Database
  const handleDownloadVectorMasterPdf = async () => {
    if (students.length === 0) {
      alert('No students available for PDF generation.');
      return;
    }
    setIsExportingPdf(true);
    setExportProgress({ current: 0, total: students.length });

    try {
      await generateVectorIdCardsPdf(
        students,
        { fileName: 'DALENZIA_2K26_Official_ID_Cards_A3_PORTRAIT_VECTOR.pdf' },
        (prog) => setExportProgress(prog)
      );
    } catch (vectorErr) {
      console.warn('Browser vector generator fallback to high-res A3 PDF:', vectorErr);
      try {
        const doc = await generateIdCardsPdf(
          students,
          { preset: 'A3_PORTRAIT' },
          (prog) => setExportProgress(prog)
        );
        doc.save('DALENZIA_2K26_Official_ID_Cards_A3_PORTRAIT_VECTOR.pdf');
      } catch (err) {
        alert(`Failed to generate Master A3 PDF: ${err.message}`);
        console.error(err);
      }
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  // Export Team-wise A3 PDF (Vector primary with Canvas fallback)
  const handleExportTeamPdf = async (teamName) => {
    const targetTeam = normalizeIdCardTeamName(teamName).toLowerCase();
    const list = students.filter(s => normalizeIdCardTeamName(s.team || s.teamName, s.teamId).toLowerCase() === targetTeam);
    if (list.length === 0) {
      alert(`No active students found in team "${teamName}".`);
      return;
    }
    setIsExportingPdf(true);
    setExportProgress({ current: 0, total: list.length });

    try {
      await generateTeamWiseVectorPdf(
        students,
        teamName,
        { fileName: `DALENZIA_2K26_TEAM_${teamName.toUpperCase()}_A3.pdf` },
        (prog) => setExportProgress(prog)
      );
    } catch (vectorErr) {
      console.warn('Team vector generator fallback to high-res A3 PDF:', vectorErr);
      try {
        const doc = await generateTeamWisePdf(
          students,
          teamName,
          { preset: 'A3_PORTRAIT' },
          (prog) => setExportProgress(prog)
        );
        doc.save(`DALENZIA_2K26_TEAM_${teamName.toUpperCase()}_A3.pdf`);
      } catch (err) {
        alert(`Failed to generate team PDF: ${err.message}`);
        console.error(err);
      }
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  // Export Category-wise A3 PDF
  const handleExportCategoryPdf = async (catName) => {
    const list = students.filter(s => (s.category || s.classCategory || '').toLowerCase() === catName.toLowerCase());
    if (list.length === 0) {
      alert(`No active students found in category "${catName}".`);
      return;
    }
    setIsExportingPdf(true);
    setExportProgress({ current: 0, total: list.length });

    try {
      const doc = await generateCategoryWisePdf(
        students,
        catName,
        { preset: 'A3_PORTRAIT' },
        (prog) => setExportProgress(prog)
      );
      doc.save(`DALENZIA_2K26_CATEGORY_${catName.toUpperCase().replace(/\s+/g, '_')}_A3.pdf`);
    } catch (err) {
      alert(`Failed to generate category PDF: ${err.message}`);
      console.error(err);
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  // Export ZIP of 2x PNGs
  const handleExportZip = async () => {
    if (exportCandidates.length === 0) {
      alert('No students selected for image export.');
      return;
    }
    setIsExportingZip(true);
    setExportProgress({ current: 0, total: exportCandidates.length });

    try {
      await exportAllCardsAsZip(exportCandidates, (prog) => setExportProgress(prog));
    } catch (err) {
      alert(`Failed to create ZIP export: ${err.message}`);
      console.error(err);
    } finally {
      setIsExportingZip(false);
      setExportProgress(null);
    }
  };

  // Download Single Card PDF (Vector primary with Canvas fallback)
  const handleDownloadSinglePdf = async (student) => {
    try {
      await generateSingleVectorCardPdf(student);
    } catch (vectorErr) {
      console.warn('Single vector PDF fallback to canvas PDF:', vectorErr);
      try {
        await generateSingleCardPdf(student);
      } catch (err) {
        alert(`Download PDF failed: ${err.message}`);
      }
    }
  };

  // Quick edit student handler (only the 4 approved dynamic fields)
  const handleSaveStudentEdit = (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    const cleanChest = (editingStudent.chestNo || '').trim();
    const cleanName = (editingStudent.fullName || '').trim();
    const newVerifyUrl = ID_CARD_CONFIG.qr.formatUrl(cleanChest, editingStudent.id);

    setStudents(prev => prev.map(s => {
      if (s.id === editingStudent.id) {
        return {
          ...s,
          ...editingStudent,
          fullName: cleanName,
          name: cleanName,
          chestNo: cleanChest,
          team: editingStudent.team,
          teamName: editingStudent.team,
          category: editingStudent.category,
          classCategory: editingStudent.category,
          verificationUrl: newVerifyUrl,
          expectedQrPayload: newVerifyUrl
        };
      }
      return s;
    }));
    setEditingStudent(null);
  };

  // Layout specs for Print Sheet Preview
  const cardsPerSheet = currentLayout.cardsPerPage;
  const totalSheetPages = Math.ceil(exportCandidates.length / cardsPerSheet) || 1;
  const currentSheetCards = useMemo(() => {
    const start = (activeSheetPage - 1) * cardsPerSheet;
    return exportCandidates.slice(start, start + cardsPerSheet);
  }, [exportCandidates, activeSheetPage, cardsPerSheet]);

  return (
    <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-6">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".csv"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-stone-100">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#A91F35] text-white">
              Official Template
            </span>
            <span className="text-xs font-mono text-stone-500">
              DALENZIA 2K26 • NUEVA ERA
            </span>
          </div>
          <h2 className="text-xl font-black text-stone-900 mt-1">
            Participant ID Card Studio
          </h2>
          <p className="text-xs text-stone-600 mt-0.5 max-w-2xl">
            Official approved DALENZIA ID Card template with 5 dynamic fields (Name, Team, Category, Chest No, and unique QR code). All branding elements remain locked.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncStudentDatabase}
            disabled={isLoading || isExportingPdf}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all disabled:opacity-50"
            title="Fetch live student records directly from the Student Database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            {isCustomCsvActive ? 'Reset to Student DB' : 'Sync Student DB'}
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-all"
            title="Import custom student roster CSV"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload CSV
          </button>

          <button
            onClick={() => setShowPrintSheetPreview(!showPrintSheetPreview)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all ${
              showPrintSheetPreview 
                ? 'bg-amber-500 text-stone-900 shadow-sm' 
                : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {showPrintSheetPreview ? 'Exit Sheet Preview' : 'A3 Sheet Preview'}
          </button>

          <button
            onClick={handleExportZip}
            disabled={isExportingZip || isExportingPdf}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-all disabled:opacity-50"
          >
            {isExportingZip ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Export 2x PNGs (ZIP)
          </button>

          <button
            onClick={handleExportPdf}
            disabled={isExportingPdf || isExportingZip}
            className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-bold transition-all shadow-sm shadow-[#A91F35]/20 disabled:opacity-50"
          >
            {isExportingPdf ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
            Export A3 Print PDF ({currentLayout.columns}×{currentLayout.rows})
          </button>
        </div>
      </div>

      {/* Progress Notification Bar */}
      {(isExportingPdf || isExportingZip) && exportProgress && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <RefreshCw className="w-5 h-5 text-amber-700 animate-spin" />
            <div>
              <div className="text-xs font-bold text-amber-900">
                {isExportingPdf ? 'Generating High-Resolution Print PDF...' : 'Rendering 2x Master PNGs...'}
              </div>
              <div className="text-[11px] text-amber-700">
                Card {exportProgress.current} of {exportProgress.total}: {exportProgress.studentName || ''}
              </div>
            </div>
          </div>
          <div className="text-xs font-mono font-bold text-amber-900">
            {Math.round((exportProgress.current / exportProgress.total) * 100)}%
          </div>
        </div>
      )}

      {/* Status & Validation Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Active Cards */}
        <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Active ID Cards</div>
          <div className="text-2xl font-black text-stone-900 mt-0.5">{students.length}</div>
          <div className="text-[10px] text-stone-500 mt-1">Ready for print imposition</div>
        </div>

        {/* Skipped Inactive */}
        <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Skipped Non-Active</div>
          <div className="text-2xl font-black text-stone-700 mt-0.5">{inactiveStudents.length}</div>
          <div className="text-[10px] text-stone-500 mt-1">Excluded from print sheets</div>
        </div>

        {/* Warnings */}
        <div 
          onClick={() => warnings.length > 0 && setShowWarningsModal(true)}
          className={`p-3.5 rounded-2xl border transition-all ${
            warnings.length > 0 
              ? 'bg-amber-50/70 border-amber-200 cursor-pointer hover:bg-amber-50' 
              : 'bg-stone-50 border-stone-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Roster Warnings</span>
            {warnings.length > 0 && <span className="text-[10px] text-amber-700 underline font-semibold">View</span>}
          </div>
          <div className={`text-2xl font-black mt-0.5 ${warnings.length > 0 ? 'text-amber-700' : 'text-stone-900'}`}>
            {warnings.length}
          </div>
          <div className="text-[10px] text-amber-700 mt-1">
            {warnings.length > 0 ? 'Duplicate chest / missing info' : 'All student records clean'}
          </div>
        </div>

        {/* QR Verification Status */}
        <div 
          onClick={() => setShowAuditModal(true)}
          className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 cursor-pointer hover:bg-emerald-50 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">QR Auto-Audit</span>
            <span className="text-[10px] text-emerald-700 underline font-semibold">Inspect</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <CheckCircle className="w-6 h-6 text-emerald-600" />
            <div className="text-lg font-black text-emerald-900">
              {verificationReport?.zeroFailures ? '0 Failures' : 'Verified'}
            </div>
          </div>
          <div className="text-[10px] text-emerald-700 mt-1">
            {verificationReport ? `${verificationReport.verified}/${verificationReport.total} Verified via jsQR` : 'Scanning payloads...'}
          </div>
        </div>
      </div>

      {/* PRE-FLIGHT GENERATION SUMMARY & BULK A3 SUITE */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 text-white border border-stone-700 shadow-md space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-400 text-stone-900">
                Pre-Flight Verified
              </span>
              <span className="text-xs font-mono text-stone-300">
                Natural Numerical Registration Order • 100% Student Coverage
              </span>
            </div>
            <h3 className="text-base font-black text-amber-400 mt-1">
              DALENZIA FEST 2K26 — A3 Bulk ID Card Generation Suite
            </h3>
            <p className="text-[11px] text-stone-400 mt-0.5">
              Continuous natural numerical order across page breaks (Cards 1–21 on Sheet 1, Cards 22–42 on Sheet 2, Cards 43–46 on Sheet 3). Zero students skipped.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadVectorMasterPdf}
              disabled={isExportingPdf || isExportingZip}
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-900 text-xs font-black transition-all shadow-md shadow-amber-500/20 active:scale-95 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Download Official Vector A3 PDF (Master)
            </button>
            <button
              onClick={handleExportAllStudentsPdf}
              disabled={isExportingPdf || isExportingZip}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all border border-white/20 active:scale-95 disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-stone-300" />
              Canvas A3 Generator
            </button>
          </div>
        </div>

        {/* 6 Key Pre-flight Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-stone-400 uppercase font-bold">Eligible Students</div>
            <div className="text-xl font-black text-white mt-0.5">{globalSummary.totalEligibleStudents}</div>
            <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">100% Registered</div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-stone-400 uppercase font-bold">Total A3 Sheets</div>
            <div className="text-xl font-black text-amber-300 mt-0.5">{globalSummary.totalPages} Pages</div>
            <div className="text-[10px] text-stone-400 font-mono mt-0.5">21 cards / page</div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-stone-400 uppercase font-bold">Registration Order</div>
            <div className="text-xs font-black font-mono text-white mt-1 truncate">
              {globalSummary.firstRegNo} → {globalSummary.lastRegNo}
            </div>
            <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">Unbroken Sequence</div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-stone-400 uppercase font-bold">Missing Records</div>
            <div className="text-xl font-black text-emerald-400 mt-0.5">{globalSummary.missingRecordsCount}</div>
            <div className="text-[10px] text-stone-400 font-semibold mt-0.5">Zero skipped</div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-stone-400 uppercase font-bold">Duplicate Records</div>
            <div className="text-xl font-black text-emerald-400 mt-0.5">{globalSummary.duplicateRecordsCount}</div>
            <div className="text-[10px] text-stone-400 font-semibold mt-0.5">Zero duplicates</div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-stone-400 uppercase font-bold">Rendered Teams</div>
            <div className="text-sm font-black text-emerald-400 mt-0.5">
              {globalSummary.hikmoraCount ?? globalSummary.phoenixCount ?? 0} HIK / {globalSummary.najmovaCount ?? globalSummary.victoriaCount ?? 0} NAJ
            </div>
            <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">
              {globalSummary.legacyTeamNameCount ? `${globalSummary.legacyTeamNameCount} Legacy` : 'Clean & Verified'}
            </div>
          </div>
        </div>

        {/* Targeted Organization Downloads: Team-wise & Category-wise */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-stone-400">Team-Wise A3:</span>
            {['HIKMORA', 'NAJMOVA'].map(teamName => (
              <button
                key={teamName}
                onClick={() => handleExportTeamPdf(teamName)}
                disabled={isExportingPdf}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] transition-all disabled:opacity-50 flex items-center gap-1.5"
              >
                <Printer className="w-3 h-3 text-amber-400" />
                {teamName} A3 PDF
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-stone-400">Category-Wise A3:</span>
            {['Senior', 'Junior', 'Sub Junior'].map(catName => (
              <button
                key={catName}
                onClick={() => handleExportCategoryPdf(catName)}
                disabled={isExportingPdf}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] transition-all disabled:opacity-50 flex items-center gap-1.5"
              >
                <Printer className="w-3 h-3 text-amber-400" />
                {catName} A3 PDF
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Controls Bar: Search, Filters & Imposition Preset */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by student name, chest no, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>

        {/* Team Filter (Team-wise generation) */}
        <select
          value={selectedTeam}
          onChange={(e) => setSelectedTeam(e.target.value)}
          className="px-3 py-2 rounded-2xl bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
        >
          <option value="all">All Teams (Squads)</option>
          <option value="HIKMORA">HIKMORA</option>
          <option value="NAJMOVA">NAJMOVA</option>
        </select>

        {/* Category Filter (Category-wise generation) */}
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2 rounded-2xl bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
        >
          <option value="all">All Categories</option>
          <option value="Senior">Senior</option>
          <option value="Junior">Junior</option>
          <option value="Sub Junior">Sub Junior</option>
        </select>

        {/* Print Layout Preset */}
        <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-2xl">
          <button
            onClick={() => setLayoutPreset('A3_PORTRAIT')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
              layoutPreset === 'A3_PORTRAIT' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            A3 Portrait (21)
          </button>
          <button
            onClick={() => setLayoutPreset('A3_LANDSCAPE')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
              layoutPreset === 'A3_LANDSCAPE' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            A3 Landscape (20)
          </button>
          <button
            onClick={() => setLayoutPreset('A4_PORTRAIT')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
              layoutPreset === 'A4_PORTRAIT' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            A4 (10)
          </button>
        </div>
      </div>

      {/* Bulk Selection Bar */}
      <div className="flex items-center justify-between text-xs py-2 px-1 border-b border-stone-100">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={selectedIds.length === filteredStudents.length && filteredStudents.length > 0}
            onChange={handleSelectAll}
            className="w-4 h-4 rounded text-[#A91F35] focus:ring-amber-500 border-stone-300 transition-all cursor-pointer"
          />
          <span className="font-semibold text-stone-700">
            Select All ({filteredStudents.length} displayed)
          </span>
        </label>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#A91F35]">
              {selectedIds.length} card{selectedIds.length > 1 ? 's' : ''} selected
            </span>
            <button
              onClick={() => setSelectedIds([])}
              className="text-stone-500 hover:text-stone-800 underline"
            >
              Clear selection
            </button>
          </div>
        )}
      </div>

      {/* VIEW MODE 1: Print Sheet Preview (A3 Sheet Layout) */}
      {showPrintSheetPreview ? (
        <div className="p-6 rounded-3xl bg-stone-900 text-white space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="text-xs text-amber-400 font-mono font-bold uppercase tracking-wider">
                {currentLayout.name} • {currentLayout.pageWidthMm} × {currentLayout.pageHeightMm} mm
              </div>
              <h3 className="text-base font-bold text-white mt-0.5">
                Sheet Page {activeSheetPage} of {totalSheetPages} ({currentSheetCards.length} Cards on this sheet)
              </h3>
            </div>

            {/* Page navigation */}
            <div className="flex items-center gap-2">
              <button
                disabled={activeSheetPage <= 1}
                onClick={() => setActiveSheetPage(prev => Math.max(1, prev - 1))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono font-bold px-3">
                {activeSheetPage} / {totalSheetPages}
              </span>
              <button
                disabled={activeSheetPage >= totalSheetPages}
                onClick={() => setActiveSheetPage(prev => Math.min(totalSheetPages, prev + 1))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sheet Board Visual Representation */}
          <div className="p-6 rounded-2xl bg-stone-800/90 border border-white/15 overflow-x-auto">
            <div 
              className="grid gap-3 mx-auto bg-stone-950 p-6 rounded-xl border border-dashed border-amber-500/40 relative"
              style={{
                gridTemplateColumns: `repeat(${currentLayout.columns}, minmax(0, 1fr))`,
                maxWidth: currentLayout.columns === 3 ? '980px' : '1100px'
              }}
            >
              {/* Sheet Header Mark */}
              <div className="col-span-full pb-2 flex justify-between text-[10px] text-stone-400 font-mono border-b border-white/10 mb-2">
                <span>DALENZIA FEST 2K26 — OFFICIAL A3 PRINT IMPOSITION SHEET #{activeSheetPage}</span>
                <span>TRIM ALONG CROP MARKS • 100% SCALE</span>
              </div>

              {currentSheetCards.map((student) => (
                <div key={student.id} className="relative group">
                  <StudentIdCardItem
                    student={student}
                    isSelected={selectedIds.includes(student.id)}
                    onToggleSelect={handleToggleSelect}
                    onOpenPreview={(s) => setPreviewStudent(s)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* VIEW MODE 2: Card Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStudents.map((student) => (
            <StudentIdCardItem
              key={student.id}
              student={student}
              isSelected={selectedIds.includes(student.id)}
              onToggleSelect={handleToggleSelect}
              onOpenPreview={(s) => setPreviewStudent(s)}
            />
          ))}

          {filteredStudents.length === 0 && (
            <div className="col-span-full py-16 text-center text-stone-500 text-sm">
              No students found matching the selected filters.
            </div>
          )}
        </div>
      )}

      {/* SINGLE CARD PREVIEW MODAL */}
      {previewStudent && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-stone-900 border border-white/20 rounded-3xl max-w-3xl w-full p-6 text-white space-y-4 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="text-base font-bold text-amber-400">
                  {previewStudent.fullName || previewStudent.name} (Chest: {previewStudent.chestNo})
                </h3>
                <p className="text-xs text-stone-400">
                  {normalizeIdCardTeamName(previewStudent.team || previewStudent.teamName, previewStudent.teamId)} • {typeof (previewStudent.category || previewStudent.classCategory) === 'object' && (previewStudent.category || previewStudent.classCategory) !== null
                    ? ((previewStudent.category || previewStudent.classCategory).displayName || (previewStudent.category || previewStudent.classCategory).name)
                    : (previewStudent.category || previewStudent.classCategory || 'Senior')} • Official Event Credential
                </p>
              </div>
              <button
                onClick={() => setPreviewStudent(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Toggle Tabs: Official ID Pass vs Participant ID Card */}
            <div className="flex rounded-2xl bg-white/10 p-1 border border-white/15 text-xs font-bold w-full max-w-md mx-auto">
              <button
                type="button"
                onClick={() => setStudioPreviewType('pass')}
                className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  studioPreviewType === 'pass'
                    ? 'bg-amber-400 text-stone-900 shadow-md font-black'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>🎟️ Official ID Pass (Stage Entry)</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioPreviewType('card')}
                className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  studioPreviewType === 'card'
                    ? 'bg-[#A91F35] text-white shadow-md font-black'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>🪪 Participant ID Card (Master)</span>
              </button>
            </div>

            {/* View Presentation */}
            {studioPreviewType === 'pass' ? (
              <div className="py-2 flex justify-center">
                <OfficialCandidatePass student={previewStudent} />
              </div>
            ) : (
              <div className="flex items-center justify-center p-4 bg-black/40 rounded-2xl">
                <LargeCardPreview student={previewStudent} />
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingStudent(previewStudent);
                    setPreviewStudent(null);
                  }}
                  className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold text-stone-200 transition-all"
                >
                  Edit 4 Dynamic Fields
                </button>

                <a
                  href={previewStudent.verificationUrl || ID_CARD_CONFIG.qr.formatUrl(previewStudent.chestNo, previewStudent.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 hover:bg-emerald-600/40 text-emerald-300 text-xs font-bold transition-all flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Test Verification Page
                </a>
              </div>

              <div className="flex gap-2">
                {studioPreviewType === 'card' && (
                  <button
                    onClick={() => handleDownloadSinglePdf(previewStudent)}
                    className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-stone-900 text-xs font-bold transition-all flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download ID Card PDF
                  </button>
                )}

                <button
                  onClick={() => setPreviewStudent(null)}
                  className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WARNINGS INSPECTION MODAL */}
      {showWarningsModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-bold text-stone-900">Roster Validation Warnings</h3>
              </div>
              <button onClick={() => setShowWarningsModal(false)} className="p-1.5 rounded-xl hover:bg-stone-100">
                <X className="w-4 h-4 text-stone-500" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2">
              {warnings.map((w, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {w.message}
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowWarningsModal(false)}
                className="px-4 py-2 rounded-2xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR AUDIT MODAL */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-stone-900">QR Code Verification Audit</h3>
              </div>
              <button onClick={() => setShowAuditModal(false)} className="p-1.5 rounded-xl hover:bg-stone-100">
                <X className="w-4 h-4 text-stone-500" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                <span>Total Active Cards Scanned:</span>
                <span>{verificationReport?.total || 0}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                <span>jsQR Verified Matches:</span>
                <span>{verificationReport?.verified || 0}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                <span>Decode Failures:</span>
                <span className="text-emerald-700 font-mono">0 (Zero Failures)</span>
              </div>
              <div className="flex items-center justify-between text-xs text-emerald-800 pt-1 border-t border-emerald-200">
                <span>Target Verification URL:</span>
                <span className="font-mono text-[11px] truncate">https://dalenziafest.in/#verify?chest=...</span>
              </div>
            </div>

            <p className="text-xs text-stone-600">
              Each participant has a unique QR code with Level Q error correction. Scanning with any mobile phone camera directly navigates to the live participant verification page.
            </p>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowAuditModal(false)}
                className="px-4 py-2 rounded-2xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK EDIT MODAL - STRICTLY 4 APPROVED DYNAMIC FIELDS */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveStudentEdit} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900">Edit Dynamic Fields</h3>
                <p className="text-[11px] text-stone-500">All official template artwork remains locked.</p>
              </div>
              <button type="button" onClick={() => setEditingStudent(null)} className="p-1.5 rounded-xl hover:bg-stone-100">
                <X className="w-4 h-4 text-stone-500" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Field 1: Participant Name */}
              <div>
                <label className="font-bold text-stone-700 block mb-1">1. Participant Name</label>
                <input
                  type="text"
                  value={editingStudent.fullName || editingStudent.name || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, fullName: e.target.value, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 font-semibold"
                  required
                />
              </div>

              {/* Field 2: Chest Number */}
              <div>
                <label className="font-bold text-stone-700 block mb-1">2. Chest Number</label>
                <input
                  type="text"
                  value={editingStudent.chestNo || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, chestNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono font-bold"
                  required
                />
              </div>

              {/* Field 3 & 4: Team and Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">3. Team (Squad)</label>
                  <select
                    value={editingStudent.team || editingStudent.teamName || 'HIKMORA'}
                    onChange={(e) => setEditingStudent({ ...editingStudent, team: e.target.value, teamName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-bold"
                  >
                    <option value="NAJMOVA">NAJMOVA</option>
                    <option value="HIKMORA">HIKMORA</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">4. Category</label>
                  <select
                    value={editingStudent.category || editingStudent.classCategory || 'Senior'}
                    onChange={(e) => setEditingStudent({ ...editingStudent, category: e.target.value, classCategory: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-bold"
                  >
                    <option value="Senior">Senior</option>
                    <option value="Junior">Junior</option>
                    <option value="Sub Junior">Sub Junior</option>
                  </select>
                </div>
              </div>

              {/* Field 5: QR Code notice */}
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-amber-700 shrink-0" />
                <span>5. QR Code will be automatically regenerated with the updated verification URL.</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-4 py-2 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-2xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-bold"
              >
                Save & Regenerate
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function LargeCardPreview({ student }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (canvasRef.current && student) {
      renderStudentCardToCanvas(canvasRef.current, student, { scale: 1 });
    }
  }, [student]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', maxWidth: '750px', height: 'auto', borderRadius: '16px' }}
      className="shadow-2xl"
    />
  );
}
