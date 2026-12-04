import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  MapPin,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Lock,
  Loader2,
  UserCheck
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import {
  normalizeCategoryName,
  normalizeClassification,
  resolveCompetitionTaxonomy,
  validateParticipantRegistration
} from '../../admin/data/scoringEngine';

export default function TeamLeaderProgrammes({ teamId, leaderSession = null }) {
  const [team, setTeam] = useState(() => festivalStore.getTeamById(teamId));
  const [storeData, setStoreData] = useState(() => festivalStore.loadData());

  const [searchQuery, setSearchQuery] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [selectedProgForReg, setSelectedProgForReg] = useState(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [regNotes, setRegNotes] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const scope = { role: 'TEAM_LEADER', teamId };
    Promise.allSettled([
      festivalStore.refreshCompetitionsFromFirebase(),
      festivalStore.refreshStudentsFromFirebase(scope),
      festivalStore.refreshStudentProgrammeAllocationsFromFirebase(scope)
    ]).then(() => {
      setStoreData({ ...festivalStore.loadData() });
      setTeam(festivalStore.getTeamById(teamId));
    });

    const unsub = festivalStore.subscribe(() => {
      setStoreData({ ...festivalStore.loadData() });
      setTeam(festivalStore.getTeamById(teamId));
    });
    return () => unsub();
  }, [teamId]);

  const teamStudents = useMemo(() => {
    return (team?.students || []).filter(s => !s.teamId || s.teamId === teamId);
  }, [team, teamId]);

  const programmes = useMemo(() => {
    return festivalStore.getTeamProgrammesForRegistration(teamId);
  }, [teamId, storeData]);

  const filteredProgrammes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const clsNormTarget = classificationFilter.toLowerCase().replace(/[\s_-]/g, '');
    const catNormTarget = categoryFilter === 'all' ? 'all' : normalizeCategoryName(categoryFilter, { migrateLegacy: true }).toLowerCase();

    return programmes.filter(p => {
      const matchSearch =
        !q ||
        String(p.title || p.competitionTitle || '').toLowerCase().includes(q) ||
        String(p.code || p.competitionCode || '').toLowerCase().includes(q) ||
        String(p.venue || '').toLowerCase().includes(q);

      const tax = resolveCompetitionTaxonomy(p);
      const itemClsCompact = tax.classification.toLowerCase().replace(/[\s_-]/g, '');
      const itemCatLower = tax.category.toLowerCase();

      let matchCls = true;
      if (clsNormTarget !== 'all') {
        if (clsNormTarget === 'general') matchCls = tax.competitionCategory === 'GENERAL';
        else matchCls = itemClsCompact === clsNormTarget;
      }

      const matchCategory =
        catNormTarget === 'all' ||
        itemCatLower === catNormTarget ||
        (catNormTarget === 'students' && tax.competitionCategory === 'STUDENTS');

      return matchSearch && matchCls && matchCategory;
    });
  }, [programmes, searchQuery, classificationFilter, categoryFilter]);

  const modalTaxonomy = useMemo(() => {
    return selectedProgForReg ? resolveCompetitionTaxonomy(selectedProgForReg) : null;
  }, [selectedProgForReg]);

  const eligibleModalStudents = useMemo(() => {
    if (!selectedProgForReg || !modalTaxonomy) return [];
    const isGeneral = modalTaxonomy.competitionCategory === 'GENERAL';
    const requiredAgeCat = !isGeneral ? modalTaxonomy.studentAgeCategory : null;

    return [...teamStudents]
      .filter(s => {
        const stuCat = normalizeCategoryName(s.classCategory || s.category, { migrateLegacy: true });
        if (requiredAgeCat && stuCat !== requiredAgeCat) return false;
        return true;
      })
      .sort((a, b) => String(a.chestNo || '').localeCompare(String(b.chestNo || ''), undefined, { numeric: true }));
  }, [selectedProgForReg, modalTaxonomy, teamStudents]);

  const handleOpenRegistration = (prog) => {
    setSelectedProgForReg(prog);
    const existingIds = Array.isArray(prog.registrationDetails?.studentIds) ? prog.registrationDetails.studentIds : [];
    setSelectedStudentIds([...existingIds]);
    setRegNotes(prog.registrationDetails?.notes || '');
    setModalError('');
    setIsSaving(false);
  };

  const handleConfirmRegistration = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!selectedProgForReg) return;

    if (selectedStudentIds.length === 0) {
      setModalError('Please select at least one eligible candidate from your squad (or click Cancel Delegation on the card to remove all).');
      return;
    }

    setIsSaving(true);
    try {
      await festivalStore.registerTeamStudentForProgramme({
        teamId,
        programmeId: selectedProgForReg.id,
        studentIds: selectedStudentIds,
        notes: regNotes
      }, leaderSession);
      showToast(`Saved to Firebase: Registered delegation for ${selectedProgForReg.title}!`);
      setSelectedProgForReg(null);
    } catch (err) {
      setModalError(err.message || 'Failed to save assignment to Firebase.');
      showToast(err.message || 'Failed to save assignment to Firebase.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelRegistration = async (progId, progTitle) => {
    if (!window.confirm(`Are you sure you want to permanently remove your squad registration for ${progTitle}?`)) return;

    try {
      await festivalStore.cancelTeamProgrammeRegistration({ teamId, programmeId: progId }, leaderSession);
      showToast(`Permanently deleted registration for ${progTitle} from Firebase.`);
    } catch (err) {
      showToast(err.message || 'Failed to delete assignment from Firebase.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-bold text-white ${
              toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-700'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[10px] font-black uppercase text-[#A91F35] bg-[#A91F35]/10 px-2.5 py-0.5 rounded-full">
              Official Charter Programmes
            </span>
            <span className="text-xs font-bold text-stone-500 font-mono">Squad: {team?.name}</span>
          </div>
          <h2 className="text-xl font-serif font-black text-stone-900">
            Programme Registration &amp; Squad Delegations
          </h2>
          <p className="text-xs text-stone-500">
            Enrol eligible {team?.name} candidates following official category, team limit, and General participation rules.
          </p>
        </div>
        <div className="text-xs font-bold text-stone-600 bg-[#F7F3E9] px-3.5 py-2 rounded-xl border border-stone-200 shrink-0">
          {filteredProgrammes.length} Programmes Shown
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative w-full md:flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search programme, venue or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-stone-200 text-xs font-medium text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#A91F35]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={classificationFilter}
            onChange={(e) => setClassificationFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="all">All Classifications</option>
            <option value="Stage">ON STAGE</option>
            <option value="Off Stage">OFF STAGE</option>
            <option value="General">GENERAL</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="all">All Categories</option>
            <option value="Sub Junior">Sub Junior</option>
            <option value="Junior">Junior</option>
            <option value="Senior">Senior</option>
            <option value="General">General (All Categories)</option>
          </select>
        </div>
      </div>

      {/* Programme Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredProgrammes.length === 0 ? (
          <div className="col-span-full p-8 text-center text-xs text-stone-500 bg-white rounded-3xl border border-stone-200 space-y-3">
            <div>No programmes found matching the selected filters.</div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setClassificationFilter('all');
                setCategoryFilter('all');
              }}
              className="px-4 py-1.5 rounded-xl bg-[#A91F35] text-white font-bold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredProgrammes.map(prog => {
            const isReg = prog.isRegistered;
            const regCount = prog.registrationDetails?.studentIds?.length || 0;
            const clsLabel = normalizeClassification(prog.classification || prog.format, prog.category) === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE';

            return (
              <div
                key={prog.id}
                className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-black uppercase text-[#A91F35] bg-[#A91F35]/10 px-2.5 py-0.5 rounded-full">
                        {prog.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full">
                        {clsLabel}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        prog.isLocked
                          ? 'bg-amber-100 text-amber-900'
                          : isReg
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-blue-100 text-blue-900'
                      }`}
                    >
                      {prog.isLocked ? `Locked (${regCount})` : isReg ? `Registered (${regCount})` : 'Open'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-stone-900 text-sm leading-tight">{prog.title}</h3>
                    <div className="text-[10px] text-stone-500 font-mono mt-0.5">
                      {prog.code} • {prog.type || 'Individual'}
                      {prog.requiredMembers ? ` (${prog.requiredMembers} Members/Entry)` : ''}
                    </div>
                  </div>

                  <div className="text-xs text-stone-600 space-y-1 bg-[#F7F3E9]/50 p-3 rounded-2xl border border-stone-200/60">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#A91F35] shrink-0" />
                      <span className="truncate">{prog.venue || 'Venue Not Configured'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#A91F35] shrink-0" />
                      <span>{prog.date ? `${prog.date}${prog.time ? ` • ${prog.time}` : ''}` : 'Not Scheduled'}</span>
                    </div>
                  </div>
                  {(prog.teamParticipants || []).length > 0 && (
                    <div className="text-[11px] text-stone-700 bg-stone-50 rounded-xl p-2 border border-stone-100">
                      <span className="font-bold text-stone-500 block mb-1 uppercase text-[9px]">Enrolled {team?.name} Members</span>
                      {prog.teamParticipants.slice(0, 4).map((pt, idx) => (
                        <div key={idx} className="truncate">• {pt.chestNo} — {pt.name}</div>
                      ))}
                      {prog.teamParticipants.length > 4 && (
                        <div className="text-[10px] text-[#A91F35] font-bold">+{prog.teamParticipants.length - 4} more</div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-stone-100 flex items-center justify-between gap-2">
                  {prog.isLocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800">
                      <Lock className="w-3 h-3" /> Evaluation Started
                    </span>
                  ) : isReg ? (
                    <button
                      type="button"
                      onClick={() => handleCancelRegistration(prog.id, prog.title)}
                      className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      Cancel Delegation
                    </button>
                  ) : (
                    <span className="text-[11px] text-stone-400">Open to {team?.name}</span>
                  )}

                  <button
                    type="button"
                    disabled={prog.isLocked}
                    onClick={() => handleOpenRegistration(prog)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#A91F35] text-white hover:bg-[#8e192c] disabled:opacity-45 text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[#E6A916]" />
                    <span>{isReg ? 'Edit Delegates' : 'Register Delegates'}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ===================================================================== */}
      {/* MODAL: REGISTER PROGRAMME DELEGATES                                   */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {selectedProgForReg && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-stone-200 max-h-[90vh] flex flex-col"
            >
              <div className="p-5 bg-linear-to-r from-[#A91F35] to-[#7f1525] text-white flex items-center justify-between shrink-0">
                <div>
                  <h3 className="font-serif font-black text-base">Register Programme Delegation</h3>
                  <p className="text-[11px] text-white/80">
                    {selectedProgForReg.code} • {selectedProgForReg.title}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setSelectedProgForReg(null)}
                  className="p-1 rounded-xl text-white/70 hover:text-white hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmRegistration} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                {modalError && (
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-amber-950 space-y-1">
                  <div className="font-bold">
                    {modalTaxonomy?.competitionCategory === 'GENERAL'
                      ? 'General Programme — All Age Categories Eligible (Sub Junior, Junior & Senior)'
                      : `Students (${modalTaxonomy?.studentAgeCategory || selectedProgForReg.category} Only)`}
                    {' • '}
                    {selectedProgForReg.type || 'Individual'}
                  </div>
                  <div className="text-[11px] text-amber-900">
                    {selectedProgForReg.requiredMembers
                      ? `Official capacity: ${selectedProgForReg.requiredMembers} member(s)/entry × max ${selectedProgForReg.maxEntriesPerTeam || 2} entries = ${(selectedProgForReg.maxEntriesPerTeam || 2) * selectedProgForReg.requiredMembers} max per team.`
                      : `Team limit: max ${selectedProgForReg.maxEntriesPerTeam || 3} entries from ${team?.name}.`}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-stone-700">
                      Eligible {team?.name} Candidates ({selectedStudentIds.length} selected)
                    </label>
                    <span className="text-[10px] font-mono text-stone-500">
                      {eligibleModalStudents.length} eligible
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto border border-stone-200 rounded-2xl p-2 space-y-1">
                    {eligibleModalStudents.length === 0 ? (
                      <div className="p-4 text-center text-stone-500">
                        No eligible {team?.name} students match this programme category.
                      </div>
                    ) : (
                      eligibleModalStudents.map(student => {
                        const existingIds = selectedProgForReg.registrationDetails?.studentIds || [];
                        const isAlreadySaved = existingIds.includes(student.id);
                        const isChecked = selectedStudentIds.includes(student.id);
                        const validationCheck = !isAlreadySaved
                          ? validateParticipantRegistration({
                              student,
                              competition: selectedProgForReg,
                              allCompetitions: storeData.programmeAssignments || [],
                              scoringConfig: festivalStore.getScoringConfig()
                            })
                          : { allowed: true };
                        const disableToggle = !isChecked && !validationCheck.allowed;

                        return (
                          <label
                            key={student.id}
                            className={`flex items-center justify-between p-2 rounded-xl transition-colors ${
                              disableToggle
                                ? 'bg-stone-50 text-stone-400 cursor-not-allowed opacity-70'
                                : isChecked
                                ? 'bg-[#A91F35]/10 border border-[#A91F35]/30 cursor-pointer'
                                : 'hover:bg-stone-50 cursor-pointer'
                            }`}
                            title={disableToggle ? validationCheck.reason : ''}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={disableToggle || isSaving}
                                onChange={(e) => {
                                  setModalError('');
                                  if (e.target.checked) {
                                    setSelectedStudentIds(prev => Array.from(new Set([...prev, student.id])));
                                  } else {
                                    setSelectedStudentIds(prev => prev.filter(id => id !== student.id));
                                  }
                                }}
                                className="rounded text-[#A91F35] focus:ring-[#A91F35]"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-stone-900 truncate">
                                  {student.name} <span className="text-[10px] text-stone-500 font-mono">({student.chestNo})</span>
                                </div>
                                {disableToggle && (
                                  <div className="text-[9px] text-rose-600 truncate">{validationCheck.reason}</div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isAlreadySaved && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                  Enrolled
                                </span>
                              )}
                              <span className="text-[10px] text-stone-500 font-medium">
                                {student.classCategory || student.category}
                              </span>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1">Delegation Notes (Optional)</label>
                  <input
                    type="text"
                    value={regNotes}
                    onChange={(e) => setRegNotes(e.target.value)}
                    placeholder="e.g. Lead delegate, entry group note..."
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-medium text-stone-800 focus:outline-none focus:border-[#A91F35]"
                  />
                </div>

                <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setSelectedProgForReg(null)}
                    className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || selectedStudentIds.length === 0}
                    className="px-5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8e192c] disabled:opacity-50 text-white font-bold shadow-md transition-colors flex items-center gap-1.5"
                  >
                    {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isSaving ? 'Saving to Firebase...' : 'Confirm Delegation'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
