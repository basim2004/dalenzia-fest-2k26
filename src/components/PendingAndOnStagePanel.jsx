import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Layers,
  Mic,
  FileText,
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  festivalStore,
  parseOffStageCalendarDate,
  normalizeOffStageScheduleDate
} from '../admin/data/festivalStore';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function toIsoDate(dateStr) {
  const dt = parseOffStageCalendarDate(dateStr);
  if (!dt) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function getMonthDays(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= totalDays; d += 1) cells.push(d);
  return cells;
}

export function PendingStageProgrammesPanel({ onScheduleProgramme }) {
  const [pendingSummary, setPendingSummary] = useState(() => festivalStore.getPendingStageProgrammes());
  const [clsFilter, setClsFilter] = useState('ALL'); // 'ALL' | 'OFF_STAGE' | 'ON_STAGE'
  const [catFilter, setCatFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const refresh = () => setPendingSummary(festivalStore.getPendingStageProgrammes());
    refresh();
    return festivalStore.subscribe(refresh);
  }, []);

  const filteredList = useMemo(() => {
    const base =
      clsFilter === 'OFF_STAGE'
        ? pendingSummary.offStagePendingList
        : clsFilter === 'ON_STAGE'
          ? pendingSummary.onStagePendingList
          : pendingSummary.allPendingList;

    const q = search.trim().toLowerCase();
    return (base || []).filter((item) => {
      if (catFilter !== 'all') {
        const label = item.competitionCategory === 'GENERAL' ? 'General' : item.ageCategory;
        if (String(label || '').toLowerCase() !== catFilter.toLowerCase()) return false;
      }
      if (typeFilter !== 'all' && String(item.participationType || '').toLowerCase() !== typeFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        return (
          String(item.code || '').toLowerCase().includes(q) ||
          String(item.name || '').toLowerCase().includes(q) ||
          String(item.ageCategory || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [pendingSummary, clsFilter, catFilter, typeFilter, search]);

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Total Master Programmes</div>
          <div className="text-2xl font-black text-stone-900 mt-0.5">{pendingSummary.totalProgrammes}</div>
          <div className="text-[11px] text-emerald-700 font-semibold">
            {pendingSummary.totalScheduled} Total Scheduled
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-amber-200 bg-amber-50/40">
          <div className="text-[10px] font-bold uppercase text-amber-800">Off Stage Pending</div>
          <div className="text-2xl font-black text-amber-900 mt-0.5">{pendingSummary.offStagePendingCount}</div>
          <div className="text-[11px] text-stone-600 font-semibold">
            {pendingSummary.offStageScheduledCount} Scheduled of {pendingSummary.offStageTotal}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-rose-200 bg-rose-50/40">
          <div className="text-[10px] font-bold uppercase text-[#A91F35]">On Stage Pending</div>
          <div className="text-2xl font-black text-[#A91F35] mt-0.5">{pendingSummary.onStagePendingCount}</div>
          <div className="text-[11px] text-stone-600 font-semibold">
            {pendingSummary.onStageScheduledCount} Scheduled of {pendingSummary.onStageTotal}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">All Pending To Schedule</div>
          <div className="text-2xl font-black text-stone-900 mt-0.5">{pendingSummary.totalPending}</div>
          <div className="text-[11px] text-stone-500 font-semibold">Ready for Stage &amp; Time Slot</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl p-4 border border-stone-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL', label: `All Pending (${pendingSummary.totalPending})` },
              { id: 'OFF_STAGE', label: `Off Stage Pending (${pendingSummary.offStagePendingCount})` },
              { id: 'ON_STAGE', label: `On Stage Pending (${pendingSummary.onStagePendingCount})` }
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setClsFilter(pill.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                  clsFilter === pill.id
                    ? 'bg-[#A91F35] text-white shadow-xs'
                    : 'bg-[#FAF7F0] text-stone-700 hover:bg-stone-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
            >
              <option value="all">All Categories</option>
              <option value="Sub Junior">Sub Junior</option>
              <option value="Junior">Junior</option>
              <option value="Senior">Senior</option>
              <option value="General">General</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
            >
              <option value="all">All Types</option>
              <option value="Individual">Individual</option>
              <option value="Group">Group</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pending code or name..."
                className="pl-8 pr-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] text-xs w-52"
              />
            </div>
          </div>
        </div>

        {/* Pending Table */}
        <div className="overflow-x-auto rounded-2xl border border-stone-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Programme Name</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-center">Enrolled</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-stone-500">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-1.5" />
                    <div className="font-bold text-stone-700">All matching programmes have been scheduled!</div>
                  </td>
                </tr>
              ) : (
                filteredList.map((item, idx) => (
                  <tr key={item.competitionId || item.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono text-stone-500">{idx + 1}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#A91F35]">{item.code}</td>
                    <td className="py-3 px-4 font-bold text-stone-900">{item.name}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                        item.competitionType === 'OFF STAGE'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-[#A91F35] border-rose-200'
                      }`}>
                        {item.competitionType}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-stone-700">
                      {item.competitionCategory === 'GENERAL' ? 'General' : item.ageCategory}
                    </td>
                    <td className="py-3 px-4 text-stone-600">{item.participationType}</td>
                    <td className="py-3 px-4 text-center font-mono font-bold">{item.registeredCount}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onScheduleProgramme?.(item)}
                        className="px-3 py-1.5 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs"
                      >
                        <span>Schedule Now</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function OnStageSchedulingPanel({
  actorInfo,
  initialScheduleCompId = '',
  onClearInitialScheduleCompId,
  onNavigatePending
}) {
  const [stages, setStages] = useState(() => festivalStore.getProgrammeStages());
  const [controllers, setControllers] = useState(() => festivalStore.getStageControllers());
  const [eligibleComps, setEligibleComps] = useState(() =>
    festivalStore.getEligibleOnStageCompetitions({ categoryFilter: 'ALL' })
  );
  const [schedules, setSchedules] = useState(() => festivalStore.getOnStageSchedules({}, actorInfo));
  const [pendingSummary, setPendingSummary] = useState(() => festivalStore.getPendingStageProgrammes());

  const [filters, setFilters] = useState({ stageId: 'all', category: 'all', search: '' });
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState({ year: 2026, month: 11 });
  const [form, setForm] = useState({
    programmeId: '',
    date: 'Dec 21, 2026',
    reportingTime: '',
    startingTime: '',
    endingTime: '',
    stageId: '',
    controllerId: '',
    serialNumber: '1',
    specialInstructions: '',
    overrideConflicts: false
  });

  const activeStages = useMemo(() => stages.filter(s => (s.status || 'Active') === 'Active'), [stages]);
  const activeControllers = useMemo(() => controllers.filter(c => (c.status || 'Active') === 'Active'), [controllers]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const refreshAll = () => {
    setStages([...festivalStore.getProgrammeStages()]);
    setControllers([...festivalStore.getStageControllers()]);
    setEligibleComps(festivalStore.getEligibleOnStageCompetitions({ categoryFilter: 'ALL' }));
    setPendingSummary(festivalStore.getPendingStageProgrammes());
    try {
      setSchedules(festivalStore.getOnStageSchedules({}, actorInfo));
    } catch {}
  };

  useEffect(() => {
    refreshAll();
    return festivalStore.subscribe(refreshAll);
  }, []);

  useEffect(() => {
    if (!initialScheduleCompId) return;
    const firstStage = activeStages[0];
    const defaultCtrl = firstStage
      ? activeControllers.find(c => c.id === firstStage.assignedControllerId || c.stageId === firstStage.id) || activeControllers[0]
      : activeControllers[0];
    setEditingId(null);
    setErrorMsg('');
    setForm({
      programmeId: initialScheduleCompId,
      date: 'Dec 21, 2026',
      reportingTime: '',
      startingTime: '',
      endingTime: '',
      stageId: firstStage?.id || '',
      controllerId: defaultCtrl?.id || '',
      serialNumber: String(schedules.length + 1),
      specialInstructions: '',
      overrideConflicts: false
    });
    setCalendarMonth({ year: 2026, month: 11 });
    setCalendarOpen(false);
    setModalOpen(true);
    onClearInitialScheduleCompId?.();
  }, [initialScheduleCompId]);

  const openCreateModal = () => {
    const firstStage = activeStages[0];
    const defaultCtrl = firstStage
      ? activeControllers.find(c => c.id === firstStage.assignedControllerId || c.stageId === firstStage.id) || activeControllers[0]
      : activeControllers[0];
    setEditingId(null);
    setErrorMsg('');
    setForm({
      programmeId: '',
      date: 'Dec 21, 2026',
      reportingTime: '',
      startingTime: '',
      endingTime: '',
      stageId: firstStage?.id || '',
      controllerId: defaultCtrl?.id || '',
      serialNumber: String(schedules.length + 1),
      specialInstructions: '',
      overrideConflicts: false
    });
    setCalendarMonth({ year: 2026, month: 11 });
    setCalendarOpen(false);
    setModalOpen(true);
  };

  const openEditModal = (sch) => {
    setEditingId(sch.id);
    setErrorMsg('');
    const parsed = parseOffStageCalendarDate(sch.date);
    setForm({
      programmeId: sch.programmeId,
      date: sch.date ? (normalizeOffStageScheduleDate(sch.date) || sch.date) : 'Dec 21, 2026',
      reportingTime: sch.reportingTime || '',
      startingTime: sch.startingTime || sch.startTime || '',
      endingTime: sch.endingTime || sch.endTime || '',
      stageId: sch.stageId || '',
      controllerId: sch.controllerId || '',
      serialNumber: String(sch.serialNumber || 1),
      specialInstructions: sch.specialInstructions || '',
      overrideConflicts: false
    });
    setCalendarMonth(parsed ? { year: parsed.getFullYear(), month: parsed.getMonth() } : { year: 2026, month: 11 });
    setCalendarOpen(false);
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = festivalStore.upsertOnStageSchedule({ id: editingId, ...form, strictConflictCheck: true }, actorInfo);
      setModalOpen(false);
      refreshAll();
      showToast(editingId ? `Updated On Stage schedule for "${res.schedule.programmeName}".` : `Scheduled On Stage competition "${res.schedule.programmeName}".`);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save On Stage schedule.');
    }
  };

  const handleDelete = (sch) => {
    if (!window.confirm(`Remove On Stage schedule for "${sch.programmeName} (${sch.programmeCode})"?`)) return;
    try {
      festivalStore.deleteOnStageSchedule(sch.id, actorInfo);
      refreshAll();
      showToast(`Removed On Stage schedule for "${sch.programmeName}".`);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to delete schedule.');
    }
  };

  const filteredSchedules = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return (schedules || []).filter(sch => {
      if (filters.stageId !== 'all' && sch.stageId !== filters.stageId) return false;
      if (filters.category !== 'all') {
        const cat = sch.competitionCategory === 'GENERAL' ? 'General' : sch.ageCategory;
        if (String(cat || '').toLowerCase() !== filters.category.toLowerCase()) return false;
      }
      if (q) {
        return (
          String(sch.programmeName || '').toLowerCase().includes(q) ||
          String(sch.programmeCode || '').toLowerCase().includes(q) ||
          String(sch.stageName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [schedules, filters]);

  const monthCells = getMonthDays(calendarMonth.year, calendarMonth.month);
  const selectedProgMeta = eligibleComps.find(c => c.competitionId === form.programmeId || c.id === form.programmeId);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header Action Strip */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3.5 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-black flex items-center gap-2">
            <Mic className="w-3.5 h-3.5" />
            <span>Scheduled On Stage ({schedules.length} / {pendingSummary.onStageTotal})</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigatePending?.()}
            className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
          >
            Pending On Stage: {pendingSummary.onStagePendingCount} Remaining &rarr;
          </button>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 rounded-xl bg-[#E6A916] hover:bg-[#f0b52b] text-[#A91F35] text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule On Stage Programme</span>
        </button>
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-3xl p-4 border border-stone-200 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={filters.stageId}
            onChange={(e) => setFilters(prev => ({ ...prev, stageId: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Stages ({stages.length})</option>
            {stages.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            value={filters.category}
            onChange={(e) => setFilters(prev => ({ ...prev, category: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
          >
            <option value="all">All Categories</option>
            <option value="Sub Junior">Sub Junior</option>
            <option value="Junior">Junior</option>
            <option value="Senior">Senior</option>
            <option value="General">General</option>
          </select>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              placeholder="Search On Stage programme or venue..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
            />
          </div>
        </div>

        {filteredSchedules.length === 0 ? (
          <div className="py-10 text-center text-xs text-stone-500 space-y-1">
            <div className="font-bold text-stone-800 text-sm">No On Stage Programmes Scheduled Yet</div>
            <p>Click <strong>Schedule On Stage Programme</strong> or pick an event from the <strong>Pending Programmes</strong> tab.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Code &amp; Programme</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Stage &amp; Controller</th>
                  <th className="py-3 px-4">Date &amp; Time Window</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredSchedules.map((sch, idx) => (
                  <tr key={sch.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono text-stone-500">{sch.serialNumber || idx + 1}</td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-[#A91F35] mr-1.5">{sch.programmeCode}</span>
                      <span className="font-bold text-stone-900">{sch.programmeName}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-stone-700">
                      {sch.competitionCategory === 'GENERAL' ? 'General' : sch.ageCategory} • {sch.participationType}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-stone-800">{sch.stageName}</div>
                      <div className="text-[10px] text-stone-500">{sch.controllerName}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-stone-800">{sch.date}</div>
                      <div className="text-[11px] font-mono text-[#A91F35]">{sch.timeDisplay}</div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(sch)}
                          className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                          title="Edit Schedule"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sch)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          title="Delete Schedule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SCHEDULE MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 border border-stone-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-serif font-black text-base text-stone-900">
                  {editingId ? 'Edit On Stage Programme Schedule' : 'Schedule Existing On Stage Competition'}
                </h3>
                <p className="text-[11px] text-stone-500">
                  Category: STUDENTS &amp; GENERAL • Type: ON STAGE • Genuine Stage Management Integration
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {activeStages.length === 0 ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
                Please configure at least one genuine active stage in Stage Configuration first.
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">On Stage Competition *</label>
                  <select
                    required
                    disabled={Boolean(editingId)}
                    value={form.programmeId}
                    onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold disabled:opacity-70"
                  >
                    <option value="">Select Existing On Stage Competition</option>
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
                      <span className="text-stone-500 block">Code</span>
                      <strong className="font-mono text-[#A91F35]">{selectedProgMeta.code}</strong>
                    </div>
                    <div>
                      <span className="text-stone-500 block">Category</span>
                      <strong>{selectedProgMeta.competitionCategory === 'GENERAL' ? 'General' : selectedProgMeta.ageCategory}</strong>
                    </div>
                    <div>
                      <span className="text-stone-500 block">Enrolled</span>
                      <strong>{selectedProgMeta.registeredCount} Entry(ies)</strong>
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
                        value={toIsoDate(form.date)}
                        onChange={(e) => {
                          const fmt = normalizeOffStageScheduleDate(e.target.value);
                          if (fmt) setForm(prev => ({ ...prev, date: fmt }));
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setCalendarOpen(v => !v)}
                        className="p-2 rounded-xl border border-stone-300 bg-[#FAF7F0] hover:bg-stone-200"
                      >
                        <Calendar className="w-4 h-4 text-[#A91F35]" />
                      </button>
                    </div>
                    {calendarOpen && (
                      <div className="mt-2 p-3 rounded-2xl border border-stone-200 bg-white shadow-lg">
                        <div className="flex items-center justify-between mb-2">
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(m => m.month === 0 ? { year: m.year - 1, month: 11 } : { year: m.year, month: m.month - 1 })}
                            className="p-1 rounded hover:bg-stone-100"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="font-bold text-xs">{MONTH_LABELS[calendarMonth.month]} {calendarMonth.year}</span>
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(m => m.month === 11 ? { year: m.year + 1, month: 0 } : { year: m.year, month: m.month + 1 })}
                            className="p-1 rounded hover:bg-stone-100"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
                          {WEEKDAY_LABELS.map(w => <div key={w} className="font-bold text-stone-400">{w}</div>)}
                          {monthCells.map((day, idx) => (
                            day ? (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  const iso = `${calendarMonth.year}-${String(calendarMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                                  const fmt = normalizeOffStageScheduleDate(iso);
                                  if (fmt) setForm(prev => ({ ...prev, date: fmt }));
                                  setCalendarOpen(false);
                                }}
                                className="py-1 rounded hover:bg-[#A91F35] hover:text-white font-semibold"
                              >
                                {day}
                              </button>
                            ) : <div key={idx} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Serial / Order No.</label>
                    <input
                      type="number"
                      min="1"
                      value={form.serialNumber}
                      onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Reporting Time *</label>
                    <input
                      type="text"
                      required
                      value={form.reportingTime}
                      onChange={(e) => setForm({ ...form, reportingTime: e.target.value })}
                      placeholder="09:00 AM"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Starting Time *</label>
                    <input
                      type="text"
                      required
                      value={form.startingTime}
                      onChange={(e) => setForm({ ...form, startingTime: e.target.value })}
                      placeholder="09:30 AM"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Ending Time *</label>
                    <input
                      type="text"
                      required
                      value={form.endingTime}
                      onChange={(e) => setForm({ ...form, endingTime: e.target.value })}
                      placeholder="11:00 AM"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Stage / Venue *</label>
                    <select
                      required
                      value={form.stageId}
                      onChange={(e) => {
                        const sid = e.target.value;
                        const st = activeStages.find(s => s.id === sid);
                        const ctrl = activeControllers.find(c => c.id === st?.assignedControllerId || c.stageId === sid);
                        setForm(prev => ({ ...prev, stageId: sid, controllerId: ctrl?.id || prev.controllerId }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
                    >
                      <option value="">Select Genuine Stage</option>
                      {activeStages.map(s => {
                        const stCtrl = activeControllers.find(c => c.id === s.assignedControllerId || c.stageId === s.id);
                        return (
                          <option key={s.id} value={s.id}>
                            {s.code || s.id} — {s.name}{stCtrl ? ` (Controller: ${stCtrl.name})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">Assigned Stage Controller *</label>
                    <select
                      required
                      value={form.controllerId}
                      onChange={(e) => setForm({ ...form, controllerId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-semibold"
                    >
                      <option value="">Select Active Stage Controller</option>
                      {activeControllers.map(c => {
                        const ctrlStage = activeStages.find(s => s.id === c.stageId || s.assignedControllerId === c.id);
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.loginUsername}){ctrlStage ? ` • ${ctrlStage.name}` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1">Special Instructions</label>
                  <input
                    type="text"
                    value={form.specialInstructions}
                    onChange={(e) => setForm({ ...form, specialInstructions: e.target.value })}
                    placeholder="Optional stage or reporting desk notes..."
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                  />
                </div>

                <label className="flex items-center gap-2 text-[11px] font-semibold text-stone-600">
                  <input
                    type="checkbox"
                    checked={form.overrideConflicts}
                    onChange={(e) => setForm({ ...form, overrideConflicts: e.target.checked })}
                  />
                  <span>Allow overlapping schedule slot if simultaneous stage activity is intentional</span>
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                  <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold text-stone-700">
                    Cancel
                  </button>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-[#A91F35] text-white font-black cursor-pointer">
                    {editingId ? 'Update On Stage Schedule' : 'Save On Stage Schedule'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
