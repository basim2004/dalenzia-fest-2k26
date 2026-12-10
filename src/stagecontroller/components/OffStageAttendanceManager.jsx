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
  Printer,
  Eye,
  Lock,
  AlertCircle,
  RotateCcw,
  Save,
  Send,
  History,
  FileText,
  Filter
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import { generateOffStageAttendancePdf } from '../../services/offStageAttendancePdfService';
import PdfPreviewModal from '../../components/PdfPreviewModal';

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

  const [filters, setFilters] = useState({
    date: 'all',
    programmeId: 'all',
    teamId: 'all',
    ageCategory: 'all',
    attendanceStatus: 'all'
  });

  const [overview, setOverview] = useState({ schedules: [], sheets: [], totals: null });
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [draftEntries, setDraftEntries] = useState({});
  const [generalRemarks, setGeneralRemarks] = useState('');
  const [toast, setToast] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showAuditModal, setShowAuditModal] = useState(false);

  // PDF Preview Modal
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfResult, setPdfResult] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAttendanceData = () => {
    if (!stageId) return;
    try {
      const res = festivalStore.getOffStageAttendanceOverview(
        {
          stageId,
          date: filters.date,
          programmeId: filters.programmeId,
          teamId: filters.teamId,
          ageCategory: filters.ageCategory,
          attendanceStatus: filters.attendanceStatus
        },
        actorSession
      );
      setOverview(res);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load Off Stage attendance data for this stage.');
    }
  };

  useEffect(() => {
    loadAttendanceData();
    const unsub = festivalStore.subscribe(loadAttendanceData);
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageId, filters.date, filters.programmeId, filters.teamId, filters.ageCategory, filters.attendanceStatus]);

  // All schedules on this stage (unfiltered by programmeId for the programme dropdown)
  const allStageSchedules = useMemo(() => {
    if (!stageId) return [];
    try {
      return festivalStore.getOffStageSchedules({ stageId }, actorSession);
    } catch {
      return [];
    }
  }, [stageId, actorSession, overview]);

  const availableDates = useMemo(() => {
    const set = new Set(allStageSchedules.map(s => s.date).filter(Boolean));
    return Array.from(set);
  }, [allStageSchedules]);

  // Keep selectedScheduleId valid
  useEffect(() => {
    const sheets = overview.sheets || [];
    if (sheets.length === 0) {
      setSelectedScheduleId('');
      return;
    }
    if (!selectedScheduleId || !sheets.some(s => s.scheduleId === selectedScheduleId)) {
      setSelectedScheduleId(sheets[0].scheduleId);
    }
  }, [overview.sheets, selectedScheduleId]);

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
      setGeneralRemarks('');
      return;
    }
    const nextDraft = {};
    (activeSheet.participants || []).forEach(p => {
      nextDraft[p.participantKey] = {
        participantKey: p.participantKey,
        studentId: p.studentId,
        attendanceStatus: p.attendanceStatus || 'Unmarked',
        reportingTime: p.reportingTime || activeSheet.schedule?.reportingTime || '',
        remarks: p.remarks || ''
      };
    });
    setDraftEntries(nextDraft);
    setGeneralRemarks(activeSheet.generalRemarks || '');
  }, [activeSheet?.scheduleId, activeSheet?.status, activeSheet?.lastSavedAt]);

  // Compute live counts including unsaved local draft toggles
  const liveParticipants = useMemo(() => {
    if (!activeSheet) return [];
    return (activeSheet.participants || []).map((p, idx) => {
      const d = draftEntries[p.participantKey];
      return {
        ...p,
        serialNo: idx + 1,
        attendanceStatus: d?.attendanceStatus || p.attendanceStatus || 'Unmarked',
        reportingTime: d?.reportingTime ?? p.reportingTime ?? '',
        remarks: d?.remarks ?? p.remarks ?? ''
      };
    });
  }, [activeSheet, draftEntries]);

  const displayedParticipants = useMemo(() => {
    return liveParticipants.filter(p => {
      if (filters.teamId !== 'all' && p.teamName !== filters.teamId) return false;
      if (filters.ageCategory !== 'all' && String(p.ageCategory || '').toLowerCase() !== filters.ageCategory.toLowerCase()) return false;
      if (filters.attendanceStatus !== 'all' && p.attendanceStatus !== filters.attendanceStatus) return false;
      return true;
    });
  }, [liveParticipants, filters.teamId, filters.ageCategory, filters.attendanceStatus]);

  const liveCounts = useMemo(() => {
    const vic = liveParticipants.filter(p => p.teamName === 'VICTORIA');
    const pho = liveParticipants.filter(p => p.teamName === 'PHOENIX');
    const totalRegistered = liveParticipants.length;
    const totalPresent = liveParticipants.filter(p => p.attendanceStatus === 'Present').length;
    const totalAbsent = liveParticipants.filter(p => p.attendanceStatus === 'Absent').length;
    const totalUnmarked = Math.max(0, totalRegistered - totalPresent - totalAbsent);
    const completionPct = totalRegistered > 0 ? Math.round(((totalPresent + totalAbsent) / totalRegistered) * 100) : 0;
    return {
      totalRegistered,
      totalPresent,
      totalAbsent,
      totalUnmarked,
      completionPct,
      victoria: {
        registered: vic.length,
        present: vic.filter(p => p.attendanceStatus === 'Present').length,
        absent: vic.filter(p => p.attendanceStatus === 'Absent').length
      },
      phoenix: {
        registered: pho.length,
        present: pho.filter(p => p.attendanceStatus === 'Present').length,
        absent: pho.filter(p => p.attendanceStatus === 'Absent').length
      }
    };
  }, [liveParticipants]);

  const updateParticipantDraft = (participantKey, patch) => {
    if (activeSheet?.isLocked) return;
    setDraftEntries(prev => ({
      ...prev,
      [participantKey]: {
        ...(prev[participantKey] || { participantKey }),
        ...patch
      }
    }));
  };

  const handleMarkAllUnmarked = (targetStatus) => {
    if (!activeSheet || activeSheet.isLocked) return;
    setDraftEntries(prev => {
      const next = { ...prev };
      liveParticipants.forEach(p => {
        const cur = next[p.participantKey]?.attendanceStatus || 'Unmarked';
        if (cur === 'Unmarked') {
          next[p.participantKey] = {
            ...(next[p.participantKey] || { participantKey: p.participantKey, studentId: p.studentId }),
            attendanceStatus: targetStatus
          };
        }
      });
      return next;
    });
  };

  const handleSaveOrSubmit = (submitFinal = false) => {
    if (!activeSheet) return;
    if (submitFinal) {
      if (!window.confirm(`Submit final attendance for "${activeSheet.schedule.programmeName}"? Once submitted, editing will be locked unless reopened by Admin or Convener.`)) {
        return;
      }
    }
    setErrorMsg('');
    try {
      const entriesPayload = Object.values(draftEntries);
      festivalStore.saveOffStageAttendance(
        {
          scheduleId: activeSheet.scheduleId,
          programmeId: activeSheet.programmeId,
          entries: entriesPayload,
          generalRemarks,
          submitFinal
        },
        actorSession
      );
      showToast(
        submitFinal
          ? `Attendance submitted and locked for "${activeSheet.schedule.programmeName}".`
          : `Saved attendance progress for "${activeSheet.schedule.programmeName}".`
      );
      loadAttendanceData();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save attendance.');
    }
  };

  const handleGeneratePdf = async ({ mode = 'individual', download = false, groupByTeam = false } = {}) => {
    setPdfBusy(true);
    setErrorMsg('');
    try {
      let targetSheets = overview.sheets || [];
      const meta = {
        stageName: stageInfo?.stageName || stageInfo?.name || activeSheet?.schedule?.stageName || stageId,
        stageCode: stageId,
        date: filters.date !== 'all' ? filters.date : activeSheet?.schedule?.date,
        teamName: filters.teamId
      };

      if (mode === 'individual') {
        if (!activeSheet) throw new Error('Select a scheduled Off Stage programme first.');
        const singleOverview = festivalStore.getOffStageAttendanceOverview(
          {
            stageId,
            programmeId: activeSheet.scheduleId,
            teamId: filters.teamId,
            ageCategory: filters.ageCategory,
            attendanceStatus: filters.attendanceStatus
          },
          actorSession
        );
        targetSheets = singleOverview.sheets;
      } else if (mode === 'date') {
        const targetDate = filters.date !== 'all' ? filters.date : (activeSheet?.schedule?.date || 'Dec 21, 2026');
        meta.date = targetDate;
        const dateOverview = festivalStore.getOffStageAttendanceOverview(
          {
            stageId,
            date: targetDate,
            teamId: filters.teamId,
            ageCategory: filters.ageCategory,
            attendanceStatus: filters.attendanceStatus
          },
          actorSession
        );
        targetSheets = dateOverview.sheets;
      }

      const res = await generateOffStageAttendancePdf({
        mode,
        sheets: targetSheets,
        meta,
        groupByTeam: groupByTeam || mode === 'team',
        download
      });

      if (!download) {
        setPdfResult(res);
        setPdfModalOpen(true);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to generate Attendance PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  // Today's vs upcoming separation on this stage
  const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  const activeFocusDate = allStageSchedules.some(s => s.date === todayStr)
    ? todayStr
    : (allStageSchedules[0]?.date || 'Dec 21, 2026');
  const todayCount = allStageSchedules.filter(s => s.date === activeFocusDate).length;
  const upcomingCount = Math.max(0, allStageSchedules.length - todayCount);
  const completedReportsCount = (overview.sheets || []).filter(s => s.status === 'Submitted' || s.status === 'Verified').length;
  const pendingReportsCount = Math.max(0, (overview.sheets || []).length - completedReportsCount);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl bg-emerald-700 text-white text-xs font-bold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. STAGE ATTENDANCE HEADER & EXPORT CONTROLS */}
      <div className="bg-gradient-to-r from-[#A91F35] via-[#8B1A2C] to-[#5c0f1b] rounded-3xl p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-[#E6A916] text-[10px] font-black uppercase tracking-wider">
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Off Stage Participant Attendance Console • Stage {stageInfo?.stageNumber || stageId}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-serif font-black">
            {stageInfo?.stageName || stageInfo?.name || 'Assigned Stage'} — Off Stage Attendance
          </h2>
          <p className="text-xs text-white/80 max-w-2xl">
            Controller: <strong>{actorSession.name}</strong> • Strict Stage Isolation Active ({stageId}). Attendance is a standalone operational record and never modifies Judge Marks or Results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={pdfBusy || !activeSheet}
            onClick={() => handleGeneratePdf({ mode: 'individual', download: false })}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Preview / Print Sheet</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy || !activeSheet}
            onClick={() => handleGeneratePdf({ mode: 'individual', download: true })}
            className="px-4 py-2 rounded-xl bg-[#E6A916] hover:bg-[#f0b52b] text-[#A91F35] text-xs font-black flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Programme PDF</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy || allStageSchedules.length === 0}
            onClick={() => handleGeneratePdf({ mode: 'stage', download: true })}
            className="px-3.5 py-2 rounded-xl bg-white text-[#A91F35] hover:bg-stone-100 text-xs font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Stage-wise PDF</span>
          </button>
        </div>
      </div>

      {/* 2. STAGE OPERATIONAL ATTENDANCE KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Today&apos;s Scheduled</div>
          <div className="text-xl font-serif font-black text-stone-900 mt-0.5">{todayCount}</div>
          <div className="text-[10px] text-stone-500 truncate">{activeFocusDate}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Upcoming Sessions</div>
          <div className="text-xl font-serif font-black text-[#A91F35] mt-0.5">{upcomingCount}</div>
          <div className="text-[10px] text-stone-500">{allStageSchedules.length} Total Assigned</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Enrolled Students</div>
          <div className="text-xl font-serif font-black text-stone-900 mt-0.5">{overview.totals?.totalRegistered || 0}</div>
          <div className="text-[10px] text-stone-500">Filtered Scope</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Attendance Progress</div>
          <div className="text-xl font-serif font-black text-emerald-700 mt-0.5">{overview.totals?.completionPercentage || 0}%</div>
          <div className="text-[10px] text-stone-500">
            {overview.totals?.totalPresent || 0} Present • {overview.totals?.totalAbsent || 0} Absent
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Completed Reports</div>
          <div className="text-xl font-serif font-black text-emerald-700 mt-0.5">{completedReportsCount}</div>
          <div className="text-[10px] text-stone-500">Submitted / Verified</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Pending Reports</div>
          <div className="text-xl font-serif font-black text-amber-700 mt-0.5">{pendingReportsCount}</div>
          <div className="text-[10px] text-stone-500">Awaiting Submission</div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3. FILTER & MULTI-MODE PDF EXPORT BAR */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#A91F35]">
            <Filter className="w-3.5 h-3.5" />
            <span>Attendance Filters &amp; PDF Report Exports</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleGeneratePdf({ mode: 'date', download: true })}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F0] hover:bg-stone-200 border border-stone-200 text-stone-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#A91F35]" />
              <span>Date-wise PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleGeneratePdf({ mode: 'team', groupByTeam: true, download: true })}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F0] hover:bg-stone-200 border border-stone-200 text-stone-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#A91F35]" />
              <span>Team-wise PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleGeneratePdf({ mode: 'filtered', download: true })}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F0] hover:bg-stone-200 border border-stone-200 text-stone-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#A91F35]" />
              <span>Filtered PDF</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setFilters({
                  date: 'all',
                  programmeId: 'all',
                  teamId: 'all',
                  ageCategory: 'all',
                  attendanceStatus: 'all'
                })
              }
              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <select
            value={filters.programmeId}
            onChange={(e) => setFilters(prev => ({ ...prev, programmeId: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Assigned Programmes ({allStageSchedules.length})</option>
            {allStageSchedules.map(s => (
              <option key={s.id} value={s.id}>
                {s.programmeCode} — {s.programmeName}
              </option>
            ))}
          </select>

          <select
            value={filters.date}
            onChange={(e) => setFilters(prev => ({ ...prev, date: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Dates</option>
            {availableDates.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={filters.teamId}
            onChange={(e) => setFilters(prev => ({ ...prev, teamId: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Teams (VICTORIA &amp; PHOENIX)</option>
            <option value="VICTORIA">🏆 VICTORIA</option>
            <option value="PHOENIX">🔥 PHOENIX</option>
          </select>

          <select
            value={filters.ageCategory}
            onChange={(e) => setFilters(prev => ({ ...prev, ageCategory: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Age Categories</option>
            <option value="Sub Junior">Sub Junior</option>
            <option value="Junior">Junior</option>
            <option value="Senior">Senior</option>
          </select>

          <select
            value={filters.attendanceStatus}
            onChange={(e) => setFilters(prev => ({ ...prev, attendanceStatus: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Attendance Statuses</option>
            <option value="Present">Present</option>
            <option value="Absent">Absent</option>
            <option value="Unmarked">Unmarked</option>
          </select>
        </div>
      </div>

      {/* 4. SCHEDULED PROGRAMMES LIST & ACTIVE ATTENDANCE REGISTER */}
      {(overview.sheets || []).length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-stone-300 space-y-2">
          <ClipboardCheck className="w-10 h-10 text-stone-300 mx-auto" />
          <div className="text-sm font-serif font-black text-stone-800">
            No Off Stage Programmes Scheduled for This Stage Yet
          </div>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            When Main Admin or Festival Convener schedules Off Stage competitions for <strong>{stageInfo?.stageName || stageId}</strong>, they appear here automatically with live enrolled participant rosters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Scheduled Programmes Queue */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="text-xs font-black uppercase tracking-wider text-stone-500 px-1">
              Assigned Off Stage Programmes ({overview.sheets.length})
            </div>
            {overview.sheets.map((sh) => {
              const isSelected = sh.scheduleId === selectedScheduleId;
              const badgeStyle =
                sh.status === 'Verified'
                  ? 'bg-emerald-100 text-emerald-800'
                  : sh.status === 'Submitted'
                  ? 'bg-blue-100 text-blue-800'
                  : sh.status === 'Reopened'
                  ? 'bg-rose-100 text-rose-800'
                  : sh.status === 'Saved'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-stone-100 text-stone-700';

              return (
                <button
                  key={sh.scheduleId}
                  type="button"
                  onClick={() => setSelectedScheduleId(sh.scheduleId)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#A91F35] ring-2 ring-[#A91F35]/15 shadow-sm'
                      : 'bg-white/90 border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-black text-[#A91F35]">
                      #{sh.schedule.serialNumber} • {sh.schedule.programmeCode}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${badgeStyle}`}>
                      {sh.status}
                    </span>
                  </div>
                  <div className="font-serif font-black text-sm text-stone-900 mt-1">
                    {sh.schedule.programmeName}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{sh.schedule.date}</span>
                    <span>• Start: <strong>{sh.schedule.startingTime}</strong></span>
                    <span>• Report: <strong>{sh.schedule.reportingTime}</strong></span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-stone-700">
                      Participants: <strong>{sh.summary.totalRegistered}</strong> ({sh.summary.totalPresent}P / {sh.summary.totalAbsent}A)
                    </span>
                    <span className="font-black text-[#A91F35]">{sh.summary.completionPercentage}%</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Active Programme Participant Attendance Sheet */}
          <div className="lg:col-span-8 space-y-4">
            {activeSheet && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs">
                {/* Programme Sheet Header */}
                <div className="p-5 bg-[#FAF7F0] border-b border-stone-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#A91F35] text-white font-mono text-[11px] font-black">
                          {activeSheet.schedule.programmeCode}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E6A916]/25 text-[#A91F35] text-[10px] font-black uppercase">
                          {activeSheet.schedule.competitionCategory} • OFF STAGE • {activeSheet.schedule.ageCategory}
                        </span>
                        {activeSheet.isLocked && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                            <Lock className="w-3 h-3" />
                            <span>{activeSheet.status} (Locked)</span>
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-serif font-black text-stone-900 mt-1.5">
                        {activeSheet.schedule.programmeName}
                      </h3>
                      <div className="text-xs text-stone-600 flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#A91F35]" />
                          {activeSheet.schedule.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#A91F35]" />
                          Start: <strong>{activeSheet.schedule.startingTime}</strong> | Reporting: <strong>{activeSheet.schedule.reportingTime}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#A91F35]" />
                          {activeSheet.schedule.stageName}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAuditModal(true)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5 text-[#A91F35]" />
                      <span>Audit &amp; History ({activeSheet.auditTrail.length})</span>
                    </button>
                  </div>

                  {activeSheet.schedule.specialInstructions && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      <strong>Special Instructions:</strong> {activeSheet.schedule.specialInstructions}
                    </div>
                  )}

                  {activeSheet.status === 'Reopened' && activeSheet.returnReason && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                      <RotateCcw className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-black uppercase text-[11px]">Returned for Correction by {activeSheet.reopenedBy || 'Admin/Convener'}</div>
                        <div className="mt-0.5">Reason: <strong>{activeSheet.returnReason}</strong></div>
                      </div>
                    </div>
                  )}

                  {/* Perivadi / Team Tracking Summary Strip (VICTORIA & PHOENIX) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="p-3 rounded-2xl bg-white border border-stone-200">
                      <div className="text-[11px] font-black text-[#A91F35]">🏆 VICTORIA</div>
                      <div className="text-xs text-stone-700 mt-1 flex items-center justify-between">
                        <span>Reg: <strong>{liveCounts.victoria.registered}</strong></span>
                        <span className="text-emerald-700">Pres: <strong>{liveCounts.victoria.present}</strong></span>
                        <span className="text-rose-700">Abs: <strong>{liveCounts.victoria.absent}</strong></span>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-white border border-stone-200">
                      <div className="text-[11px] font-black text-amber-800">🔥 PHOENIX</div>
                      <div className="text-xs text-stone-700 mt-1 flex items-center justify-between">
                        <span>Reg: <strong>{liveCounts.phoenix.registered}</strong></span>
                        <span className="text-emerald-700">Pres: <strong>{liveCounts.phoenix.present}</strong></span>
                        <span className="text-rose-700">Abs: <strong>{liveCounts.phoenix.absent}</strong></span>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-white border border-stone-200">
                      <div className="text-[11px] font-black text-stone-800">OVERALL SUMMARY ({liveCounts.completionPct}%)</div>
                      <div className="text-xs text-stone-700 mt-1 flex items-center justify-between">
                        <span>Total: <strong>{liveCounts.totalRegistered}</strong></span>
                        <span className="text-emerald-700">Pres: <strong>{liveCounts.totalPresent}</strong></span>
                        <span className="text-rose-700">Abs: <strong>{liveCounts.totalAbsent}</strong></span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Bulk Helper Bar (When Unlocked) */}
                {!activeSheet.isLocked && liveParticipants.length > 0 && (
                  <div className="px-5 py-2.5 bg-white border-b border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-stone-500">
                      Mark each enrolled participant Present or Absent and save/submit below.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleMarkAllUnmarked('Present')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] cursor-pointer"
                      >
                        Mark Unmarked as Present
                      </button>
                    </div>
                  </div>
                )}

                {/* Participant Attendance Table */}
                {displayedParticipants.length === 0 ? (
                  <div className="p-10 text-center text-xs text-stone-500">
                    No enrolled participants found for this programme under the current filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-50 border-b border-stone-200 text-[10px] font-black uppercase text-stone-600">
                        <tr>
                          <th className="py-3 px-3 text-center">Sl.</th>
                          <th className="py-3 px-3">Student Name</th>
                          <th className="py-3 px-3 text-center">Chest No.</th>
                          <th className="py-3 px-3 text-center">Team</th>
                          <th className="py-3 px-3 text-center">Age Category</th>
                          <th className="py-3 px-3 text-center">Reporting</th>
                          <th className="py-3 px-3 text-center">Attendance Status</th>
                          <th className="py-3 px-3">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {displayedParticipants.map((p) => {
                          const isPresent = p.attendanceStatus === 'Present';
                          const isAbsent = p.attendanceStatus === 'Absent';
                          return (
                            <tr key={p.participantKey} className="hover:bg-[#FAF7F0]/60">
                              <td className="py-3 px-3 text-center font-mono font-bold text-stone-500">
                                {String(p.serialNo).padStart(2, '0')}
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-bold text-stone-900">{p.studentName}</div>
                                {p.markedBy && (
                                  <div className="text-[10px] text-stone-400">
                                    Marked by {p.markedBy}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-black text-[#A91F35]">
                                {p.chestNo || '-'}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                    p.teamName === 'VICTORIA'
                                      ? 'bg-rose-50 text-[#A91F35] border border-rose-200'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  {p.teamName}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center text-stone-600 font-medium">
                                {p.ageCategory}
                              </td>
                              <td className="py-3 px-3 text-center font-mono text-[11px] text-stone-600">
                                {p.reportingTime || activeSheet.schedule.reportingTime || '-'}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={activeSheet.isLocked}
                                    onClick={() =>
                                      updateParticipantDraft(p.participantKey, {
                                        studentId: p.studentId,
                                        attendanceStatus: 'Present'
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer disabled:cursor-not-allowed ${
                                      isPresent
                                        ? 'bg-emerald-600 text-white shadow-2xs'
                                        : 'bg-stone-100 text-stone-600 hover:bg-emerald-50 hover:text-emerald-700'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Present</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={activeSheet.isLocked}
                                    onClick={() =>
                                      updateParticipantDraft(p.participantKey, {
                                        studentId: p.studentId,
                                        attendanceStatus: 'Absent'
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer disabled:cursor-not-allowed ${
                                      isAbsent
                                        ? 'bg-rose-600 text-white shadow-2xs'
                                        : 'bg-stone-100 text-stone-600 hover:bg-rose-50 hover:text-rose-700'
                                    }`}
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Absent</span>
                                  </button>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="text"
                                  disabled={activeSheet.isLocked}
                                  value={p.remarks || ''}
                                  onChange={(e) =>
                                    updateParticipantDraft(p.participantKey, {
                                      studentId: p.studentId,
                                      remarks: e.target.value
                                    })
                                  }
                                  placeholder="Optional remark..."
                                  className="w-full min-w-[120px] px-2.5 py-1 rounded-lg border border-stone-200 bg-[#FAF7F0] text-[11px] disabled:opacity-60"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Controller Remarks & Save / Submit Footer */}
                <div className="p-5 bg-[#FAF7F0] border-t border-stone-200 space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-stone-700 block mb-1">
                      Stage Controller General Remarks (Printed on Official PDF Signature Block)
                    </label>
                    <input
                      type="text"
                      disabled={activeSheet.isLocked}
                      value={generalRemarks}
                      onChange={(e) => setGeneralRemarks(e.target.value)}
                      placeholder="Enter session notes or attendance verification remarks..."
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-xs disabled:opacity-60"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-[11px] text-stone-500">
                      {activeSheet.submittedAt ? (
                        <span>
                          Submitted by <strong>{activeSheet.submittedBy}</strong> on{' '}
                          {new Date(activeSheet.submittedAt).toLocaleString()}
                        </span>
                      ) : activeSheet.lastSavedAt ? (
                        <span>
                          Last saved by <strong>{activeSheet.lastSavedBy}</strong> on{' '}
                          {new Date(activeSheet.lastSavedAt).toLocaleString()}
                        </span>
                      ) : (
                        <span>Not yet saved.</span>
                      )}
                    </div>

                    {!activeSheet.isLocked ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveOrSubmit(false)}
                          className="px-4 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5 text-[#A91F35]" />
                          <span>Save Attendance</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveOrSubmit(true)}
                          className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5 text-[#E6A916]" />
                          <span>Submit Final Attendance</span>
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Attendance Locked ({activeSheet.status})</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AUDIT TRAIL & VERSION HISTORY MODAL */}
      {showAuditModal && activeSheet && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 border border-stone-200 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-serif font-black text-base text-stone-900">
                  Attendance Audit Trail &amp; Archived Versions
                </h3>
                <p className="text-xs text-stone-500">
                  {activeSheet.schedule.programmeCode} — {activeSheet.schedule.programmeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="px-3 py-1.5 rounded-xl bg-stone-100 text-xs font-bold text-stone-700 cursor-pointer"
              >
                Close
              </button>
            </div>

            {activeSheet.versionHistory.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-black uppercase text-[#A91F35]">
                  Preserved Previous Versions ({activeSheet.versionHistory.length})
                </div>
                {activeSheet.versionHistory.map((v) => (
                  <div key={v.version} className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-stone-200 text-xs space-y-1">
                    <div className="flex items-center justify-between font-bold text-stone-900">
                      <span>Version #{v.version} (Status: {v.previousStatus})</span>
                      <span className="text-[11px] text-stone-500">{new Date(v.archivedAt).toLocaleString()}</span>
                    </div>
                    <div className="text-stone-700">
                      Present: <strong>{v.summary?.totalPresent ?? 0}</strong> • Absent: <strong>{v.summary?.totalAbsent ?? 0}</strong> / Registered: <strong>{v.summary?.totalRegistered ?? 0}</strong>
                    </div>
                    <div className="text-rose-800">
                      Returned by <strong>{v.archivedBy}</strong> — Reason: {v.returnReason}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-black uppercase text-stone-600">
                Action Audit Log ({activeSheet.auditTrail.length})
              </div>
              {activeSheet.auditTrail.length === 0 ? (
                <div className="p-4 text-center text-xs text-stone-400 bg-stone-50 rounded-2xl">
                  No attendance actions recorded yet.
                </div>
              ) : (
                [...activeSheet.auditTrail].reverse().map((log) => (
                  <div key={log.id} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-[#A91F35]">{log.action}</span>
                      <span className="text-[11px] text-stone-500">{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-stone-800 font-semibold">
                      By {log.actorName} ({log.actorRole}) — {log.summary}
                    </div>
                    {Array.isArray(log.changes) && log.changes.length > 0 && (
                      <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-200/70">
                        {log.changes.slice(0, 8).join(' • ')}
                        {log.changes.length > 8 ? ` (+${log.changes.length - 8} more)` : ''}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <PdfPreviewModal
        isOpen={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        pdfResult={pdfResult}
        title="Official DALENZIA FEST 2K26 — Off Stage Attendance PDF"
      />
    </div>
  );
}
