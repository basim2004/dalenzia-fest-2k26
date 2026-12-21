import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  MapPin,
  ChevronRight,
  Home,
  Download,
  Eye,
  X,
  Search,
  Radio,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import {
  subscribeToStagesAndOffStageRegistryConfig,
  subscribeToCompetitions
} from '../firebase/firebaseService';
import { generateProgrammeSchedulePdf } from '../services/dalenziaPdfReportService';
import PdfPreviewModal from '../components/PdfPreviewModal';
import DayScheduleMatrixPdfButton from '../components/DayScheduleMatrixPdfButton';

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 9999;
  const m = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return 9999;
  let hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  const mer = m[3].toUpperCase();
  if (mer === 'PM' && hh !== 12) hh += 12;
  if (mer === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
}

function splitTimeParts(timeStr) {
  if (!timeStr) return { clock: 'TBA', meridiem: '' };
  const m = String(timeStr).trim().match(/^(\d{1,2}:\d{2})\s*(AM|PM)?/i);
  if (!m) return { clock: String(timeStr).trim().slice(0, 8), meridiem: '' };
  return { clock: m[1], meridiem: (m[2] || '').toUpperCase() };
}

function computeDurationMinutes(startStr, endStr) {
  const s = parseTimeToMinutes(startStr);
  const e = parseTimeToMinutes(endStr);
  if (s >= 9999 || e >= 9999 || e <= s) return null;
  return e - s;
}

function resolveStageMeta(stageId, stageName, venue) {
  const combined = `${stageId || ''} ${stageName || ''} ${venue || ''}`.toLowerCase();
  if (combined.includes('stg-01') || combined.includes('giza') || combined.includes('stage 1') || combined.includes('stage 01')) {
    return {
      key: 'STG-01',
      label: 'STAGE 01 · GIZA',
      shortLabel: 'Stage 01 · Giza',
      dotColor: '#A91F35',
      pillBg: 'bg-[#A91F35]/12 text-[#A91F35]',
      pillSolid: 'bg-[#A91F35] text-white'
    };
  }
  if (combined.includes('stg-02') || combined.includes('saqqara') || combined.includes('stage 2') || combined.includes('stage 02')) {
    return {
      key: 'STG-02',
      label: 'STAGE 02 · SAQQARA',
      shortLabel: 'Stage 02 · Saqqara',
      dotColor: '#D99306',
      pillBg: 'bg-[#E6A916]/20 text-[#8A5A00]',
      pillSolid: 'bg-[#E6A916] text-[#4B0B16]'
    };
  }
  const cleanName = stageName || venue || stageId || 'FESTIVAL STAGE';
  return {
    key: String(stageId || cleanName).toUpperCase(),
    label: String(cleanName).toUpperCase(),
    shortLabel: cleanName,
    dotColor: '#7A1426',
    pillBg: 'bg-stone-100 text-stone-700',
    pillSolid: 'bg-stone-800 text-white'
  };
}

function resolveLiveStatus(schedule, linkedComp) {
  const raw = String(
    linkedComp?.stageStatus ||
    linkedComp?.operationalStatus ||
    schedule?.status ||
    ''
  ).trim().toLowerCase();

  if (raw === 'ongoing' || raw === 'on stage' || raw === 'live' || raw === 'in progress') {
    return 'ON STAGE';
  }
  if (raw === 'calling' || raw === 'reporting' || raw === 'ready') {
    return 'CALLING';
  }
  if (raw === 'completed' || raw === 'finished' || linkedComp?.competitionCompleted === true || linkedComp?.isPublished === true) {
    return 'FINISHED';
  }
  return 'SCHEDULED';
}

