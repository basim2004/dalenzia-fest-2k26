import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Trophy,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Loader2,
  Cloud,
  CloudOff,
  ShieldCheck,
  Mic,
  FileText,
  Layers,
  UserCheck,
  Download,
  Lock,
  Unlock
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import {
  generateCompetitionParticipationPdf,
  generateStudentWiseParticipationPdf
} from '../services/dalenziaPdfReportService';

/**
 * Clean Manual Student <-> Programme Allocation Workspace.
 * Starts strictly with ONLY two Master Lists:
 *   A. STUDENT LIST (existing registered scholars)
 *   B. PROGRAMME LIST (existing 77 official charter programmes)
 * Every assignment and removal awaits confirmed Firebase writes/deletes.
 */
export default function ManualProgrammeAllocationWorkspace({
  portalRole = 'CONVENER',
  teamId = null,
  actorSession = null
}) {
  const isTeamLeader = String(portalRole).toUpperCase() === 'TEAM_LEADER';
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const effectiveActor = useMemo(() => {
    if (actorSession && (actorSession.role || actorSession.portalRole)) {
      return actorSession;
    }
    return isTeamLeader
      ? { role: 'TEAM_LEADER', teamId, name: 'Team Leader' }
      : { role: 'CONVENER', name: 'Festival Convener' };
  }, [actorSession, isTeamLeader, teamId]);

  const [storeTick, setStoreTick] = useState(0);
  const [students, setStudents] = useState(() => festivalStore.getStudents());
  const [programmes, setProgrammes] = useState(() => festivalStore.getCompetitions());
  const [teams] = useState(() => festivalStore.getTeams());
  const [regLock, setRegLock] = useState(() => festivalStore.getStudentProgrammeRegistrationLock());

  // Selections
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [selectedProgrammeId, setSelectedProgrammeId] = useState(null);

  // Filters
  const [studentSearch, setStudentSearch] = useState('');
  const [studentTeamFilter, setStudentTeamFilter] = useState(isTeamLeader && teamId ? teamId : 'all');
  const [studentCategoryFilter, setStudentCategoryFilter] = useState('all');

  const [programmeSearch, setProgrammeSearch] = useState('');
  const [programmeClassFilter, setProgrammeClassFilter] = useState('all'); // 'all' | 'Stage' | 'Off Stage' | 'General'
  const [programmeCategoryFilter, setProgrammeCategoryFilter] = useState('all');

  // Firebase sync & mutation status
  const [isSyncingFirebase, setIsSyncingFirebase] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingKey, setDeletingKey] = useState(null);
  const [firebaseSyncStatus, setFirebaseSyncStatus] = useState({ state: 'idle', message: '' });
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', text: string }

  const showBanner = (type, text) => {
    setBanner({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setBanner(prev => (prev && prev.text === text ? null : prev));
      }, 5000);
    }
  };

  useEffect(() => {
    const syncLocal = () => {
      setStudents([...festivalStore.getStudents()]);
      setProgrammes([...festivalStore.getCompetitions()]);
      setRegLock(festivalStore.getStudentProgrammeRegistrationLock());
      setStoreTick(t => t + 1);
    };
    syncLocal();
    festivalStore.refreshStudentProgrammeRegistrationLockFromFirebase().catch(() => {});
    const unsub = festivalStore.subscribe(syncLocal);
    return () => unsub();
  }, []);

  const handleLoadFromFirebase = async ({ silent = false } = {}) => {
    setIsSyncingFirebase(true);
    try {
      await festivalStore.refreshCompetitionsFromFirebase().catch(() => {});
      const res = await festivalStore.refreshStudentProgrammeAllocationsFromFirebase({
        role: portalRole,
        teamId
      });
      setStudents([...festivalStore.getStudents()]);
      setProgrammes([...festivalStore.getCompetitions()]);
      setFirebaseSyncStatus({
        state: 'synced',
        message: `Synced ${res.count} allocation(s) across ${festivalStore.getCompetitions().length} programmes`
      });
      if (!silent) {
        showBanner('success', `Loaded ${res.count} live allocation(s) and ${festivalStore.getCompetitions().length} programmes from Firebase.`);
      }
    } catch (err) {
      setFirebaseSyncStatus({
        state: 'error',
        message: err.message || 'Could not reach Firebase'
      });
      if (!silent) {
        showBanner('error', err.message || 'Failed to load allocations from Firebase.');
      }
    } finally {
      setIsSyncingFirebase(false);
    }
  };

  useEffect(() => {
    handleLoadFromFirebase({ silent: true });
  }, []);

  // Scoped Student List (Team Leaders see ONLY their own authorized team students)
  const visibleStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter(s => {
      if (isTeamLeader && teamId && s.teamId !== teamId) return false;
      if (!isTeamLeader && studentTeamFilter !== 'all' && s.teamId !== studentTeamFilter) return false;
      if (studentCategoryFilter !== 'all' && s.classCategory !== studentCategoryFilter) return false;
      if (q) {
        return (
          (s.name || '').toLowerCase().includes(q) ||
          (s.chestNo || '').toLowerCase().includes(q) ||
          (s.id || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, isTeamLeader, teamId, studentTeamFilter, studentCategoryFilter, studentSearch, storeTick]);

  const activeStudent = useMemo(
    () => visibleStudents.find(s => s.id === selectedStudentId) || null,
    [visibleStudents, selectedStudentId]
  );

  // Scoped Programme List
  const visibleProgrammes = useMemo(() => {
    const q = programmeSearch.trim().toLowerCase();
    return programmes.filter(p => {
      const cls = p.classification || 'Stage';
      const isGenCat = String(p.category || '').toLowerCase() === 'general';
      if (programmeClassFilter !== 'all') {
        if (programmeClassFilter === 'General') {
          if (!isGenCat) return false;
        } else if (cls !== programmeClassFilter) {
          return false;
        }
      }
      if (programmeCategoryFilter !== 'all' && p.category !== programmeCategoryFilter) return false;
      if (q) {
        return (
          (p.title || p.competitionTitle || '').toLowerCase().includes(q) ||
          (p.code || p.competitionCode || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [programmes, programmeClassFilter, programmeCategoryFilter, programmeSearch, storeTick]);

  const activeProgramme = useMemo(
    () => visibleProgrammes.find(p => p.id === selectedProgrammeId) || programmes.find(p => p.id === selectedProgrammeId) || null,
    [visibleProgrammes, programmes, selectedProgrammeId]
  );

  // Live allocations from store (single source of truth)
  const allAllocations = useMemo(
    () => festivalStore.getStudentProgrammeAllocations(),
    [storeTick]
  );

  const allocationCountByStudent = useMemo(() => {
    const map = new Map();
    allAllocations.forEach(a => {
      map.set(a.studentId, (map.get(a.studentId) || 0) + 1);
    });
    return map;
  }, [allAllocations]);

  const activeProgrammeParticipants = useMemo(() => {
    if (!activeProgramme) return [];
    return activeProgramme.participants || [];
  }, [activeProgramme, storeTick]);

  const alreadyAssignedSelected = useMemo(() => {
    if (!activeStudent || !activeProgramme) return false;
    return activeProgrammeParticipants.some(p => p.studentId === activeStudent.id);
  }, [activeStudent, activeProgramme, activeProgrammeParticipants]);

  const isActiveProgrammeLocked = useMemo(() => {
    if (!activeProgramme) return false;
    return festivalStore.isStudentProgrammeLockedForCompetition(activeProgramme, effectiveActor);
  }, [activeProgramme, regLock, effectiveActor]);

  const handleAssignStudent = async () => {
    if (!activeStudent || !activeProgramme) {
      showBanner('error', 'Select both a student from the Student List and a programme from the Programme List.');
      return;
    }
    setIsSubmitting(true);
    setBanner(null);
    try {
      const res = await festivalStore.assignStudentToProgramme(
        {
          studentId: activeStudent.id,
          programmeId: activeProgramme.id
        },
        effectiveActor
      );
      setFirebaseSyncStatus({
        state: 'synced',
        message: 'Saved and confirmed in Firebase'
      });
      showBanner(
        'success',
        `Saved to Firebase: Assigned ${activeStudent.name} (${activeStudent.chestNo}) to "${res.allocation.programmeName}".`
      );
    } catch (err) {
      showBanner('error', err.message || 'Failed to save assignment to Firebase.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveParticipant = async (programme, participant) => {
    const canModifyThisRow = !isTeamLeader || !teamId || participant.teamId === teamId;
    if (!canModifyThisRow) {
      showBanner('error', 'Team Leaders can only remove students belonging to their own team.');
      return;
    }
    if (!window.confirm(`Permanently remove ${participant.name} (${participant.chestNo}) from "${programme.title || programme.competitionTitle}"?`)) {
      return;
    }
    const key = `${programme.id}::${participant.studentId}`;
    setDeletingKey(key);
    setBanner(null);
    try {
      await festivalStore.removeStudentFromProgramme(
        {
          allocationId: participant.allocationId || null,
          studentId: participant.studentId,
          programmeId: programme.id
        },
        effectiveActor
      );
      setFirebaseSyncStatus({
        state: 'synced',
        message: 'Permanent deletion confirmed in Firebase'
      });
      showBanner(
        'success',
        `Permanently deleted ${participant.name} (${participant.chestNo}) from "${programme.title || programme.competitionTitle}" in Firebase.`
      );
    } catch (err) {
      showBanner('error', err.message || 'Failed to delete assignment from Firebase.');
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Status & Controls Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-[#A91F35] text-white text-[10px] font-black uppercase tracking-wider">
                Clean Manual Allocation
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                regLock.isLocked
                  ? 'bg-rose-100 text-[#A91F35] border border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}>
                {regLock.isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>Allotment: {regLock.status}</span>
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                  firebaseSyncStatus.state === 'synced'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : firebaseSyncStatus.state === 'error'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-stone-100 text-stone-600 border border-stone-200'
                }`}
              >
                {firebaseSyncStatus.state === 'error' ? <CloudOff className="w-3 h-3" /> : <Cloud className="w-3 h-3" />}
                <span>{firebaseSyncStatus.message || 'Firebase Single Source of Truth'}</span>
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-serif font-bold text-stone-900">
              {isTeamLeader ? 'Team Programme Manual Allocation' : 'Central Manual Student-Programme Allocation'}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {isTeamLeader
                ? 'Select a candidate from your Team Student List and a programme from the Programme List to save directly to Firebase.'
                : `Select any student from the official Student List and assign them to any of the ${programmes.length || 78} official programmes. All saves and deletions await Firebase confirmation.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isTeamLeader && teamId && (
              <>
                <button
                  type="button"
                  disabled={isDownloadingPdf}
                  onClick={async () => {
                    setIsDownloadingPdf(true);
                    try {
                      await handleLoadFromFirebase({ silent: true });
                      const freshComps = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
                      const tName = festivalStore.getTeamById(teamId)?.name || effectiveActor?.teamName || teamId;
                      await generateCompetitionParticipationPdf({
                        competitions: freshComps,
                        role: 'TEAM_LEADER',
                        mode: 'team_complete',
                        teamId,
                        teamName: tName,
                        download: true
                      });
                      showBanner('success', `Downloaded complete team participation PDF for ${tName}.`);
                    } catch (err) {
                      showBanner('error', err?.message || 'Failed to generate team participation PDF.');
                    } finally {
                      setIsDownloadingPdf(false);
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8B1A2C] text-white text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-60 cursor-pointer shadow-xs"
                >
                  {isDownloadingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 text-[#E6A916]" />}
                  <span>Team Report PDF</span>
                </button>
                <button
                  type="button"
                  disabled={isDownloadingPdf}
                  onClick={async () => {
                    setIsDownloadingPdf(true);
                    try {
                      await handleLoadFromFirebase({ silent: true });
                      const freshComps = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
                      const tName = festivalStore.getTeamById(teamId)?.name || effectiveActor?.teamName || teamId;
                      await generateCompetitionParticipationPdf({
                        competitions: freshComps,
                        role: 'TEAM_LEADER',
                        mode: 'competition_wise',
                        teamId,
                        teamName: tName,
                        download: true
                      });
                      showBanner('success', `Downloaded competition-wise participant PDF for ${tName}.`);
                    } catch (err) {
                      showBanner('error', err?.message || 'Failed to generate competition-wise PDF.');
                    } finally {
                      setIsDownloadingPdf(false);
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#F7F3E9] border border-stone-300 text-stone-800 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-60 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#A91F35]" />
                  <span>Competition-Wise PDF</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => handleLoadFromFirebase({ silent: false })}
              disabled={isSyncingFirebase}
              className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] hover:bg-[#efe8d5] border border-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#A91F35] ${isSyncingFirebase ? 'animate-spin' : ''}`} />
              <span>{isSyncingFirebase ? 'Syncing...' : 'Refresh from Firebase'}</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-3 border-t border-stone-100 text-xs">
          <div className="p-3 rounded-2xl bg-[#F7F3E9]/70 border border-stone-200">
            <div className="text-[10px] font-bold uppercase text-stone-500">Student Master List</div>
            <div className="text-base font-black text-stone-900 mt-0.5">{visibleStudents.length} Students</div>
          </div>
          <div className="p-3 rounded-2xl bg-[#F7F3E9]/70 border border-stone-200">
            <div className="text-[10px] font-bold uppercase text-stone-500">Programme Master List</div>
            <div className="text-base font-black text-stone-900 mt-0.5">{programmes.length} Official Programmes</div>
          </div>
          <div className="p-3 rounded-2xl bg-rose-50/60 border border-[#A91F35]/20">
            <div className="text-[10px] font-bold uppercase text-[#A91F35]">Saved Assignments</div>
            <div className="text-base font-black text-[#A91F35] mt-0.5">{allAllocations.length} Active</div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 shadow-xs ${
              banner.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[11px] underline opacity-70 hover:opacity-100 shrink-0"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Assignment Action Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-[#E6A916]/45 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
          <div className="p-3 rounded-2xl bg-[#F7F3E9]/70 border border-stone-200">
            <div className="text-[10px] font-black uppercase text-stone-500">1. Selected Student</div>
            {activeStudent ? (
              <div className="mt-1 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-stone-900">
                    {activeStudent.name}{' '}
                    <span className="font-mono text-[#A91F35]">({activeStudent.chestNo})</span>
                  </div>
                  <div className="text-[11px] text-stone-600">
                    {activeStudent.teamName} • {activeStudent.classCategory}
                  </div>
                </div>
                {(!isTeamLeader || !teamId || activeStudent.teamId === teamId) && (
                  <button
                    type="button"
                    disabled={isDownloadingPdf}
                    onClick={async () => {
                      setIsDownloadingPdf(true);
                      try {
                        await handleLoadFromFirebase({ silent: true });
                        const freshComps = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
                        const freshResults = festivalStore.getPublishedResultsHistory() || [];
                        await generateStudentWiseParticipationPdf({
                          students: [activeStudent],
                          competitions: freshComps,
                          results: freshResults,
                          teamId: isTeamLeader ? teamId : null,
                          teamName: isTeamLeader ? (festivalStore.getTeamById(teamId)?.name || activeStudent.teamName) : activeStudent.teamName,
                          role: isTeamLeader ? 'TEAM_LEADER' : portalRole,
                          download: true
                        });
                        showBanner('success', `Downloaded participation PDF for ${activeStudent.name} (${activeStudent.chestNo}).`);
                      } catch (err) {
                        showBanner('error', err?.message || 'Failed to download student participation PDF.');
                      } finally {
                        setIsDownloadingPdf(false);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-300 hover:border-[#A91F35] text-stone-800 hover:text-[#A91F35] text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                    title="Download Individual Student Participation PDF"
                  >
                    <Download className="w-3 h-3 text-[#A91F35]" />
                    <span>Student PDF</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="text-xs text-stone-400 italic mt-1">Choose a student from Student List below</div>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-[#F7F3E9]/70 border border-stone-200">
            <div className="text-[10px] font-black uppercase text-stone-500">2. Selected Programme</div>
            {activeProgramme ? (
              <div className="mt-1">
                <div className="text-xs font-bold text-stone-900">
                  {activeProgramme.title || activeProgramme.competitionTitle}{' '}
                  <span className="font-mono text-[#A91F35]">({activeProgramme.code || activeProgramme.competitionCode})</span>
                </div>
                <div className="text-[11px] text-stone-600">
                  {activeProgramme.classification || 'Stage'} • {activeProgramme.category} ({activeProgramme.type || 'Individual'})
                </div>
              </div>
            ) : (
              <div className="text-xs text-stone-400 italic mt-1">Choose a programme from Programme List below</div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleAssignStudent}
          disabled={!activeStudent || !activeProgramme || isSubmitting || alreadyAssignedSelected || isActiveProgrammeLocked}
          className="px-5 py-3 rounded-2xl bg-[#A91F35] hover:bg-[#8B1A2C] text-white text-xs font-black tracking-wide shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer"
        >
          {isActiveProgrammeLocked ? (
            <>
              <Lock className="w-4 h-4 text-[#E6A916]" />
              <span>Locked by Main Admin</span>
            </>
          ) : isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving to Firebase...</span>
            </>
          ) : alreadyAssignedSelected ? (
            <>
              <UserCheck className="w-4 h-4" />
              <span>Already Assigned</span>
            </>
          ) : (
            <>
              <Plus className="w-4 h-4 text-[#E6A916]" />
              <span>Assign Student to Programme</span>
            </>
          )}
        </button>
      </div>

      {/* Student Programme Allotment Lock Banner */}
      {regLock.isLocked && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-[#A91F35] text-xs font-bold flex items-start gap-2.5">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div>Student Programme Allotment is currently locked by Main Admin. New allotments and modifications are not permitted.</div>
            <div className="text-[11px] font-medium text-stone-600 mt-0.5">
              Existing allotment records remain available below in read-only mode. General Programme registrations remain open.
            </div>
          </div>
        </div>
      )}

      {/* Two Clean Master Lists Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* MASTER LIST A: STUDENT LIST */}
        <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-stone-100 bg-[#FAF7F0] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#A91F35]" />
                <h3 className="text-sm font-serif font-black text-stone-900 uppercase tracking-wide">
                  A. Student List
                </h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-stone-200 text-[10px] font-bold text-stone-700">
                {visibleStudents.length} Scholars
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={e => setStudentSearch(e.target.value)}
                  placeholder="Search student or chest no..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-medium focus:outline-none focus:border-[#A91F35]"
                />
              </div>

              {!isTeamLeader && (
                <select
                  value={studentTeamFilter}
                  onChange={e => setStudentTeamFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-700"
                >
                  <option value="all">All Teams</option>
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              )}

              <select
                value={studentCategoryFilter}
                onChange={e => setStudentCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-700"
              >
                <option value="all">All Categories</option>
                <option value="Sub Junior">Sub Junior</option>
                <option value="Junior">Junior</option>
                <option value="Senior">Senior</option>
              </select>
            </div>
          </div>

          <div className="max-h-[460px] overflow-y-auto divide-y divide-stone-100">
            {visibleStudents.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-400">
                No students match your filter.
              </div>
            ) : (
              visibleStudents.map(stu => {
                const isSelected = stu.id === selectedStudentId;
                const count = allocationCountByStudent.get(stu.id) || 0;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedStudentId(stu.id)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-rose-50/90 border-l-4 border-[#A91F35]'
                        : 'hover:bg-[#F7F3E9]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-black text-[#A91F35]">{stu.chestNo}</span>
                        <span className="text-xs font-bold text-stone-900 truncate">{stu.name}</span>
                      </div>
                      <div className="text-[11px] text-stone-500 mt-0.5">
                        {stu.teamName} • {stu.classCategory} • <span className="font-mono">{stu.id}</span>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        count > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {count} Assigned
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* MASTER LIST B: PROGRAMME LIST */}
        <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-stone-100 bg-[#FAF7F0] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#E6A916]" />
                <h3 className="text-sm font-serif font-black text-stone-900 uppercase tracking-wide">
                  B. Programme List
                </h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-stone-200 text-[10px] font-bold text-stone-700">
                {visibleProgrammes.length} Programmes
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={programmeSearch}
                  onChange={e => setProgrammeSearch(e.target.value)}
                  placeholder="Search programme or code..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-medium focus:outline-none focus:border-[#A91F35]"
                />
              </div>

              <select
                value={programmeClassFilter}
                onChange={e => setProgrammeClassFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-700"
              >
                <option value="all">All Types</option>
                <option value="Stage">ON STAGE</option>
                <option value="Off Stage">OFF STAGE</option>
                <option value="General">GENERAL</option>
              </select>

              <select
                value={programmeCategoryFilter}
                onChange={e => setProgrammeCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-700"
              >
                <option value="all">All Categories</option>
                <option value="Sub Junior">Sub Junior</option>
                <option value="Junior">Junior</option>
                <option value="Senior">Senior</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>

          <div className="max-h-[460px] overflow-y-auto divide-y divide-stone-100">
            {visibleProgrammes.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-400">
                No programmes match your filter.
              </div>
            ) : (
              visibleProgrammes.map(prog => {
                const isSelected = prog.id === selectedProgrammeId;
                const cls = prog.classification || 'Stage';
                const pts = isTeamLeader && teamId
                  ? (prog.participants || []).filter(p => p.teamId === teamId)
                  : (prog.participants || []);
                return (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => setSelectedProgrammeId(prog.id)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50/90 border-l-4 border-[#E6A916]'
                        : 'hover:bg-[#F7F3E9]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-black text-[#A91F35]">
                          {prog.code || prog.competitionCode}
                        </span>
                        <span className="text-xs font-bold text-stone-900 truncate">
                          {prog.title || prog.competitionTitle}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-1.5">
                        {cls === 'Stage' ? <Mic className="w-3 h-3 text-[#A91F35]" /> : cls === 'Off Stage' ? <FileText className="w-3 h-3 text-stone-600" /> : <Layers className="w-3 h-3 text-amber-700" />}
                        <span>{cls}</span>
                        <span>•</span>
                        <span>{prog.category} ({prog.type || 'Individual'})</span>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        pts.length > 0 ? 'bg-rose-100 text-[#A91F35]' : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {pts.length} Participant(s)
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Selected Programme Participant List (with Permanent Firebase Delete) */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FAF7F0]">
          <div>
            <h3 className="text-sm font-serif font-black text-stone-900">
              {activeProgramme
                ? `Participant List — ${activeProgramme.title || activeProgramme.competitionTitle} (${activeProgramme.code || activeProgramme.competitionCode})`
                : 'Programme Participant List'}
            </h3>
            <p className="text-xs text-stone-500">
              {activeProgramme
                ? 'Live participants saved in Firebase for this programme. Removing a student permanently deletes the record from Firebase.'
                : 'Click any programme from the Programme List above to inspect or remove its saved participants.'}
            </p>
          </div>
          {activeProgramme && (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                disabled={isDownloadingPdf}
                onClick={async () => {
                  setIsDownloadingPdf(true);
                  try {
                    await handleLoadFromFirebase({ silent: true });
                    const freshComps = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
                    const freshComp = freshComps.find((c) => c.id === activeProgramme.id) || activeProgramme;
                    const tName = isTeamLeader && teamId ? (festivalStore.getTeamById(teamId)?.name || teamId) : '';
                    await generateCompetitionParticipationPdf({
                      competitions: [freshComp],
                      role: isTeamLeader ? 'TEAM_LEADER' : portalRole,
                      mode: 'individual',
                      teamId: isTeamLeader ? teamId : null,
                      teamName: tName,
                      download: true
                    });
                    showBanner('success', `Downloaded participant list PDF for ${freshComp.code || freshComp.competitionCode}.`);
                  } catch (err) {
                    showBanner('error', err?.message || 'Failed to download participant list PDF.');
                  } finally {
                    setIsDownloadingPdf(false);
                  }
                }}
                className="px-3 py-1 rounded-full bg-white hover:bg-[#F7F3E9] border border-stone-300 hover:border-[#A91F35] text-xs font-bold text-stone-800 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#A91F35]" />
                <span>Download PDF</span>
              </button>
              <span className="px-3 py-1 rounded-full bg-white border border-stone-200 text-xs font-bold text-stone-700">
                {activeProgrammeParticipants.length} Total Enrolled
              </span>
            </div>
          )}
        </div>

        {activeProgramme ? (
          activeProgrammeParticipants.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-500">
              No students are assigned to this programme yet. Select a student from the Student List above and click <strong>Assign Student to Programme</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Chest No</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Team</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Saved Date</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {activeProgrammeParticipants.map(pt => {
                    const delKey = `${activeProgramme.id}::${pt.studentId}`;
                    const isDeleting = deletingKey === delKey;
                    const canRemove = !isTeamLeader || !teamId || pt.teamId === teamId;
                    return (
                      <tr key={pt.studentId} className="hover:bg-[#F7F3E9]/40">
                        <td className="py-3 px-4 font-mono font-black text-[#A91F35]">{pt.chestNo}</td>
                        <td className="py-3 px-4 font-bold text-stone-900">{pt.name}</td>
                        <td className="py-3 px-4 font-semibold text-stone-700">{pt.teamName}</td>
                        <td className="py-3 px-4 text-stone-600">{pt.category}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-stone-500">{pt.registeredAt || '-'}</td>
                        <td className="py-3 px-4 text-right">
                          {isActiveProgrammeLocked ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-400">
                              <Lock className="w-3 h-3" /> Read-Only (Locked)
                            </span>
                          ) : canRemove ? (
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleRemoveParticipant(activeProgramme, pt)}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {isDeleting ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Deleting...</span>
                                </>
                              ) : (
                                <>
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-stone-400">
                              <ShieldCheck className="w-3 h-3" /> Other Team
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
