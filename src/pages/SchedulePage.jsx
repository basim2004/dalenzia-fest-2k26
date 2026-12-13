import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  MapPin,
  ChevronRight,
  Home,
  Download,
  FileText,
  Eye,
  X,
  Search,
  LayoutGrid,
  List as ListIcon,
  Award,
  Music,
  Users,
  Trophy,
  Sparkles,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import { generateProgrammeSchedulePdf } from '../services/dalenziaPdfReportService';
import PdfPreviewModal from '../components/PdfPreviewModal';

const FESTIVAL_DAYS = [
  {
    id: 'day1',
    shortLabel: 'DAY 01',
    dayNum: '21',
    dateShort: 'Dec 21, 2026',
    fullLabel: 'DAY 01 – DECEMBER 21, 2026',
    weekday: 'Monday',
    highlight: 'Grand Inauguration'
  },
  {
    id: 'day2',
    shortLabel: 'DAY 02',
    dayNum: '22',
    dateShort: 'Dec 22, 2026',
    fullLabel: 'DAY 02 – DECEMBER 22, 2026',
    weekday: 'Tuesday',
    highlight: 'Cultural Programmes, Alumni & Burda Majlis'
  },
  {
    id: 'day3',
    shortLabel: 'DAY 03',
    dayNum: '23',
    dateShort: 'Dec 23, 2026',
    fullLabel: 'DAY 03 – DECEMBER 23, 2026',
    weekday: 'Wednesday',
    highlight: "Cultural, Parents' Meeting & Closing Ceremony"
  }
];

const CATEGORY_STYLES = {
  ceremony: {
    label: 'Ceremony',
    cardBg: 'bg-rose-50/90 hover:bg-rose-50 border-[#A91F35]/25',
    accentBar: 'bg-[#A91F35]',
    pill: 'bg-[#A91F35] text-white',
    timeText: 'text-[#A91F35]',
    barColor: 'bg-[#A91F35]',
    icon: Award
  },
  cultural: {
    label: 'Cultural',
    cardBg: 'bg-amber-50/90 hover:bg-amber-50 border-[#E6A916]/45',
    accentBar: 'bg-[#E6A916]',
    pill: 'bg-[#E6A916] text-[#1c1917]',
    timeText: 'text-[#9a6b05]',
    barColor: 'bg-[#E6A916]',
    icon: Music
  },
  sessions: {
    label: 'Sessions',
    cardBg: 'bg-[#F7F3E9] hover:bg-[#f2ecdc] border-stone-300',
    accentBar: 'bg-[#7A1324]',
    pill: 'bg-[#7A1324] text-white',
    timeText: 'text-[#7A1324]',
    barColor: 'bg-[#7A1324]',
    icon: Users
  },
  competition: {
    label: 'Competition',
    cardBg: 'bg-emerald-50/80 hover:bg-emerald-50 border-emerald-300/70',
    accentBar: 'bg-emerald-700',
    pill: 'bg-emerald-700 text-white',
    timeText: 'text-emerald-800',
    barColor: 'bg-emerald-700',
    icon: Trophy
  }
};

function resolveCategoryBucket(item) {
  if (item.entrySource === 'competition') return 'competition';
  const raw = `${item.category || ''} ${item.categoryCode || ''} ${item.title || ''} ${item.programmeTitle || ''}`.toLowerCase();
  if (
    raw.includes('ceremony') ||
    raw.includes('inaug') ||
    raw.includes('closing') ||
    raw.includes('valedictory') ||
    raw.includes('award')
  ) {
    return 'ceremony';
  }
  if (
    raw.includes('session') ||
    raw.includes('alumni') ||
    raw.includes('parent') ||
    raw.includes('meeting') ||
    raw.includes('conclave') ||
    raw.includes('seminar') ||
    raw.includes('symposium') ||
    raw.includes('academic')
  ) {
    return 'sessions';
  }
  return 'cultural';
}