function collectStudentCompetitionSchedules(storeData, cloudMirror = null, cloudComps = null) {
  const comps = Array.isArray(cloudComps) && cloudComps.length > 0
    ? cloudComps
    : (Array.isArray(storeData?.programmeAssignments) ? storeData.programmeAssignments : []);

  const compByKey = new Map();
  comps.forEach((c) => {
    if (!c) return;
    if (c.competitionId) compByKey.set(String(c.competitionId).toUpperCase(), c);
    if (c.id) compByKey.set(String(c.id).toUpperCase(), c);
    if (c.competitionCode) compByKey.set(String(c.competitionCode).toUpperCase(), c);
    if (c.code) compByKey.set(String(c.code).toUpperCase(), c);
  });

  const offList = [
    ...(Array.isArray(storeData?.offStageSchedules) ? storeData.offStageSchedules : []),
    ...(Array.isArray(cloudMirror?.offStageSchedules) ? cloudMirror.offStageSchedules : [])
  ];
  const onList = [
    ...(Array.isArray(storeData?.onStageSchedules) ? storeData.onStageSchedules : []),
    ...(Array.isArray(cloudMirror?.onStageSchedules) ? cloudMirror.onStageSchedules : [])
  ];

  const byKey = new Map();

  const ingest = (raw, defaultType) => {
    if (!raw || String(raw.status || '').toLowerCase() === 'cancelled') return;
    const progId = raw.programmeId || raw.competitionId || raw.assignmentId || '';
    const progCode = raw.programmeCode || raw.code || '';
    const dedupeKey = String(progId || progCode || raw.id || '').trim().toUpperCase();
    if (!dedupeKey) return;

    const linkedComp =
      (progId ? compByKey.get(String(progId).toUpperCase()) : null) ||
      (progCode ? compByKey.get(String(progCode).toUpperCase()) : null) ||
      null;

    const rawCls = String(raw.programmeType || raw.stageType || raw.classification || linkedComp?.classification || defaultType).toLowerCase();
    const programmeType =
      rawCls.includes('on stage') || rawCls === 'onstage' || rawCls === 'on-stage'
        ? 'On Stage'
        : rawCls.includes('off stage') || rawCls === 'offstage' || rawCls === 'off-stage'
        ? 'Off Stage'
        : (String(progCode).toUpperCase().includes('-STG-') ? 'On Stage' : defaultType);

    const startTime = raw.startingTime || raw.startTime || raw.time || linkedComp?.startingTime || linkedComp?.startTime || '';
    const endTime = raw.endingTime || raw.endTime || linkedComp?.endingTime || linkedComp?.endTime || '';
    const reportingTime = raw.reportingTime || linkedComp?.reportingTime || startTime || '';
    const date = raw.date || linkedComp?.date || '';
    if (!date && !startTime) return;

    const stageMeta = resolveStageMeta(
      raw.stageId || linkedComp?.stageId,
      raw.stageName || raw.stage || linkedComp?.stage,
      raw.venue || linkedComp?.venue
    );

    const status = resolveLiveStatus(raw, linkedComp);
    const durationMin = computeDurationMinutes(startTime, endTime);
    const timeRange = startTime && endTime ? `${startTime} – ${endTime}` : (startTime || reportingTime || 'Scheduled');

    const record = {
      id: raw.id || `SCH-${dedupeKey}`,
      programmeId: progId || dedupeKey,
      programmeCode: progCode || linkedComp?.competitionCode || linkedComp?.code || '',
      programmeName: raw.programmeName || linkedComp?.competitionTitle || linkedComp?.title || 'Scheduled Programme',
      category: raw.ageCategory || linkedComp?.ageCategory || linkedComp?.category || raw.competitionCategory || 'Students',
      participationType: raw.participationType || linkedComp?.type || linkedComp?.participationType || 'Individual',
      programmeType,
      date,
      reportingTime,
      startTime,
      endTime,
      timeRange,
      durationMin,
      sortDate: Date.parse(date) || 0,
      sortMin: parseTimeToMinutes(startTime || reportingTime),
      stageMeta,
      venue: raw.venue || raw.stageName || stageMeta.shortLabel,
      status
    };

    const existing = byKey.get(dedupeKey);
    if (!existing) {
      byKey.set(dedupeKey, record);
    } else {
      // Prefer record with more complete timing/status info
      const existingScore = (existing.startTime ? 2 : 0) + (existing.endTime ? 1 : 0);
      const nextScore = (record.startTime ? 2 : 0) + (record.endTime ? 1 : 0);
      if (nextScore >= existingScore) byKey.set(dedupeKey, record);
    }
  };

  offList.forEach((s) => ingest(s, 'Off Stage'));
  onList.forEach((s) => ingest(s, 'On Stage'));

  // Also include any scheduled competition directly on programmeAssignments (with date + stage)
  comps.forEach((c) => {
    if (!c || c.scoringSessionCancelled === true || String(c.status || '').toLowerCase() === 'cancelled') return;
    if (!c.date || !(c.stageId || c.stage || c.venue)) return;
    const codeUpper = String(c.competitionCode || c.code || '').toUpperCase();
    const defType = codeUpper.includes('-OFF-') ? 'Off Stage' : 'On Stage';
    ingest(
      {
        id: `COMP-${c.competitionId || c.id}`,
        programmeId: c.competitionId || c.id,
        programmeCode: c.competitionCode || c.code,
        programmeName: c.competitionTitle || c.title,
        ageCategory: c.ageCategory || c.category,
        participationType: c.type || c.participationType,
        classification: c.classification,
        stageId: c.stageId,
        stageName: c.stage || c.venue,
        venue: c.venue || c.stage,
        date: c.date,
        reportingTime: c.reportingTime,
        startingTime: c.startingTime || c.startTime || c.time,
        endingTime: c.endingTime || c.endTime,
        status: c.stageStatus || c.operationalStatus || 'Scheduled'
      },
      defType
    );
  });

  return Array.from(byKey.values()).sort((a, b) => {
    if (a.sortDate !== b.sortDate) return a.sortDate - b.sortDate;
    if (a.sortMin !== b.sortMin) return a.sortMin - b.sortMin;
    return String(a.programmeCode).localeCompare(String(b.programmeCode));
  });
}

