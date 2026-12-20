import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  MapPin,
  Users,
  Download,
  Eye,
  Lock,
  AlertCircle,
  Save,
  Send,
  History,
  FileText,
  Search,
  ArrowLeft,
  CheckSquare,
  X,
  ShieldCheck,
  RefreshCw,
  Edit3
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import { normalizeOfficialTeamName } from '../../admin/data/scoringEngine';
import { generateOffStageAttendancePdf } from '../../services/offStageAttendancePdfService';
import PdfPreviewModal from '../../components/PdfPreviewModal';

const STATUS_BADGE_MAP = {
  Submitted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Verified: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  Saved: 'bg-amber-50 text-amber-900 border-amber-200',
  Reopened: 'bg-rose-50 text-[#A91F35] border-[#A91F35]/30',
  Pending: 'bg-stone-100 text-stone-700 border-stone-200',
  Draft: 'bg-stone-100 text-stone-700 border-stone-200'
};

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return String(iso);
  }
}

export default function OffStageAttendanceManager({
  stageId: propStageId,
  stageInfo,
  stageSession,
  controllerSession
}) {
  const session = controllerSession || stageSession || stageInfo || {};
  const stageId = propStageId || session?.stageId || '';

  const actorSession = useMemo(
    () => ({
      role: 'STAGE_CONTROLLER',
      stageId,
      id: session?.id || session?.controllerId || stageId,
      name: session?.name || session?.controllerName || 'Stage Controller',
      loginUsername: session?.loginUsername || ''
    }),
    [stageId, session?.id, session?.controllerId, session?.name, session?.controllerName, session?.loginUsername]
  );

  // Filters for Scheduled Programme Listing
  const [programmeTypeFilter, setProgrammeTypeFilter] = useState('all'); // 'all' | 'On Stage' | 'Off Stage'
  const [selectedDate, setSelectedDate] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Active Programme Attendance Workspace (null => Programme Cards List)
  const [selectedScheduleId, setSelectedScheduleId] = useState('');

  // Participant-level filter inside active programme
  const [teamFilter, setTeamFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [overview, setOverview] = useState({ schedules: [], sheets: [], totals: null });
  const [draftEntries, setDraftEntries] = useState({});
  const [toast, setToast] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showAuditModal, setShowAuditModal] = useState(false);

  // PDF Preview Modal
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfResult, setPdfResult] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);

  const handleSyncFromFirebase = async () => {
    if (!stageId || syncingCloud) return;
    setSyncingCloud(true);
    setErrorMsg('');
    try {
      await festivalStore.refreshOperationalCloudData(actorSession);
      loadAttendanceData();
      showToast('Synced latest scheduled programmes from Firebase.');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to sync schedules from Firebase.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAttendanceData = () => {
    if (!stageId) return;
    try {
      const res = festivalStore.getOffStageAttendanceOverview(
        { stageId, date: selectedDate, includeOnStage: true, programmeType: programmeTypeFilter },
        actorSession
      );
      setOverview(res);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load scheduled attendance data for this stage.');
    }
  };

  useEffect(() => {
    loadAttendanceData();
    const unsub = festivalStore.subscribe(loadAttendanceData);
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageId, selectedDate, programmeTypeFilter]);

  // All scheduled programmes (On Stage + Off Stage) assigned strictly to this Stage Controller's stage
  const allStageSchedules = useMemo(() => {
    if (!stageId) return [];
    try {
      return festivalStore.getStageAttendanceSchedules({ stageId }, actorSession) || [];
    } catch {
      return [];
    }
  }, [stageId, actorSession, overview]);

  const typeCounts = useMemo(() => {
    const onStage = allStageSchedules.filter((s) => String(s.programmeType || '').toLowerCase() === 'on stage').length;
    const offStage = allStageSchedules.filter((s) => String(s.programmeType || '').toLowerCase() !== 'on stage').length;
    return { all: allStageSchedules.length, onStage, offStage };
  }, [allStageSchedules]);

  const availableDates = useMemo(() => {
    const relevant = programmeTypeFilter === 'all'
      ? allStageSchedules
      : allStageSchedules.filter((s) => String(s.programmeType || '').toLowerCase() === programmeTypeFilter.toLowerCase());
    const set = new Set(relevant.map((s) => s.date).filter(Boolean));
    return Array.from(set);
  }, [allStageSchedules, programmeTypeFilter]);

  // Filter programme cards by search query
  const filteredSheets = useMemo(() => {
    const sheets = overview.sheets || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sheets;
    return sheets.filter((sh) => {
      const sc = sh.schedule || {};
      return (
        String(sc.programmeName || '').toLowerCase().includes(q) ||
        String(sc.programmeCode || '').toLowerCase().includes(q) ||
        String(sc.programmeType || '').toLowerCase().includes(q) ||
        String(sc.stageName || sc.venue || '').toLowerCase().includes(q) ||
        String(sc.date || '').toLowerCase().includes(q)
      );
    });
  }, [overview.sheets, searchQuery]);

  // Summary KPIs dynamically updated according to selected filters
  const programmeStats = useMemo(() => {
    const sheets = filteredSheets;
    const total = sheets.length;
    const submitted = sheets.filter((s) => s.status === 'Submitted' || s.status === 'Verified').length;
    const saved = sheets.filter((s) => s.status === 'Saved' || s.status === 'Reopened').length;
    const pending = Math.max(0, total - submitted - saved);
    return { total, submitted, saved, pending };
  }, [filteredSheets]);

  const activeSheet = useMemo(() => {
    if (!selectedScheduleId) return null;
    try {
      return festivalStore.getOffStageProgrammeAttendanceSheet(selectedScheduleId, actorSession);
    } catch {
      return null;
    }
  }, [selectedScheduleId, actorSession, overview]);

  // Hydrate draft entries whenever activeSheet changes
  useEffect(() => {
    if (!activeSheet) {
      setDraftEntries({});
      return;
    }
    const nextDraft = {};
    (activeSheet.participants || []).forEach((p) => {
      nextDraft[p.participantKey] = {
        participantKey: p.participantKey,
        studentId: p.studentId,
        attendanceStatus: p.attendanceStatus || 'Unmarked',
        reportingTime: p.reportingTime || activeSheet.schedule?.reportingTime || ''
      };
    });
    setDraftEntries(nextDraft);
    setTeamFilter('all');
    setStatusFilter('all');
    setErrorMsg('');
  }, [activeSheet?.scheduleId, activeSheet?.status, activeSheet?.lastSavedAt]);

  // Live merged participant rows (with normalized official team names)
  const liveParticipants = useMemo(() => {
    if (!activeSheet) return [];
    return (activeSheet.participants || []).map((p, idx) => {
      const d = draftEntries[p.participantKey];
      const canonicalTeam = normalizeOfficialTeamName(p.teamId, p.teamName);
      return {
        ...p,
        serialNo: idx + 1,
        teamName: canonicalTeam,
        attendanceStatus: d?.attendanceStatus || p.attendanceStatus || 'Unmarked',
        reportingTime: d?.reportingTime ?? p.reportingTime ?? activeSheet.schedule?.reportingTime ?? '',
        remarks: d?.remarks ?? p.remarks ?? ''
      };
    });
  }, [activeSheet, draftEntries]);

  const displayedParticipants = useMemo(() => {
    return liveParticipants.filter((p) => {
      if (teamFilter !== 'all' && p.teamName !== teamFilter) return false;
      if (statusFilter !== 'all' && p.attendanceStatus !== statusFilter) return false;
      return true;
    });
  }, [liveParticipants, teamFilter, statusFilter]);

  // Live overall & team-wise attendance counts
  const liveCounts = useMemo(() => {
    const hik = liveParticipants.filter((p) => p.teamName === 'HIKMORA');
    const naj = liveParticipants.filter((p) => p.teamName === 'NAJMOVA');
    const totalRegistered = liveParticipants.length;
    const totalPresent = liveParticipants.filter((p) => p.attendanceStatus === 'Present').length;
    const totalAbsent = liveParticipants.filter((p) => p.attendanceStatus === 'Absent').length;
    const totalUnmarked = Math.max(0, totalRegistered - totalPresent - totalAbsent);
    const completionPct =
      totalRegistered > 0 ? Math.round(((totalPresent + totalAbsent) / totalRegistered) * 100) : 0;

    return {
      totalRegistered,
      totalPresent,
      totalAbsent,
      totalUnmarked,
      completionPct,
      hikmora: {
        registered: hik.length,
        present: hik.filter((p) => p.attendanceStatus === 'Present').length,
        absent: hik.filter((p) => p.attendanceStatus === 'Absent').length,
        unmarked: hik.filter((p) => p.attendanceStatus !== 'Present' && p.attendanceStatus !== 'Absent').length
      },
      najmova: {
        registered: naj.length,
        present: naj.filter((p) => p.attendanceStatus === 'Present').length,
        absent: naj.filter((p) => p.attendanceStatus === 'Absent').length,
        unmarked: naj.filter((p) => p.attendanceStatus !== 'Present' && p.attendanceStatus !== 'Absent').length
      }
    };
  }, [liveParticipants]);

  const setParticipantStatus = (participantKey, status) => {
    if (activeSheet?.isLocked) return;
    setDraftEntries((prev) => ({
      ...prev,
      [participantKey]: {
        ...(prev[participantKey] || { participantKey }),
        attendanceStatus: status
      }
    }));
  };

  const handleMarkUnmarkedAsPresent = () => {
    if (!activeSheet || activeSheet.isLocked) return;
    setDraftEntries((prev) => {
      const next = { ...prev };
      liveParticipants.forEach((p) => {
        const cur = next[p.participantKey]?.attendanceStatus || 'Unmarked';
        if (cur !== 'Present' && cur !== 'Absent') {
          next[p.participantKey] = {
            ...(next[p.participantKey] || { participantKey: p.participantKey, studentId: p.studentId }),
            attendanceStatus: 'Present'
          };
        }
      });
      return next;
    });
    showToast('Marked all unmarked participants as Present. Save or Submit to record.');
  };

  const handleSaveOrSubmit = (submitFinal = false) => {
    if (!activeSheet) return;
    if (activeSheet.isLocked) {
      setErrorMsg('Attendance is currently finalized. Click "Edit Attendance" to reopen and make a correction.');
      return;
    }

    const isReopenedCorrection = activeSheet.status === 'Reopened';

    if (submitFinal) {
      if (liveCounts.totalRegistered === 0) {
        setErrorMsg('Cannot submit final attendance when zero participants are enrolled.');
        return;
      }
      if (liveCounts.totalUnmarked > 0) {
        setErrorMsg(
          `Please mark Present or Absent for all ${liveCounts.totalRegistered} enrolled participants before final submission (${liveCounts.totalUnmarked} unmarked remaining).`
        );
        return;
      }
      const presentPct =
        liveCounts.totalRegistered > 0
          ? Math.round((liveCounts.totalPresent / liveCounts.totalRegistered) * 100)
          : 0;
      const changesText =
        pendingCorrections.length > 0
          ? `\n\nChanges (${pendingCorrections.length}):\n` +
            pendingCorrections
              .map((c) => `• ${c.chestNo ? `#${c.chestNo} ` : ''}${c.studentName}: ${c.previousStatus} → ${c.newStatus}`)
              .join('\n')
          : '';
      const ok = window.confirm(
        isReopenedCorrection
          ? `Confirm & Save Attendance Correction for "${activeSheet.schedule?.programmeName}"?\n\nUpdated Totals — Present: ${liveCounts.totalPresent} (${presentPct}%) | Absent: ${liveCounts.totalAbsent}${changesText}\n\nThis correction will be logged in the audit history and updated in the submitted report and PDFs.`
          : `Submit Final Attendance for "${activeSheet.schedule?.programmeName}"?\n\nPresent: ${liveCounts.totalPresent} (${presentPct}%) | Absent: ${liveCounts.totalAbsent}\n\nOnce submitted, you can still use "Edit Attendance" if an entry needs correction.`
      );
      if (!ok) return;
    }

    setErrorMsg('');
    try {
      const entriesPayload = Object.values(draftEntries);
      festivalStore.saveOffStageAttendance(
        {
          scheduleId: activeSheet.scheduleId,
          programmeId: activeSheet.programmeId,
          entries: entriesPayload,
          submitFinal
        },
        actorSession
      );
      showToast(
        submitFinal
          ? isReopenedCorrection
            ? `Attendance correction confirmed & updated for "${activeSheet.schedule?.programmeName}".`
            : `Final Attendance submitted for "${activeSheet.schedule?.programmeName}".`
          : `Attendance progress saved for "${activeSheet.schedule?.programmeName}".`
      );
      loadAttendanceData();
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to save attendance.');
    }
  };

  const handleEditSubmittedAttendance = (scheduleIdToEdit, programmeNameLabel = '') => {
    const targetId = scheduleIdToEdit || activeSheet?.scheduleId;
    if (!targetId) return;
    const label = programmeNameLabel || activeSheet?.schedule?.programmeName || targetId;
    const ok = window.confirm(
      `Reopen submitted attendance for "${label}" to edit Present/Absent entries?\n\nThe current report snapshot will be preserved in version history, and all edits will be recorded in the audit log.`
    );
    if (!ok) return;

    setErrorMsg('');
    try {
      festivalStore.reopenOffStageAttendance(
        targetId,
        { reason: `Attendance correction initiated by ${actorSession.name}` },
        actorSession
      );
      if (!selectedScheduleId || selectedScheduleId !== targetId) {
        setSelectedScheduleId(targetId);
      }
      showToast(`Attendance unlocked for editing ("${label}"). Update Present/Absent and click Save & Confirm Correction.`);
      loadAttendanceData();
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to reopen attendance for editing.');
    }
  };

  // Track exact participant-level changes when editing a reopened report
  const pendingCorrections = useMemo(() => {
    if (!activeSheet || activeSheet.status !== 'Reopened') return [];
    const baseline =
      (activeSheet.versionHistory && activeSheet.versionHistory.length > 0
        ? activeSheet.versionHistory[activeSheet.versionHistory.length - 1]?.entries
        : activeSheet.participants) || [];
    const baseMap = new Map(baseline.map((e) => [e.participantKey || e.studentId, e.attendanceStatus || 'Unmarked']));
    return liveParticipants
      .map((p) => {
        const prev = baseMap.get(p.participantKey) || baseMap.get(p.studentId) || p.attendanceStatus || 'Unmarked';
        return {
          participantKey: p.participantKey,
          studentName: p.studentName,
          chestNo: p.chestNo,
          previousStatus: prev,
          newStatus: p.attendanceStatus
        };
      })
      .filter((c) => c.previousStatus !== c.newStatus);
  }, [activeSheet, liveParticipants]);

  // PDF Report Generation (Programme-wise, Stage-wise, Date-wise)
  const handleRunPdf = async (mode, download = false) => {
    setPdfBusy(true);
    setErrorMsg('');
    try {
      let targetSheets = [];
      let meta = {
        stageName: stageInfo?.name || session?.stageName || '',
        stageCode: stageInfo?.code || session?.stageCode || '',
        controllerName: actorSession.name
      };

      if (mode === 'individual') {
        if (!activeSheet) return;
        targetSheets = [activeSheet];
        meta = {
          ...meta,
          programmeName: activeSheet.schedule?.programmeName,
          programmeCode: activeSheet.schedule?.programmeCode,
          date: activeSheet.schedule?.date
        };
      } else if (mode === 'stage') {
        const res = festivalStore.getOffStageAttendanceOverview(
          { stageId, includeOnStage: true, programmeType: programmeTypeFilter },
          actorSession
        );
        targetSheets = res.sheets || [];
      } else if (mode === 'date') {
        const dateToExport =
          selectedDate !== 'all'
            ? selectedDate
            : activeSheet?.schedule?.date || availableDates[0] || 'all';
        const res = festivalStore.getOffStageAttendanceOverview(
          { stageId, date: dateToExport, includeOnStage: true, programmeType: programmeTypeFilter },
          actorSession
        );
        targetSheets = res.sheets || [];
        meta = { ...meta, date: dateToExport === 'all' ? 'All Scheduled Dates' : dateToExport };
      }

      const res = await generateOffStageAttendancePdf({
        mode,
        sheets: targetSheets,
        meta,
        download
      });

      if (!download) {
        setPdfResult(res);
        setPdfModalOpen(true);
      } else {
        showToast(`Downloaded ${res.filename}`);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to generate attendance PDF report.');
    } finally {
      setPdfBusy(false);
    }
  };

  if (!stageId) {
    return (
      <div className="rounded-3xl bg-white border border-[#A91F35]/20 p-10 text-center space-y-2">
        <AlertCircle className="w-8 h-8 text-[#A91F35] mx-auto" />
        <h3 className="text-base font-serif font-bold text-stone-900">No Stage Assigned</h3>
        <p className="text-xs text-stone-600">
          Your Stage Controller account is not currently linked to an active stage.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2 shadow-xs">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{toast}</span>
          </span>
          <button type="button" onClick={() => setToast(null)} className="text-emerald-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error Alert */}
      {(errorMsg || (festivalStore.getLastCloudSyncError && festivalStore.getLastCloudSyncError())) && (
        <div className="rounded-2xl bg-rose-50 border border-[#A91F35]/30 px-4 py-3 text-xs font-bold text-[#A91F35] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg || festivalStore.getLastCloudSyncError()}</span>
          </span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1: SCHEDULED PROGRAMMES DASHBOARD (CARD GRID)                    */}
      {/* ===================================================================== */}
      {!selectedScheduleId ? (
        <div className="space-y-5">
          {/* DALENZIA Attendance Header Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-[#7A1426] via-[#A91F35] to-[#6D1121] text-white p-6 sm:p-7 shadow-md border border-[#E6A916]/35">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#E6A916]">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>DALENZIA 2K26 · STAGE ATTENDANCE CONTROL</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight">
                  Scheduled Programmes Attendance
                </h2>
                <p className="text-xs text-[#F7F3E9]/85">
                  Stage: <strong>{stageInfo?.stageName || stageInfo?.name || session?.stageName || stageId}</strong> · Controller:{' '}
                  <strong>{actorSession.name}</strong> · Showing all scheduled On Stage &amp; Off Stage programmes assigned to your stage.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={syncingCloud}
                  onClick={handleSyncFromFirebase}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#E6A916] ${syncingCloud ? 'animate-spin' : ''}`} />
                  <span>{syncingCloud ? 'Syncing...' : 'Sync Schedules'}</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy || (overview.sheets || []).length === 0}
                  onClick={() => handleRunPdf('stage', true)}
                  className="px-3.5 py-2 rounded-xl bg-[#E6A916] hover:bg-[#d89c0e] text-[#4B0B16] text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Stage-Wise PDF</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy || (overview.sheets || []).length === 0}
                  onClick={() => handleRunPdf('date', true)}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#E6A916]" />
                  <span>Date-Wise PDF</span>
                </button>
              </div>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-white border border-[#A91F35]/15 p-4 shadow-2xs">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                Scheduled Programmes
              </div>
              <div className="text-2xl font-black text-[#A91F35] mt-1">{programmeStats.total}</div>
              <div className="text-[11px] text-stone-500 mt-0.5">Assigned to your stage</div>
            </div>
            <div className="rounded-2xl bg-white border border-emerald-200 p-4 shadow-2xs">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                Submitted Reports
              </div>
              <div className="text-2xl font-black text-emerald-700 mt-1">{programmeStats.submitted}</div>
              <div className="text-[11px] text-stone-500 mt-0.5">Finalized &amp; synced</div>
            </div>
            <div className="rounded-2xl bg-white border border-[#E6A916]/40 p-4 shadow-2xs">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#926200]">
                Saved In Progress
              </div>
              <div className="text-2xl font-black text-[#B37800] mt-1">{programmeStats.saved}</div>
              <div className="text-[11px] text-stone-500 mt-0.5">Ready to finalize</div>
            </div>
            <div className="rounded-2xl bg-white border border-stone-200 p-4 shadow-2xs">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                Pending Attendance
              </div>
              <div className="text-2xl font-black text-stone-800 mt-1">{programmeStats.pending}</div>
              <div className="text-[11px] text-stone-500 mt-0.5">Not started yet</div>
            </div>
          </div>

          {/* Programme Type Filters (All / On Stage / Off Stage) + Date Filter Pills + Search */}
          <div className="rounded-2xl bg-[#F7F3E9] border border-[#A91F35]/15 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'all', label: `All Programmes (${typeCounts.all})` },
                  { id: 'On Stage', label: `On Stage (${typeCounts.onStage})` },
                  { id: 'Off Stage', label: `Off Stage (${typeCounts.offStage})` }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setProgrammeTypeFilter(opt.id);
                      setSelectedDate('all');
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                      programmeTypeFilter === opt.id
                        ? opt.id === 'On Stage'
                          ? 'bg-[#E6A916] text-[#4B0B16] shadow-2xs'
                          : 'bg-[#A91F35] text-white shadow-2xs'
                        : 'bg-white text-stone-700 border border-stone-200 hover:border-[#A91F35]/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search programme name or code..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-medium text-stone-800 focus:outline-none focus:border-[#A91F35]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[#A91F35]/10">
              <button
                type="button"
                onClick={() => setSelectedDate('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  selectedDate === 'all'
                    ? 'bg-[#A91F35] text-white shadow-2xs'
                    : 'bg-white text-stone-700 border border-stone-200 hover:border-[#A91F35]/40'
                }`}
              >
                All Dates ({programmeTypeFilter === 'all' ? typeCounts.all : programmeTypeFilter === 'On Stage' ? typeCounts.onStage : typeCounts.offStage})
              </button>
              {availableDates.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    selectedDate === d
                      ? 'bg-[#A91F35] text-white shadow-2xs'
                      : 'bg-white text-stone-700 border border-stone-200 hover:border-[#A91F35]/40'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Scheduled Programme Cards Grid */}
          {filteredSheets.length === 0 ? (
            <div className="rounded-3xl bg-white border border-dashed border-[#A91F35]/25 p-12 text-center space-y-2">
              <Calendar className="w-8 h-8 text-[#A91F35]/50 mx-auto" />
              <h3 className="text-sm font-serif font-bold text-stone-800">
                No Scheduled Programmes Found
              </h3>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Only programmes scheduled and assigned to your stage appear here. Try selecting another date or clearing your search.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredSheets.map((sheet) => {
                const sc = sheet.schedule || {};
                const sum = sheet.summary || {};
                const status = sheet.status || 'Pending';
                const badgeCls = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.Pending;
                const enrolled = sum.totalRegistered ?? (sheet.participants || []).length;
                const present = sum.totalPresent ?? 0;
                const absent = sum.totalAbsent ?? 0;
                const pct = enrolled > 0 ? Math.round(((present + absent) / enrolled) * 100) : 0;
                const isSubmitted = status === 'Submitted' || status === 'Verified';

                return (
                  <div
                    key={sheet.scheduleId}
                    className="rounded-2xl bg-white border border-[#A91F35]/15 hover:border-[#E6A916] shadow-2xs hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg bg-[#F7F3E9] text-[#A91F35] border border-[#A91F35]/15">
                            {sc.programmeCode || 'PRG'}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg border ${
                              String(sc.programmeType || '').toLowerCase() === 'on stage'
                                ? 'bg-[#E6A916]/20 text-[#7A4F00] border-[#E6A916]/50'
                                : 'bg-stone-100 text-stone-700 border-stone-200'
                            }`}
                          >
                            {sc.programmeType === 'On Stage' ? 'On Stage' : 'Off Stage'}
                          </span>
                        </div>
                        <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shrink-0 ${badgeCls}`}>
                          {status}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-serif font-bold text-stone-900 leading-snug">
                          {sc.programmeName}
                        </h3>
                        <p className="text-[11px] font-semibold text-stone-500 mt-0.5">
                          {sc.ageCategory || sc.competitionCategory || 'Students'} · {sc.participationType || 'Individual'}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F7F3E9]/80 border border-[#A91F35]/10 p-3 space-y-1.5 text-xs text-stone-700">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-[#A91F35] shrink-0" />
                          <span className="font-semibold">{sc.date || 'Date Scheduled'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-[#E6A916] shrink-0" />
                          <span>
                            Report: <strong>{sc.reportingTime || '—'}</strong> · Start:{' '}
                            <strong>
                              {sc.startingTime || '—'}
                              {sc.endingTime ? ` – ${sc.endingTime}` : ''}
                            </strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#A91F35] shrink-0" />
                          <span className="truncate">{sc.stageName || sc.venue || 'Assigned Stage'}</span>
                        </div>
                      </div>

                      {/* Enrolled & Progress */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="inline-flex items-center gap-1.5 text-stone-700">
                            <Users className="w-3.5 h-3.5 text-[#A91F35]" />
                            <span>{enrolled} Enrolled</span>
                          </span>
                          <span className="text-stone-600">
                            <span className="text-emerald-700">{present}P</span> ·{' '}
                            <span className="text-[#A91F35]">{absent}A</span> ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: isSubmitted ? '#047857' : '#A91F35'
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {isSubmitted ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedScheduleId(sheet.scheduleId)}
                          className="w-full py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-[#F7F3E9] hover:bg-[#E6A916]/25 text-[#A91F35] border border-[#A91F35]/20"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Report</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditSubmittedAttendance(sheet.scheduleId, sc.programmeName)}
                          className="w-full py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-[#A91F35] hover:bg-[#8E182B] text-white shadow-2xs"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#E6A916]" />
                          <span>Edit Attendance</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedScheduleId(sheet.scheduleId)}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer bg-[#A91F35] hover:bg-[#8E182B] text-white shadow-2xs"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 text-[#E6A916]" />
                        <span>{sheet.status === 'Reopened' ? 'Continue Editing Attendance' : 'Open & Mark Attendance'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ===================================================================== */
        /* VIEW 2: MARK ATTENDANCE & REPORT WORKSPACE                            */
        /* ===================================================================== */
        activeSheet && (
          <div className="space-y-5">
            {/* Top Back + Report Actions Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedScheduleId('')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#A91F35]/20 text-xs font-bold text-[#A91F35] hover:bg-[#F7F3E9] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Scheduled Programmes</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAuditModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700 hover:border-[#A91F35] cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#A91F35]" />
                  <span>Audit History ({(activeSheet.auditTrail || []).length})</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => handleRunPdf('individual', false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#A91F35]/25 text-xs font-bold text-[#A91F35] hover:bg-[#F7F3E9] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview Report</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => handleRunPdf('individual', true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6A916] hover:bg-[#d69b0f] text-[#4B0B16] text-xs font-extrabold cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Programme PDF</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => handleRunPdf('stage', true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700 hover:border-[#A91F35] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#A91F35]" />
                  <span>Stage PDF</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => handleRunPdf('date', true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700 hover:border-[#A91F35] cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#E6A916]" />
                  <span>Date PDF</span>
                </button>
              </div>
            </div>

            {/* Programme Details Banner */}
            <div className="rounded-3xl bg-gradient-to-r from-[#7A1426] via-[#A91F35] to-[#6D1121] text-white p-5 sm:p-6 shadow-md border border-[#E6A916]/35">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-[#E6A916] text-[#4B0B16]">
                      {activeSheet.schedule?.programmeCode}
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25">
                      {activeSheet.status || 'Pending'}
                    </span>
                    {activeSheet.isLocked && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-emerald-100">
                        <Lock className="w-3 h-3" />
                        Locked After Final Submission
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-serif font-black">
                    {activeSheet.schedule?.programmeName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#F7F3E9]/90">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#E6A916]" />
                      {activeSheet.schedule?.date || 'Scheduled Date'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#E6A916]" />
                      Report: {activeSheet.schedule?.reportingTime || '—'} · Start:{' '}
                      {activeSheet.schedule?.startingTime || '—'}
                      {activeSheet.schedule?.endingTime ? ` – ${activeSheet.schedule.endingTime}` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#E6A916]" />
                      {activeSheet.schedule?.stageName || activeSheet.schedule?.venue}
                    </span>
                  </div>
                </div>

                {activeSheet.submittedAt && (
                  <div className="rounded-2xl bg-black/20 border border-white/15 px-4 py-2.5 text-xs shrink-0 space-y-0.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#E6A916]">
                      Submitted Record
                    </div>
                    <div className="font-bold">
                      {activeSheet.submittedBy || actorSession.name}
                      {activeSheet.submittedById ? ` (${activeSheet.submittedById})` : ''}
                    </div>
                    <div className="text-[11px] text-[#F7F3E9]/80">
                      {formatDateTime(activeSheet.submittedAt)}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Live Attendance Totals + Team-Wise Counts */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="rounded-2xl bg-white border border-stone-200 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">Enrolled</div>
                <div className="text-2xl font-black text-stone-900 mt-0.5">{liveCounts.totalRegistered}</div>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Present</div>
                <div className="text-2xl font-black text-emerald-700 mt-0.5">{liveCounts.totalPresent}</div>
              </div>
              <div className="rounded-2xl bg-rose-50/70 border border-[#A91F35]/25 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#A91F35]">Absent</div>
                <div className="text-2xl font-black text-[#A91F35] mt-0.5">{liveCounts.totalAbsent}</div>
              </div>
              <div className="rounded-2xl bg-amber-50/70 border border-[#E6A916]/45 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8A5A00]">Unmarked</div>
                <div className="text-2xl font-black text-[#A86B00] mt-0.5">{liveCounts.totalUnmarked}</div>
              </div>
              <div className="rounded-2xl bg-white border border-[#A91F35]/30 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#A91F35]">
                  🔥 HIKMORA
                </div>
                <div className="text-sm font-black text-stone-900 mt-1">
                  <span className="text-emerald-700">{liveCounts.hikmora.present}P</span> /{' '}
                  <span className="text-[#A91F35]">{liveCounts.hikmora.absent}A</span>
                  <span className="text-xs font-semibold text-stone-500 ml-1">
                    (of {liveCounts.hikmora.registered})
                  </span>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#E6A916]/60 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8A5A00]">
                  🏆 NAJMOVA
                </div>
                <div className="text-sm font-black text-stone-900 mt-1">
                  <span className="text-emerald-700">{liveCounts.najmova.present}P</span> /{' '}
                  <span className="text-[#A91F35]">{liveCounts.najmova.absent}A</span>
                  <span className="text-xs font-semibold text-stone-500 ml-1">
                    (of {liveCounts.najmova.registered})
                  </span>
                </div>
              </div>
            </div>

            {/* Action & Filter Toolbar */}
            <div className="rounded-2xl bg-[#F7F3E9] border border-[#A91F35]/15 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700"
                >
                  <option value="all">All Teams</option>
                  <option value="HIKMORA">🔥 HIKMORA</option>
                  <option value="NAJMOVA">🏆 NAJMOVA</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="Present">Present</option>
                  <option value="Absent">Absent</option>
                  <option value="Unmarked">Unmarked</option>
                </select>
              </div>

              {activeSheet.isLocked ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditSubmittedAttendance(activeSheet.scheduleId, activeSheet.schedule?.programmeName)}
                    className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#E6A916]" />
                    <span>Edit Attendance</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={liveCounts.totalUnmarked === 0}
                    onClick={handleMarkUnmarkedAsPresent}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Mark Unmarked as Present ({liveCounts.totalUnmarked})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveOrSubmit(false)}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-stone-50 border border-[#A91F35]/30 text-[#A91F35] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Attendance</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveOrSubmit(true)}
                    className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 text-[#E6A916]" />
                    <span>
                      {activeSheet.status === 'Reopened'
                        ? `Save & Confirm Correction${pendingCorrections.length > 0 ? ` (${pendingCorrections.length})` : ''}`
                        : 'Submit Final Attendance'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {activeSheet.status === 'Reopened' && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Edit3 className="w-4 h-4 text-[#A91F35] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold">Editing Submitted Attendance:</span> Toggle any student between{' '}
                    <strong>PRESENT</strong> and <strong>ABSENT</strong>, then click{' '}
                    <strong>Save &amp; Confirm Correction</strong> to update the official report, dashboard stats, and PDFs.
                    {pendingCorrections.length > 0 && (
                      <div className="mt-1 text-[11px] font-bold text-[#A91F35]">
                        Pending changes ({pendingCorrections.length}):{' '}
                        {pendingCorrections.map((c) => `${c.studentName} (${c.previousStatus} → ${c.newStatus})`).join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Participant Attendance Sheet (Clean 7-Column Layout — No Remarks/Notes Fields) */}
            <div className="rounded-3xl bg-white border border-[#A91F35]/15 shadow-sm overflow-hidden">
              {/* Sheet Progress Header */}
              <div className="px-5 py-3.5 bg-[#FAF7F0] border-b border-[#A91F35]/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-stone-800">
                  <Users className="w-4 h-4 text-[#A91F35]" />
                  <span>Enrolled Participants ({displayedParticipants.length})</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold text-stone-600">
                  <span>Completion: <strong className="text-[#A91F35]">{liveCounts.completionPct}%</strong></span>
                  <div className="w-24 h-2 rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${liveCounts.completionPct}%`,
                        backgroundColor: liveCounts.totalUnmarked === 0 ? '#059669' : '#A91F35'
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Desktop / Tablet Clean Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#A91F35] text-white text-[11px] uppercase tracking-wider">
                      <th className="py-3.5 px-4 text-center w-14">#</th>
                      <th className="py-3.5 px-4">Student Name</th>
                      <th className="py-3.5 px-4">Chest No.</th>
                      <th className="py-3.5 px-4">Official Team</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Reporting Time</th>
                      <th className="py-3.5 px-4 text-center">Attendance Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {displayedParticipants.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-stone-500 italic">
                          No enrolled participants match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      displayedParticipants.map((p) => {
                        const isPresent = p.attendanceStatus === 'Present';
                        const isAbsent = p.attendanceStatus === 'Absent';
                        const isHikmora = p.teamName === 'HIKMORA';

                        return (
                          <tr
                            key={p.participantKey}
                            className={`transition-colors ${
                              isPresent
                                ? 'bg-emerald-50/35'
                                : isAbsent
                                ? 'bg-rose-50/40'
                                : 'hover:bg-[#F7F3E9]/60'
                            }`}
                          >
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-stone-400">
                              {String(p.serialNo).padStart(2, '0')}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                    isPresent
                                      ? 'bg-emerald-500'
                                      : isAbsent
                                      ? 'bg-[#A91F35]'
                                      : 'bg-amber-400'
                                  }`}
                                />
                                <span className="font-bold text-sm text-stone-900">{p.studentName}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono font-black text-sm text-[#A91F35]">
                              {p.chestNo || '—'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-extrabold tracking-wide border ${
                                  isHikmora
                                    ? 'bg-[#A91F35]/10 text-[#A91F35] border-[#A91F35]/25'
                                    : 'bg-[#E6A916]/20 text-[#8A5A00] border-[#E6A916]/50'
                                }`}
                              >
                                {p.teamName}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-stone-600 font-semibold">
                              {p.ageCategory || '—'}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[11px] font-semibold text-stone-600">
                              {p.reportingTime || activeSheet.schedule?.reportingTime || '—'}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  disabled={activeSheet.isLocked}
                                  onClick={() => setParticipantStatus(p.participantKey, 'Present')}
                                  className={`px-4 py-2 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1.5 border transition-all ${
                                    isPresent
                                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                      : 'bg-white text-stone-600 border-stone-200 hover:border-emerald-400 hover:text-emerald-700'
                                  } ${activeSheet.isLocked ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>PRESENT</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={activeSheet.isLocked}
                                  onClick={() => setParticipantStatus(p.participantKey, 'Absent')}
                                  className={`px-4 py-2 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1.5 border transition-all ${
                                    isAbsent
                                      ? 'bg-[#A91F35] text-white border-[#8E182B] shadow-xs'
                                      : 'bg-white text-stone-600 border-stone-200 hover:border-[#A91F35]/50 hover:text-[#A91F35]'
                                  } ${activeSheet.isLocked ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>ABSENT</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Responsive Student Attendance Cards */}
              <div className="md:hidden divide-y divide-stone-100">
                {displayedParticipants.length === 0 ? (
                  <div className="py-10 text-center text-xs text-stone-500 italic">
                    No enrolled participants match the selected filter.
                  </div>
                ) : (
                  displayedParticipants.map((p) => {
                    const isPresent = p.attendanceStatus === 'Present';
                    const isAbsent = p.attendanceStatus === 'Absent';
                    const isHikmora = p.teamName === 'HIKMORA';

                    return (
                      <div
                        key={p.participantKey}
                        className={`p-4 space-y-3 ${
                          isPresent ? 'bg-emerald-50/35' : isAbsent ? 'bg-rose-50/35' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-stone-900">
                              <span className="font-mono text-stone-400 mr-1.5">
                                #{String(p.serialNo).padStart(2, '0')}
                              </span>
                              {p.studentName}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-stone-600">
                              <span className="font-mono font-extrabold text-[#A91F35]">{p.chestNo || '—'}</span>
                              <span>·</span>
                              <span>{p.ageCategory || '—'}</span>
                              <span>·</span>
                              <span className="font-mono">{p.reportingTime || activeSheet.schedule?.reportingTime || '—'}</span>
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              isHikmora
                                ? 'bg-[#A91F35]/10 text-[#A91F35] border-[#A91F35]/25'
                                : 'bg-[#E6A916]/20 text-[#8A5A00] border-[#E6A916]/50'
                            }`}
                          >
                            {p.teamName}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={activeSheet.isLocked}
                            onClick={() => setParticipantStatus(p.participantKey, 'Present')}
                            className={`py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border ${
                              isPresent
                                ? 'bg-emerald-600 text-white border-emerald-700'
                                : 'bg-white text-stone-700 border-stone-200'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>PRESENT</span>
                          </button>
                          <button
                            type="button"
                            disabled={activeSheet.isLocked}
                            onClick={() => setParticipantStatus(p.participantKey, 'Absent')}
                            className={`py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border ${
                              isAbsent
                                ? 'bg-[#A91F35] text-white border-[#8E182B]'
                                : 'bg-white text-stone-700 border-stone-200'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>ABSENT</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Clean Digital Submission Footer Strip (No Remarks / Notes / Signature Fields) */}
              <div className="px-5 py-3.5 bg-[#FAF7F0] border-t border-[#A91F35]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                <div className="inline-flex items-center gap-2 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#A91F35]" />
                  <span>
                    Controller: <strong className="text-stone-900">{actorSession.name}</strong>
                    {actorSession.id ? ` (${actorSession.id})` : ''}
                  </span>
                </div>
                <div className="font-medium text-[11px] text-stone-500">
                  {activeSheet.submittedAt
                    ? `Finalized on ${formatDateTime(activeSheet.submittedAt)}`
                    : activeSheet.lastSavedAt
                    ? `Last saved on ${formatDateTime(activeSheet.lastSavedAt)}`
                    : 'Not saved yet'}
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* Audit History Modal */}
      {showAuditModal && activeSheet && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[80vh] overflow-hidden shadow-2xl border border-[#A91F35]/20 flex flex-col">
            <div className="px-6 py-4 bg-[#A91F35] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#E6A916]" />
                <h3 className="font-serif font-bold text-base">
                  Attendance Audit History — {activeSheet.schedule?.programmeCode}
                </h3>
              </div>
              <button type="button" onClick={() => setShowAuditModal(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {(activeSheet.auditTrail || []).length === 0 ? (
                <p className="text-xs text-stone-500 italic text-center py-6">
                  No attendance actions recorded yet.
                </p>
              ) : (
                [...(activeSheet.auditTrail || [])].reverse().map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-2xl bg-[#F7F3E9]/70 border border-[#A91F35]/15 p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-[#A91F35]">{ev.action}</span>
                      <span className="font-mono text-[11px] text-stone-500">
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                    <div className="text-stone-700 font-semibold">
                      By: {ev.actorName} ({ev.actorRole}{ev.actorId ? ` · ${ev.actorId}` : ''})
                      {ev.previousStatus && ev.updatedStatus && (
                        <span className="ml-2 text-[#8A5A00]">
                          [{ev.previousStatus} → {ev.updatedStatus}]
                        </span>
                      )}
                    </div>
                    {ev.summary && <div className="text-stone-600">{ev.summary}</div>}
                    {Array.isArray(ev.changes) && ev.changes.length > 0 && (
                      <ul className="list-disc pl-5 text-[11px] text-stone-600 space-y-0.5 pt-1">
                        {ev.changes.slice(0, 12).map((ch, idx) => (
                          <li key={idx}>{ch}</li>
                        ))}
                        {ev.changes.length > 12 && (
                          <li className="italic">+{ev.changes.length - 12} more changes</li>
                        )}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PDF Report Preview Modal */}
      <PdfPreviewModal
        isOpen={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        pdfResult={pdfResult}
        title="Official Attendance Report Preview"
      />
    </div>
  );
}
