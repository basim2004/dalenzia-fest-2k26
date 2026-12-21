import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AmbientGoldParticles from '../components/AmbientGoldParticles';
import {
  Search,
  Calendar,
  Clock,
  MapPin,
  ChevronRight,
  ArrowRight,
  Home,
  Sparkles,
  X,
  AlertCircle,
  Users,
  Award,
  Music,
  Layers
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import OfficialFestivalDateVenue from '../components/OfficialFestivalDateVenue';
import DayScheduleMatrixPdfButton from '../components/DayScheduleMatrixPdfButton';

const DAY_FILTERS = [
  { id: 'all', label: 'All Days' },
  { id: 'day1', label: 'Day 01 · Dec 21' },
  { id: 'day2', label: 'Day 02 · Dec 22' },
  { id: 'day3', label: 'Day 03 · Dec 23' }
];

function resolveDayId(item) {
  const rawDate = String(item?.date || '').toLowerCase().trim();
  const rawDay = String(item?.day || '').toLowerCase().trim();
  const combined = `${rawDate} ${rawDay}`;
  if (/\b21\b/.test(combined) || rawDate.includes('12-21') || /\bday\s*0?1\b/.test(combined)) return 'day1';
  if (/\b22\b/.test(combined) || rawDate.includes('12-22') || /\bday\s*0?2\b/.test(combined)) return 'day2';
  if (/\b23\b/.test(combined) || rawDate.includes('12-23') || /\bday\s*0?3\b/.test(combined)) return 'day3';
  return 'other';
}

function resolveCategoryMeta(item) {
  const raw = `${item?.category || ''} ${item?.title || ''} ${item?.programmeTitle || ''}`.toLowerCase();
  if (
    raw.includes('ceremony') ||
    raw.includes('inaug') ||
    raw.includes('closing') ||
    raw.includes('valedictory') ||
    raw.includes('award')
  ) {
    return {
      label: item?.category || 'Ceremony',
      badgeClass: 'bg-[#A91F35] text-white',
      accentClass: 'from-[#A91F35] to-[#7a1324]',
      icon: Award
    };
  }
  if (
    raw.includes('session') ||
    raw.includes('alumni') ||
    raw.includes('parent') ||
    raw.includes('meeting') ||
    raw.includes('conclave') ||
    raw.includes('seminar') ||
    raw.includes('symposium')
  ) {
    return {
      label: item?.category || 'Sessions',
      badgeClass: 'bg-[#7A1324] text-white',
      accentClass: 'from-[#7A1324] to-[#520B17]',
      icon: Users
    };
  }
  return {
    label: item?.category || 'Cultural',
    badgeClass: 'bg-[#E6A916] text-[#1c1917]',
    accentClass: 'from-[#A91F35] via-[#8E172A] to-[#6B1020]',
    icon: Music
  };
}

function normalizeSpecialProgramme(item) {
  const name = String(item?.title || item?.programmeTitle || '').trim();
  const malayalamTitle = String(item?.malayalamTitle || '').trim();
  const shortDescription = String(item?.desc || item?.description || '').trim();
  const dateLabel = String(item?.formattedDate || item?.date || '').trim();
  const shortDate = String(item?.date || '').trim();
  const dayLabel = String(item?.day || '').trim();
  const start = String(item?.startTime || item?.time || '').trim();
  const end = String(item?.endTime || '').trim();
  const timeLabel = String(item?.timeRange || (start && end ? `${start} – ${end}` : start)).trim();
  const venueLabel = String(item?.venue || item?.stage || item?.stageInfo?.name || '').trim();
  const guests = Array.isArray(item?.guests) ? item.guests.filter(Boolean) : [];

  return {
    ...item,
    name,
    malayalamTitle,
    shortDescription,
    dateLabel,
    shortDate,
    dayLabel,
    timeLabel,
    venueLabel,
    guests,
    dayId: resolveDayId(item),
    categoryMeta: resolveCategoryMeta(item)
  };
}

function getPublishedSpecialProgrammes() {
  const rawList = festivalStore.getPublicProgrammeSchedule
    ? festivalStore.getPublicProgrammeSchedule({ includeScheduledCompetitions: false })
    : [];
  return (Array.isArray(rawList) ? rawList : [])
    .filter((item) => {
      if (!item) return false;
      if (item.isPublished === false || item.status === 'Cancelled' || item.isArchived) return false;
      if (item.entrySource === 'competition') return false;
      if (typeof festivalStore.isCompetitionRecord === 'function' && festivalStore.isCompetitionRecord(item)) {
        return false;
      }
      return Boolean(String(item.title || item.programmeTitle || '').trim());
    })
    .map(normalizeSpecialProgramme);
}

export default function EventsPage({ onNavigateHome }) {
  const [specialProgrammes, setSpecialProgrammes] = useState(() => getPublishedSpecialProgrammes());
  const [selectedDay, setSelectedDay] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeModalEvent, setActiveModalEvent] = useState(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const syncProgrammes = () => {
      const next = getPublishedSpecialProgrammes();
      setSpecialProgrammes(next);
    };
    syncProgrammes();
    const unsub = festivalStore.subscribe(syncProgrammes);
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Keep open detail modal synced with live Admin/Convener updates
  useEffect(() => {
    if (!activeModalEvent) return;
    const fresh = specialProgrammes.find((p) => p.id === activeModalEvent.id);
    if (fresh) {
      setActiveModalEvent(fresh);
    } else {
      setActiveModalEvent(null);
    }
  }, [specialProgrammes, activeModalEvent?.id]);

  const availableDayFilters = useMemo(() => {
    const presentDays = new Set(specialProgrammes.map((p) => p.dayId));
    return DAY_FILTERS.filter((df) => df.id === 'all' || presentDays.has(df.id));
  }, [specialProgrammes]);

  const filteredProgrammes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return specialProgrammes.filter((item) => {
      if (selectedDay !== 'all' && item.dayId !== selectedDay) return false;
      if (q) {
        const hay = [
          item.name,
          item.malayalamTitle,
          item.shortDescription,
          item.dateLabel,
          item.shortDate,
          item.timeLabel,
          item.venueLabel,
          item.categoryMeta?.label
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [specialProgrammes, selectedDay, searchQuery]);

  const scrollToExplorer = () => {
    const el = document.querySelector('#events-explorer');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F7F3E9] text-[#1c1917] selection:bg-[#A91F35] selection:text-white font-sans overflow-x-hidden">

      {/* SECTION 01: EVENTS HERO */}
      <section className="relative bg-[#F7F3E9] overflow-hidden pt-6 pb-16 select-none border-b border-[#A91F35]/15 space-y-8">

        {/* Ambient Golden Particle Atmosphere */}
        <AmbientGoldParticles count={65} />

        {/* Top Breadcrumb & Edition Pill */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 w-full flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
            <button
              onClick={onNavigateHome}
              className="flex items-center gap-1 hover:text-[#A91F35] transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-[#A91F35]" />
              <span>Home</span>
            </button>
            <ChevronRight className="w-3 h-3 text-stone-400" />
            <span className="text-[#A91F35] font-bold">Events</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#A91F35]/10 text-[#A91F35] text-[10px] font-bold uppercase tracking-wider border border-[#A91F35]/20 shrink-0">
            <span>NUEVA ERA · 2K26</span>
          </div>
        </div>

        {/* Hero Headline & 3D Architectural Stage Visual */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-2">

          {/* Left Text Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 space-y-5 text-left"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-[#A91F35] text-white rounded-full text-xs font-extrabold tracking-widest uppercase shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
              <span>DALENZIA FEST 2K26 · NUEVA ERA</span>
            </div>

            <h1 className="text-4xl md:text-6xl font-serif font-bold text-[#1c1917] tracking-tight leading-[1.08]">
              EVENTS
            </h1>

            <p className="text-sm md:text-base text-[#1c1917]/80 leading-relaxed font-normal max-w-lg">
              Explore the official ceremonies, cultural gatherings, spiritual sessions, and signature programmes of DALENZIA FEST 2K26 – NUEVA ERA.
            </p>

            {/* Official Date & Venue Info */}
            <div className="pt-2 pb-1">
              <OfficialFestivalDateVenue align="left" size="sm" />
            </div>

            {/* Action Button */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={scrollToExplorer}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#A91F35] text-white hover:bg-[#8e172a] text-xs md:text-sm font-bold shadow-lg transition-all active:scale-95 group cursor-pointer"
              >
                <span>Explore Events</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
              <DayScheduleMatrixPdfButton
                label="Day Schedule PDF"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#E6A916] text-[#1c1917] hover:bg-[#d99e0f] text-xs md:text-sm font-black shadow-lg transition-all active:scale-95 cursor-pointer"
              />
            </div>
          </motion.div>

          {/* Right 3D Architectural Stage Composition */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="lg:col-span-6 relative flex items-center justify-center"
          >
            <div className="relative w-full max-w-[540px] rounded-3xl overflow-hidden shadow-2xl border border-white/60 bg-white group">
              <img
                src="/assets/events/events_hero_stage.png"
                alt="Dalenzia Fest 2K26 Nueva Era Official Stage"
                className="w-full h-auto object-contain group-hover:scale-[1.02] transition-transform duration-700"
              />

              {/* Subtle Official Edition Ribbon */}
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#A91F35]/90 via-[#A91F35]/60 to-transparent p-4 flex items-center justify-between text-white text-xs font-semibold">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
                  DALENZIA FEST 2K26
                </span>
                <span className="text-[#E6A916] font-bold">December 21–23, 2026</span>
              </div>
            </div>
          </motion.div>

        </div>
      </section>

      {/* SECTION 02: PUBLISHED SPECIAL PROGRAMMES */}
      <section id="events-explorer" className="py-16 md:py-24 bg-[#F7F3E9] relative overflow-hidden border-b border-[#A91F35]/15">
        {/* Background Mandala Watermark */}
        <div className="absolute -top-32 -right-32 w-[480px] h-[480px] opacity-5 pointer-events-none">
          <img src="/assets/mandala.png" alt="" className="w-full h-full object-contain animate-spin-slow" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 space-y-10">

          {/* Section Heading */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#A91F35]/15 pb-6">
            <div className="space-y-2 text-left">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#A91F35]">
                <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
                OFFICIAL FESTIVAL LINEUP
              </span>
              <h2 className="text-3xl md:text-5xl font-serif font-bold text-[#1c1917] tracking-tight">
                Festival Events
              </h2>
              <p className="text-xs md:text-sm text-stone-600 font-medium max-w-xl">
                Published ceremonies, cultural evenings, and special gatherings conducted during DALENZIA FEST 2K26.
              </p>
            </div>

            {specialProgrammes.length > 0 && (
              <div className="flex items-center gap-2 self-start md:self-auto">
                <span className="px-4 py-2 rounded-full bg-white border border-[#A91F35]/20 text-xs font-extrabold text-[#A91F35] shadow-sm">
                  Showing {filteredProgrammes.length} of {specialProgrammes.length} {specialProgrammes.length === 1 ? 'Event' : 'Events'}
                </span>
              </div>
            )}
          </div>

          {/* Search & Day Filter Controls (shown only when programmes exist) */}
          {specialProgrammes.length > 0 && (
            <div className="bg-white rounded-3xl p-5 md:p-6 shadow-md border border-[#A91F35]/15 space-y-4">
              <div className="flex flex-col md:flex-row items-center gap-4">
                <div className="relative w-full flex-1">
                  <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search events by name, venue, or date..."
                    className="w-full pl-12 pr-10 py-3 rounded-2xl bg-[#F7F3E9]/60 border border-stone-200 text-sm text-[#1c1917] placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#A91F35]/30 focus:border-[#A91F35] transition-all font-medium"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Day Filter Pills */}
                {availableDayFilters.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 scrollbar-none">
                    {availableDayFilters.map((df) => {
                      const isActive = selectedDay === df.id;
                      return (
                        <button
                          key={df.id}
                          onClick={() => setSelectedDay(df.id)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#A91F35] text-white shadow-sm'
                              : 'bg-[#F7F3E9] text-stone-700 hover:bg-[#A91F35]/10 hover:text-[#A91F35] border border-stone-200/80'
                          }`}
                        >
                          {df.id === 'all' ? <Layers className="w-3.5 h-3.5" /> : <Calendar className="w-3.5 h-3.5" />}
                          <span>{df.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Cards Grid or Clean Empty State */}
          {specialProgrammes.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-[#A91F35]/25 p-8 space-y-4 shadow-sm">
              <div className="w-14 h-14 rounded-2xl bg-[#A91F35]/10 text-[#A91F35] flex items-center justify-center mx-auto">
                <Calendar className="w-7 h-7" />
              </div>
              <h3 className="text-xl md:text-2xl font-serif font-bold text-[#1c1917]">
                No Events Published Yet
              </h3>
              <p className="text-xs md:text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
                Official DALENZIA FEST 2K26 programmes will appear here as soon as they are published by the Festival Organising Committee.
              </p>
            </div>
          ) : filteredProgrammes.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-stone-300 p-8 space-y-4">
              <AlertCircle className="w-12 h-12 text-[#A91F35] mx-auto opacity-40" />
              <h3 className="text-lg font-serif font-bold text-[#1c1917]">
                No events matched your filter
              </h3>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Try selecting another day or clearing your search query.
              </p>
              <button
                onClick={() => {
                  setSelectedDay('all');
                  setSearchQuery('');
                }}
                className="px-5 py-2 rounded-full bg-[#A91F35] text-white text-xs font-bold hover:bg-[#8e172a] transition-all cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProgrammes.map((evt, idx) => {
                const Icon = evt.categoryMeta.icon;
                return (
                  <motion.article
                    key={evt.id}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: (idx % 6) * 0.05 }}
                    onClick={() => setActiveModalEvent(evt)}
                    className="group rounded-3xl bg-white border border-[#A91F35]/15 overflow-hidden shadow-md hover:shadow-xl hover:border-[#A91F35]/40 transition-all duration-300 flex flex-col justify-between cursor-pointer"
                  >
                    {/* Top Brand Accent Header */}
                    <div className={`relative bg-gradient-to-br ${evt.categoryMeta.accentClass} px-6 py-5 text-white overflow-hidden`}>
                      <div className="absolute -right-6 -bottom-6 w-28 h-28 opacity-15 pointer-events-none">
                        <img src="/assets/mandala.png" alt="" className="w-full h-full object-contain" />
                      </div>

                      <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wider uppercase shadow-sm ${evt.categoryMeta.badgeClass}`}>
                          <Icon className="w-3 h-3" />
                          <span>{evt.categoryMeta.label}</span>
                        </span>

                        {evt.dayLabel && (
                          <span className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm text-[#E6A916] text-[10px] font-bold uppercase tracking-wider border border-white/20">
                            {evt.dayLabel}
                          </span>
                        )}
                      </div>

                      <h3 className="relative z-10 text-xl md:text-2xl font-serif font-bold text-white leading-snug tracking-tight">
                        {evt.name}
                      </h3>

                      {evt.malayalamTitle && (
                        <p className="relative z-10 text-xs text-[#E6A916] font-semibold mt-1">
                          {evt.malayalamTitle}
                        </p>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="p-6 space-y-5 flex-1 flex flex-col justify-between text-left">
                      <div className="space-y-4">
                        {evt.shortDescription && (
                          <p className="text-xs md:text-sm text-stone-600 leading-relaxed line-clamp-3">
                            {evt.shortDescription}
                          </p>
                        )}

                        {/* Schedule Metadata (rendered only when available) */}
                        <div className="space-y-2.5 text-xs text-stone-700">
                          {evt.dateLabel && (
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-lg bg-[#F7F3E9] text-[#A91F35] flex items-center justify-center shrink-0">
                                <Calendar className="w-3.5 h-3.5" />
                              </span>
                              <span className="font-semibold text-[#1c1917]">{evt.dateLabel}</span>
                            </div>
                          )}

                          {evt.timeLabel && (
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-lg bg-[#F7F3E9] text-[#A91F35] flex items-center justify-center shrink-0">
                                <Clock className="w-3.5 h-3.5" />
                              </span>
                              <span className="font-semibold text-[#1c1917]">{evt.timeLabel}</span>
                            </div>
                          )}

                          {evt.venueLabel && (
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-lg bg-[#F7F3E9] text-[#A91F35] flex items-center justify-center shrink-0">
                                <MapPin className="w-3.5 h-3.5" />
                              </span>
                              <span className="font-semibold text-[#1c1917]">{evt.venueLabel}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
                        <span className="text-[11px] font-semibold text-stone-400">
                          DALENZIA 2K26
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#A91F35] group-hover:translate-x-0.5 transition-transform">
                          <span>View Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}

        </div>
      </section>

      {/* SECTION 03: CLOSING INVITATION */}
      <section className="py-16 md:py-24 bg-[#A91F35] text-white relative overflow-hidden select-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] opacity-10 pointer-events-none">
          <img src="/assets/mandala.png" alt="" className="w-full h-full object-contain animate-spin-slow" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 md:px-8 text-center space-y-6">
          <div className="space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#E6A916] block">
              DALENZIA FEST 2K26 · NUEVA ERA
            </span>
            <h2 className="text-3xl md:text-5xl font-serif font-bold text-white tracking-tight leading-tight">
              Three Days, One Era.
            </h2>
            <p className="text-xs md:text-sm text-white/85 max-w-lg mx-auto font-medium">
              Join us at Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor on December 21–23, 2026 to experience the spirit of learning, heritage, and community.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              onClick={scrollToExplorer}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#E6A916] text-[#A91F35] font-extrabold text-xs md:text-sm shadow-xl hover:bg-[#ffd166] active:scale-95 transition-all group cursor-pointer"
            >
              <span>VIEW ALL EVENTS</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            <button
              onClick={onNavigateHome}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-black/20 hover:bg-black/30 text-white font-bold text-xs md:text-sm transition-all cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Return Home</span>
            </button>
          </div>
        </div>
      </section>

      {/* DETAIL MODAL FOR PUBLISHED SPECIAL PROGRAMME */}
      <AnimatePresence>
        {activeModalEvent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveModalEvent(null)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 260 }}
              className="relative z-10 w-full max-w-xl bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#A91F35]/20 flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className={`relative bg-gradient-to-br ${activeModalEvent.categoryMeta.accentClass} p-6 md:p-7 text-white flex-shrink-0 overflow-hidden`}>
                <div className="absolute -right-8 -bottom-8 w-36 h-36 opacity-15 pointer-events-none">
                  <img src="/assets/mandala.png" alt="" className="w-full h-full object-contain" />
                </div>

                <button
                  onClick={() => setActiveModalEvent(null)}
                  aria-label="Close event details"
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/30 text-white hover:bg-black/50 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="relative z-10 pr-10 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${activeModalEvent.categoryMeta.badgeClass}`}>
                      {activeModalEvent.categoryMeta.label}
                    </span>
                    {activeModalEvent.dayLabel && (
                      <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[#E6A916] text-[10px] font-bold uppercase">
                        {activeModalEvent.dayLabel}
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl md:text-3xl font-serif font-bold text-white tracking-tight">
                    {activeModalEvent.name}
                  </h3>
                  {activeModalEvent.malayalamTitle && (
                    <p className="text-xs text-[#E6A916] font-semibold">
                      {activeModalEvent.malayalamTitle}
                    </p>
                  )}
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6 md:p-7 overflow-y-auto space-y-6 text-left">
                {(activeModalEvent.dateLabel || activeModalEvent.timeLabel || activeModalEvent.venueLabel) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F7F3E9] p-4 rounded-2xl border border-stone-200 text-xs">
                    {activeModalEvent.dateLabel && (
                      <div>
                        <span className="text-stone-500 block mb-0.5">Date</span>
                        <span className="font-bold text-[#1c1917]">{activeModalEvent.dateLabel}</span>
                      </div>
                    )}
                    {activeModalEvent.timeLabel && (
                      <div>
                        <span className="text-stone-500 block mb-0.5">Time</span>
                        <span className="font-bold text-[#A91F35]">{activeModalEvent.timeLabel}</span>
                      </div>
                    )}
                    {activeModalEvent.venueLabel && (
                      <div>
                        <span className="text-stone-500 block mb-0.5">Venue</span>
                        <span className="font-bold text-[#1c1917]">{activeModalEvent.venueLabel}</span>
                      </div>
                    )}
                  </div>
                )}

                {activeModalEvent.shortDescription && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-[#A91F35]">
                      ABOUT THIS EVENT
                    </h4>
                    <p className="text-sm text-stone-700 leading-relaxed font-normal">
                      {activeModalEvent.shortDescription}
                    </p>
                  </div>
                )}

                {activeModalEvent.guests?.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-[#A91F35]">
                      DIGNITARIES &amp; GUESTS
                    </h4>
                    <div className="space-y-2">
                      {activeModalEvent.guests.map((g, i) => (
                        <div key={g.id || i} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F3E9]/70 border border-stone-200/70">
                          <div className="w-8 h-8 rounded-full bg-[#A91F35]/10 text-[#A91F35] flex items-center justify-center font-bold text-xs shrink-0">
                            {(g.name || 'G').charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1c1917] truncate">{g.name}</p>
                            {g.role && <p className="text-[11px] text-stone-500 truncate">{g.role}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-stone-200 flex items-center justify-between gap-3">
                  <span className="text-xs text-stone-500">
                    DALENZIA FEST 2K26 · NUEVA ERA
                  </span>
                  <button
                    onClick={() => setActiveModalEvent(null)}
                    className="px-5 py-2 rounded-full bg-[#A91F35] text-white hover:bg-[#8e172a] text-xs font-bold transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
