import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, Plus, Edit2, Trash2, Users, UserPlus, CheckCircle2,
  AlertTriangle, X, Download, Printer, Eye, EyeOff, FileText, History,
  Layers, ShieldCheck, Upload, Sparkles
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import {
  exportStudentProgrammesPdf,
  exportProgrammeDirectoryPdf,
  exportGeneralRosterPdf
} from '../services/programmeReportPdfService';

const TYPE_META = {
  ON_STAGE: { label: 'ON STAGE', badge: 'bg-[#A91F35] text-white' },
  OFF_STAGE: { label: 'OFF STAGE', badge: 'bg-white text-[#A91F35] border border-[#A91F35]' },
  GENERAL: { label: 'GENERAL PROGRAMMES', badge: 'bg-[#E6A916] text-[#1c1917]' }
};

export default function CentralProgrammeManagement({ userSession, portalRole = 'MAIN_ADMIN' }) {
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'students' | 'general' | 'verification' | 'reports'
  const [storeTick, setStoreTick] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'ON_STAGE' | 'OFF_STAGE' | 'GENERAL'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [generalTeamTab, setGeneralTeamTab] = useState('team-1');
  const [studentViewTeam, setStudentViewTeam] = useState('all');
  const [studentViewCat, setStudentViewCat] = useState('all');

  // Modals
  const [isAddEditOpen, setIsAddEditOpen] = useState(false);
  const [editingProg, setEditingProg] = useState(null);
  const [progForm, setProgForm] = useState({
    officialName: '',
    programmeType: 'ON_STAGE',
    applicableCategory: 'Sub Junior',
    teamScope: 'BOTH',
    instructions: '',
    publicationStatus: 'DRAFT'
  });

  const [assignModalProg, setAssignModalProg] = useState(null);
  const [selectedStudentIdsForAssign, setSelectedStudentIdsForAssign] = useState([]);
  const [assignSearch, setAssignSearch] = useState('');

  const [generalMemberModal, setGeneralMemberModal] = useState(null);
  const [selectedGeneralProgId, setSelectedGeneralProgId] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [manualMatchChoice, setManualMatchChoice] = useState({});
  const [renameModalFlag, setRenameModalFlag] = useState(null);
  const [unifiedTitleInput, setUnifiedTitleInput] = useState('');
  const [viewStudentsProg, setViewStudentsProg] = useState(null);

  const [toast, setToast] = useState(null);
  const [formError, setFormError] = useState('');

  const actorInfo = useMemo(() => ({
    name: userSession?.user || userSession?.name || (portalRole === 'CONVENER' ? 'Festival Convener' : 'Main Admin'),
    role: userSession?.role || portalRole,
    portalRole
  }), [userSession, portalRole]);

  useEffect(() => {
    const unsub = festivalStore.subscribe(() => setStoreTick(t => t + 1));
    return () => unsub();
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Live centralized reads
  const stats = useMemo(() => festivalStore.getCentralProgrammeStats(), [storeTick]);
  const allStudents = useMemo(() => festivalStore.getStudents({}), [storeTick]);
  const programmes = useMemo(() => festivalStore.getCentralProgrammes({
    query: searchQuery,
    programmeType: typeFilter,
    category: categoryFilter,
    teamId: teamFilter,
    publicationStatus: statusFilter
  }), [storeTick, searchQuery, typeFilter, categoryFilter, teamFilter, statusFilter]);

  const allCentralProgrammes = useMemo(() => festivalStore.getCentralProgrammes({}), [storeTick]);
  const reviews = useMemo(() => festivalStore.getCentralProgrammeReviews(), [storeTick]);
  const historyLogs = useMemo(() => festivalStore.getCentralProgrammeHistory(), [storeTick]);
  const importPreview = useMemo(() => festivalStore.getProgrammeBookImportPreview(), [storeTick]);

  const studentAllocations = useMemo(() => {
    return festivalStore.getStudentWiseCentralAllocations({
      teamId: studentViewTeam,
      category: studentViewCat,
      publishedOnly: false
    }).filter(row => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        row.name.toLowerCase().includes(q) ||
        (row.chestNo || '').toLowerCase().includes(q) ||
        row.onStage.some(p => p.officialName.toLowerCase().includes(q)) ||
        row.offStage.some(p => p.officialName.toLowerCase().includes(q)) ||
        row.general.some(p => p.officialName.toLowerCase().includes(q))
      );
    });
  }, [storeTick, studentViewTeam, studentViewCat, searchQuery]);

  const generalRoster = useMemo(() => {
    return festivalStore.getGeneralProgrammesTeamRoster(generalTeamTab, { publishedOnly: false });
  }, [storeTick, generalTeamTab]);

  // Handlers
  const openAddProgramme = () => {
    setEditingProg(null);
    setProgForm({
      officialName: '',
      programmeType: 'ON_STAGE',
      applicableCategory: 'Sub Junior',
      teamScope: 'BOTH',
      instructions: '',
      publicationStatus: 'DRAFT'
    });
    setFormError('');
    setIsAddEditOpen(true);
  };

  const openEditProgramme = (prog) => {
    setEditingProg(prog);
    setProgForm({
      officialName: prog.officialName,
      programmeType: prog.programmeType,
      applicableCategory: prog.applicableCategory,
      teamScope: prog.teamScope || 'BOTH',
      instructions: prog.instructions || '',
      publicationStatus: prog.publicationStatus || 'DRAFT'
    });
    setFormError('');
    setIsAddEditOpen(true);
  };

  const handleSaveProgramme = (e) => {
    e.preventDefault();
    setFormError('');
    try {
      if (editingProg) {
        festivalStore.updateCentralProgramme(editingProg.id, progForm, actorInfo);
        showToast(`Updated "${progForm.officialName}" (previous snapshot saved in history).`);
      } else {
        festivalStore.addCentralProgramme(progForm, actorInfo);
        showToast(`Created "${progForm.officialName}" in central database.`);
      }
      setIsAddEditOpen(false);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    try {
      festivalStore.deleteCentralProgramme(deleteTarget.id, actorInfo);
      showToast(`Deleted "${deleteTarget.officialName}" (archived in audit history).`);
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openAssignModal = (prog) => {
    setAssignModalProg(prog);
    setSelectedStudentIdsForAssign([]);
    setAssignSearch('');
    setFormError('');
  };

  const eligibleStudentsForAssign = useMemo(() => {
    if (!assignModalProg) return [];
    const alreadyIds = new Set((assignModalProg.assignedStudents || []).map(a => a.studentId));
    return allStudents.filter(s => {
      if (alreadyIds.has(s.id)) return false;
      if (assignModalProg.programmeType !== 'GENERAL' && assignModalProg.applicableCategory !== 'General') {
        if (s.classCategory !== assignModalProg.applicableCategory) return false;
      }
      if (assignModalProg.teamScope && assignModalProg.teamScope !== 'BOTH') {
        if (s.teamId !== assignModalProg.teamScope) return false;
      }
      if (assignSearch.trim()) {
        const q = assignSearch.toLowerCase();
        return s.name.toLowerCase().includes(q) || (s.chestNo || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [assignModalProg, allStudents, assignSearch]);

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!assignModalProg || selectedStudentIdsForAssign.length === 0) return;
    try {
      const res = festivalStore.assignMultipleStudentsToCentralProgramme(
        assignModalProg.id,
        selectedStudentIdsForAssign,
        actorInfo
      );
      showToast(`Assigned ${res.addedCount} student(s) to "${assignModalProg.officialName}".`);
      setAssignModalProg(null);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleImportPdfDraft = () => {
    try {
      const res = festivalStore.importProgrammeBookAsDraft(actorInfo);
      showToast(
        `Imported ${res.importMeta.programmesCreated} programmes as DRAFT (${res.importMeta.matchedStudentsCount} matched, ${res.importMeta.unmatchedStudentsCount} manual review).`
      );
      setActiveTab('verification');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleBulkPublish = (publishBool) => {
    try {
      const res = festivalStore.bulkPublishCentralProgrammes(null, publishBool, actorInfo);
      showToast(
        publishBool
          ? `Published ${res.updatedCount} programme(s) to Team Leader & Student portals.`
          : `Reverted ${res.updatedCount} programme(s) to Draft.`
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResolveReview = (reviewId, payload) => {
    try {
      const res = festivalStore.resolveCentralProgrammeReview(reviewId, payload, actorInfo);
      showToast(res.review.resolution || 'Verification entry updated.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const exportCsv = (filename, headers, rows) => {
    const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generalProgrammesList = useMemo(
    () => allCentralProgrammes.filter(p => p.programmeType === 'GENERAL'),
    [allCentralProgrammes]
  );

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-500'
              : 'bg-emerald-900 text-white border-emerald-500'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 text-rose-300" /> : <CheckCircle2 className="w-4 h-4 text-emerald-300" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-[#A91F35] text-white text-[10px] font-black uppercase tracking-wider">
              Central Programme Database
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#E6A916]/20 text-[#A91F35] text-[10px] font-bold">
              Synced: Admin • Convener • Team Leader • Student
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-serif font-black text-stone-900">
            Central Programme Management & Student Allocation
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">
            Single Firebase-backed allocation engine for ON STAGE, OFF STAGE & GENERAL PROGRAMMES. Drafts stay private until published.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!stats.hasImportedPdf && (
            <button
              onClick={handleImportPdfDraft}
              className="px-3.5 py-2 rounded-xl bg-[#E6A916] hover:bg-[#d69b0f] text-[#1c1917] text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import PDF Programme Book (Draft)</span>
            </button>
          )}
          {stats.draftCount > 0 && (
            <button
              onClick={() => handleBulkPublish(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Publish All Drafts ({stats.draftCount})</span>
            </button>
          )}
          <button
            onClick={openAddProgramme}
            className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8a182b] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Programme</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Programmes', val: stats.totalProgrammes, sub: `${stats.publishedCount} Published • ${stats.draftCount} Draft`, tone: 'border-stone-200 bg-white' },
          { label: 'A. ON STAGE', val: stats.onStageCount, sub: `${stats.totalOnStageEntries} student entries`, tone: 'border-[#A91F35]/25 bg-rose-50/40' },
          { label: 'B. OFF STAGE', val: stats.offStageCount, sub: `${stats.totalOffStageEntries} student entries`, tone: 'border-stone-200 bg-white' },
          { label: 'C. GENERAL', val: stats.generalCount, sub: `${stats.totalGeneralEntries} team entries`, tone: 'border-[#E6A916]/40 bg-amber-50/50' },
          { label: 'Published Live', val: stats.publishedCount, sub: 'Visible to Teams & Students', tone: 'border-emerald-200 bg-emerald-50/40' },
          { label: 'Pending Review', val: stats.pendingFlagsCount, sub: `${stats.unmatchedCount} unmatched student(s)`, tone: stats.pendingFlagsCount > 0 ? 'border-amber-300 bg-amber-50' : 'border-stone-200 bg-white' }
        ].map((k, i) => (
          <div key={i} className={`rounded-2xl p-3.5 border shadow-2xs ${k.tone}`}>
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">{k.label}</div>
            <div className="text-xl font-black text-stone-900 mt-0.5">{k.val}</div>
            <div className="text-[10px] text-stone-600 mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-stone-200 shadow-2xs">
        {[
          { id: 'directory', label: 'Programmes (On/Off/General)', icon: Layers },
          { id: 'students', label: 'Student-Wise Allocations', icon: Users },
          { id: 'general', label: 'General Programmes (Team Roster)', icon: Sparkles },
          { id: 'verification', label: `PDF Import & Verification (${stats.pendingFlagsCount})`, icon: AlertTriangle },
          { id: 'reports', label: 'Reports & History', icon: FileText }
        ].map(t => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? 'bg-[#A91F35] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-[#F7F3E9] hover:text-[#A91F35]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: PROGRAMMES DIRECTORY                                           */}
      {/* ===================================================================== */}
      {activeTab === 'directory' && (
        <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-4">
          {/* Type Pills (Strict Separation A/B/C) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: `All (${stats.totalProgrammes})` },
                { id: 'ON_STAGE', label: `A. ON STAGE (${stats.onStageCount})` },
                { id: 'OFF_STAGE', label: `B. OFF STAGE (${stats.offStageCount})` },
                { id: 'GENERAL', label: `C. GENERAL PROGRAMMES (${stats.generalCount})` }
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => setTypeFilter(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    typeFilter === p.id
                      ? 'bg-[#E6A916] text-[#1c1917] shadow-2xs'
                      : 'bg-[#F7F3E9] text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {stats.publishedCount > 0 && (
              <button
                onClick={() => handleBulkPublish(false)}
                className="px-3 py-1.5 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-100 text-[11px] font-bold cursor-pointer"
              >
                Unpublish All
              </button>
            )}
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search programme or student..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs focus:outline-none focus:border-[#A91F35]"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold text-stone-700"
            >
              <option value="all">All Categories</option>
              <option value="Sub Junior">Sub Junior</option>
              <option value="Junior">Junior</option>
              <option value="Senior">Senior</option>
              <option value="General">General</option>
            </select>

            <select
              value={teamFilter}
              onChange={e => setTeamFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold text-stone-700"
            >
              <option value="all">All Teams</option>
              <option value="team-1">Team 01 – Dazzlers</option>
              <option value="team-2">Team 02 – Dynamos</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold text-stone-700"
            >
              <option value="all">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>

          {/* Table */}
          {programmes.length === 0 ? (
            <div className="p-10 text-center rounded-2xl border border-dashed border-stone-200 bg-[#F7F3E9]/40 space-y-3">
              <Layers className="w-10 h-10 text-stone-300 mx-auto" />
              <div className="text-sm font-bold text-stone-800">
                {stats.totalProgrammes === 0
                  ? 'No programmes imported or added yet'
                  : 'No programmes match your filters'}
              </div>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                {stats.totalProgrammes === 0
                  ? 'Inspect the PDF Import Preview in the "PDF Import & Verification" tab before importing the official Team Programme Book allocations as Draft.'
                  : 'Try adjusting your search or filter criteria.'}
              </p>
              {stats.totalProgrammes === 0 && (
                <button
                  onClick={() => setActiveTab('verification')}
                  className="px-4 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold cursor-pointer"
                >
                  Open PDF Import Preview
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-stone-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Official Programme</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Team Scope</th>
                    <th className="py-3 px-3">Assigned Students</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {programmes.map(p => {
                    const tm = TYPE_META[p.programmeType] || TYPE_META.ON_STAGE;
                    const assigned = p.assignedStudents || [];
                    const dazzlersCount = assigned.filter(a => a.teamId === 'team-1').length;
                    const dynamosCount = assigned.filter(a => a.teamId === 'team-2').length;

                    return (
                      <tr key={p.id} className="hover:bg-stone-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-stone-900">{p.officialName}</div>
                          {p.instructions && (
                            <div className="text-[10px] text-stone-500 mt-0.5 line-clamp-1">{p.instructions}</div>
                          )}
                          {p.flaggedNote && (
                            <div className="text-[10px] text-amber-700 font-semibold mt-0.5">{p.flaggedNote}</div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black whitespace-nowrap ${tm.badge}`}>
                            {tm.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-stone-700 whitespace-nowrap">{p.applicableCategory}</td>
                        <td className="py-3 px-3 text-stone-600 whitespace-nowrap">
                          {p.teamScope === 'team-1' ? 'Team 01 – Dazzlers' : p.teamScope === 'team-2' ? 'Team 02 – Dynamos' : 'All Teams'}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => setViewStudentsProg(p)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-[11px] cursor-pointer"
                          >
                            <Users className="w-3 h-3 text-[#A91F35]" />
                            <span>{assigned.length}</span>
                            {assigned.length > 0 && (
                              <span className="text-[10px] text-stone-500 font-normal">
                                (Daz {dazzlersCount} / Dyn {dynamosCount})
                              </span>
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => festivalStore.setCentralProgrammePublication(p.id, p.publicationStatus !== 'PUBLISHED', actorInfo)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black cursor-pointer flex items-center gap-1 ${
                              p.publicationStatus === 'PUBLISHED'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                            }`}
                          >
                            {p.publicationStatus === 'PUBLISHED' ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            <span>{p.publicationStatus}</span>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openAssignModal(p)}
                              title="Assign Students"
                              className="p-1.5 rounded-lg text-[#A91F35] hover:bg-rose-50 cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => openEditProgramme(p)}
                              title="Edit Programme"
                              className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(p)}
                              title="Delete Programme"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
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

      {/* ===================================================================== */}
      {/* TAB 2: STUDENT-WISE ALLOCATIONS                                       */}
      {/* ===================================================================== */}
      {activeTab === 'students' && (
        <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Filter student, chest no, item..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs"
                />
              </div>
              <select
                value={studentViewTeam}
                onChange={e => setStudentViewTeam(e.target.value)}
                className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold"
              >
                <option value="all">All Teams (46 Students)</option>
                <option value="team-1">Team 01 – Dazzlers (23)</option>
                <option value="team-2">Team 02 – Dynamos (23)</option>
              </select>
              <select
                value={studentViewCat}
                onChange={e => setStudentViewCat(e.target.value)}
                className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold"
              >
                <option value="all">All Categories</option>
                <option value="Sub Junior">Sub Junior</option>
                <option value="Junior">Junior</option>
                <option value="Senior">Senior</option>
              </select>
            </div>

            <button
              onClick={() => exportStudentProgrammesPdf({
                title: 'All Students — Official Programme Allocations',
                subtitle: `Showing ${studentAllocations.length} students`,
                studentRows: studentAllocations
              })}
              className="px-3.5 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {studentAllocations.map(row => (
              <div key={row.studentId} className="p-4 rounded-2xl border border-stone-200 bg-[#F7F3E9]/30 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-[#A91F35] text-white font-mono text-[11px] font-black">
                      {row.chestNo}
                    </span>
                    <span className="font-bold text-stone-900 text-sm">{row.name}</span>
                    <span className="text-[11px] font-semibold text-stone-500">({row.studentId})</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-[10px] font-bold text-stone-700">
                      {row.teamName}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                      {row.category}
                    </span>
                    {row.pendingFlagsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 text-[10px] font-black flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Margin Note Pending Confirmation
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] font-bold text-stone-500">
                    ON STAGE: {row.onStage.length} • OFF STAGE: {row.offStage.length} • GENERAL: {row.general.length}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                    <div className="text-[10px] font-black uppercase text-[#A91F35] mb-1">A. ON STAGE ({row.onStage.length})</div>
                    {row.onStage.length === 0 ? (
                      <span className="text-[11px] italic text-stone-500">
                        {row.isExplicitNilOnStage ? 'Nil (As per source PDF)' : 'None'}
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {row.onStage.map(p => (
                          <span key={p.programmeId} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#A91F35] text-white text-[10px] font-semibold">
                            {p.officialName}
                            {p.publicationStatus !== 'PUBLISHED' && <span className="opacity-75 text-[9px]">(Draft)</span>}
                            <button
                              onClick={() => festivalStore.removeStudentFromCentralProgramme(p.programmeId, row.studentId, actorInfo)}
                              className="hover:text-amber-300 cursor-pointer"
                              title="Remove"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                    <div className="text-[10px] font-black uppercase text-stone-700 mb-1">B. OFF STAGE ({row.offStage.length})</div>
                    {row.offStage.length === 0 ? (
                      <span className="text-[11px] italic text-stone-400">None</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {row.offStage.map(p => (
                          <span key={p.programmeId} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#A91F35] text-[#A91F35] text-[10px] font-semibold">
                            {p.officialName}
                            {p.publicationStatus !== 'PUBLISHED' && <span className="text-stone-400 text-[9px]">(Draft)</span>}
                            <button
                              onClick={() => festivalStore.removeStudentFromCentralProgramme(p.programmeId, row.studentId, actorInfo)}
                              className="hover:text-rose-900 cursor-pointer"
                              title="Remove"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                    <div className="text-[10px] font-black uppercase text-amber-800 mb-1">C. GENERAL ({row.general.length})</div>
                    {row.general.length === 0 ? (
                      <span className="text-[11px] italic text-stone-400">No programme marked</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {row.general.map(p => (
                          <span key={p.programmeId} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E6A916]/25 text-[#1c1917] text-[10px] font-bold">
                            {p.officialName}
                            {p.publicationStatus !== 'PUBLISHED' && <span className="text-stone-500 text-[9px]">(Draft)</span>}
                            <button
                              onClick={() => festivalStore.removeStudentFromCentralProgramme(p.programmeId, row.studentId, actorInfo)}
                              className="hover:text-[#A91F35] cursor-pointer"
                              title="Remove"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: GENERAL PROGRAMMES (SEPARATE TEAM-WISE ROSTER)                 */}
      {/* ===================================================================== */}
      {activeTab === 'general' && (
        <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-serif font-black text-stone-900">
                General Programmes — Team-Wise 23-Member Allocation Roster
              </h3>
              <p className="text-xs text-stone-600">
                Strict official serial order preserved per team. Members without entries explicitly display &ldquo;No programme marked&rdquo;.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-xl bg-[#F7F3E9] p-1 border border-stone-200 text-xs font-bold">
                <button
                  onClick={() => setGeneralTeamTab('team-1')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${generalTeamTab === 'team-1' ? 'bg-[#A91F35] text-white shadow-2xs' : 'text-stone-700'}`}
                >
                  Team 01 – Dazzlers (23)
                </button>
                <button
                  onClick={() => setGeneralTeamTab('team-2')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${generalTeamTab === 'team-2' ? 'bg-[#A91F35] text-white shadow-2xs' : 'text-stone-700'}`}
                >
                  Team 02 – Dynamos (23)
                </button>
              </div>
              <button
                onClick={() => exportGeneralRosterPdf({
                  teamName: generalTeamTab === 'team-1' ? 'Team 01 – Dazzlers' : 'Team 02 – Dynamos',
                  rosterRows: generalRoster
                })}
                className="px-3 py-2 rounded-xl bg-[#E6A916] text-[#1c1917] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Roster PDF</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200 overflow-hidden">
            {generalRoster.map(row => (
              <div key={`${row.serialNo}-${row.pdfName}`} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-stone-50/70">
                <div className="flex items-center gap-3 min-w-[230px]">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                    row.assignedGeneralProgrammes.length > 0
                      ? 'bg-[#A91F35] text-white'
                      : 'bg-stone-200 text-stone-600'
                  }`}>
                    {row.serialNo}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-stone-900">{row.officialName}</div>
                    <div className="text-[10px] text-stone-500">
                      {row.chestNo ? `${row.chestNo} • ` : ''}{row.category}
                      {row.pdfName !== row.officialName && row.matched ? ` (PDF: ${row.pdfName})` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex-1 flex flex-wrap items-center gap-1.5">
                  {row.assignedGeneralProgrammes.length === 0 ? (
                    <span className="text-xs italic text-stone-400">No programme marked</span>
                  ) : (
                    row.assignedGeneralProgrammes.map(gp => (
                      <span
                        key={gp.programmeId}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-[#A91F35] text-[11px] font-bold"
                      >
                        {gp.officialName}
                        {gp.publicationStatus !== 'PUBLISHED' && <span className="text-[9px] text-stone-400">(Draft)</span>}
                        {row.studentId && (
                          <button
                            onClick={() => festivalStore.removeStudentFromCentralProgramme(gp.programmeId, row.studentId, actorInfo)}
                            className="hover:text-rose-900 cursor-pointer"
                            title="Remove General Programme"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))
                  )}
                </div>

                {row.studentId && (
                  <button
                    onClick={() => {
                      setGeneralMemberModal(row);
                      setSelectedGeneralProgId(generalProgrammesList[0]?.id || '');
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-stone-200 hover:border-[#A91F35] text-xs font-bold text-stone-700 hover:text-[#A91F35] shrink-0 cursor-pointer"
                  >
                    + Assign General
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: PDF IMPORT PREVIEW & DATA VERIFICATION                         */}
      {/* ===================================================================== */}
      {activeTab === 'verification' && (
        <div className="space-y-4">
          {/* Dry-Run Import Preview Summary */}
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-serif font-black text-stone-900">
                  Official PDF Import Preview — {importPreview.sourceDocument}
                </h3>
                <p className="text-xs text-stone-600">
                  Matches students against official database using Team + Category + Name (never first name alone). Official student records are never modified.
                </p>
              </div>
              <button
                onClick={handleImportPdfDraft}
                className="px-4 py-2.5 rounded-xl bg-[#A91F35] hover:bg-[#8a182b] text-white text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{stats.hasImportedPdf ? 'Re-Sync Draft Import (Backup First)' : 'Backup & Import as Draft'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#F7F3E9] border border-stone-200">
                <div className="text-[10px] font-bold text-stone-500 uppercase">PDF Students Listed</div>
                <div className="text-lg font-black text-stone-900">{importPreview.totals.pdfStudentsListed} / {importPreview.totals.dbStudentsAvailable}</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">Confidently Matched</div>
                <div className="text-lg font-black text-emerald-900">{importPreview.totals.matchedCount}</div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-[10px] font-bold text-amber-800 uppercase">Manual Match Review</div>
                <div className="text-lg font-black text-amber-900">{importPreview.totals.unmatchedCount}</div>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                <div className="text-[10px] font-bold text-[#A91F35] uppercase">Entry Totals (PDF)</div>
                <div className="text-xs font-black text-stone-900 mt-1">
                  ON {importPreview.totals.totalOnStageEntries} · OFF {importPreview.totals.totalOffStageEntries} · GEN {importPreview.totals.totalGeneralEntries}
                </div>
              </div>
            </div>

            {/* Duplicate First-Name Separation Proof */}
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
              <div className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Duplicate First-Name Separation Verification (Zero Cross-Team Collisions)</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                {importPreview.duplicateFirstNameChecks.map(d => (
                  <div key={d.firstName} className="p-2 rounded-xl bg-white border border-stone-200">
                    <span className="font-black uppercase text-[#A91F35]">{d.firstName}:</span>{' '}
                    {d.occurrences.map((o, idx) => (
                      <span key={idx}>
                        {idx > 0 ? ' vs ' : ''}
                        <strong>{o.pdfName}</strong> ({o.teamName} {o.category} &rarr; <code>{o.matchedStudentId}</code>)
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Unmatched Records / Manual Review & Flagged Page 18 Notes */}
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-3">
            <h3 className="text-base font-serif font-black text-stone-900">
              Unmatched Records & Page 18 Data Verification Flags
            </h3>

            {reviews.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500 bg-[#F7F3E9]/50 rounded-2xl border border-dashed border-stone-200">
                Import the Programme Book as Draft to populate interactive resolution cards, or inspect the {importPreview.unmatchedRecords.length} unmatched & {importPreview.flaggedNotes.length} verification items previewed above.
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map(rev => (
                  <div key={rev.id} className={`p-4 rounded-2xl border ${rev.status === 'PENDING' ? 'bg-amber-50/70 border-amber-300' : 'bg-stone-50 border-stone-200'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            rev.status === 'PENDING' ? 'bg-amber-200 text-amber-950' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {rev.status}
                          </span>
                          <span className="text-xs font-black text-stone-900">{rev.title}</span>
                        </div>
                        <p className="text-xs text-stone-600 mt-1">{rev.description}</p>
                        {rev.resolution && (
                          <p className="text-xs font-bold text-emerald-800 mt-1">Resolution: {rev.resolution}</p>
                        )}
                      </div>
                    </div>

                    {rev.status === 'PENDING' && rev.flagType === 'UNMATCHED_STUDENT' && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-2">
                        <select
                          value={manualMatchChoice[rev.id] || rev.suggestedStudents?.[0]?.id || ''}
                          onChange={e => setManualMatchChoice({ ...manualMatchChoice, [rev.id]: e.target.value })}
                          className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
                        >
                          <option value="">Select official DB student...</option>
                          {allStudents
                            .filter(s => s.teamId === rev.teamId)
                            .map(s => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.id} • {s.chestNo} • {s.classCategory})
                              </option>
                            ))}
                        </select>
                        <button
                          onClick={() => {
                            const chosen = manualMatchChoice[rev.id] || rev.suggestedStudents?.[0]?.id;
                            if (!chosen) return showToast('Please select a student record first.', 'error');
                            handleResolveReview(rev.id, { action: 'CONFIRM_MATCH', studentId: chosen });
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm Match & Import Allocations
                        </button>
                      </div>
                    )}

                    {rev.status === 'PENDING' && rev.flagType === 'HANDWRITTEN_MARGIN_ITEM' && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => handleResolveReview(rev.id, { action: 'CONFIRM_ADD' })}
                          className="px-3.5 py-1.5 rounded-xl bg-[#A91F35] text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm & Add &ldquo;Ibarath Reading&rdquo; (ON STAGE)
                        </button>
                        <button
                          onClick={() => handleResolveReview(rev.id, { action: 'DISMISS' })}
                          className="px-3.5 py-1.5 rounded-xl bg-white border border-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                        >
                          Keep Excluded (Do Not Add)
                        </button>
                      </div>
                    )}

                    {rev.status === 'PENDING' && rev.flagType === 'PROGRAMME_NAMING_DIFFERENCE' && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => handleResolveReview(rev.id, { action: 'KEEP_SEPARATE' })}
                          className="px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-bold cursor-pointer"
                        >
                          Keep Both Separate as Supplied
                        </button>
                        <button
                          onClick={() => {
                            setRenameModalFlag(rev);
                            setUnifiedTitleInput(rev.variantB.name);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-white border border-stone-300 text-stone-800 text-xs font-bold cursor-pointer"
                        >
                          Unify / Rename Official Title
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: REPORTS & ALLOCATION AUDIT HISTORY                             */}
      {/* ===================================================================== */}
      {activeTab === 'reports' && (
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-4">
            <div>
              <h3 className="text-base font-serif font-black text-stone-900">
                Printable Programme Allocation Reports (PDF & CSV)
              </h3>
              <p className="text-xs text-stone-600">
                Export official student-wise, team-wise, category-wise, ON/OFF/General, and exception reports.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  title: 'All Students & Their Programmes',
                  desc: 'Complete 46-student dossier grouped by Team and Category.',
                  onPdf: () => exportStudentProgrammesPdf({ title: 'All Students & Their Programmes', studentRows: festivalStore.getStudentWiseCentralAllocations({}) })
                },
                {
                  title: 'Team-Wise Programme Allocation',
                  desc: 'Dazzlers & Dynamos full student-wise lists.',
                  onPdf: () => exportStudentProgrammesPdf({ title: 'Team-Wise Programme Allocations', studentRows: festivalStore.getStudentWiseCentralAllocations({ teamId: teamFilter }) })
                },
                {
                  title: 'Category-Wise Programme Allocation',
                  desc: 'Sub Junior, Junior & Senior itemized student allocations.',
                  onPdf: () => exportProgrammeDirectoryPdf({ title: 'Category-Wise Programme Directory', programmes: allCentralProgrammes })
                },
                {
                  title: 'ON STAGE Programme List',
                  desc: 'All ON STAGE items with participating students.',
                  onPdf: () => exportProgrammeDirectoryPdf({ title: 'ON STAGE Programme List', programmes: allCentralProgrammes.filter(p => p.programmeType === 'ON_STAGE') })
                },
                {
                  title: 'OFF STAGE Programme List',
                  desc: 'All OFF STAGE items with participating students.',
                  onPdf: () => exportProgrammeDirectoryPdf({ title: 'OFF STAGE Programme List', programmes: allCentralProgrammes.filter(p => p.programmeType === 'OFF_STAGE') })
                },
                {
                  title: 'General Programme Allocation',
                  desc: 'Team-wise 23-member General Programmes roster.',
                  onPdf: () => exportGeneralRosterPdf({ teamName: 'Team 01 – Dazzlers & Team 02 – Dynamos', rosterRows: [...festivalStore.getGeneralProgrammesTeamRoster('team-1'), ...festivalStore.getGeneralProgrammesTeamRoster('team-2')] })
                },
                {
                  title: 'Students With No / Nil Allocation',
                  desc: 'Students with 0 ON STAGE, 0 OFF STAGE, or 0 total allocations.',
                  onPdf: () => exportStudentProgrammesPdf({
                    title: 'Students With Missing / Explicit Nil Stage Allocations',
                    studentRows: festivalStore.getStudentWiseCentralAllocations({}).filter(r => r.onStage.length === 0 || r.offStage.length === 0 || (r.onStage.length + r.offStage.length + r.general.length) === 0)
                  })
                },
                {
                  title: 'Unmatched & Pending Review CSV',
                  desc: 'Export all unmatched student match reviews and Page 18 confirmation flags.',
                  onPdf: () => exportCsv(
                    'Dalenzia_2K26_Pending_Verification_Flags.csv',
                    ['ID', 'Type', 'Status', 'Team', 'Category', 'Name/Title', 'Description', 'Resolution'],
                    reviews.map(r => [r.id, r.flagType, r.status, r.teamName, r.category, r.title, r.description, r.resolution || 'Pending'])
                  )
                }
              ].map((rep, idx) => (
                <div key={idx} className="p-4 rounded-2xl border border-stone-200 bg-[#F7F3E9]/40 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-stone-900">{rep.title}</div>
                    <div className="text-[11px] text-stone-600 mt-1">{rep.desc}</div>
                  </div>
                  <button
                    onClick={rep.onPdf}
                    className="px-3 py-1.5 rounded-xl bg-[#A91F35] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Report</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Allocation & Audit History */}
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#A91F35]" />
              <h3 className="text-base font-serif font-black text-stone-900">
                Programme Allocation & Publication History ({historyLogs.length})
              </h3>
            </div>
            {historyLogs.length === 0 ? (
              <div className="text-xs text-stone-500 p-4 rounded-xl bg-stone-50">No allocation history recorded yet.</div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {historyLogs.map(h => (
                  <div key={h.id} className="p-3 rounded-xl border border-stone-200 bg-stone-50/70 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#A91F35]/10 text-[#A91F35] font-mono text-[10px] font-black">{h.action}</span>
                        <span className="font-bold text-stone-900">{h.programmeName}</span>
                      </div>
                      <div className="text-stone-600 mt-0.5">{h.details}</div>
                      {h.previousSnapshot && (
                        <div className="text-[10px] text-stone-500 mt-0.5">
                          Preserved previous snapshot: {h.previousSnapshot.officialName} ({h.previousSnapshot.assignedStudents?.length || 0} students, {h.previousSnapshot.publicationStatus})
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-500 font-mono text-right shrink-0">
                      <div>{h.actor} ({h.portalRole})</div>
                      <div>{new Date(h.timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ADD / EDIT CENTRAL PROGRAMME                                   */}
      {/* ===================================================================== */}
      {isAddEditOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-serif font-black text-stone-900">
                {editingProg ? 'Edit Programme' : 'Add New Programme'}
              </h3>
              <button onClick={() => setIsAddEditOpen(false)} className="p-1.5 rounded-xl hover:bg-stone-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">{formError}</div>
            )}

            <form onSubmit={handleSaveProgramme} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">Official Programme Name *</label>
                <input
                  type="text"
                  required
                  value={progForm.officialName}
                  onChange={e => setProgForm({ ...progForm, officialName: e.target.value })}
                  placeholder="Enter exact official programme name"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Programme Type *</label>
                  <select
                    value={progForm.programmeType}
                    onChange={e => {
                      const nextType = e.target.value;
                      setProgForm({
                        ...progForm,
                        programmeType: nextType,
                        applicableCategory: nextType === 'GENERAL' ? 'General' : (progForm.applicableCategory === 'General' ? 'Sub Junior' : progForm.applicableCategory)
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-semibold"
                  >
                    <option value="ON_STAGE">A. ON STAGE</option>
                    <option value="OFF_STAGE">B. OFF STAGE</option>
                    <option value="GENERAL">C. GENERAL PROGRAMMES</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Applicable Category *</label>
                  <select
                    value={progForm.programmeType === 'GENERAL' ? 'General' : progForm.applicableCategory}
                    disabled={progForm.programmeType === 'GENERAL'}
                    onChange={e => setProgForm({ ...progForm, applicableCategory: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-semibold disabled:bg-stone-100"
                  >
                    {progForm.programmeType === 'GENERAL' ? (
                      <option value="General">General</option>
                    ) : (
                      <>
                        <option value="Sub Junior">Sub Junior</option>
                        <option value="Junior">Junior</option>
                        <option value="Senior">Senior</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Team Scope (Optional)</label>
                  <select
                    value={progForm.teamScope}
                    onChange={e => setProgForm({ ...progForm, teamScope: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-semibold"
                  >
                    <option value="BOTH">All Teams (Dazzlers & Dynamos)</option>
                    <option value="team-1">Team 01 – Dazzlers Only</option>
                    <option value="team-2">Team 02 – Dynamos Only</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Publication Status</label>
                  <select
                    value={progForm.publicationStatus}
                    onChange={e => setProgForm({ ...progForm, publicationStatus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-semibold"
                  >
                    <option value="DRAFT">Draft (Admin/Convener Only)</option>
                    <option value="PUBLISHED">Published (Visible to All Portals)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Instructions (Only if supplied)</label>
                <textarea
                  rows="2"
                  value={progForm.instructions}
                  onChange={e => setProgForm({ ...progForm, instructions: e.target.value })}
                  placeholder="Leave blank unless official instructions were supplied"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsAddEditOpen(false)} className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#A91F35] text-white font-bold cursor-pointer">
                  {editingProg ? 'Save Update' : 'Create Programme'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ASSIGN SINGLE OR MULTIPLE STUDENTS                             */}
      {/* ===================================================================== */}
      {assignModalProg && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-serif font-black text-stone-900">Assign Students to Programme</h3>
                <p className="text-[11px] text-stone-600">{assignModalProg.officialName} • {assignModalProg.programmeType} • {assignModalProg.applicableCategory}</p>
              </div>
              <button onClick={() => setAssignModalProg(null)} className="p-1.5 rounded-xl hover:bg-stone-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">{formError}</div>
            )}

            <input
              type="text"
              value={assignSearch}
              onChange={e => setAssignSearch(e.target.value)}
              placeholder="Search eligible students by name or chest no..."
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs"
            />

            <form onSubmit={handleAssignSubmit} className="space-y-3">
              <div className="max-h-64 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-2xl">
                {eligibleStudentsForAssign.length === 0 ? (
                  <div className="p-6 text-center text-xs text-stone-500">No additional eligible students match.</div>
                ) : (
                  eligibleStudentsForAssign.map(stu => {
                    const checked = selectedStudentIdsForAssign.includes(stu.id);
                    return (
                      <label key={stu.id} className="flex items-center justify-between p-2.5 hover:bg-stone-50 cursor-pointer text-xs">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedStudentIdsForAssign(prev =>
                                prev.includes(stu.id) ? prev.filter(id => id !== stu.id) : [...prev, stu.id]
                              );
                            }}
                          />
                          <div>
                            <div className="font-bold text-stone-900">{stu.name}</div>
                            <div className="text-[10px] text-stone-500">{stu.chestNo} • {stu.teamName} • {stu.classCategory}</div>
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-stone-400">{stu.id}</span>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-bold text-stone-600">{selectedStudentIdsForAssign.length} selected</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAssignModalProg(null)} className="px-4 py-2 rounded-xl bg-stone-100 text-xs font-bold cursor-pointer">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={selectedStudentIdsForAssign.length === 0}
                    className="px-4 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Assign Selected
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: VIEW ASSIGNED STUDENTS FOR A PROGRAMME                         */}
      {/* ===================================================================== */}
      {viewStudentsProg && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-serif font-black text-stone-900">{viewStudentsProg.officialName}</h3>
                <p className="text-[11px] text-stone-500">{viewStudentsProg.programmeType} • {viewStudentsProg.applicableCategory}</p>
              </div>
              <button onClick={() => setViewStudentsProg(null)} className="p-1.5 rounded-xl hover:bg-stone-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-2xl">
              {(viewStudentsProg.assignedStudents || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-500">No students assigned to this programme.</div>
              ) : (
                viewStudentsProg.assignedStudents.map(st => (
                  <div key={st.studentId} className="p-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#A91F35] mr-2">{st.chestNo}</span>
                      <span className="font-bold text-stone-900">{st.studentName}</span>
                      <span className="text-[10px] text-stone-500 ml-2">({st.teamName} • {st.category})</span>
                    </div>
                    <button
                      onClick={() => {
                        festivalStore.removeStudentFromCentralProgramme(viewStudentsProg.id, st.studentId, actorInfo);
                        setViewStudentsProg(festivalStore.getCentralProgrammes({}).find(p => p.id === viewStudentsProg.id) || null);
                      }}
                      className="text-rose-600 hover:underline text-[11px] font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ASSIGN GENERAL PROGRAMME TO TEAM MEMBER                        */}
      {/* ===================================================================== */}
      {generalMemberModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div>
                <h3 className="text-sm font-serif font-black text-stone-900">Assign General Programme</h3>
                <p className="text-xs text-stone-500">{generalMemberModal.officialName} ({generalMemberModal.teamName})</p>
              </div>
              <button onClick={() => setGeneralMemberModal(null)} className="p-1.5 rounded-xl hover:bg-stone-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <select
                value={selectedGeneralProgId}
                onChange={e => setSelectedGeneralProgId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-semibold"
              >
                {generalProgrammesList.map(gp => (
                  <option key={gp.id} value={gp.id}>{gp.officialName}</option>
                ))}
              </select>
              <div className="flex justify-end gap-2">
                <button onClick={() => setGeneralMemberModal(null)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold cursor-pointer">Cancel</button>
                <button
                  onClick={() => {
                    if (!selectedGeneralProgId) return;
                    try {
                      festivalStore.assignStudentToCentralProgramme(selectedGeneralProgId, generalMemberModal.studentId, actorInfo);
                      showToast(`Assigned General Programme to ${generalMemberModal.officialName}.`);
                      setGeneralMemberModal(null);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#A91F35] text-white font-bold cursor-pointer"
                >
                  Assign Programme
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: CONFIRM DELETE PROGRAMME                                       */}
      {/* ===================================================================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <h3 className="text-base font-serif font-black text-rose-700">Confirm Programme Deletion</h3>
            <p className="text-xs text-stone-600">
              Delete <strong>{deleteTarget.officialName}</strong> ({deleteTarget.programmeType} • {deleteTarget.applicableCategory})?
              A snapshot of its {deleteTarget.assignedStudents?.length || 0} student allocation(s) will be preserved in audit history.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold cursor-pointer">Cancel</button>
              <button onClick={handleDeleteConfirm} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer">Delete Programme</button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: UNIFY PROGRAMME TITLE CONFIRMATION                             */}
      {/* ===================================================================== */}
      {renameModalFlag && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4 text-xs">
            <h3 className="text-sm font-serif font-black text-stone-900">Confirm Official Programme Title</h3>
            <p className="text-stone-600">{renameModalFlag.description}</p>
            <input
              type="text"
              value={unifiedTitleInput}
              onChange={e => setUnifiedTitleInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 font-semibold"
              placeholder="Confirmed official programme title"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRenameModalFlag(null)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold cursor-pointer">Cancel</button>
              <button
                onClick={() => {
                  handleResolveReview(renameModalFlag.id, { action: 'RENAME_UNIFIED', unifiedName: unifiedTitleInput });
                  setRenameModalFlag(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#A91F35] text-white font-bold cursor-pointer"
              >
                Confirm Official Title
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