export default function SchedulePage({ onNavigateHome }) {
  const [storeSnapshot, setStoreSnapshot] = useState(() => festivalStore.loadData());
  const [cloudMirror, setCloudMirror] = useState(null);
  const [cloudComps, setCloudComps] = useState(null);

  const [selectedStage, setSelectedStage] = useState('all'); // 'all' | 'STG-01' | 'STG-02'
  const [selectedType, setSelectedType] = useState('all'); // 'all' | 'On Stage' | 'Off Stage'
  const [selectedDate, setSelectedDate] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);

  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfPreviewResult, setPdfPreviewResult] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const syncStore = () => setStoreSnapshot({ ...festivalStore.loadData() });
    syncStore();
    const unsubStore = festivalStore.subscribe(syncStore);

    let unsubMirror = () => {};
    let unsubComps = () => {};
    try {
      unsubMirror = subscribeToStagesAndOffStageRegistryConfig((mirror) => {
        if (mirror) setCloudMirror(mirror);
      });
    } catch {}
    try {
      unsubComps = subscribeToCompetitions((fbComps) => {
        if (Array.isArray(fbComps) && fbComps.length > 0) setCloudComps(fbComps);
      });
    } catch {}

    return () => {
      if (typeof unsubStore === 'function') unsubStore();
      if (typeof unsubMirror === 'function') unsubMirror();
      if (typeof unsubComps === 'function') unsubComps();
    };
  }, []);

  const allSchedules = useMemo(
    () => collectStudentCompetitionSchedules(storeSnapshot, cloudMirror, cloudComps),
    [storeSnapshot, cloudMirror, cloudComps]
  );

  const availableStages = useMemo(() => {
    const map = new Map();
    allSchedules.forEach((s) => {
      if (!map.has(s.stageMeta.key)) {
        map.set(s.stageMeta.key, { ...s.stageMeta, count: 0 });
      }
      map.get(s.stageMeta.key).count += 1;
    });
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [allSchedules]);

  const availableDates = useMemo(() => {
    const counts = new Map();
    allSchedules.forEach((s) => {
      if (selectedStage !== 'all' && s.stageMeta.key !== selectedStage) return;
      if (selectedType !== 'all' && s.programmeType !== selectedType) return;
      if (s.date) counts.set(s.date, (counts.get(s.date) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => (Date.parse(a[0]) || 0) - (Date.parse(b[0]) || 0))
      .map(([date, count]) => ({ date, count }));
  }, [allSchedules, selectedStage, selectedType]);

  const liveHighlightCards = useMemo(() => {
    const live = allSchedules.filter((s) => s.status === 'ON STAGE' || s.status === 'CALLING');
    if (live.length > 0) return live.slice(0, 6);
    const upcoming = allSchedules.filter((s) => s.status === 'SCHEDULED');
    return upcoming.slice(0, 4);
  }, [allSchedules]);

  const filteredSchedules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSchedules.filter((s) => {
      if (selectedStage !== 'all' && s.stageMeta.key !== selectedStage) return false;
      if (selectedType !== 'all' && s.programmeType !== selectedType) return false;
      if (selectedDate !== 'all' && s.date !== selectedDate) return false;
      if (q) {
        const hay = `${s.programmeName} ${s.programmeCode} ${s.category} ${s.participationType} ${s.programmeType} ${s.stageMeta.label} ${s.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allSchedules, selectedStage, selectedType, selectedDate, searchQuery]);

  // Group filtered schedules cleanly by date for timeline rendering
  const groupedByDate = useMemo(() => {
    const groups = [];
    const byDate = new Map();
    filteredSchedules.forEach((item) => {
      const dKey = item.date || 'Scheduled';
      if (!byDate.has(dKey)) {
        const g = { date: dKey, items: [] };
        byDate.set(dKey, g);
        groups.push(g);
      }
      byDate.get(dKey).items.push(item);
    });
    return groups;
  }, [filteredSchedules]);

  const handleRefreshCloud = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await festivalStore.refreshOperationalCloudData({ role: 'PUBLIC' });
      setStoreSnapshot({ ...festivalStore.loadData() });
    } catch {}
    setTimeout(() => setSyncing(false), 500);
  };

  const handleExportPdf = async ({ preview = false } = {}) => {
    setIsGeneratingPdf(true);
    try {
      const pdfItems = filteredSchedules.map((s) => ({
        id: s.id,
        programmeTitle: `${s.programmeName} (${s.programmeCode || s.programmeType})`,
        category: `${s.category} • ${s.participationType} • ${s.programmeType}`,
        date: s.date,
        startTime: s.timeRange,
        venue: s.stageMeta.shortLabel,
        status: s.status
      }));
      const res = await generateProgrammeSchedulePdf({
        scheduleItems: pdfItems,
        generatedBy: 'DALENZIA 2K26 PUBLIC PORTAL',
        download: !preview,
        filename: 'DALENZIA_2K26_Students_Programme_Schedule.pdf'
      });
      if (preview) {
        setPdfPreviewResult(res);
        setPdfPreviewOpen(true);
      }
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1c1917] font-sans pb-20">
      {/* Compact Branded Top Header */}
      <section className="bg-gradient-to-r from-[#7A1426] via-[#A91F35] to-[#6D1121] text-white pt-6 pb-8 px-4 sm:px-6 lg:px-8 border-b-4 border-[#E6A916]">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white/75">
              <button
                type="button"
                onClick={onNavigateHome}
                className="inline-flex items-center gap-1 hover:text-[#E6A916] transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
              <ChevronRight className="w-3 h-3 opacity-60" />
              <span className="text-[#E6A916]">Students Programme Schedule</span>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRefreshCloud}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#E6A916] ${syncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Live Sync</span>
              </button>
              <button
                type="button"
                disabled={isGeneratingPdf || filteredSchedules.length === 0}
                onClick={() => handleExportPdf({ preview: true })}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                disabled={isGeneratingPdf || filteredSchedules.length === 0}
                onClick={() => handleExportPdf({ preview: false })}
                className="px-3.5 py-1.5 rounded-xl bg-[#E6A916] hover:bg-[#f0b624] text-[#4B0B16] text-[11px] font-black inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Schedule PDF</span>
              </button>
              <DayScheduleMatrixPdfButton
                label="Day Matrix PDF"
                className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-[#E6A916]/40 text-[10px] font-black uppercase tracking-[0.2em] text-[#E6A916]">
              <Sparkles className="w-3 h-3" />
              <span>DALENZIA FEST 2K26 · LIVE STAGE TIMELINE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-serif font-black tracking-tight">
              Students Programme Schedule
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
              Real-time competition timeline across Stage 01 (Giza) &amp; Stage 02 (Saqqara) — synced directly from Firebase Stage Management.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 -mt-5 space-y-5">
        {/* Top Floating Dark Live / Next Stage Strip (Creative Card Style) */}
        {liveHighlightCards.length > 0 && (
          <div className="rounded-3xl bg-gradient-to-br from-[#23151B] via-[#2F141D] to-[#1A1015] text-white p-4 sm:p-5 shadow-xl border border-[#E6A916]/30">
            <div className="flex items-center justify-between mb-3">
              <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-[#E6A916]">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>
                  {liveHighlightCards.some((c) => c.status === 'ON STAGE' || c.status === 'CALLING')
                    ? 'Live & Active On Stage'
                    : 'Next Up On Stage'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-white/60">
                {allSchedules.length} Scheduled Programmes
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {liveHighlightCards.map((item) => {
                const isLive = item.status === 'ON STAGE';
                const isCalling = item.status === 'CALLING';
                return (
                  <button
                    key={`live-${item.id}`}
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="min-w-[240px] sm:min-w-[270px] text-left rounded-2xl bg-white/8 hover:bg-white/12 border border-white/12 p-3.5 transition-all shrink-0 cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 text-[#E6A916]">
                        {item.stageMeta.shortLabel}
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider ${
                          isLive ? 'text-emerald-300' : isCalling ? 'text-[#E6A916]' : 'text-white/70'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-white truncate">{item.programmeName}</div>
                    <div className="flex items-center justify-between text-[11px] text-white/75">
                      <span>{item.timeRange}</span>
                      <span className="text-[#E6A916] font-semibold">{item.category}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isLive
                            ? 'w-3/4 bg-gradient-to-r from-[#E6A916] to-emerald-400'
                            : isCalling
                            ? 'w-1/2 bg-[#E6A916]'
                            : 'w-1/4 bg-white/40'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Stage Pills (matching reference rounded white dot pills) + Type + Date + Search */}
        <div className="space-y-3">
          {/* Stage Selector Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setSelectedStage('all');
                setSelectedDate('all');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shadow-2xs border ${
                selectedStage === 'all'
                  ? 'bg-[#A91F35] text-white border-[#A91F35]'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-[#A91F35]/40'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${selectedStage === 'all' ? 'bg-[#E6A916]' : 'bg-[#A91F35]'}`} />
              <span>All Stages ({allSchedules.length})</span>
            </button>

            {availableStages.map((st) => {
              const active = selectedStage === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => {
                    setSelectedStage(st.key);
                    setSelectedDate('all');
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shadow-2xs border ${
                    active
                      ? 'bg-[#1c1917] text-white border-[#1c1917]'
                      : 'bg-white text-stone-800 border-stone-200 hover:border-[#A91F35]/40'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.dotColor }} />
                  <span>{st.shortLabel} ({st.count})</span>
                </button>
              );
            })}
          </div>

          {/* Secondary Row: On Stage / Off Stage + Date Filter + Search */}
          <div className="rounded-2xl bg-white border border-stone-200/90 p-3 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {['all', 'On Stage', 'Off Stage'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setSelectedType(t);
                    setSelectedDate('all');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer ${
                    selectedType === t
                      ? t === 'On Stage'
                        ? 'bg-[#E6A916] text-[#4B0B16]'
                        : 'bg-[#A91F35] text-white'
                      : 'bg-[#FAF7F0] text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {t === 'all' ? 'All Items' : t}
                </button>
              ))}

              <div className="h-4 w-px bg-stone-200 mx-1 hidden sm:block" />

              <button
                type="button"
                onClick={() => setSelectedDate('all')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                  selectedDate === 'all'
                    ? 'bg-stone-900 text-white'
                    : 'bg-[#FAF7F0] text-stone-700 hover:bg-stone-100'
                }`}
              >
                All Dates
              </button>
              {availableDates.map(({ date, count }) => (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedDate === date
                      ? 'bg-stone-900 text-white'
                      : 'bg-[#FAF7F0] text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {date} ({count})
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search programme or code..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#FAF7F0] border border-stone-200 text-xs font-medium text-stone-800 focus:outline-none focus:border-[#A91F35]"
              />
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* CREATIVE VERTICAL TIMELINE (REFERENCE INSPIRED, DALENZIA THEME)   */}
        {/* ================================================================= */}
        {groupedByDate.length === 0 ? (
          <div className="rounded-3xl bg-white border border-dashed border-[#A91F35]/25 p-12 text-center space-y-2 shadow-2xs">
            <Calendar className="w-9 h-9 text-[#A91F35]/40 mx-auto" />
            <h3 className="font-serif font-bold text-base text-stone-800">
              No Scheduled Student Programmes Found
            </h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Only scheduled student &amp; general competition programmes appear here. Try clearing your filters or check back as stages are scheduled.
            </p>
            {(selectedStage !== 'all' || selectedType !== 'all' || selectedDate !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedStage('all');
                  setSelectedType('all');
                  setSelectedDate('all');
                  setSearchQuery('');
                }}
                className="mt-2 px-4 py-1.5 rounded-full bg-[#A91F35] text-white text-xs font-bold hover:bg-[#8c182a] cursor-pointer"
              >
                Show All Scheduled Programmes
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8 pt-1">
            {groupedByDate.map((group) => (
              <div key={group.date} className="space-y-4">
                {/* Date Section Divider */}
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#A91F35] text-white text-xs font-black tracking-wide shadow-xs">
                    <Calendar className="w-3.5 h-3.5 text-[#E6A916]" />
                    <span>{group.date}</span>
                  </span>
                  <span className="text-[11px] font-bold text-stone-500">
                    {group.items.length} Programme{group.items.length === 1 ? '' : 's'}
                  </span>
                  <div className="flex-1 h-px bg-[#A91F35]/15" />
                </div>

                {/* Vertical Timeline Rows */}
                <div className="relative space-y-4">
                  {group.items.map((item, idx) => {
                    const { clock, meridiem } = splitTimeParts(item.startTime || item.reportingTime);
                    const isOnStageLive = item.status === 'ON STAGE';
                    const isCalling = item.status === 'CALLING';
                    const isFinished = item.status === 'FINISHED';
                    const isLast = idx === group.items.length - 1;

                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.25) }}
                        className="flex items-stretch gap-3 sm:gap-5"
                      >
                        {/* Left Time + Dotted Rail Column */}
                        <div className="w-16 sm:w-20 shrink-0 flex flex-col items-end pt-3 text-right select-none">
                          <div className="text-sm sm:text-base font-black text-stone-900 leading-none font-mono">
                            {clock}
                          </div>
                          {meridiem && (
                            <div className="text-[10px] font-extrabold text-stone-500 mt-0.5 tracking-wider">
                              {meridiem}
                            </div>
                          )}
                        </div>

                        {/* Center Timeline Dot + Dotted Connector */}
                        <div className="relative flex flex-col items-center shrink-0 pt-3">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center bg-white shadow-xs border-2 z-10 ${
                              isOnStageLive ? 'ring-4 ring-[#A91F35]/20' : isCalling ? 'ring-4 ring-[#E6A916]/30' : ''
                            }`}
                            style={{ borderColor: item.stageMeta.dotColor }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: item.stageMeta.dotColor }}
                            />
                          </span>
                          {!isLast && (
                            <div className="w-px flex-1 border-l-2 border-dashed border-stone-300/90 mt-1.5 -mb-5" />
                          )}
                        </div>

                        {/* Right Programme Card */}
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className={`flex-1 text-left rounded-3xl p-4 sm:p-5 transition-all cursor-pointer ${
                            isOnStageLive
                              ? 'bg-gradient-to-r from-[#A91F35] via-[#B8253C] to-[#D98A16] text-white shadow-lg border border-[#E6A916]/60'
                              : isCalling
                              ? 'bg-white text-stone-900 border-2 border-[#E6A916] shadow-md'
                              : isFinished
                              ? 'bg-white/85 text-stone-700 border border-stone-200/90 shadow-2xs hover:bg-white'
                              : 'bg-white text-stone-900 border border-stone-200/90 shadow-xs hover:border-[#A91F35]/35 hover:shadow-md'
                          }`}
                        >
                          {/* Top Row: Stage Pill + Status Badge */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span
                              className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                                isOnStageLive
                                  ? 'bg-white/20 text-white'
                                  : isCalling
                                  ? item.stageMeta.pillSolid
                                  : item.stageMeta.pillBg
                              }`}
                            >
                              {item.stageMeta.label}
                            </span>

                            <span
                              className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                                isOnStageLive
                                  ? 'bg-white text-[#A91F35]'
                                  : isCalling
                                  ? 'bg-[#E6A916]/25 text-[#7A4F00]'
                                  : isFinished
                                  ? 'bg-stone-100 text-stone-500'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>

                          {/* Programme Name */}
                          <h3
                            className={`text-base sm:text-lg font-serif font-black leading-snug ${
                              isOnStageLive ? 'text-white' : isFinished ? 'text-stone-700' : 'text-stone-900'
                            }`}
                          >
                            {item.programmeName}
                          </h3>

                          {/* Time Range */}
                          <div
                            className={`text-xs font-bold mt-1 flex items-center gap-1.5 ${
                              isOnStageLive ? 'text-white/90' : 'text-[#A91F35]/85'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            <span>{item.timeRange}</span>
                            {item.programmeCode && (
                              <span className={`font-mono text-[10px] ml-1 ${isOnStageLive ? 'text-white/75' : 'text-stone-400'}`}>
                                • {item.programmeCode}
                              </span>
                            )}
                          </div>

                          {/* Bottom Metadata Pills (Category · Individual/Group · Type · Duration) */}
                          <div className="flex flex-wrap items-center gap-1.5 mt-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isOnStageLive ? 'bg-white/20 text-white' : 'bg-[#FAF7F0] text-stone-700 border border-stone-200/80'
                              }`}
                            >
                              {item.category}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isOnStageLive ? 'bg-white/20 text-white' : 'bg-[#FAF7F0] text-stone-700 border border-stone-200/80'
                              }`}
                            >
                              {item.participationType}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isOnStageLive
                                  ? 'bg-[#E6A916] text-[#4B0B16]'
                                  : item.programmeType === 'On Stage'
                                  ? 'bg-[#E6A916]/15 text-[#7A4F00] border border-[#E6A916]/35'
                                  : 'bg-stone-100 text-stone-600 border border-stone-200'
                              }`}
                            >
                              {item.programmeType}
                            </span>
                            {item.durationMin && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  isOnStageLive ? 'bg-white/20 text-white' : 'bg-[#FAF7F0] text-stone-600 border border-stone-200/80'
                                }`}
                              >
                                {item.durationMin} min
                              </span>
                            )}
                          </div>

                          {/* Live Progress Bar for Active On-Stage Cards */}
                          {isOnStageLive && (
                            <div className="w-full h-1.5 rounded-full bg-white/25 mt-3.5 overflow-hidden">
                              <div className="h-full w-4/5 rounded-full bg-white" />
                            </div>
                          )}
                        </button>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Programme Detail Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-[#A91F35]/20"
            >
              <div className="bg-gradient-to-r from-[#A91F35] to-[#7A1426] text-white p-5 flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#E6A916]">
                    {selectedItem.stageMeta.label} • {selectedItem.programmeType}
                  </span>
                  <h3 className="text-xl font-serif font-black mt-1 leading-tight">
                    {selectedItem.programmeName}
                  </h3>
                  {selectedItem.programmeCode && (
                    <div className="text-xs font-mono text-white/80 mt-0.5">{selectedItem.programmeCode}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3 text-xs text-stone-700">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200">
                    <div className="text-[10px] font-bold uppercase text-stone-400">Scheduled Date</div>
                    <div className="font-bold text-stone-900 mt-0.5 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#A91F35]" />
                      <span>{selectedItem.date || 'TBA'}</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200">
                    <div className="text-[10px] font-bold uppercase text-stone-400">Status</div>
                    <div className="font-black text-[#A91F35] mt-0.5">{selectedItem.status}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200">
                    <div className="text-[10px] font-bold uppercase text-stone-400">Reporting Time</div>
                    <div className="font-bold text-stone-900 mt-0.5">{selectedItem.reportingTime || '—'}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200">
                    <div className="text-[10px] font-bold uppercase text-stone-400">Competition Time</div>
                    <div className="font-bold text-stone-900 mt-0.5">{selectedItem.timeRange}</div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-stone-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-stone-800">
                    <MapPin className="w-4 h-4 text-[#A91F35]" />
                    <span>{selectedItem.stageMeta.shortLabel}</span>
                  </div>
                  <span className="text-[11px] font-bold text-stone-600">
                    {selectedItem.category} · {selectedItem.participationType}
                  </span>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedItem(null)}
                    className="px-4 py-2 rounded-xl bg-[#A91F35] text-white font-bold text-xs hover:bg-[#8c182a] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Genuine Vector PDF Preview Modal */}
      <PdfPreviewModal
        isOpen={pdfPreviewOpen}
        onClose={() => setPdfPreviewOpen(false)}
        pdfResult={pdfPreviewResult}
        title="DALENZIA 2K26 — Students Programme Schedule"
      />
    </div>
  );
}
