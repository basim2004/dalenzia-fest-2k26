import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Edit2,
  Trash2,
  ClipboardCheck,
  CheckCircle2,
  RotateCcw,
  Download,
  Printer,
  Eye,
  Filter,
  AlertCircle,
  History,
  FileText,
  X,
  ShieldCheck,
  Users,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  festivalStore,
  parseOffStageCalendarDate,
  normalizeOffStageScheduleDate,
  toOffStageIsoDate,
  formatTime24To12,
  to24HourTimeInput,
  formatOffStageTimeWindow
} from '../admin/data/festivalStore';
import { generateOffStageAttendancePdf } from '../services/offStageAttendancePdfService';
import PdfPreviewModal from './PdfPreviewModal';

const CALENDAR_FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const CALENDAR_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function OffStageOperationsPanel({
  actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin', id: 'MAIN_ADMIN' },
  initialSubView = 'scheduling', // 'scheduling' | 'attendance'
  initialScheduleCompId = '',
  onClearInitialScheduleCompId = null,
  onNavigatePending = null
}) {
  const [subView, setSubView] = useState(initialSubView);
  useEffect(() => {
    if (initialSubView) setSubView(initialSubView);
  }, [initialSubView]);

  const [stages, setStages] = useState(() => festivalStore.getProgrammeStages());
  const [controllers, setControllers] = useState(() => festivalStore.getStageControllers());
  const [eligibleComps, setEligibleComps] = useState(() =>
    festivalStore.getEligibleOffStageCompetitions({ categoryFilter: 'ALL' })
  );

  // Filters shared for scheduling & attendance reports
  const [filters, setFilters] = useState({
    programmeId: 'all',
    date: 'all',
    stageId: 'all',
    teamId: 'all',
    ageCategory: 'all',
    attendanceStatus: 'all',
    submissionStatus: 'all',
    search: ''
  });

  const [overview, setOverview] = useState(() =>
    festivalStore.getOffStageAttendanceOverview({}, actorInfo)
  );

  const [toast, setToast] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Schedule Add / Edit Modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState(null);
  const [scheduleForm, setScheduleForm] = useState({
    programmeId: '',
    date: '',
    reportingTime: '',
    startingTime: '',
    endingTime: '',
    stageId: '',
    controllerId: '',
    serialNumber: '1',
    specialInstructions: '',
    reassignStageControllerToStage: false,
    overrideConflicts: false
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState({ year: 2026, month: 11 }); // December 2026 (0-indexed)

  // Attendance Detail / Verify / Return Modal
  const [detailSheetId, setDetailSheetId] = useState(null);
  const [returnModalSheet, setReturnModalSheet] = useState(null);
  const [returnReason, setReturnReason] = useState('');
  const [verifyModalSheet, setVerifyModalSheet] = useState(null);
  const [verifyRemarks, setVerifyRemarks] = useState('');

  // PDF Preview Modal
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfResult, setPdfResult] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const refreshAll = () => {
    setStages([...festivalStore.getProgrammeStages()]);
    setControllers([...festivalStore.getStageControllers()]);
    setEligibleComps(festivalStore.getEligibleOffStageCompetitions({ categoryFilter: 'ALL' }));
    try {
      const ov = festivalStore.getOffStageAttendanceOverview(filters, actorInfo);
      setOverview(ov);
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load Off Stage data.');
    }
  };

  useEffect(() => {
    festivalStore.refreshOperationalCloudData(actorInfo).catch(() => {});
  }, []);

  useEffect(() => {
    refreshAll();
    const unsub = festivalStore.subscribe(refreshAll);
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters.programmeId,
    filters.date,
    filters.stageId,
    filters.teamId,
    filters.ageCategory,
    filters.attendanceStatus,
    filters.submissionStatus,
    filters.search
  ]);

  const activeStages = useMemo(
    () => stages.filter(s => (s.status || 'Active') === 'Active'),
    [stages]
  );
  const activeControllers = useMemo(
    () => controllers.filter(c => (c.status || 'Active') === 'Active'),
    [controllers]
  );

  const allSchedulesUnfiltered = useMemo(() => {
    try {
      return festivalStore.getOffStageSchedules({}, actorInfo);
    } catch {
      return [];
    }
  }, [overview, actorInfo]);

  const availableScheduleDates = useMemo(() => {
    const unique = new Set(allSchedulesUnfiltered.map(s => s.date).filter(Boolean));
    return Array.from(unique).sort((a, b) => {
      const ta = parseOffStageCalendarDate(a)?.getTime();
      const tb = parseOffStageCalendarDate(b)?.getTime();
      if (ta && tb && ta !== tb) return ta - tb;
      return String(a).localeCompare(String(b));
    });
  }, [allSchedulesUnfiltered]);

  const detailSheet = useMemo(() => {
    if (!detailSheetId) return null;
    try {
      return festivalStore.getOffStageProgrammeAttendanceSheet(detailSheetId, actorInfo);
    } catch {
      return null;
    }
  }, [detailSheetId, overview, actorInfo]);

  const openCreateScheduleModal = (preselectedCompId = '') => {
    setEditingScheduleId(null);
    setErrorMsg('');
    const scheduledIds = new Set(allSchedulesUnfiltered.map(s => s.programmeId));
    const unscheduledComp = eligibleComps.find(c => !scheduledIds.has(c.competitionId) && !scheduledIds.has(c.id)) || eligibleComps[0];
    const firstStage = activeStages[0] || null;
    const defaultCtrl = firstStage
      ? activeControllers.find(c => c.id === firstStage.assignedControllerId || c.stageId === firstStage.id) || ''
      : '';

    setScheduleForm({
      programmeId: (typeof preselectedCompId === 'string' && preselectedCompId)
        ? preselectedCompId
        : (unscheduledComp ? unscheduledComp.competitionId : ''),
      date: '',
      reportingTime: '',
      startingTime: '',
      endingTime: '',
      stageId: firstStage?.id || '',
      controllerId: defaultCtrl?.id || '',
      serialNumber: String(allSchedulesUnfiltered.length + 1),
      specialInstructions: '',
      reassignStageControllerToStage: false,
      overrideConflicts: false
    });
    setCalendarMonth({ year: 2026, month: 11 });
    setCalendarOpen(false);
    setScheduleModalOpen(true);
  };

  useEffect(() => {
    if (!initialScheduleCompId) return;
    setSubView('scheduling');
    openCreateScheduleModal(initialScheduleCompId);
    onClearInitialScheduleCompId?.();
  }, [initialScheduleCompId]);

  const openEditScheduleModal = (sch) => {
    setEditingScheduleId(sch.id);
    setErrorMsg('');
    const parsedExisting = parseOffStageCalendarDate(sch.date);
    setScheduleForm({
      programmeId: sch.programmeId,
      date: sch.date ? (normalizeOffStageScheduleDate(sch.date) || sch.date) : '',
      reportingTime: sch.reportingTime || '',
      startingTime: sch.startingTime || sch.startTime || '',
      endingTime: sch.endingTime || sch.endTime || '',
      stageId: sch.stageId || '',
      controllerId: sch.controllerId || '',
      serialNumber: String(sch.serialNumber || 1),
      specialInstructions: sch.specialInstructions || '',
      reassignStageControllerToStage: false,
      overrideConflicts: false
    });
    setCalendarMonth(
      parsedExisting
        ? { year: parsedExisting.getFullYear(), month: parsedExisting.getMonth() }
        : { year: 2026, month: 11 }
    );
    setCalendarOpen(false);
    setScheduleModalOpen(true);
  };

  const handleSelectIsoDate = (isoVal) => {
    if (!isoVal) {
      setScheduleForm(prev => ({ ...prev, date: '' }));
      return;
    }
    const formatted = normalizeOffStageScheduleDate(isoVal);
    if (formatted) {
      setScheduleForm(prev => ({ ...prev, date: formatted }));
      const dt = parseOffStageCalendarDate(isoVal);
      if (dt) setCalendarMonth({ year: dt.getFullYear(), month: dt.getMonth() });
    }
  };

  const handleSelectCalendarDay = (dayNum) => {
    const mm = String(calendarMonth.month + 1).padStart(2, '0');
    const dd = String(dayNum).padStart(2, '0');
    const iso = `${calendarMonth.year}-${mm}-${dd}`;
    const formatted = normalizeOffStageScheduleDate(iso);
    if (formatted) {
      setScheduleForm(prev => ({ ...prev, date: formatted }));
      setCalendarOpen(false);
    }
  };

  const shiftCalendarMonth = (delta) => {
    setCalendarMonth(prev => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const handleStageSelectChange = (newStageId) => {
    const st = stages.find(s => s.id === newStageId);
    const matchingCtrl = st
      ? activeControllers.find(c => c.id === st.assignedControllerId || c.stageId === st.id)
      : null;
    setScheduleForm(prev => ({
      ...prev,
      stageId: newStageId,
      controllerId: matchingCtrl ? matchingCtrl.id : prev.controllerId
    }));
  };

  const liveScheduleConflicts = useMemo(() => {
    if (!scheduleModalOpen || !scheduleForm.programmeId || !scheduleForm.date || !scheduleForm.startingTime) {
      return { hasConflicts: false, hasErrors: false, hasOverlapWarnings: false, conflicts: [] };
    }
    const selStage = activeStages.find(s => s.id === scheduleForm.stageId);
    return festivalStore.detectOffStageScheduleConflicts({
      programmeId: scheduleForm.programmeId,
      date: scheduleForm.date,
      reportingTime: scheduleForm.reportingTime,
      startingTime: scheduleForm.startingTime,
      endingTime: scheduleForm.endingTime,
      stageId: scheduleForm.stageId,
      stageName: selStage?.name || '',
      controllerId: scheduleForm.controllerId
    }, editingScheduleId);
  }, [
    scheduleModalOpen,
    scheduleForm.programmeId,
    scheduleForm.date,
    scheduleForm.reportingTime,
    scheduleForm.startingTime,
    scheduleForm.endingTime,
    scheduleForm.stageId,
    scheduleForm.controllerId,
    editingScheduleId,
    activeStages
  ]);

  const handleSaveSchedule = (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = festivalStore.upsertOffStageSchedule(
        {
          id: editingScheduleId || undefined,
          ...scheduleForm,
          strictConflictCheck: true
        },
        actorInfo
      );
      showToast(
        editingScheduleId
          ? `Updated Off Stage schedule for "${res.schedule.programmeName}".`
          : `Scheduled Off Stage competition "${res.schedule.programmeName}".`
      );
      setScheduleModalOpen(false);
      refreshAll();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save Off Stage schedule.');
    }
  };

  const handleDeleteSchedule = (sch) => {
    if (!window.confirm(`Remove Off Stage schedule for "${sch.programmeName} (${sch.programmeCode})"?`)) return;
    setErrorMsg('');
    try {
      festivalStore.deleteOffStageSchedule(sch.id, actorInfo);
      showToast(`Removed schedule for "${sch.programmeName}".`);
      refreshAll();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to delete schedule.');
    }
  };

  const handleConfirmVerify = (e) => {
    e.preventDefault();
    if (!verifyModalSheet) return;
    setErrorMsg('');
    try {
      festivalStore.verifyOffStageAttendance(
        verifyModalSheet.scheduleId,
        { remarks: verifyRemarks },
        actorInfo
      );
      showToast(`Verified attendance report for "${verifyModalSheet.schedule.programmeName}".`);
      setVerifyModalSheet(null);
      setVerifyRemarks('');
      refreshAll();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to verify attendance.');
    }
  };

  const handleConfirmReturn = (e) => {
    e.preventDefault();
    if (!returnModalSheet) return;
    setErrorMsg('');
    try {
      festivalStore.reopenOffStageAttendance(
        returnModalSheet.scheduleId,
        { reason: returnReason },
        actorInfo
      );
      showToast(`Returned "${returnModalSheet.schedule.programmeName}" attendance for correction.`);
      setReturnModalSheet(null);
      setReturnReason('');
      refreshAll();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to return attendance report.');
    }
  };

  const handleExportPdf = async ({
    mode = 'complete',
    targetScheduleId = null,
    teamOverride = null,
    groupByTeam = false,
    download = true
  } = {}) => {
    setPdfBusy(true);
    setErrorMsg('');
    try {
      let targetSheets = overview.sheets || [];
      const selectedStageObj = stages.find(s => s.id === filters.stageId);
      const meta = {
        stageName: selectedStageObj?.name || (filters.stageId !== 'all' ? filters.stageId : ''),
        stageCode: selectedStageObj?.code || (filters.stageId !== 'all' ? filters.stageId : 'AllStages'),
        date: filters.date !== 'all' ? filters.date : '',
        teamName: teamOverride || filters.teamId
      };

      if (mode === 'individual' && targetScheduleId) {
        const singleOv = festivalStore.getOffStageAttendanceOverview(
          {
            programmeId: targetScheduleId,
            teamId: filters.teamId,
            ageCategory: filters.ageCategory,
            attendanceStatus: filters.attendanceStatus
          },
          actorInfo
        );
        targetSheets = singleOv.sheets;
      } else if (mode === 'complete') {
        const fullOv = festivalStore.getOffStageAttendanceOverview({}, actorInfo);
        targetSheets = fullOv.sheets;
      } else if (mode === 'team' && teamOverride) {
        const teamOv = festivalStore.getOffStageAttendanceOverview(
          {
            ...filters,
            teamId: teamOverride
          },
          actorInfo
        );
        targetSheets = teamOv.sheets;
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
      setErrorMsg(err?.message || 'Failed to generate Official Attendance PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  const selectedProgMeta = useMemo(
    () => eligibleComps.find(c => c.competitionId === scheduleForm.programmeId || c.id === scheduleForm.programmeId) || null,
    [eligibleComps, scheduleForm.programmeId]
  );

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl bg-emerald-700 text-white text-xs font-bold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Sub-Navigation & Primary Actions */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView('scheduling')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer ${
              subView === 'scheduling'
                ? 'bg-[#A91F35] text-white shadow-xs'
                : 'bg-[#FAF7F0] text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Off Stage Programme Scheduling ({allSchedulesUnfiltered.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('attendance')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer ${
              subView === 'attendance'
                ? 'bg-[#A91F35] text-white shadow-xs'
                : 'bg-[#FAF7F0] text-stone-700 hover:bg-stone-200'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>
              Stage Attendance Reports &amp; Verification ({overview.totals?.completedProgrammes || 0}/
              {overview.totals?.totalProgrammes || 0})
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              setErrorMsg('');
              try {
                const res = await festivalStore.refreshOperationalCloudData(actorInfo);
                refreshAll();
                if (res?.lastCloudSyncError) {
                  setErrorMsg(res.lastCloudSyncError);
                } else {
                  showToast(
                    `Synced ${res?.counts?.offStageSchedules ?? 0} Off Stage schedule(s) & ${res?.counts?.stages ?? 0} stage(s) from Firebase.`
                  );
                }
              } catch (err) {
                setErrorMsg(err?.message || 'Unable to sync from Firebase.');
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F0] hover:bg-stone-200 border border-stone-300 text-stone-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#A91F35]" />
            <span>Sync Firebase</span>
          </button>
          <button
            type="button"
            onClick={openCreateScheduleModal}
            className="px-4 py-2 rounded-xl bg-[#E6A916] hover:bg-[#f0b52b] text-[#A91F35] text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Off Stage Programme</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Team & Attendance Live Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Scheduled Off Stage</div>
          <div className="text-2xl font-serif font-black text-stone-900 mt-0.5">
            {overview.totals?.totalProgrammes || 0}{' '}
            <span className="text-xs font-sans font-bold text-stone-400">/ {eligibleComps.length}</span>
          </div>
          <div className="text-[11px] text-stone-500 flex items-center justify-between gap-1">
            <span>{overview.totals?.completedProgrammes || 0} Done • {Math.max(0, eligibleComps.length - (overview.totals?.totalProgrammes || 0))} To Schedule</span>
            {onNavigatePending && (
              <button
                type="button"
                onClick={onNavigatePending}
                className="text-[#A91F35] font-bold hover:underline cursor-pointer"
              >
                Pending &rarr;
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Enrolled Participants</div>
          <div className="text-2xl font-serif font-black text-[#A91F35] mt-0.5">{overview.totals?.totalRegistered || 0}</div>
          <div className="text-[11px] text-stone-500">{overview.totals?.completionPercentage || 0}% Attendance Marked</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Present vs Absent</div>
          <div className="text-xl font-serif font-black text-emerald-700 mt-0.5">
            {overview.totals?.totalPresent || 0} P <span className="text-stone-300">/</span>{' '}
            <span className="text-rose-700">{overview.totals?.totalAbsent || 0} A</span>
          </div>
          <div className="text-[11px] text-stone-500">{overview.totals?.totalUnmarked || 0} Unmarked</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-[#A91F35]">🏆 NAJMOVA Attendance</div>
          <div className="text-base font-black text-stone-900 mt-1">
            Reg: {overview.totals?.victoria?.registered || 0}
          </div>
          <div className="text-[11px] text-stone-600">
            <span className="text-emerald-700 font-bold">{overview.totals?.victoria?.present || 0} Present</span> •{' '}
            <span className="text-rose-700 font-bold">{overview.totals?.victoria?.absent || 0} Absent</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-amber-800">🔥 HIKMORA Attendance</div>
          <div className="text-base font-black text-stone-900 mt-1">
            Reg: {overview.totals?.phoenix?.registered || 0}
          </div>
          <div className="text-[11px] text-stone-600">
            <span className="text-emerald-700 font-bold">{overview.totals?.phoenix?.present || 0} Present</span> •{' '}
            <span className="text-rose-700 font-bold">{overview.totals?.phoenix?.absent || 0} Absent</span>
          </div>
        </div>
      </div>

      {/* Unified Filter & 6-Mode Official Attendance PDF Export Bar */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#A91F35]">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters &amp; Print-Ready A4 Official Attendance PDF Exports</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleExportPdf({ mode: 'filtered', download: false })}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F0] hover:bg-stone-200 border border-stone-300 text-[#A91F35] text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3 h-3" />
              <span>Preview / Print PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy || allSchedulesUnfiltered.length === 0}
              onClick={() => handleExportPdf({ mode: 'complete', download: true })}
              className="px-3 py-1.5 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#E6A916]" />
              <span>Complete Off Stage PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleExportPdf({ mode: 'stage', download: true })}
              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#A91F35]" />
              <span>Stage-wise PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleExportPdf({ mode: 'date', download: true })}
              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#A91F35]" />
              <span>Date-wise PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleExportPdf({ mode: 'team', groupByTeam: true, download: true })}
              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#A91F35]" />
              <span>Team-wise PDF</span>
            </button>
            <button
              type="button"
              disabled={pdfBusy || (overview.sheets || []).length === 0}
              onClick={() => handleExportPdf({ mode: 'filtered', download: true })}
              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3 text-[#A91F35]" />
              <span>Filtered PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2 text-xs">
          <select
            value={filters.stageId}
            onChange={(e) => setFilters(prev => ({ ...prev, stageId: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Stages ({stages.length})</option>
            {stages.map(st => (
              <option key={st.id} value={st.id}>
                {st.code || st.id} — {st.name}
              </option>
            ))}
          </select>

          <select
            value={filters.date}
            onChange={(e) => setFilters(prev => ({ ...prev, date: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Dates</option>
            {availableScheduleDates.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={filters.programmeId}
            onChange={(e) => setFilters(prev => ({ ...prev, programmeId: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Scheduled Programmes</option>
            {allSchedulesUnfiltered.map(s => (
              <option key={s.id} value={s.id}>
                {s.programmeCode} — {s.programmeName}
              </option>
            ))}
          </select>

          <select
            value={filters.teamId}
            onChange={(e) => setFilters(prev => ({ ...prev, teamId: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Teams</option>
            <option value="NAJMOVA">🏆 NAJMOVA</option>
            <option value="HIKMORA">🔥 HIKMORA</option>
          </select>

          <select
            value={filters.ageCategory}
            onChange={(e) => setFilters(prev => ({ ...prev, ageCategory: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Categories</option>
            <option value="Sub Junior">Sub Junior</option>
            <option value="Junior">Junior</option>
            <option value="Senior">Senior</option>
            <option value="General">General</option>
          </select>

          <select
            value={filters.attendanceStatus}
            onChange={(e) => setFilters(prev => ({ ...prev, attendanceStatus: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Attendance</option>
            <option value="Present">Present</option>
            <option value="Absent">Absent</option>
            <option value="Unmarked">Unmarked</option>
          </select>

          <select
            value={filters.submissionStatus}
            onChange={(e) => setFilters(prev => ({ ...prev, submissionStatus: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Report States</option>
            <option value="Pending">Pending Submissions</option>
            <option value="Completed">Completed Reports</option>
            <option value="Submitted">Submitted</option>
            <option value="Verified">Verified</option>
            <option value="Reopened">Returned for Correction</option>
          </select>
        </div>
      </div>

      {/* SUB-VIEW 1: OFF STAGE PROGRAMME SCHEDULING TABLE */}
      {subView === 'scheduling' && (
        <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden">
          {(overview.sheets || []).length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="text-sm font-bold text-stone-800">No Off Stage Programmes Scheduled Yet</div>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Click <strong>Schedule Off Stage Programme</strong> above to assign an existing Off Stage competition to a genuine configured stage and active Stage Controller.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Programme Name &amp; Code</th>
                    <th className="py-3 px-4">Category / Type</th>
                    <th className="py-3 px-4">Date &amp; Timing</th>
                    <th className="py-3 px-4">Stage / Venue &amp; Controller</th>
                    <th className="py-3 px-4 text-center">Enrolled</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {overview.sheets.map((sh) => {
                    const s = sh.schedule;
                    return (
                      <tr key={s.id} className="hover:bg-[#FAF7F0]/50">
                        <td className="py-3.5 px-4 font-mono font-black text-[#A91F35]">
                          #{s.serialNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-900">{s.programmeName}</div>
                          <div className="text-[11px] font-mono text-stone-500">{s.programmeCode}</div>
                          {s.specialInstructions && (
                            <div className="text-[10px] text-amber-800 mt-0.5 truncate max-w-xs">
                              Note: {s.specialInstructions}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-800 font-bold text-[10px]">
                            {s.competitionCategory} • {s.competitionType}
                          </span>
                          <div className="text-[10px] text-stone-500 mt-0.5">
                            {s.ageCategory} ({s.participationType})
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-800">{s.date}</div>
                          <div className="text-[11px] font-semibold text-stone-600 mt-0.5">
                            {formatOffStageTimeWindow(s) || 'Time Not Configured'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-900">{s.stageName}</div>
                          <div className="text-[11px] text-stone-500">
                            Controller: <strong>{s.controllerName}</strong>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="font-black text-stone-900">{sh.summary.totalRegistered}</div>
                          <div className="text-[10px] text-stone-500">
                            V:{sh.teamBreakdown.NAJMOVA.registered} • P:{sh.teamBreakdown.HIKMORA.registered}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleExportPdf({ mode: 'individual', targetScheduleId: s.id, download: true })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F0] hover:bg-stone-200 text-[#A91F35] font-bold inline-flex items-center gap-1 cursor-pointer"
                              title="Download Programme Attendance Sheet PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditScheduleModal(s)}
                              className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSchedule(s)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: ALL STAGE ATTENDANCE REPORTS, VERIFICATION & RETURN */}
      {subView === 'attendance' && (
        <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden">
          {(overview.sheets || []).length === 0 ? (
            <div className="p-10 text-center text-xs text-stone-500">
              No Stage Attendance Reports match the current filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Programme</th>
                    <th className="py-3 px-4">Stage &amp; Controller</th>
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4 text-center">🏆 NAJMOVA (R/P/A)</th>
                    <th className="py-3 px-4 text-center">🔥 HIKMORA (R/P/A)</th>
                    <th className="py-3 px-4 text-center">Total / Progress</th>
                    <th className="py-3 px-4 text-center">Report Status</th>
                    <th className="py-3 px-4 text-right">Admin / Convener Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {overview.sheets.map((sh) => {
                    const s = sh.schedule;
                    const vic = sh.filteredTeamBreakdown.NAJMOVA;
                    const pho = sh.filteredTeamBreakdown.HIKMORA;
                    const sum = sh.filteredSummary;
                    const statusBadge =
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
                      <tr key={sh.scheduleId} className="hover:bg-[#FAF7F0]/50">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-900">{s.programmeName}</div>
                          <div className="text-[11px] font-mono text-[#A91F35]">
                            {s.programmeCode} • {s.ageCategory}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-800">{s.stageName}</div>
                          <div className="text-[11px] text-stone-500">{s.controllerName}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-stone-800">{s.date}</div>
                          <div className="text-[11px] text-stone-500">{s.startingTime}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono">
                          <span className="font-bold text-stone-800">{vic.registered}</span> /{' '}
                          <span className="font-bold text-emerald-700">{vic.present}</span> /{' '}
                          <span className="font-bold text-rose-700">{vic.absent}</span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono">
                          <span className="font-bold text-stone-800">{pho.registered}</span> /{' '}
                          <span className="font-bold text-emerald-700">{pho.present}</span> /{' '}
                          <span className="font-bold text-rose-700">{pho.absent}</span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="font-black text-stone-900">
                            {sum.totalPresent}P • {sum.totalAbsent}A / {sum.totalRegistered}
                          </div>
                          <div className="text-[10px] font-bold text-[#A91F35]">
                            {sum.completionPercentage}% Complete
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${statusBadge}`}>
                            {sh.status}
                          </span>
                          {sh.verifiedBy && (
                            <div className="text-[10px] text-emerald-700 mt-0.5">by {sh.verifiedBy}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailSheetId(sh.scheduleId)}
                              className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportPdf({ mode: 'individual', targetScheduleId: sh.scheduleId, download: false })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F0] hover:bg-stone-200 text-[#A91F35] font-bold inline-flex items-center gap-1 cursor-pointer"
                              title="Preview & Print Official PDF"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportPdf({ mode: 'individual', targetScheduleId: sh.scheduleId, download: true })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#A91F35] hover:bg-[#851627] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              title="Download Official Attendance PDF"
                            >
                              <Download className="w-3.5 h-3.5 text-[#E6A916]" />
                              <span>PDF</span>
                            </button>

                            {sh.status === 'Submitted' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setVerifyModalSheet(sh);
                                  setVerifyRemarks('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Verify</span>
                              </button>
                            )}

                            {(sh.status === 'Submitted' || sh.status === 'Verified') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReturnModalSheet(sh);
                                  setReturnReason('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Return</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: SCHEDULE OFF STAGE PROGRAMME */}
      {scheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 border border-stone-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-serif font-black text-base text-stone-900">
                  {editingScheduleId ? 'Edit Off Stage Programme Schedule' : 'Schedule Existing Off Stage Competition'}
                </h3>
                <p className="text-[11px] text-stone-500">
                  Category: STUDENTS &amp; GENERAL • Type: OFF STAGE • Genuine Stage Management Integration
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeStages.length === 0 ? (
              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                <div className="font-black">No Configured Active Stages Available</div>
                <p>
                  Please create at least one genuine stage and assign an active Stage Controller in the <strong>Stage Configuration</strong> tab before scheduling Off Stage competitions.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSaveSchedule} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">
                    Off Stage Competition (STUDENTS / GENERAL — OFF STAGE) *
                  </label>
                  <select
                    required
                    disabled={Boolean(editingScheduleId)}
                    value={scheduleForm.programmeId}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, programmeId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold disabled:opacity-70"
                  >
                    <option value="">Select Existing Off Stage Competition</option>
                    {eligibleComps.map(c => (
                      <option key={c.competitionId} value={c.competitionId}>
                        {c.code} — {c.name} ({c.competitionCategory === 'GENERAL' ? 'General' : c.ageCategory} • {c.participationType} • {c.registeredCount} Enrolled)
                      </option>
                    ))}
                  </select>
                </div>

                {selectedProgMeta && (
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200 text-[11px]">
                    <div>
                      <span className="text-stone-500 block">Programme Code</span>
                      <strong className="font-mono text-[#A91F35]">{selectedProgMeta.code}</strong>
                    </div>
                    <div>
                      <span className="text-stone-500 block">Competition Category</span>
                      <strong>
                        {selectedProgMeta.competitionCategory === 'GENERAL'
                          ? 'GENERAL (Open)'
                          : `${selectedProgMeta.competitionCategory} (${selectedProgMeta.ageCategory})`}
                      </strong>
                    </div>
                    <div>
                      <span className="text-stone-500 block">Competition Type</span>
                      <strong>OFF STAGE ({selectedProgMeta.registeredCount} Enrolled)</strong>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Date *</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        required
                        aria-label="Off Stage Competition Date"
                        value={toOffStageIsoDate(scheduleForm.date)}
                        onChange={(e) => handleSelectIsoDate(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] text-stone-800 font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setCalendarOpen(v => !v)}
                        title="Open Full Month Calendar"
                        aria-label="Toggle Full Month Calendar"
                        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                          calendarOpen
                            ? 'bg-[#A91F35] text-white border-[#A91F35]'
                            : 'bg-[#FAF7F0] hover:bg-stone-200 text-stone-700 border-stone-300'
                        }`}
                      >
                        <Calendar className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="text-[10px] text-stone-500 mt-1">
                      {scheduleForm.date
                        ? <>Selected: <strong className="text-stone-800">{scheduleForm.date}</strong></>
                        : 'Select pre-festival or festival date'}
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Reporting Time *</label>
                    <input
                      type="time"
                      required
                      aria-label="Off Stage Reporting Time"
                      value={to24HourTimeInput(scheduleForm.reportingTime)}
                      onChange={(e) => setScheduleForm({
                        ...scheduleForm,
                        reportingTime: e.target.value ? formatTime24To12(e.target.value) : ''
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
                    />
                    {scheduleForm.reportingTime && (
                      <div className="text-[10px] text-stone-500 mt-0.5">{scheduleForm.reportingTime}</div>
                    )}
                  </div>
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Starting Time *</label>
                    <input
                      type="time"
                      required
                      aria-label="Off Stage Starting Time"
                      value={to24HourTimeInput(scheduleForm.startingTime)}
                      onChange={(e) => setScheduleForm({
                        ...scheduleForm,
                        startingTime: e.target.value ? formatTime24To12(e.target.value) : ''
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
                    />
                    {scheduleForm.startingTime && (
                      <div className="text-[10px] text-stone-500 mt-0.5">{scheduleForm.startingTime}</div>
                    )}
                  </div>
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Ending Time *</label>
                    <input
                      type="time"
                      required
                      aria-label="Off Stage Ending Time"
                      value={to24HourTimeInput(scheduleForm.endingTime)}
                      onChange={(e) => setScheduleForm({
                        ...scheduleForm,
                        endingTime: e.target.value ? formatTime24To12(e.target.value) : ''
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
                    />
                    {scheduleForm.endingTime && (
                      <div className="text-[10px] text-stone-500 mt-0.5">{scheduleForm.endingTime}</div>
                    )}
                  </div>
                </div>

                {(scheduleForm.reportingTime || scheduleForm.startingTime || scheduleForm.endingTime) && (
                  <div className="px-3 py-2 rounded-xl bg-[#FAF7F0] border border-stone-200 text-[11px] text-stone-700 flex items-center justify-between">
                    <span className="font-bold text-stone-500 uppercase text-[10px]">Formatted Display Preview</span>
                    <strong className="font-mono text-[#A91F35]">
                      {formatOffStageTimeWindow(scheduleForm) || 'Select Reporting, Starting & Ending times'}
                    </strong>
                  </div>
                )}

                {calendarOpen && (() => {
                  const firstDayOfWeek = new Date(calendarMonth.year, calendarMonth.month, 1).getDay();
                  const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
                  const selectedIso = toOffStageIsoDate(scheduleForm.date);
                  const blanks = Array.from({ length: firstDayOfWeek }, (_, idx) => idx);
                  const days = Array.from({ length: daysInMonth }, (_, idx) => idx + 1);

                  return (
                    <div className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-stone-300 shadow-sm space-y-2.5">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => shiftCalendarMonth(-1)}
                          aria-label="Previous Month"
                          className="p-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <div className="text-center">
                          <div className="text-xs font-black text-stone-900">
                            {CALENDAR_FULL_MONTHS[calendarMonth.month]} {calendarMonth.year}
                          </div>
                          <div className="text-[10px] text-stone-500">
                            All valid dates selectable (Main Festival: Dec 21–23, 2026)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => shiftCalendarMonth(1)}
                          aria-label="Next Month"
                          className="p-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-stone-500">
                        {CALENDAR_WEEKDAYS.map(w => (
                          <div key={w} className="py-1">{w}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-xs">
                        {blanks.map(b => (
                          <div key={`blank-${b}`} className="py-1.5" />
                        ))}
                        {days.map(dayNum => {
                          const cellIso = `${calendarMonth.year}-${String(calendarMonth.month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                          const isSelected = selectedIso === cellIso;
                          const isMainFest = calendarMonth.year === 2026 && calendarMonth.month === 11 && dayNum >= 21 && dayNum <= 23;
                          return (
                            <button
                              key={cellIso}
                              type="button"
                              onClick={() => handleSelectCalendarDay(dayNum)}
                              className={`py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-[#A91F35] text-white shadow-sm ring-2 ring-[#E6A916]'
                                  : isMainFest
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                                    : 'bg-white text-stone-800 border border-stone-200/80 hover:bg-rose-50 hover:border-[#A91F35]/40'
                              }`}
                            >
                              {dayNum}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Stage / Venue *</label>
                    <select
                      required
                      value={scheduleForm.stageId}
                      onChange={(e) => handleStageSelectChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                    >
                      <option value="">Select Configured Stage</option>
                      {activeStages.map(st => {
                        const stCtrl = activeControllers.find(c => c.id === st.assignedControllerId || c.stageId === st.id);
                        return (
                          <option key={st.id} value={st.id}>
                            {st.code || st.id} — {st.name}{stCtrl ? ` (Controller: ${stCtrl.name})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Assigned Stage Controller *</label>
                    <select
                      required
                      value={scheduleForm.controllerId}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, controllerId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                    >
                      <option value="">Select Active Stage Controller</option>
                      {activeControllers.map(c => {
                        const ctrlStage = activeStages.find(s => s.id === c.stageId || s.assignedControllerId === c.id);
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.loginUsername}){ctrlStage ? ` • ${ctrlStage.name}` : c.stageId ? ` • ${c.stageId}` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-[11px] text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(scheduleForm.reassignStageControllerToStage)}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, reassignStageControllerToStage: e.target.checked })
                    }
                  />
                  <span>Reassign selected controller&apos;s primary stage to this stage if different</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Serial / Order No.</label>
                    <input
                      type="number"
                      min="1"
                      value={scheduleForm.serialNumber}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, serialNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-stone-700 block mb-1">Special Instructions</label>
                    <input
                      type="text"
                      value={scheduleForm.specialInstructions}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, specialInstructions: e.target.value })}
                      placeholder="Writing materials, topic draw rules, reporting desk..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                    />
                  </div>
                </div>

                {liveScheduleConflicts.hasConflicts && (
                  <div
                    className={`p-3 rounded-2xl border space-y-2 text-[11px] ${
                      liveScheduleConflicts.hasErrors
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}
                  >
                    <div className="font-black flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        {liveScheduleConflicts.hasErrors
                          ? 'Invalid Schedule Timing'
                          : 'Automatic Conflict Detection Warning'}
                      </span>
                    </div>
                    <ul className="space-y-1 pl-5 list-disc">
                      {liveScheduleConflicts.conflicts.map((c, idx) => (
                        <li key={idx}>{c.message}</li>
                      ))}
                    </ul>
                    {!liveScheduleConflicts.hasErrors && liveScheduleConflicts.hasOverlapWarnings && (
                      <label className="flex items-center gap-2 pt-1 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(scheduleForm.overrideConflicts)}
                          onChange={(e) =>
                            setScheduleForm({ ...scheduleForm, overrideConflicts: e.target.checked })
                          }
                        />
                        <span>Acknowledge overlap warnings and proceed with saving this schedule</span>
                      </label>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setScheduleModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-stone-100 font-bold text-stone-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white font-black cursor-pointer"
                  >
                    {editingScheduleId ? 'Update Schedule' : 'Save Off Stage Schedule'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: REAL-TIME ATTENDANCE INSPECTION & AUDIT VIEWER */}
      {detailSheet && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 border border-stone-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-3">
              <div>
                <div className="text-[11px] font-mono font-black text-[#A91F35]">
                  {detailSheet.schedule.programmeCode} • {detailSheet.schedule.stageName} • Controller: {detailSheet.schedule.controllerName}
                </div>
                <h3 className="font-serif font-black text-lg text-stone-900">
                  {detailSheet.schedule.programmeName} — Real-Time Attendance Sheet
                </h3>
                <div className="text-xs text-stone-500">
                  {detailSheet.schedule.date} • Start: {detailSheet.schedule.startingTime} (Report: {detailSheet.schedule.reportingTime}) • Status:{' '}
                  <strong>{detailSheet.status}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailSheetId(null)}
                className="p-1.5 rounded-lg hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200">
                <div className="font-black text-[#A91F35]">🏆 NAJMOVA</div>
                <div className="mt-1">
                  Registered: <strong>{detailSheet.teamBreakdown.NAJMOVA.registered}</strong> • Present:{' '}
                  <strong className="text-emerald-700">{detailSheet.teamBreakdown.NAJMOVA.present}</strong> • Absent:{' '}
                  <strong className="text-rose-700">{detailSheet.teamBreakdown.NAJMOVA.absent}</strong>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200">
                <div className="font-black text-amber-800">🔥 HIKMORA</div>
                <div className="mt-1">
                  Registered: <strong>{detailSheet.teamBreakdown.HIKMORA.registered}</strong> • Present:{' '}
                  <strong className="text-emerald-700">{detailSheet.teamBreakdown.HIKMORA.present}</strong> • Absent:{' '}
                  <strong className="text-rose-700">{detailSheet.teamBreakdown.HIKMORA.absent}</strong>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200">
                <div className="font-black text-stone-800">OVERALL ({detailSheet.summary.completionPercentage}%)</div>
                <div className="mt-1">
                  Total: <strong>{detailSheet.summary.totalRegistered}</strong> • Present:{' '}
                  <strong className="text-emerald-700">{detailSheet.summary.totalPresent}</strong> • Absent:{' '}
                  <strong className="text-rose-700">{detailSheet.summary.totalAbsent}</strong>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-stone-200 rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 border-b border-stone-200 text-[10px] font-black uppercase text-stone-600">
                  <tr>
                    <th className="py-2.5 px-3 text-center">Sl.</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3 text-center">Chest No.</th>
                    <th className="py-2.5 px-3 text-center">Team</th>
                    <th className="py-2.5 px-3 text-center">Category</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3">Remarks</th>
                    <th className="py-2.5 px-3">Marked By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {detailSheet.participants.map((p) => (
                    <tr key={p.participantKey}>
                      <td className="py-2.5 px-3 text-center font-mono">{p.serialNo}</td>
                      <td className="py-2.5 px-3 font-bold text-stone-900">{p.studentName}</td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-[#A91F35]">{p.chestNo}</td>
                      <td className="py-2.5 px-3 text-center font-bold">{p.teamName}</td>
                      <td className="py-2.5 px-3 text-center text-stone-600">{p.ageCategory}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            p.attendanceStatus === 'Present'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.attendanceStatus === 'Absent'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {p.attendanceStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-stone-600">{p.remarks || '-'}</td>
                      <td className="py-2.5 px-3 text-[11px] text-stone-500">
                        {p.markedBy ? `${p.markedBy} (${new Date(p.markedAt).toLocaleTimeString()})` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {detailSheet.versionHistory.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-black uppercase text-[#A91F35]">
                  Preserved Attendance Version History ({detailSheet.versionHistory.length})
                </div>
                {detailSheet.versionHistory.map((v) => (
                  <div key={v.version} className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs">
                    <strong>Version #{v.version}</strong> ({v.previousStatus}) — Present: {v.summary?.totalPresent ?? 0}, Absent:{' '}
                    {v.summary?.totalAbsent ?? 0} • Returned by <strong>{v.archivedBy}</strong> ({new Date(v.archivedAt).toLocaleString()}) — Reason:{' '}
                    <em>{v.returnReason}</em>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => handleExportPdf({ mode: 'individual', targetScheduleId: detailSheet.scheduleId, download: false })}
                className="px-4 py-2 rounded-xl bg-[#FAF7F0] text-[#A91F35] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Preview / Print PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportPdf({ mode: 'individual', targetScheduleId: detailSheet.scheduleId, download: true })}
                className="px-4 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Download Official PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: VERIFY SUBMITTED ATTENDANCE */}
      {verifyModalSheet && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl space-y-4">
            <h3 className="font-serif font-black text-base text-stone-900">
              Verify Official Stage Attendance Report
            </h3>
            <p className="text-xs text-stone-600">
              Confirm official verification for <strong>{verifyModalSheet.schedule.programmeName}</strong> ({verifyModalSheet.summary.totalPresent} Present, {verifyModalSheet.summary.totalAbsent} Absent).
            </p>
            <form onSubmit={handleConfirmVerify} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-stone-700 block mb-1">Verification Remarks (Optional)</label>
                <input
                  type="text"
                  value={verifyRemarks}
                  onChange={(e) => setVerifyRemarks(e.target.value)}
                  placeholder="Verified against physical attendance sheet..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVerifyModalSheet(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 font-bold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black cursor-pointer"
                >
                  Confirm Verification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: RETURN / REOPEN ATTENDANCE FOR CORRECTION (MANDATORY REASON) */}
      {returnModalSheet && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl space-y-4">
            <h3 className="font-serif font-black text-base text-stone-900">
              Return Attendance Report for Correction
            </h3>
            <p className="text-xs text-stone-600">
              Reopening <strong>{returnModalSheet.schedule.programmeName}</strong> archives the current submitted snapshot in Version History and unlocks editing for the assigned Stage Controller.
            </p>
            <form onSubmit={handleConfirmReturn} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-rose-800 block mb-1">Mandatory Correction Reason *</label>
                <textarea
                  required
                  rows="3"
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Explain what needs correction..."
                  className="w-full p-3 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReturnModalSheet(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 font-bold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#A91F35] text-white font-black cursor-pointer"
                >
                  Return for Correction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PdfPreviewModal
        isOpen={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        pdfResult={pdfResult}
        title="Official DALENZIA FEST 2K26 — Off Stage Attendance Report PDF"
      />
    </div>
  );
}