function resolveDayId(item) {
  const rawDate = String(item.date || '').toLowerCase().trim();
  const rawDay = String(item.day || '').toLowerCase().trim();
  const combined = `${rawDate} ${rawDay}`;
  if (/\b21\b/.test(combined) || rawDate.includes('12-21') || /\bday\s*0?1\b/.test(combined)) return 'day1';
  if (/\b22\b/.test(combined) || rawDate.includes('12-22') || /\bday\s*0?2\b/.test(combined)) return 'day2';
  if (/\b23\b/.test(combined) || rawDate.includes('12-23') || /\bday\s*0?3\b/.test(combined)) return 'day3';
  if (combined.includes('21') || combined.includes('01')) return 'day1';
  if (combined.includes('22') || combined.includes('02')) return 'day2';
  if (combined.includes('23') || combined.includes('03')) return 'day3';
  return 'day1';
}

function parseMinutes(timeStr) {
  const m = String(timeStr || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return 540;
  let hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  const mer = m[3].toUpperCase();
  if (mer === 'PM' && hh !== 12) hh += 12;
  if (mer === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
}

export default function SchedulePage({ onNavigateHome, onNavigateEvents, onNavigateGuests }) {
  const [scheduleItems, setScheduleItems] = useState(() => festivalStore.getPublicProgrammeSchedule());
  const [activeDay, setActiveDay] = useState('all'); // 'all' | 'day1' | 'day2' | 'day3'
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProgramme, setSelectedProgramme] = useState(null);

  // Genuine PDF Preview & Generation state
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfPreviewResult, setPdfPreviewResult] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const syncSchedule = () => {
      setScheduleItems([...festivalStore.getPublicProgrammeSchedule()]);
    };
    syncSchedule();
    const unsub = festivalStore.subscribe(syncSchedule);
    return () => unsub();
  }, []);

  // Keep selected item synced with live updates
  useEffect(() => {
    if (!selectedProgramme) return;
    const fresh = scheduleItems.find(s => s.id === selectedProgramme.id);
    if (fresh) {
      setSelectedProgramme(fresh);
    }
  }, [scheduleItems]);

  const enrichedItems = useMemo(() => {
    const safeList = Array.isArray(scheduleItems) ? scheduleItems : [];
    return safeList.map(item => {
      const bucket = resolveCategoryBucket(item);
      const dayId = resolveDayId(item);
      const startLabel = item.startTime || item.time || '';
      const timeDisplay = item.endTime ? `${startLabel} – ${item.endTime}` : startLabel;
      const sortMin = parseMinutes(startLabel);
      return {
        ...item,
        bucket,
        dayId,
        startLabel,
        timeDisplay,
        sortMin,
        style: CATEGORY_STYLES[bucket] || CATEGORY_STYLES.cultural
      };
    });
  }, [scheduleItems]);

  const hasScheduledCompetitions = useMemo(
    () => enrichedItems.some(i => i.bucket === 'competition'),
    [enrichedItems]
  );

  const categoryAndSearchItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedItems.filter(item => {
      if (selectedCategory !== 'all' && item.bucket !== selectedCategory) return false;
      if (q) {
        const hitTitle = (item.programmeTitle || item.title || '').toLowerCase().includes(q);
        const hitCat = (item.category || '').toLowerCase().includes(q);
        const hitVenue = (item.venue || item.stage || '').toLowerCase().includes(q);
        const hitMal = (item.malayalamTitle || '').toLowerCase().includes(q);
        const hitDesc = (item.desc || item.description || '').toLowerCase().includes(q);
        return hitTitle || hitCat || hitVenue || hitMal || hitDesc;
      }
      return true;
    });
  }, [enrichedItems, selectedCategory, searchQuery]);

  const filteredItems = useMemo(() => {
    if (activeDay === 'all') return categoryAndSearchItems;
    return categoryAndSearchItems.filter(item => item.dayId === activeDay);
  }, [categoryAndSearchItems, activeDay]);

  // Distinct sorted time rows for Calendar Matrix
  const timeSlots = useMemo(() => {
    const map = new Map();
    filteredItems.forEach(item => {
      if (!map.has(item.startLabel)) {
        map.set(item.startLabel, { label: item.startLabel, min: item.sortMin });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.min - b.min);
  }, [filteredItems]);

  const categoryBreakdown = useMemo(() => {
    const total = enrichedItems.length || 1;
    const keys = ['ceremony', 'cultural', 'sessions', ...(hasScheduledCompetitions ? ['competition'] : [])];
    return keys.map(k => {
      const count = enrichedItems.filter(i => i.bucket === k).length;
      return {
        key: k,
        label: CATEGORY_STYLES[k].label,
        barColor: CATEGORY_STYLES[k].barColor,
        count,
        pct: Math.round((count / total) * 100)
      };
    });
  }, [enrichedItems, hasScheduledCompetitions]);

  const visibleDays = useMemo(() => {
    return activeDay === 'all' ? FESTIVAL_DAYS : FESTIVAL_DAYS.filter(d => d.id === activeDay);
  }, [activeDay]);

  const handleOpenPdfPreview = async () => {
    setIsGeneratingPdf(true);
    try {
      const res = await generateProgrammeSchedulePdf({
        scheduleItems: festivalStore.getPublicProgrammeSchedule(),
        dayFilter: activeDay,
        categoryFilter: 'all',
        generatedBy: 'OFFICIAL NOTICE BOARD',
        download: false,
        filename: 'DALENZIA_2K26_Programme_Schedule.pdf'
      });
      setPdfPreviewResult(res);
      setPdfPreviewOpen(true);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDownloadPdfDirect = async () => {
    setIsGeneratingPdf(true);
    try {
      await generateProgrammeSchedulePdf({
        scheduleItems: festivalStore.getPublicProgrammeSchedule(),
        dayFilter: activeDay,
        categoryFilter: 'all',
        generatedBy: 'OFFICIAL NOTICE BOARD',
        download: true,
        filename: 'DALENZIA_2K26_Programme_Schedule.pdf'
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Helper: render single Festie-style colour-coded programme card
  const renderProgrammeCard = (item, compact = false) => {
    const Icon = item.style.icon;
    const isSelected = selectedProgramme?.id === item.id;
    const venueLabel = item.venue || item.stage;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setSelectedProgramme(item)}
        className={`w-full text-left rounded-2xl border transition-all relative overflow-hidden cursor-pointer group ${
          item.style.cardBg
        } ${
          isSelected
            ? 'ring-2 ring-[#A91F35] shadow-md'
            : 'hover:shadow-md'
        } ${compact ? 'p-3' : 'p-4'}`}
      >
        {/* Left colour accent rail */}
        <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${item.style.accentBar}`} />

        <div className="pl-2 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1 text-[11px] font-mono font-black ${item.style.timeText}`}>
              <Clock className="w-3 h-3 shrink-0" />
              <span>{item.timeDisplay || 'TBA'}</span>
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.style.pill}`}>
              {item.category || item.style.label}
            </span>
          </div>

          <div>
            <h4 className="font-serif font-bold text-stone-900 text-sm sm:text-base leading-snug group-hover:text-[#A91F35] transition-colors">
              {item.programmeTitle || item.title}
            </h4>
            {item.malayalamTitle && (
              <div className="text-[11px] text-stone-600 font-medium mt-0.5">
                {item.malayalamTitle}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-stone-600">
            <div className="flex items-center gap-1.5 min-w-0">
              {venueLabel ? (
                <>
                  <MapPin className="w-3.5 h-3.5 text-[#A91F35] shrink-0" />
                  <span className="truncate font-semibold">{venueLabel}</span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1 text-stone-500">
                  <Icon className="w-3 h-3 text-[#A91F35]/70" />
                  <span>Confirmed Schedule</span>
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold text-[#A91F35] opacity-80 group-hover:opacity-100 flex items-center gap-0.5 shrink-0">
              Details <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F3E9] text-[#1c1917] font-sans selection:bg-[#A91F35] selection:text-white overflow-x-hidden">
      {/* ===================================================================== */}
      {/* TOP FESTIVAL SCHEDULE NOTICE BOARD BANNER                             */}
      {/* ===================================================================== */}
      <section className="bg-gradient-to-br from-[#A91F35] via-[#8F192C] to-[#6E1120] text-white border-b-4 border-[#E6A916]">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 sm:py-8 space-y-5">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs font-semibold text-white/80">
            <button
              onClick={onNavigateHome}
              className="flex items-center gap-1 hover:text-[#E6A916] transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-[#E6A916]" />
              <span>Home</span>
            </button>
            <ChevronRight className="w-3 h-3 text-white/40" />
            <button
              onClick={onNavigateEvents}
              className="hover:text-[#E6A916] transition-colors cursor-pointer"
            >
              Competitions
            </button>
            <ChevronRight className="w-3 h-3 text-white/40" />
            <span className="text-[#E6A916] font-bold">Programme Schedule</span>
          </nav>

          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-[#E6A916]">
                <Calendar className="w-3.5 h-3.5" />
                <span>DALENZIA FEST 2K26 – NUEVA ERA • DECEMBER 21–23, 2026</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-serif font-black tracking-tight text-white">
                Official Programme Schedule
              </h1>
              <p className="text-xs sm:text-sm text-amber-50/90 max-w-2xl leading-relaxed">
                Interactive Notice Board &amp; Festival Calendar synced directly with the Central Secretariat. Switch days, filter by category, click any programme card for details, or download the genuine vector A4 PDF timetable.
              </p>
            </div>

            {/* PDF Actions */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleOpenPdfPreview}
                disabled={isGeneratingPdf}
                className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                <Eye className="w-4 h-4 text-[#E6A916]" />
                <span>Preview Schedule PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdfDirect}
                disabled={isGeneratingPdf}
                className="px-5 py-2.5 rounded-2xl bg-[#E6A916] hover:bg-[#f1b626] text-[#1c1917] text-xs font-black shadow-lg flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download Programme Schedule PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* FESTIE-INSPIRED INTERACTIVE SCHEDULE WORKSPACE                        */}
      {/* ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 py-6 sm:py-8">
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-lg overflow-hidden">
          {/* Top Workspace Control Bar (Inspired by Festie.app & Eventime references) */}
          <div className="p-4 sm:p-5 border-b border-stone-200 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {[
                { id: 'all', label: `All Programmes (${enrichedItems.length})` },
                { id: 'ceremony', label: 'Ceremonies' },
                { id: 'cultural', label: 'Cultural' },
                { id: 'sessions', label: 'Conclaves & Meetings' },
                ...(hasScheduledCompetitions ? [{ id: 'competition', label: 'Scheduled Competitions' }] : [])
              ].map(chip => {
                const active = selectedCategory === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSelectedCategory(chip.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#A91F35] text-white shadow-xs'
                        : 'bg-[#F7F3E9] text-stone-700 hover:bg-stone-200/80'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* Search + Calendar / List Switcher */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  name="dalenzia_schedule_search"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search schedule..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-800 focus:outline-none focus:border-[#A91F35]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#A91F35] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="inline-flex rounded-xl bg-[#F7F3E9] p-1 border border-stone-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    viewMode === 'calendar' ? 'bg-white text-[#A91F35] shadow-xs' : 'text-stone-600'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    viewMode === 'list' ? 'bg-white text-[#A91F35] shadow-xs' : 'text-stone-600'
                  }`}
                >
                  <ListIcon className="w-3.5 h-3.5" />
                  <span>List</span>
                </button>
              </div>
            </div>
          </div>

          {/* Main 3-Column Notice Board Shell (Sidebar + Calendar/List Canvas + Inspector) */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* LEFT SIDEBAR: Mini Festival Calendar + Day Navigation + Breakdown */}
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-stone-200 bg-[#FAF7F0] p-4 sm:p-5 space-y-5">
              {/* Mini December 2026 Calendar Widget (Eventime reference) */}
              <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-serif font-bold text-sm text-stone-900">December 2026</span>
                  <button
                    type="button"
                    onClick={() => setActiveDay('all')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                      activeDay === 'all' ? 'bg-[#A91F35] text-white' : 'bg-[#F7F3E9] text-[#A91F35]'
                    }`}
                  >
                    All 3 Days
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-stone-400">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold">
                  {[
                    { d: 14 }, { d: 15 }, { d: 16 }, { d: 17 }, { d: 18 }, { d: 19 }, { d: 20 },
                    { d: 21, fest: 'day1' }, { d: 22, fest: 'day2' }, { d: 23, fest: 'day3' },
                    { d: 24 }, { d: 25 }, { d: 26 }, { d: 27 }
                  ].map((cell, i) => {
                    if (!cell.fest) {
                      return (
                        <div key={i} className="py-1 text-stone-400">
                          {cell.d}
                        </div>
                      );
                    }
                    const isPicked = activeDay === cell.fest;
                    const isAll = activeDay === 'all';
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setActiveDay(cell.fest)}
                        className={`py-1 rounded-full font-black transition-all cursor-pointer ${
                          isPicked
                            ? 'bg-[#A91F35] text-white shadow-xs scale-105'
                            : isAll
                            ? 'bg-[#E6A916]/25 text-[#A91F35] hover:bg-[#A91F35] hover:text-white'
                            : 'bg-stone-100 text-stone-700 hover:bg-[#A91F35]/15'
                        }`}
                        title={`Jump to December ${cell.d}, 2026`}
                      >
                        {cell.d}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Day Navigation Tabs */}
              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-stone-500 px-1">
                  Festival Day Navigation
                </div>
                {FESTIVAL_DAYS.map(day => {
                  const count = categoryAndSearchItems.filter(i => i.dayId === day.id).length;
                  const isActive = activeDay === day.id;
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => setActiveDay(isActive ? 'all' : day.id)}
                      className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#A91F35] text-white border-[#A91F35] shadow-sm'
                          : 'bg-white hover:bg-[#F7F3E9] text-stone-800 border-stone-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-black uppercase tracking-wider ${isActive ? 'text-[#E6A916]' : 'text-[#A91F35]'}`}>
                          {day.shortLabel}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isActive ? 'bg-white/15 text-white' : 'bg-[#F7F3E9] text-stone-700'}`}>
                          {count} Event{count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="font-serif font-bold text-xs mt-1">
                        {day.weekday}, {day.dateShort}
                      </div>
                      <div className={`text-[10px] mt-0.5 truncate ${isActive ? 'text-amber-100/90' : 'text-stone-500'}`}>
                        {day.highlight}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Breakdown Bars */}
              <div className="bg-white rounded-2xl p-4 border border-stone-200 space-y-3">
                <div className="text-[10px] font-black uppercase tracking-wider text-stone-500">
                  Programme Breakdown
                </div>
                <div className="space-y-2.5">
                  {categoryBreakdown.map(b => (
                    <div key={b.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className="text-stone-700">{b.label}</span>
                        <span className="font-mono font-bold text-stone-900">{b.count}</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-stone-100 overflow-hidden">
                        <div className={`h-full rounded-full ${b.barColor}`} style={{ width: `${b.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            {/* CENTER PANEL: CALENDAR MATRIX / LIST VIEW */}
            <main className={`${selectedProgramme ? 'lg:col-span-6' : 'lg:col-span-9'} p-4 sm:p-6 bg-white space-y-5`}>
              {/* Mobile/Tablet Quick Day Pills */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveDay('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      activeDay === 'all' ? 'bg-[#A91F35] text-white' : 'bg-[#F7F3E9] text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    All 3 Days ({categoryAndSearchItems.length})
                  </button>
                  {FESTIVAL_DAYS.map(d => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setActiveDay(d.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                        activeDay === d.id ? 'bg-[#A91F35] text-white' : 'bg-[#F7F3E9] text-stone-700 hover:bg-stone-200'
                      }`}
                    >
                      {d.shortLabel} ({d.dayNum} Dec)
                    </button>
                  ))}
                </div>

                <div className="text-[11px] font-semibold text-stone-500">
                  Click any programme card for details
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <div className="p-12 text-center bg-[#F7F3E9]/60 rounded-3xl border border-dashed border-stone-300 space-y-3">
                  <Calendar className="w-10 h-10 text-stone-300 mx-auto" />
                  <h3 className="font-serif font-bold text-base text-stone-800">
                    No Programmes Match Filter
                  </h3>
                  <p className="text-xs text-stone-500">
                    Adjust your day tab, category filter, or search query to inspect confirmed programmes.
                  </p>
                  {(activeDay !== 'all' || selectedCategory !== 'all' || searchQuery.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDay('all');
                        setSelectedCategory('all');
                        setSearchQuery('');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-bold cursor-pointer shadow-xs"
                    >
                      Reset All Filters
                    </button>
                  )}
                </div>
              ) : viewMode === 'calendar' ? (
                /* CALENDAR VIEW: Multi-Column Day Columns & Time Grid (Desktop & Tablet) / Clean Stack (Mobile) */
                <div className={`grid gap-4 ${
                  visibleDays.length === 3
                    ? 'grid-cols-1 md:grid-cols-3'
                    : 'grid-cols-1'
                }`}>
                  {visibleDays.map(day => {
                    const dayItems = filteredItems
                      .filter(item => item.dayId === day.id)
                      .sort((a, b) => a.sortMin - b.sortMin);

                    return (
                      <div
                        key={day.id}
                        className="rounded-2xl border border-stone-200 bg-[#FAF7F0]/70 overflow-hidden flex flex-col"
                      >
                        {/* Day Column Header */}
                        <div className="p-3.5 bg-[#F7F3E9] border-b border-stone-200 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-[#A91F35]">
                              {day.fullLabel}
                            </div>
                            <div className="text-xs font-bold text-stone-700 mt-0.5">
                              {day.weekday}
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-white border border-stone-200 text-[10px] font-bold text-stone-800">
                            {dayItems.length} Event{dayItems.length === 1 ? '' : 's'}
                          </span>
                        </div>

                        {/* Day Notice Cards */}
                        <div className="p-3 space-y-3 flex-1">
                          {dayItems.length === 0 ? (
                            <div className="p-6 text-center text-xs text-stone-400 italic">
                              No events scheduled under active filters.
                            </div>
                          ) : visibleDays.length === 1 ? (
                            /* When single day selected, render time-rail + card rows like reference #1 & #3 */
                            <div className="space-y-3">
                              {timeSlots.map(slot => {
                                const slotItems = dayItems.filter(i => i.startLabel === slot.label);
                                if (slotItems.length === 0) return null;
                                return (
                                  <div key={slot.label} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                                    <div className="sm:col-span-3 pt-2">
                                      <div className="inline-flex sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-stone-200 text-xs font-mono font-bold text-[#A91F35]">
                                        <Clock className="w-3.5 h-3.5 shrink-0" />
                                        <span>{slot.label}</span>
                                      </div>
                                    </div>
                                    <div className="sm:col-span-9 space-y-2.5">
                                      {slotItems.map(item => renderProgrammeCard(item))}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            dayItems.map(item => renderProgrammeCard(item, true))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* LIST VIEW: Clean Chronological Notice Board Cards */
                <div className="space-y-6">
                  {visibleDays.map(day => {
                    const dayItems = filteredItems
                      .filter(item => item.dayId === day.id)
                      .sort((a, b) => a.sortMin - b.sortMin);
                    if (dayItems.length === 0) return null;

                    return (
                      <div key={day.id} className="space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b-2 border-[#A91F35]">
                          <h3 className="font-serif font-black text-sm sm:text-base text-[#A91F35]">
                            {day.fullLabel}
                          </h3>
                          <span className="text-xs font-bold text-stone-500">
                            {day.weekday} • {dayItems.length} Programme{dayItems.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {dayItems.map(item => renderProgrammeCard(item))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </main>

            {/* RIGHT INSPECTOR PANEL (Desktop inline inspector matching Festie.app) */}
            {selectedProgramme && (
              <aside className="hidden lg:flex lg:col-span-3 flex-col border-l border-stone-200 bg-[#FAF7F0] p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#A91F35]">
                    Programme Details
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedProgramme(null)}
                    className="p-1 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-white cursor-pointer"
                    aria-label="Close Details"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-stone-200 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#F7F3E9] text-[#A91F35] font-mono text-[10px] font-bold">
                      {selectedProgramme.code || selectedProgramme.programmeCode || selectedProgramme.id}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                      {selectedProgramme.status || 'Confirmed'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif font-black text-lg text-stone-900 leading-snug">
                      {selectedProgramme.programmeTitle || selectedProgramme.title}
                    </h3>
                    {selectedProgramme.malayalamTitle && (
                      <div className="text-xs text-stone-600 mt-0.5">
                        {selectedProgramme.malayalamTitle}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-stone-100 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-stone-400">Official Date &amp; Day</div>
                      <div className="font-semibold text-stone-900 mt-0.5">
                        {selectedProgramme.formattedDate || `${selectedProgramme.day || ''} · ${selectedProgramme.date}`}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-stone-400">Start Time</div>
                      <div className="font-mono font-bold text-[#A91F35] mt-0.5">
                        {selectedProgramme.endTime
                          ? `${selectedProgramme.startTime || selectedProgramme.time} – ${selectedProgramme.endTime}`
                          : (selectedProgramme.startTime || selectedProgramme.time || 'TBA')}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-stone-400">Category</div>
                      <div className="font-semibold text-stone-900 mt-0.5">
                        {selectedProgramme.category || 'General'}
                        {selectedProgramme.classification ? ` • ${selectedProgramme.classification}` : ''}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-stone-400">Stage / Venue</div>
                      <div className="font-semibold text-stone-900 mt-0.5">
                        {selectedProgramme.venue || selectedProgramme.stage || 'Not Configured'}
                      </div>
                    </div>
                    {selectedProgramme.desc && (
                      <div>
                        <div className="text-[10px] font-bold uppercase text-stone-400">Details</div>
                        <p className="text-stone-600 leading-relaxed mt-0.5">{selectedProgramme.desc}</p>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadPdfDirect}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Schedule PDF</span>
                </button>
              </aside>
            )}
          </div>
        </div>
      </section>

      {/* MOBILE / TABLET DETAIL MODAL (Opens cleanly on smaller screens when a card is clicked) */}
      <AnimatePresence>
        {selectedProgramme && (
          <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4"
            >
              <div className="flex items-start justify-between border-b border-stone-100 pb-3">
                <div>
                  <span className="px-2 py-0.5 rounded-md bg-[#F7F3E9] text-[#A91F35] font-mono text-[10px] font-bold">
                    {selectedProgramme.code || selectedProgramme.programmeCode || selectedProgramme.id}
                  </span>
                  <h3 className="font-serif font-black text-lg text-stone-900 mt-1">
                    {selectedProgramme.programmeTitle || selectedProgramme.title}
                  </h3>
                  {selectedProgramme.malayalamTitle && (
                    <div className="text-xs text-stone-500">{selectedProgramme.malayalamTitle}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProgramme(null)}
                  className="p-1.5 rounded-xl bg-stone-100 text-stone-500 hover:text-stone-900"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-[#F7F3E9]">
                  <div className="text-[10px] font-bold uppercase text-stone-500">Date &amp; Day</div>
                  <div className="font-bold text-stone-900 mt-0.5">{selectedProgramme.day || ''} • {selectedProgramme.date}</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#F7F3E9]">
                  <div className="text-[10px] font-bold uppercase text-stone-500">Start Time</div>
                  <div className="font-mono font-bold text-[#A91F35] mt-0.5">
                    {selectedProgramme.endTime
                      ? `${selectedProgramme.startTime || selectedProgramme.time} – ${selectedProgramme.endTime}`
                      : (selectedProgramme.startTime || selectedProgramme.time || 'TBA')}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                  <div className="text-[10px] font-bold uppercase text-stone-500">Category</div>
                  <div className="font-bold text-stone-900 mt-0.5">{selectedProgramme.category || 'General'}</div>
                </div>
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                  <div className="text-[10px] font-bold uppercase text-stone-500">Stage / Venue</div>
                  <div className="font-bold text-stone-900 mt-0.5">{selectedProgramme.venue || selectedProgramme.stage || 'Not Configured'}</div>
                </div>
              </div>

              {selectedProgramme.desc && (
                <p className="text-xs text-stone-600 leading-relaxed bg-stone-50 p-3 rounded-2xl border border-stone-200">
                  {selectedProgramme.desc}
                </p>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadPdfDirect}
                  className="flex-1 py-2.5 rounded-xl bg-[#A91F35] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Schedule PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProgramme(null)}
                  className="px-4 py-2.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-700"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* GENUINE VECTOR PDF PREVIEW MODAL */}
      <PdfPreviewModal
        isOpen={pdfPreviewOpen}
        onClose={() => setPdfPreviewOpen(false)}
        pdfResult={pdfPreviewResult}
        title="DALENZIA FEST 2K26 — Programme Schedule (Vector PDF)"
      />
    </div>
  );
}
