import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, Plus, Trash2, Users, CheckCircle2, AlertTriangle, X,
  Eye, EyeOff, FileText, ShieldCheck, Upload, Layers, Printer
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import { exportStudentProgrammesPdf, exportGeneralRosterPdf } from '../services/programmeReportPdfService';

export default function StudentProgrammeAllocationTab({ userSession = null, portalRole = 'MAIN_ADMIN' }) {
  const [subView, setSubView] = useState('students'); // 'students' | 'general' | 'validation'
  const [storeTick, setStoreTick] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'ON_STAGE' | 'OFF_STAGE' | 'GENERAL'
  const [generalTeamTab, setGeneralTeamTab] = useState('team-1');

  // Modals
  const [addModalStudent, setAddModalStudent] = useState(null);
  const [selectedExistingProgId, setSelectedExistingProgId] = useState('');
  const [allowCrossCategory, setAllowCrossCategory] = useState(false);

  const [removeTarget, setRemoveTarget] = useState(null);
  const [manualStudentChoice, setManualStudentChoice] = useState({});
  const [manualProgChoice, setManualProgChoice] = useState({});
  const [toast, setToast] = useState(null);
  const [modalError, setModalError] = useState('');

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

  const allStudents = useMemo(() => festivalStore.getStudents({}), [storeTick]);
  const existingDefs = useMemo(() => festivalStore.getExistingProgrammeDefinitions(), [storeTick]);
  const report = useMemo(() => festivalStore.getAllocationVerificationReport(), [storeTick]);
  const reviews = useMemo(() => festivalStore.getCentralProgrammeReviews(), [storeTick]);
  const importPreview = useMemo(() => festivalStore.getProgrammeBookImportPreview(), [storeTick]);

  const studentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return festivalStore
      .getStudentWiseCentralAllocations({ teamId: teamFilter, category: categoryFilter, publishedOnly: false })
      .filter(row => {
        if (typeFilter === 'ON_STAGE' && row.onStage.length === 0 && !row.isExplicitNilOnStage) return false;
        if (typeFilter === 'OFF_STAGE' && row.offStage.length === 0) return false;
        if (typeFilter === 'GENERAL' && row.general.length === 0) return false;
        if (!q) return true;
        return (
          row.name.toLowerCase().includes(q) ||
          (row.chestNo || '').toLowerCase().includes(q) ||
          (row.studentId || '').toLowerCase().includes(q) ||
          row.onStage.some(p => p.officialName.toLowerCase().includes(q)) ||
          row.offStage.some(p => p.officialName.toLowerCase().includes(q)) ||
          row.general.some(p => p.officialName.toLowerCase().includes(q))
        );
      });
  }, [storeTick, teamFilter, categoryFilter, typeFilter, searchQuery]);

  const generalRoster = useMemo(
    () => festivalStore.getGeneralProgrammesTeamRoster(generalTeamTab, { publishedOnly: false }),
    [storeTick, generalTeamTab]
  );

  // Eligible EXISTING 77 definitions for Add Allocation modal
  const eligibleDefinitionsForStudent = useMemo(() => {
    if (!addModalStudent) return [];
    const existingIds = new Set([
      ...(addModalStudent.onStage || []).map(x => x.programmeId),
      ...(addModalStudent.offStage || []).map(x => x.programmeId),
      ...(addModalStudent.general || []).map(x => x.programmeId)
    ]);
    return existingDefs.filter(d => {
      if (existingIds.has(d.id)) return false;
      if (d.programmeType === 'GENERAL') return true;
      if (allowCrossCategory) return true;
      return d.category === addModalStudent.category;
    });
  }, [addModalStudent, existingDefs, allowCrossCategory]);

  const openAddAllocationModal = (studentRow) => {
    setAddModalStudent(studentRow);
    setAllowCrossCategory(false);
    setModalError('');
    const firstEligible = existingDefs.find(
      d =>
        (d.programmeType === 'GENERAL' || d.category === studentRow.category) &&
        !(studentRow.onStage || []).some(x => x.programmeId === d.id) &&
        !(studentRow.offStage || []).some(x => x.programmeId === d.id) &&
        !(studentRow.general || []).some(x => x.programmeId === d.id)
    );
    setSelectedExistingProgId(firstEligible?.id || '');
  };

  const handleAddAllocationSubmit = (e) => {
    e.preventDefault();
    if (!addModalStudent || !selectedExistingProgId) return;
    setModalError('');
    try {
      const res = festivalStore.addStudentProgrammeAllocation(
        {
          studentId: addModalStudent.studentId,
          programmeId: selectedExistingProgId,
          status: 'DRAFT',
          allowCrossCategory
        },
        actorInfo
      );
      showToast(`Allocated ${addModalStudent.name} -> "${res.allocation.programmeName}" (${res.allocation.programmeCode}) as Draft.`);
      setAddModalStudent(null);
    } catch (err) {
      setModalError(err.message);
    }
  };

  const handleConfirmRemove = () => {
    if (!removeTarget) return;
    try {
      festivalStore.removeStudentProgrammeAllocation(removeTarget.allocationId, actorInfo);
      showToast(`Removed "${removeTarget.officialName}" from ${removeTarget.studentName}.`);
      setRemoveTarget(null);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleImportDraft = () => {
    try {
      const res = festivalStore.importStudentAllocationsFromPdfAsDraft(actorInfo);
      showToast(
        `Linked ${res.importMeta.linkedAllocationsCount} allocations to existing 77 definitions as DRAFT (${res.importMeta.matchedStudentsCount}/46 students matched).`
      );
      setSubView('validation');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePublishVerified = () => {
    try {
      const res = festivalStore.publishVerifiedAllocations(actorInfo);
      showToast(`Published ${res.totalPublished} verified allocations across Admin, Convener, Team Leader & Student portals!`);
    } catch (err) {
      showToast(err.message, 'error');
      setSubView('validation');
    }
  };

  const handleSaveAsDraft = () => {
    try {
      const res = festivalStore.saveAllAllocationsAsDraft(actorInfo);
      showToast(`Saved ${res.updatedCount} allocation(s) back to Draft.`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResolveReview = (reviewId, payload) => {
    try {
      const res = festivalStore.resolveAllocationReview(reviewId, payload, actorInfo);
      showToast(res.review.resolution || 'Verification resolved.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-500'
              : 'bg-emerald-900 text-white border-emerald-500'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 text-rose-300" /> : <CheckCircle2 className="w-4 h-4 text-emerald-300" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Action & Validation Banner */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-[#A91F35] text-white text-[10px] font-black uppercase tracking-wider">
              Existing 77 Charter Definitions Preserved
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#E6A916]/25 text-[#1c1917] text-[10px] font-bold">
              {report.totalAllocations} Links ({report.publishedAllocationsCount} Published • {report.draftAllocationsCount} Draft)
            </span>
          </div>
          <h2 className="text-lg font-serif font-black text-stone-900">
            Student-Wise Programme Allocation
          </h2>
          <p className="text-xs text-stone-600">
            Assigns existing registered students directly to the 77 official competition definitions without creating duplicate programmes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleImportDraft}
            className="px-3.5 py-2 rounded-xl bg-[#E6A916] hover:bg-[#d69b0f] text-[#1c1917] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{report.totalAllocations > 0 ? 'Re-Sync PDF Allocations (Draft)' : 'Import Team Programme Book (Draft)'}</span>
          </button>

          {report.publishedAllocationsCount > 0 && (
            <button
              onClick={handleSaveAsDraft}
              className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Save as Draft</span>
            </button>
          )}

          <button
            onClick={handlePublishVerified}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              report.canPublishFinal
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                : 'bg-stone-200 text-stone-600 hover:bg-amber-100'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Publish Verified Allocations</span>
          </button>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-stone-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'students', label: `Student List (${studentRows.length} / ${report.totalExistingStudents})`, icon: Users },
            { id: 'general', label: 'General Programmes (Team Roster)', icon: Layers },
            { id: 'validation', label: `Validation Report (${report.pendingManualConfirmations.length} Pending)`, icon: ShieldCheck }
          ].map(tab => {
            const Icon = tab.icon;
            const active = subView === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSubView(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  active ? 'bg-[#A91F35] text-white' : 'text-stone-600 hover:bg-[#F7F3E9]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() =>
            exportStudentProgrammesPdf({
              title: 'Student-Wise Programme Allocations (Official)',
              subtitle: `${studentRows.length} Students`,
              studentRows
            })
          }
          className="px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-stone-700 flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 text-[#A91F35]" />
          <span>Print PDF</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* SUB-VIEW 1: STUDENT LIST & ALLOCATIONS                                */}
      {/* ===================================================================== */}
      {subView === 'students' && (
        <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search student, chest no, programme..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs"
              />
            </div>

            <select
              value={teamFilter}
              onChange={e => setTeamFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold"
            >
              <option value="all">All Teams (Dazzlers & Dynamos)</option>
              <option value="team-1">Dazzlers</option>
              <option value="team-2">Dynamos</option>
            </select>

            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold"
            >
              <option value="all">All Categories</option>
              <option value="Sub Junior">Sub Junior</option>
              <option value="Junior">Junior</option>
              <option value="Senior">Senior</option>
            </select>

            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold"
            >
              <option value="all">All Programme Types</option>
              <option value="ON_STAGE">ON STAGE</option>
              <option value="OFF_STAGE">OFF STAGE</option>
              <option value="GENERAL">GENERAL</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {studentRows.map(row => (
              <div key={row.studentId} className="p-4 rounded-2xl border border-stone-200 bg-[#F7F3E9]/30 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-[#A91F35] text-white font-mono text-[11px] font-black">
                      {row.chestNo}
                    </span>
                    <span className="font-bold text-stone-900 text-sm">{row.name}</span>
                    <span className="text-[11px] font-mono text-stone-500">{row.studentId}</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-[10px] font-bold text-stone-700">
                      {row.teamName}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                      {row.category}
                    </span>
                    {row.pendingFlagsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 text-[10px] font-black">
                        Manual Confirmation Pending
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => openAddAllocationModal(row)}
                    className="px-3 py-1.5 rounded-xl bg-[#A91F35] hover:bg-[#8a182b] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Allocation (Existing)</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                  {(typeFilter === 'all' || typeFilter === 'ON_STAGE') && (
                    <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                      <div className="text-[10px] font-black uppercase text-[#A91F35] mb-1">ON STAGE ({row.onStage.length})</div>
                      {row.onStage.length === 0 ? (
                        <span className="text-[11px] italic text-stone-500">
                          {row.isExplicitNilOnStage ? 'Nil (Source PDF)' : 'No ON STAGE allocated'}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.onStage.map(p => (
                            <span
                              key={p.allocationId || p.programmeId}
                              title={`${p.programmeId} (${p.publicationStatus})`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#A91F35] text-white text-[10px] font-semibold"
                            >
                              {p.officialName}
                              <span className="opacity-75 text-[9px]">[{p.programmeCode}]</span>
                              {p.publicationStatus !== 'PUBLISHED' && <span className="text-amber-200 text-[9px]">(Draft)</span>}
                              <button
                                onClick={() => setRemoveTarget({ ...p, studentName: row.name })}
                                className="hover:text-amber-300 cursor-pointer"
                                title="Remove allocation"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {(typeFilter === 'all' || typeFilter === 'OFF_STAGE') && (
                    <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                      <div className="text-[10px] font-black uppercase text-stone-700 mb-1">OFF STAGE ({row.offStage.length})</div>
                      {row.offStage.length === 0 ? (
                        <span className="text-[11px] italic text-stone-400">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.offStage.map(p => (
                            <span
                              key={p.allocationId || p.programmeId}
                              title={`${p.programmeId} (${p.publicationStatus})`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#A91F35] text-[#A91F35] text-[10px] font-semibold"
                            >
                              {p.officialName}
                              <span className="opacity-65 text-[9px]">[{p.programmeCode}]</span>
                              {p.publicationStatus !== 'PUBLISHED' && <span className="text-stone-400 text-[9px]">(Draft)</span>}
                              <button
                                onClick={() => setRemoveTarget({ ...p, studentName: row.name })}
                                className="hover:text-rose-900 cursor-pointer"
                                title="Remove allocation"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {(typeFilter === 'all' || typeFilter === 'GENERAL') && (
                    <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                      <div className="text-[10px] font-black uppercase text-amber-800 mb-1">GENERAL ({row.general.length})</div>
                      {row.general.length === 0 ? (
                        <span className="text-[11px] italic text-stone-400">No programme marked</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.general.map(p => (
                            <span
                              key={p.allocationId || p.programmeId}
                              title={`${p.programmeId} (${p.publicationStatus})`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E6A916]/25 text-[#1c1917] text-[10px] font-bold"
                            >
                              {p.officialName}
                              <span className="opacity-65 text-[9px]">[{p.programmeCode}]</span>
                              {p.publicationStatus !== 'PUBLISHED' && <span className="text-stone-500 text-[9px]">(Draft)</span>}
                              <button
                                onClick={() => setRemoveTarget({ ...p, studentName: row.name })}
                                className="hover:text-[#A91F35] cursor-pointer"
                                title="Remove allocation"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-VIEW 2: GENERAL PROGRAMMES TEAM ROSTER                            */}
      {/* ===================================================================== */}
      {subView === 'general' && (
        <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-serif font-black text-stone-900">
                General Programmes — Team-Wise Individual Participation (Existing GEN-01..GEN-14)
              </h3>
              <p className="text-xs text-stone-600">
                Separate from individual ON/OFF STAGE lists. Preserves official team serial order without bulk-assigning all General Programmes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-xl bg-[#F7F3E9] p-1 border border-stone-200 text-xs font-bold">
                <button
                  onClick={() => setGeneralTeamTab('team-1')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${generalTeamTab === 'team-1' ? 'bg-[#A91F35] text-white' : 'text-stone-700'}`}
                >
                  Dazzlers (23)
                </button>
                <button
                  onClick={() => setGeneralTeamTab('team-2')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${generalTeamTab === 'team-2' ? 'bg-[#A91F35] text-white' : 'text-stone-700'}`}
                >
                  Dynamos (23)
                </button>
              </div>
              <button
                onClick={() =>
                  exportGeneralRosterPdf({
                    teamName: generalTeamTab === 'team-1' ? 'Team 01 – Dazzlers' : 'Team 02 – Dynamos',
                    rosterRows: generalRoster
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#E6A916] text-[#1c1917] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print PDF</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200 overflow-hidden">
            {generalRoster.map(row => (
              <div key={`${row.serialNo}-${row.pdfName}`} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                <div className="flex items-center gap-3 min-w-[220px]">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                    row.assignedGeneralProgrammes.length > 0 ? 'bg-[#A91F35] text-white' : 'bg-stone-200 text-stone-600'
                  }`}>
                    {row.serialNo}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-stone-900">{row.officialName}</div>
                    <div className="text-[10px] text-stone-500">{row.chestNo || 'Pending Match'} • {row.category}</div>
                  </div>
                </div>

                <div className="flex-1 flex flex-wrap gap-1.5">
                  {row.assignedGeneralProgrammes.length === 0 ? (
                    <span className="text-xs italic text-stone-400">No programme marked</span>
                  ) : (
                    row.assignedGeneralProgrammes.map(gp => (
                      <span key={gp.allocationId || gp.programmeId} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-[#A91F35] text-[11px] font-bold">
                        {gp.officialName} [{gp.programmeCode}]
                        {row.studentId && (
                          <button
                            onClick={() => setRemoveTarget({ ...gp, studentName: row.officialName })}
                            className="hover:text-rose-900 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-VIEW 3: PRE-PUBLISH VALIDATION & VERIFICATION REPORT              */}
      {/* ===================================================================== */}
      {subView === 'validation' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-serif font-black text-stone-900">
                  Allocation Verification Report (Pre-Publishing Gate)
                </h3>
                <p className="text-xs text-stone-600">
                  Validates all {report.totalExistingStudents} students against the 77 existing programme definitions and source Team Programme Book.
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-black ${
                report.canPublishFinal ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
              }`}>
                {report.canPublishFinal ? 'VERIFIED — READY TO PUBLISH' : 'REVIEW REQUIRED BEFORE PUBLISHING'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#F7F3E9] border border-stone-200">
                <div className="text-[10px] font-bold text-stone-500 uppercase">Total Existing Students</div>
                <div className="text-xl font-black text-stone-900">{report.totalExistingStudents}</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">Students Matched</div>
                <div className="text-xl font-black text-emerald-900">{report.studentsMatched} / {report.totalExistingStudents}</div>
              </div>
              <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
                <div className="text-[10px] font-bold text-blue-700 uppercase">With Allocations</div>
                <div className="text-xl font-black text-blue-900">{report.studentsWithCompletedAllocationsCount}</div>
              </div>
              <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                <div className="text-[10px] font-bold text-stone-600 uppercase">With No Allocations</div>
                <div className="text-xl font-black text-stone-900">{report.studentsWithNoAllocations.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                <div className="text-[10px] font-bold text-stone-600 uppercase">Duplicate Allocations</div>
                <div className="text-xl font-black text-stone-900">{report.duplicateAllocations.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-[10px] font-bold text-amber-800 uppercase">Unmatched Programme Names</div>
                <div className="text-xl font-black text-amber-900">{report.unmatchedProgrammeNames.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-[10px] font-bold text-amber-800 uppercase">Unmatched Student Records</div>
                <div className="text-xl font-black text-amber-900">{report.unmatchedStudentRecords.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                <div className="text-[10px] font-bold text-[#A91F35] uppercase">Pending Confirmations</div>
                <div className="text-xl font-black text-[#A91F35]">{report.pendingManualConfirmations.length}</div>
              </div>
            </div>

            {report.blockingIssues.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
                <div className="font-black flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  <span>Items Requiring Verification Before Final Publishing:</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {report.blockingIssues.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </div>
            )}
          </div>

          {/* Interactive Review Queue (Unmatched Students, Unmatched Programme Names, Page 18 Notes) */}
          <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-3">
            <h3 className="text-base font-serif font-black text-stone-900">
              Manual Confirmations & Ambiguities Queue
            </h3>

            {reviews.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500 bg-[#F7F3E9]/50 rounded-2xl border border-dashed border-stone-200">
                Click &ldquo;Import Team Programme Book (Draft)&rdquo; above to load student-wise links and populate the interactive verification queue ({importPreview.totals.unmatchedCount} unmatched student records, {importPreview.totals.unmatchedProgrammesCount} unmatched programme names, {importPreview.flaggedNotes.length} Page 18 notes detected in dry-run).
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map(rev => (
                  <div key={rev.id} className={`p-4 rounded-2xl border ${rev.status === 'PENDING' ? 'bg-amber-50/70 border-amber-300' : 'bg-stone-50 border-stone-200'}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        rev.status === 'PENDING' ? 'bg-amber-200 text-amber-950' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {rev.status}
                      </span>
                      <span className="text-xs font-black text-stone-900">{rev.title}</span>
                    </div>
                    <p className="text-xs text-stone-600 mt-1">{rev.description}</p>
                    {rev.resolution && <p className="text-xs font-bold text-emerald-800 mt-1">{rev.resolution}</p>}

                    {rev.status === 'PENDING' && rev.flagType === 'UNMATCHED_STUDENT' && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-2">
                        <select
                          value={manualStudentChoice[rev.id] || rev.suggestedStudents?.[0]?.id || ''}
                          onChange={e => setManualStudentChoice({ ...manualStudentChoice, [rev.id]: e.target.value })}
                          className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
                        >
                          <option value="">Select existing student...</option>
                          {allStudents.filter(s => s.teamId === rev.teamId).map(s => (
                            <option key={s.id} value={s.id}>{s.name} ({s.id} • {s.chestNo} • {s.classCategory})</option>
                          ))}
                        </select>
                        <button
                          onClick={() => {
                            const chosen = manualStudentChoice[rev.id] || rev.suggestedStudents?.[0]?.id;
                            if (!chosen) return showToast('Select a student record first.', 'error');
                            handleResolveReview(rev.id, { action: 'CONFIRM_MATCH', studentId: chosen });
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm Match & Link Programmes
                        </button>
                      </div>
                    )}

                    {rev.status === 'PENDING' && rev.flagType === 'UNMATCHED_PROGRAMME' && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-2">
                        <select
                          value={manualProgChoice[rev.id] || rev.suggestedProgrammes?.[0]?.id || ''}
                          onChange={e => setManualProgChoice({ ...manualProgChoice, [rev.id]: e.target.value })}
                          className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
                        >
                          <option value="">Select existing 77 programme definition...</option>
                          {existingDefs.map(d => (
                            <option key={d.id} value={d.id}>{d.name} ({d.code} • {d.classification} · {d.category})</option>
                          ))}
                        </select>
                        <button
                          onClick={() => {
                            const chosen = manualProgChoice[rev.id] || rev.suggestedProgrammes?.[0]?.id;
                            if (!chosen) return showToast('Select an existing programme ID first.', 'error');
                            handleResolveReview(rev.id, { action: 'MAP_EXISTING', programmeId: chosen });
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-[#A91F35] text-white text-xs font-bold cursor-pointer"
                        >
                          Map to Existing Definition
                        </button>
                        <button
                          onClick={() => handleResolveReview(rev.id, { action: 'EXCLUDE' })}
                          className="px-3.5 py-1.5 rounded-xl bg-white border border-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                        >
                          Exclude (No Sub Junior Definition)
                        </button>
                      </div>
                    )}

                    {rev.status === 'PENDING' && rev.flagType === 'HANDWRITTEN_MARGIN_ITEM' && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => handleResolveReview(rev.id, { action: 'CONFIRM_ADD', programmeId: 'PRG-JUN-STG-09' })}
                          className="px-3.5 py-1.5 rounded-xl bg-[#A91F35] text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm & Add &ldquo;Ibarath Reading&rdquo; (JUN-STG-09)
                        </button>
                        <button
                          onClick={() => handleResolveReview(rev.id, { action: 'DISMISS' })}
                          className="px-3.5 py-1.5 rounded-xl bg-white border border-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                        >
                          Keep Excluded
                        </button>
                      </div>
                    )}

                    {rev.status === 'PENDING' && rev.flagType === 'PROGRAMME_NAMING_DIFFERENCE' && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70">
                        <button
                          onClick={() => handleResolveReview(rev.id, { status: 'CONFIRMED_REVIEWED', note: `Reviewed & confirmed by ${actorInfo.name} without altering existing Charter definition.` })}
                          className="px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm Naming Audit Note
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
      {/* MODAL: ADD ALLOCATION USING EXISTING 77 PROGRAMME DEFINITIONS         */}
      {/* ===================================================================== */}
      {addModalStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-serif font-black text-stone-900">Add Allocation (Existing Definitions)</h3>
                <p className="text-xs text-stone-500">
                  {addModalStudent.name} ({addModalStudent.chestNo} • {addModalStudent.teamName} • {addModalStudent.category})
                </p>
              </div>
              <button onClick={() => setAddModalStudent(null)} className="p-1.5 rounded-xl hover:bg-stone-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">{modalError}</div>
            )}

            <form onSubmit={handleAddAllocationSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">Select Existing Competition / Programme *</label>
                <select
                  required
                  value={selectedExistingProgId}
                  onChange={e => setSelectedExistingProgId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-semibold"
                >
                  <option value="">Choose from existing definitions...</option>
                  {eligibleDefinitionsForStudent.map(d => (
                    <option key={d.id} value={d.id}>
                      [{d.code}] {d.name} — {d.classification} ({d.category})
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 text-stone-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowCrossCategory}
                  onChange={e => setAllowCrossCategory(e.target.checked)}
                />
                <span>Allow cross-category existing definition (e.g., Sub Junior mapped to JUN-STG-09)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAddModalStudent(null)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={!selectedExistingProgId} className="px-5 py-2 rounded-xl bg-[#A91F35] text-white font-bold disabled:opacity-40 cursor-pointer">
                  Assign as Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: REMOVE ALLOCATION CONFIRMATION                                 */}
      {/* ===================================================================== */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <h3 className="text-base font-serif font-black text-rose-700">Confirm Allocation Removal</h3>
            <p className="text-xs text-stone-600">
              Remove <strong>{removeTarget.officialName}</strong> [{removeTarget.programmeCode}] from{' '}
              <strong>{removeTarget.studentName}</strong>? The existing programme definition itself remains untouched.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button onClick={() => setRemoveTarget(null)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold cursor-pointer">Cancel</button>
              <button onClick={handleConfirmRemove} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer">Remove Allocation</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
