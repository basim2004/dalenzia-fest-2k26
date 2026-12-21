import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy, Search, Clock, MapPin, Users, Plus, Edit2,
  CheckCircle2, X, UserCheck, Trash2, Shield, AlertTriangle,
  Sparkles, Download, Printer, Settings, UserPlus,
  BookOpen, Mic, FileText, Loader2, Lock, Unlock
} from 'lucide-react';
import { festivalStore } from '../data/festivalStore';
import { normalizeCategoryName, normalizeOfficialTeamName, resolveCompetitionTaxonomy, resolveEligibleTeamIds, isGroupOrGeneralProgramme, isTalkMasterArabicProgramme } from '../data/scoringEngine';
import GeneralTeamProgrammesPanel from '../../components/GeneralTeamProgrammesPanel';
import ProgrammeChartDualModal from '../../components/ProgrammeChartDualModal';
import UnifiedCompetitionFormModal from '../../components/UnifiedCompetitionFormModal';
import {
  generateCompetitionParticipationPdf,
  generateTeamWiseParticipationPdf,
  generateCategoryWiseParticipationPdf,
  generateStudentWiseParticipationPdf
} from '../../services/dalenziaPdfReportService';
import DayScheduleMatrixPdfButton from '../../components/DayScheduleMatrixPdfButton';

export default function CompetitionsModule({ activeSection, userSession }) {
  const [isTwoPageChartOpen, setIsTwoPageChartOpen] = useState(false);
  // Navigation tabs: 'registration' (primary) | 'overview' | 'charter' | 'judges' | 'reports'
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('overview') || hash.includes('metrics')) return 'overview';
      if (hash.includes('charter')) return 'charter';
      if (hash.includes('judge') || hash.includes('rubric')) return 'judges';
      if (hash.includes('reports') || hash.includes('roster')) return 'reports';
    }
    return 'registration';
  });

  // Core Store Data
  const [stats, setStats] = useState(() => festivalStore.getCompetitionStats());
  const [competitions, setCompetitions] = useState(() => festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' }));
  const [students, setStudents] = useState(() => festivalStore.getStudents());
  const [judges, setJudges] = useState(() => festivalStore.getJudges());
  const [teams, setTeams] = useState(() => festivalStore.getTeams());
  const [regLock, setRegLock] = useState(() => festivalStore.getStudentProgrammeRegistrationLock());
  const [lockConfirmTarget, setLockConfirmTarget] = useState(null); // 'LOCK' | 'UNLOCK' | null
  const [isLockActionBusy, setIsLockActionBusy] = useState(false);

  const isMainAdminUser = useMemo(() => {
    const raw = String(userSession?.role || userSession?.roleKey || userSession?.portalRole || 'MAIN_ADMIN').trim().toUpperCase();
    return ['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER'].includes(raw);
  }, [userSession]);

  // Charter Master State (77 Official Definitions)
  const [charterProgrammes, setCharterProgrammes] = useState(() => festivalStore.getCharterProgrammes());
  const [charterStats, setCharterStats] = useState(() => festivalStore.getCharterStats());
  const [charterSearch, setCharterSearch] = useState('');
  const [charterClassFilter, setCharterClassFilter] = useState('all');
  const [charterCatFilter, setCharterCatFilter] = useState('all');

  // Registration Monitoring Filters
  const [regSearchQuery, setRegSearchQuery] = useState('');
  const [regTeamFilter, setRegTeamFilter] = useState('all');
  const [regClassificationFilter, setRegClassificationFilter] = useState('all');
  const [regCategoryFilter, setRegCategoryFilter] = useState('all');
  const [regCompFilter, setRegCompFilter] = useState('all');

  // Modals state
  const [isCompFormModalOpen, setIsCompFormModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [isCriteriaModalOpen, setIsCriteriaModalOpen] = useState(false);
  const [isParticipantSaving, setIsParticipantSaving] = useState(false);

  // Active items for modals
  const [activeComp, setActiveComp] = useState(null);
  const [activeCompDetails, setActiveCompDetails] = useState(null);
  const [detailsSubTab, setDetailsSubTab] = useState('participants'); // 'basic' | 'participants' | 'judges' | 'criteria' | 'results'
  const [detailsTeamScope, setDetailsTeamScope] = useState('all'); // 'all' | 'team-1' | 'team-2'

  // Form State for Enroll Participant (Supports multi-select + optional quick filters)
  const [enrollSelectedIds, setEnrollSelectedIds] = useState([]);
  const [enrollSearchQuery, setEnrollSearchQuery] = useState('');
  const [enrollTeamFilter, setEnrollTeamFilter] = useState('all');
  const [enrollCatFilter, setEnrollCatFilter] = useState('all');

  // Form State for Criteria
  const [criteriaList, setCriteriaList] = useState([
    { id: 'c1', name: 'Mastery & Articulation', maxMarks: 40 },
    { id: 'c2', name: 'Thematic Depth', maxMarks: 35 },
    { id: 'c3', name: 'Stage Presence & Timing', maxMarks: 25 }
  ]);

  const [formError, setFormError] = useState('');
  const [successToast, setSuccessToast] = useState('');
  const [selectedAdminReportType, setSelectedAdminReportType] = useState('overall');
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);

  const handleGenerateAdminPdf = async (reportKind = selectedAdminReportType, { print = false, competition = null, useMonitoredFilter = false } = {}) => {
    setIsPdfGenerating(true);
    try {
      await Promise.allSettled([
        festivalStore.refreshStudentProgrammeAllocationsFromFirebase({
          role: userSession?.role || 'MAIN_ADMIN'
        })
      ]);
      const freshComps = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
      const freshStudents = festivalStore.getStudents() || [];
      const freshTeams = festivalStore.getTeams() || [];
      const freshResults = festivalStore.getPublishedResultsHistory() || [];
      const role = userSession?.role || 'MAIN_ADMIN';

      if (competition) {
        const freshComp = freshComps.find(
          (c) => (c.id || c.competitionId) === (competition.id || competition.competitionId)
        ) || competition;
        await generateCompetitionParticipationPdf({
          competitions: [freshComp],
          role,
          mode: 'individual',
          download: !print,
          print
        });
        showToast(`${print ? 'Prepared print' : 'Downloaded'} PDF for ${freshComp.code || freshComp.competitionCode}.`);
      } else if (reportKind === 'overall') {
        await generateCompetitionParticipationPdf({
          competitions: freshComps,
          role,
          mode: 'overall',
          download: !print,
          print
        });
        showToast(`Downloaded Overall Competition Report PDF (${freshComps.length} events).`);
      } else if (reportKind === 'competition_wise') {
        const list = useMonitoredFilter
          ? monitoredRegistrations.map((m) => ({ ...m, participants: m.scopedParticipants }))
          : freshComps;
        await generateCompetitionParticipationPdf({
          competitions: list,
          role,
          mode: 'competition_wise',
          filters: useMonitoredFilter
            ? {
                search: regSearchQuery,
                category: regCategoryFilter,
                competitionTitle: regCompFilter !== 'all' ? regCompFilter : ''
              }
            : {},
          download: !print,
          print
        });
        showToast(`${print ? 'Prepared print' : 'Downloaded'} Competition-Wise Participant PDF (${list.length} events).`);
      } else if (reportKind === 'team_wise') {
        await generateTeamWiseParticipationPdf({
          teams: freshTeams,
          students: freshStudents,
          competitions: freshComps,
          role,
          download: !print,
          print
        });
        showToast('Downloaded Team-Wise Participation PDF Report.');
      } else if (reportKind === 'category_wise') {
        await generateCategoryWiseParticipationPdf({
          competitions: freshComps,
          students: freshStudents,
          role,
          categoryFilter: regCategoryFilter,
          download: !print,
          print
        });
        showToast('Downloaded Category-Wise Participation PDF Report.');
      } else if (reportKind === 'student_wise') {
        await generateStudentWiseParticipationPdf({
          students: freshStudents,
          competitions: freshComps,
          results: freshResults,
          role,
          download: !print,
          print
        });
        showToast('Downloaded Student-Wise Participation PDF Report.');
      }
    } catch (err) {
      alert(err?.message || 'Failed to generate Admin PDF report.');
    } finally {
      setIsPdfGenerating(false);
    }
  };

  // Refresh data from single-source festivalStore
  const refreshData = () => {
    setStats(festivalStore.getCompetitionStats());
    setCompetitions(festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' }));
    setStudents(festivalStore.getStudents());
    setJudges(festivalStore.getJudges());
    setTeams(festivalStore.getTeams());
    setCharterProgrammes(festivalStore.getCharterProgrammes());
    setCharterStats(festivalStore.getCharterStats());
    setRegLock(festivalStore.getStudentProgrammeRegistrationLock());
  };

  const filteredCharterProgrammes = useMemo(() => {
    return festivalStore.getCharterProgrammes({
      query: charterSearch,
      classification: charterClassFilter,
      category: charterCatFilter
    });
  }, [charterSearch, charterClassFilter, charterCatFilter, charterProgrammes]);

  useEffect(() => {
    refreshData();
    festivalStore.refreshCompetitionsFromFirebase().catch(() => {});
    festivalStore.refreshStudentProgrammeRegistrationLockFromFirebase().catch(() => {});
    festivalStore.refreshStudentProgrammeAllocationsFromFirebase({
      role: userSession?.role || 'MAIN_ADMIN'
    }).catch(() => {});
    const unsub = festivalStore.subscribe(() => refreshData());
    return () => unsub();
  }, [userSession?.role]);

  // All official competitions for Registration Monitoring dropdown
  const allRegistryCompetitions = useMemo(() => {
    return competitions;
  }, [competitions]);

  // Filtered competitions & participant lists for Registration Monitoring (normalizes On Stage/Off Stage/General)
  const monitoredRegistrations = useMemo(() => {
    const q = regSearchQuery.trim().toLowerCase();
    const clsFilterNorm = regClassificationFilter.toLowerCase().replace(/[\s_-]/g, '');
    const catFilterNorm = regCategoryFilter.toLowerCase().replace(/[\s_-]/g, '');

    return allRegistryCompetitions
      .filter(c => {
        if (regCompFilter !== 'all' && c.id !== regCompFilter && c.code !== regCompFilter) return false;

        const compClsNorm = String(c.classification || c.format || '').toLowerCase().replace(/[\s_-]/g, '');
        const compCatNorm = String(c.category || '').toLowerCase().replace(/[\s_-]/g, '');

        if (clsFilterNorm !== 'all') {
          if (clsFilterNorm === 'general') {
            if (compCatNorm !== 'general' && compClsNorm !== 'general') return false;
          } else if (clsFilterNorm === 'stage' || clsFilterNorm === 'onstage') {
            if (compClsNorm !== 'stage' && compClsNorm !== 'onstage') return false;
          } else if (clsFilterNorm === 'offstage') {
            if (compClsNorm !== 'offstage') return false;
          }
        }

        if (catFilterNorm !== 'all') {
          if (catFilterNorm === 'students') {
            if (compCatNorm === 'general') return false;
          } else if (compCatNorm !== catFilterNorm) {
            return false;
          }
        }
        return true;
      })
      .map(c => {
        const scopedParticipants = (c.participants || []).filter(pt => {
          if (regTeamFilter !== 'all' && pt.teamId !== regTeamFilter) return false;
          if (q) {
            const hitStu =
              (pt.name || '').toLowerCase().includes(q) ||
              (pt.chestNo || '').toLowerCase().includes(q) ||
              (pt.studentId || '').toLowerCase().includes(q);
            const hitComp =
              (c.title || '').toLowerCase().includes(q) ||
              (c.code || '').toLowerCase().includes(q);
            return hitStu || hitComp;
          }
          return true;
        });
        return { ...c, scopedParticipants };
      })
      .filter(c => {
        if (q || regTeamFilter !== 'all') {
          return c.scopedParticipants.length > 0;
        }
        return true;
      });
  }, [allRegistryCompetitions, regSearchQuery, regTeamFilter, regCategoryFilter, regCompFilter]);

  const showToast = (msg) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(''), 3500);
  };

  const handleOpenCreateComp = () => {
    setEditingComp(null);
    setIsCompFormModalOpen(true);
  };

  const handleOpenEditComp = (comp) => {
    setEditingComp(comp);
    setIsCompFormModalOpen(true);
  };

  const handleDeleteCustomComp = async (comp) => {
    if (comp.isOfficialCharter) return;
    if (!window.confirm(`Permanently delete custom competition "${comp.title}" (${comp.code}) from Firebase?`)) return;
    try {
      const actor = userSession || { role: 'MAIN_ADMIN', name: 'Main Admin' };
      await festivalStore.deleteCompetition(comp.id, false, actor);
      showToast(`Deleted competition "${comp.title}" (${comp.code}) from Firebase.`);
      refreshData();
    } catch (err) {
      alert(err.message || 'Failed to delete competition from Firebase.');
    }
  };

  // Open Details Modal
  const handleOpenDetailsModal = (comp, subTab = 'participants', teamScope = 'all') => {
    const fullDetails = festivalStore.getCompetitionById(comp.id);
    setActiveCompDetails(fullDetails);
    setDetailsSubTab(subTab);
    setDetailsTeamScope(teamScope || 'all');
    setIsDetailsModalOpen(true);
  };

  // Open Enroll Participant Modal
  const handleOpenEnrollModal = (comp, teamScope = 'all') => {
    setActiveComp(comp);
    setEnrollSelectedIds([]);
    setEnrollSearchQuery('');
    setEnrollTeamFilter(teamScope || 'all');
    const compCat = normalizeCategoryName(comp.category, { migrateLegacy: true });
    setEnrollCatFilter(['Sub Junior', 'Junior', 'Senior'].includes(compCat) ? compCat : 'all');
    setFormError('');
    setIsEnrollModalOpen(true);
  };

  // Submit Enroll Participant(s) or Group Leader
  const handleEnrollSubmit = async (e) => {
    e.preventDefault();
    if (enrollSelectedIds.length === 0) {
      setFormError(isGroupOrGeneralProgramme(activeComp)
        ? 'Please select one student from the Student List as the Group Leader.'
        : 'Please select at least one eligible student candidate.');
      return;
    }
    setFormError('');
    setIsParticipantSaving(true);
    try {
      const actor = userSession || { role: 'MAIN_ADMIN', name: 'Main Admin' };
      const isGroupComp = isGroupOrGeneralProgramme(activeComp) && !isTalkMasterArabicProgramme(activeComp);
      if (isGroupComp) {
        const leaderId = enrollSelectedIds[0];
        const leaderStu = students.find(s => s.id === leaderId);
        if (!leaderStu) {
          throw new Error('Selected Group Leader could not be found.');
        }
        const gRes = await festivalStore.registerGeneralTeamEntry({
          competitionId: activeComp.id,
          teamId: leaderStu.teamId,
          leaderStudentId: leaderStu.id
        }, actor);
        if (gRes.success) {
          showToast(`Group Entry registered: ${leaderStu.teamName} represented by Leader ${leaderStu.name} (${leaderStu.chestNo})!`);
          setIsEnrollModalOpen(false);
          refreshData();
          if (isDetailsModalOpen && activeCompDetails) {
            setActiveCompDetails(festivalStore.getCompetitionById(activeCompDetails.id));
          }
        }
      } else {
        const res = await festivalStore.enrollMultipleParticipantsForCompetition(activeComp.id, enrollSelectedIds, actor);
        if (res.success) {
          const count = res.enrolled?.length || 0;
          const skippedNote = res.errors?.length ? ` (${res.errors.length} skipped: ${res.errors[0].reason})` : '';
          showToast(`Saved to Firebase: Enrolled ${count} student(s) into ${activeComp.title || activeComp.competitionTitle}!${skippedNote}`);
          setIsEnrollModalOpen(false);
          refreshData();
          if (isDetailsModalOpen && activeCompDetails) {
            setActiveCompDetails(festivalStore.getCompetitionById(activeCompDetails.id));
          }
        }
      }
    } catch (err) {
      setFormError(err.message || 'Failed to save participant(s) to Firebase.');
    } finally {
      setIsParticipantSaving(false);
    }
  };

  // Handle Remove Participant
  const handleRemoveParticipant = async (comp, studentId) => {
    if (!window.confirm('Permanently remove candidate from this competition?')) return;
    setIsParticipantSaving(true);
    try {
      const actor = userSession || { role: 'MAIN_ADMIN', name: 'Main Admin' };
      await festivalStore.removeParticipantFromCompetition(comp.id, studentId, actor);
      showToast('Participant permanently deleted from Firebase.');
      refreshData();
      if (isDetailsModalOpen && activeCompDetails) {
        setActiveCompDetails(festivalStore.getCompetitionById(activeCompDetails.id));
      }
    } catch (err) {
      alert(err.message || 'Failed to remove participant from Firebase.');
    } finally {
      setIsParticipantSaving(false);
    }
  };

  // Open Criteria Modal
  const handleOpenCriteriaModal = (comp) => {
    setActiveComp(comp);
    setCriteriaList(
      comp.evaluationCriteria && comp.evaluationCriteria.length > 0
        ? JSON.parse(JSON.stringify(comp.evaluationCriteria))
        : [
            { id: 'c1', name: 'Mastery & Articulation', maxMarks: 40 },
            { id: 'c2', name: 'Thematic Depth', maxMarks: 35 },
            { id: 'c3', name: 'Stage Presence & Timing', maxMarks: 25 }
          ]
    );
    setFormError('');
    setIsCriteriaModalOpen(true);
  };

  // Submit Criteria Update
  const handleCriteriaSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const res = festivalStore.updateEvaluationCriteria(activeComp.id, criteriaList, 100);
      if (res.success) {
        showToast(`Evaluation rubric updated for ${activeComp.title || activeComp.competitionTitle}`);
        setIsCriteriaModalOpen(false);
        refreshData();
        if (isDetailsModalOpen && activeCompDetails) {
          setActiveCompDetails(festivalStore.getCompetitionById(activeCompDetails.id));
        }
      }
    } catch (err) {
      setFormError(err.message || 'Criteria configuration failed.');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      'Competition ID', 'Code', 'Title', 'Category', 'Type', 'Venue', 'Date', 'Time',
      'Registered Participants', 'Max Capacity', 'Assigned Judges Count', 'Status'
    ];
    const rows = competitions.map(c => [
      `"${c.competitionId || c.id}"`,
      `"${c.code}"`,
      `"${c.title}"`,
      `"${c.category}"`,
      `"${c.type}"`,
      `"${String(c.venue || c.stage || 'Not Configured').replace(/\bfajr\b/gi, 'Giza').replace(/\bufuq\b/gi, 'Saqqara')}"`,
      `"${c.date || 'Not Scheduled'}"`,
      `"${c.time || 'Not Scheduled'}"`,
      c.registeredCount,
      c.maxParticipants || 'Unconfigured',
      c.assignedJudgesCount,
      `"${c.status}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `dalenzia_competitions_schedule_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported festival competition roster as CSV.');
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-emerald-900/95 text-white px-5 py-3 rounded-2xl shadow-2xl border border-emerald-500/30 backdrop-blur-md animate-in slide-in-from-bottom duration-300">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span className="text-xs font-semibold">{successToast}</span>
        </div>
      )}

      {/* Top Banner Card */}
      <div className="bg-gradient-to-r from-[#A91F35] via-[#851627] to-[#5C0F1C] rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(circle_at_right,_var(--tw-gradient-stops))] from-yellow-500/10 via-transparent to-transparent pointer-events-none" />
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold tracking-wider uppercase mb-3 text-amber-200">
              <Trophy className="w-3.5 h-3.5" />
              Official Competition Management System
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-serif">
              Competition Management
            </h1>
            <p className="text-xs sm:text-sm text-stone-200 mt-1 max-w-2xl font-sans">
              Official competition registration monitoring, classifications (Stage, Off Stage, General), student categories, adjudicators, and real-time festival marks sync.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleOpenCreateComp}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-stone-900 font-bold text-xs shadow-lg shadow-black/20 transition-all"
            >
              <Plus className="w-4 h-4 text-stone-900" />
              Create Competition
            </button>
            <DayScheduleMatrixPdfButton
              label="Day Schedule PDF"
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E6A916] hover:bg-[#d99e0f] text-[#1c1917] font-black text-xs shadow-sm transition-all cursor-pointer"
            />
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs backdrop-blur-md transition-all"
            >
              <Download className="w-4 h-4" />
              Export Schedule (CSV)
            </button>
          </div>
        </div>

        {/* Tab Navigation Bar */}
        <div className="flex items-center gap-2 mt-8 pt-6 border-t border-white/10 overflow-x-auto no-scrollbar">
          {[
            { id: 'registration', label: 'Registration Monitoring', icon: UserCheck },
            { id: 'overview', label: 'Dashboard & Classification Metrics', icon: Trophy },
            { id: 'charter', label: `Programme Chart & Charter (${charterStats?.total || competitions.length || 78})`, icon: BookOpen },
            { id: 'judges', label: 'Adjudicator & Rubric Sync', icon: Shield },
            { id: 'reports', label: 'Official Reports', icon: FileText }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#A91F35] shadow-md'
                    : 'bg-white/5 hover:bg-white/10 text-stone-200 hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#A91F35]' : 'text-stone-300'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW & CLASSIFICATION METRICS */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 8 Core KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
            {[
              { label: 'Total Events', value: stats.totalCompetitions, sub: 'Active in Engine', icon: Trophy, color: '#A91F35', bg: 'bg-red-50 text-red-700' },
              { label: 'Stage', value: stats.stageCount || 0, sub: 'Stage Programmes', icon: Mic, color: '#A91F35', bg: 'bg-rose-50 text-rose-700' },
              { label: 'Off Stage', value: stats.offStageCount || 0, sub: 'Off Stage Events', icon: BookOpen, color: '#047857', bg: 'bg-emerald-50 text-emerald-700' },
              { label: 'General', value: stats.generalCount || 0, sub: 'Team Competitions', icon: Sparkles, color: '#D97706', bg: 'bg-amber-50 text-amber-700' },
              { label: 'Individual', value: stats.individualCount || 0, sub: 'Solo Events (5-3-1 pts)', icon: Users, color: '#2563EB', bg: 'bg-blue-50 text-blue-700' },
              { label: 'Active / Live', value: stats.activeCount || 0, sub: 'Ongoing Now', icon: Clock, color: '#EA580C', bg: 'bg-orange-50 text-orange-700' },
              { label: 'Published', value: stats.completedCount || 0, sub: 'Results Verified', icon: CheckCircle2, color: '#059669', bg: 'bg-teal-50 text-teal-700' },
              { label: 'Candidates', value: stats.totalParticipants || 0, sub: 'Enrolled Entries', icon: UserCheck, color: '#7C3AED', bg: 'bg-purple-50 text-purple-700' }
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <div key={idx} className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">{card.label}</span>
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${card.bg}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-stone-900">{card.value}</div>
                  <div className="text-[10px] text-stone-600 mt-0.5">{card.sub}</div>
                </div>
              );
            })}
          </div>

          {/* Visual Breakdowns: Classifications & Student Categories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Classification & Category Breakdown Card */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-stone-900 uppercase tracking-wide">Official Classifications</h3>
                  <p className="text-xs text-stone-600 mt-0.5">Charter structure: Stage, Off Stage, and General</p>
                </div>
                <button
                  onClick={() => setActiveTab('registration')}
                  className="text-xs font-bold text-[#A91F35] hover:underline"
                >
                  View Registration Monitoring &rarr;
                </button>
              </div>

              <div className="space-y-3">
                {[
                  { name: 'Stage Programmes (Charter pp. 5–8)', count: stats.stageCount || 0, color: 'from-[#A91F35] to-rose-500' },
                  { name: 'Off Stage Programmes (Charter pp. 5–8)', count: stats.offStageCount || 0, color: 'from-emerald-600 to-teal-500' },
                  { name: 'General Programmes (Charter p. 9 - Team Based)', count: stats.generalCount || 0, color: 'from-amber-500 to-yellow-500' }
                ].map((item, idx) => {
                  const pct = stats.totalCompetitions > 0 ? Math.round((item.count / stats.totalCompetitions) * 100) : 0;
                  return (
                    <div key={idx} className="p-3 rounded-2xl bg-stone-50 border border-stone-100 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-stone-800">{item.name}</span>
                        <span className="text-stone-900">{item.count} Events ({pct}%)</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${item.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Venue & Stage Allocation */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-stone-900 uppercase tracking-wide">Stage & Venue Configuration</h3>
                  <p className="text-xs text-stone-600 mt-0.5">Live venue assignments across active competitions</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 text-[10px] font-bold">
                  {Object.keys(stats.venueBreakdown).length} Group(s)
                </span>
              </div>

              <div className="space-y-3">
                {Object.entries(stats.venueBreakdown).map(([venue, count], idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl border border-stone-200 bg-white hover:border-[#A91F35]/30 transition-all flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center font-bold">
                        <MapPin className="w-4 h-4 text-[#A91F35]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-stone-900">{venue}</div>
                        <div className="text-[10px] text-stone-500">Live Stage Venue</div>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-stone-100 text-stone-800 text-xs font-black font-mono">
                      {count} Events
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB: CHARTER MASTER PROGRAMMES (77 DEFINITIONS) */}
      {/* ========================================================================= */}
      {activeTab === 'charter' && (
        <div className="space-y-6">
          {/* Charter Header & KPI Pills */}
          <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#A91F35] text-white uppercase tracking-wider">
                    Official Updated Charter
                  </span>
                  <span className="text-xs text-stone-500 font-medium">Pages 5–8</span>
                </div>
                <h2 className="text-lg font-bold text-stone-900 mt-1 font-serif">
                  Programme Master Definitions ({charterStats?.total || competitions.length || 78} Items)
                </h2>
                <p className="text-xs text-stone-600 mt-0.5">
                  Standardized festival programmes available to be activated into live competitions by Main Admin and Festival Convener.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsTwoPageChartOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#E6A916] text-stone-950 text-xs font-black hover:bg-[#d69b0f] flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Official Two-Page Chart (Model A / B)
                </button>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div
                onClick={() => setCharterClassFilter('all')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  charterClassFilter === 'all'
                    ? 'border-[#A91F35] bg-[#A91F35]/5 ring-2 ring-[#A91F35]/20'
                    : 'border-stone-200 bg-stone-50/50 hover:bg-stone-50'
                }`}
              >
                <div className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">All Definitions</div>
                <div className="text-xl font-black text-stone-900 font-mono mt-1">{charterStats?.total || competitions.length || 78}</div>
                <div className="text-[10px] text-stone-500 mt-0.5">Updated Charter Master</div>
              </div>

              <div
                onClick={() => setCharterClassFilter('Stage')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  charterClassFilter === 'Stage'
                    ? 'border-red-500 bg-red-50 ring-2 ring-red-400/20'
                    : 'border-stone-200 bg-stone-50/50 hover:bg-stone-50'
                }`}
              >
                <div className="text-[10px] uppercase font-bold text-red-700 tracking-wider flex items-center gap-1">
                  <Mic className="w-3 h-3" /> Stage
                </div>
                <div className="text-xl font-black text-stone-900 font-mono mt-1">32</div>
                <div className="text-[10px] text-stone-500 mt-0.5">Pages 5–7 (Sub: 10, Jr: 11, Sr: 11)</div>
              </div>

              <div
                onClick={() => setCharterClassFilter('Off Stage')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  charterClassFilter === 'Off Stage'
                    ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/20'
                    : 'border-stone-200 bg-stone-50/50 hover:bg-stone-50'
                }`}
              >
                <div className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider flex items-center gap-1">
                  <BookOpen className="w-3 h-3" /> Off Stage
                </div>
                <div className="text-xl font-black text-stone-900 font-mono mt-1">31</div>
                <div className="text-[10px] text-stone-500 mt-0.5">Pages 5–7 (Sub: 9, Jr: 12, Sr: 10)</div>
              </div>

              <div
                onClick={() => setCharterClassFilter('General')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  charterClassFilter === 'General'
                    ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400/20'
                    : 'border-stone-200 bg-stone-50/50 hover:bg-stone-50'
                }`}
              >
                <div className="text-[10px] uppercase font-bold text-amber-800 tracking-wider flex items-center gap-1">
                  <Users className="w-3 h-3" /> General (Team)
                </div>
                <div className="text-xl font-black text-stone-900 font-mono mt-1">14</div>
                <div className="text-[10px] text-stone-500 mt-0.5">Page 8 Group / Team Items</div>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  placeholder={`Search ${charterStats.total || 78} Charter programmes by name, category, or code...`}
                  value={charterSearch}
                  onChange={(e) => setCharterSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#A91F35]/20 focus:border-[#A91F35]"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={charterCatFilter}
                  onChange={(e) => setCharterCatFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-700"
                >
                  <option value="all">All Categories (4)</option>
                  <option value="Sub Junior">Sub Junior (19)</option>
                  <option value="Junior">Junior (23)</option>
                  <option value="Senior">Senior (21)</option>
                  <option value="General">General (14)</option>
                </select>
                {(charterSearch || charterClassFilter !== 'all' || charterCatFilter !== 'all') && (
                  <button
                    onClick={() => {
                      setCharterSearch('');
                      setCharterClassFilter('all');
                      setCharterCatFilter('all');
                    }}
                    className="px-2.5 py-2 rounded-xl text-stone-500 hover:text-stone-800 text-xs font-semibold"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Programmes Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCharterProgrammes.map((prog) => {
              const isConfigured = competitions.some(c => c.id === prog.id || c.code === prog.code);
              const classBadge = prog.classification === 'Stage'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : prog.classification === 'Off Stage'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-200';

              return (
                <div
                  key={prog.id}
                  className="bg-white rounded-2xl p-4 border border-stone-200/90 hover:border-[#A91F35]/40 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[11px] font-bold text-stone-500">
                        #{prog.order} • {prog.code}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${classBadge}`}>
                        {prog.classification}
                      </span>
                    </div>

                    <h3 className="font-bold text-stone-900 text-sm font-serif">
                      {prog.name}
                    </h3>

                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                      <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[10px] font-semibold">
                        {prog.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 text-[10px]">
                        {prog.type} {prog.requiredMembers ? `(${prog.requiredMembers} Members)` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-[10px] text-stone-400">
                      Charter Master
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {isConfigured ? 'Active in Registry' : 'Official Definition'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredCharterProgrammes.length === 0 && (
            <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-stone-300">
              <p className="text-sm font-semibold text-stone-600">No charter programmes match your search or filter.</p>
              <button
                onClick={() => {
                  setCharterSearch('');
                  setCharterClassFilter('all');
                  setCharterCatFilter('all');
                }}
                className="mt-2 text-xs font-bold text-[#A91F35] underline"
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: REGISTRATION MONITORING */}
      {/* ========================================================================= */}
      {activeTab === 'registration' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-4 sm:p-6 space-y-6">
          {/* MAIN ADMIN STUDENT PROGRAMME ALLOTMENT LOCK CONTROL */}
          <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
            regLock.isLocked
              ? 'bg-rose-50/70 border-rose-200'
              : 'bg-[#F7F3E9]/70 border-stone-200'
          }`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wide uppercase ${
                    regLock.isLocked
                      ? 'bg-[#A91F35] text-white shadow-xs'
                      : 'bg-emerald-600 text-white shadow-xs'
                  }`}>
                    {regLock.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>Current Status: {regLock.status}</span>
                  </span>
                  <span className="text-[11px] font-bold text-stone-600">
                    Student Competition Programme Allotment Control (General Programmes Unaffected)
                  </span>
                </div>
                {regLock.isLocked && (
                  <p className="text-xs font-bold text-[#A91F35] pt-1">
                    Student Programme Allotment is currently locked by Main Admin. New allotments and modifications are not permitted.
                  </p>
                )}
              </div>

              {isMainAdminUser && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={regLock.isLocked || isLockActionBusy}
                    onClick={() => setLockConfirmTarget('LOCK')}
                    className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-black tracking-wide flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#E6A916]" />
                    <span>LOCK STUDENT PROGRAMME ALLOTMENT</span>
                  </button>
                  <button
                    type="button"
                    disabled={!regLock.isLocked || isLockActionBusy}
                    onClick={() => setLockConfirmTarget('UNLOCK')}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black tracking-wide flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>UNLOCK STUDENT PROGRAMME ALLOTMENT</span>
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-stone-200/70">
              <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                <div className="text-[10px] font-bold uppercase text-stone-500">Total Student Programme Allotments</div>
                <div className="text-base font-black text-[#A91F35] mt-0.5 font-mono">{regLock.totalStudentProgrammeAllotments ?? regLock.totalStudentRegistrations}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                <div className="text-[10px] font-bold uppercase text-stone-500">Last Updated Date &amp; Time</div>
                <div className="text-xs font-bold text-stone-800 mt-1">
                  {regLock.lastUpdatedAt
                    ? new Date(regLock.lastUpdatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
                    : 'Not Yet Modified'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                <div className="text-[10px] font-bold uppercase text-stone-500">Locked By</div>
                <div className="text-xs font-bold text-stone-800 mt-1">
                  {regLock.lockedBy || '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                <div className="text-[10px] font-bold uppercase text-stone-500">Last Lock / Unlock Action</div>
                <div className="text-xs font-bold text-stone-800 mt-1">
                  {regLock.lastLockAction || regLock.lastAction || regLock.status}
                </div>
              </div>
            </div>
          </div>

          {/* Lock / Unlock Explicit Confirmation Dialog */}
          {lockConfirmTarget && (
            <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                    lockConfirmTarget === 'LOCK' ? 'bg-rose-100 text-[#A91F35]' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {lockConfirmTarget === 'LOCK' ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-base text-stone-900">
                      {lockConfirmTarget === 'LOCK' ? 'Confirm Lock Student Programme Allotment' : 'Confirm Unlock Student Programme Allotment'}
                    </h3>
                    <p className="text-[11px] text-stone-500">Main Admin Authorization Required</p>
                  </div>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">
                  {lockConfirmTarget === 'LOCK'
                    ? 'Once locked, Convener and all other non-Admin users will only be able to view existing Student Programme allotments in read-only mode. Main Admin retains full allotment control, and Stage Controller, Judge scoring, Results, and General Programmes continue operating normally.'
                    : 'Unlocking will restore Student Programme allotment permissions so authorized users can add, edit, or remove Student Programme allotments again.'}
                </p>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={isLockActionBusy}
                    onClick={() => setLockConfirmTarget(null)}
                    className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isLockActionBusy}
                    onClick={async () => {
                      setIsLockActionBusy(true);
                      try {
                        const shouldLock = lockConfirmTarget === 'LOCK';
                        await festivalStore.setStudentProgrammeRegistrationLock(shouldLock, {
                          role: userSession?.role || 'MAIN_ADMIN',
                          name: userSession?.name || userSession?.user || 'Main Admin',
                          id: userSession?.id || userSession?.uid || 'MAIN_ADMIN'
                        });
                        refreshData();
                        setLockConfirmTarget(null);
                        showToast(
                          shouldLock
                            ? 'Student Programme Allotment is now LOCKED in Firebase.'
                            : 'Student Programme Allotment is now UNLOCKED in Firebase.'
                        );
                      } catch (err) {
                        setFormError(err?.message || 'Failed to update registration lock.');
                        setLockConfirmTarget(null);
                      } finally {
                        setIsLockActionBusy(false);
                      }
                    }}
                    className={`px-4 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      lockConfirmTarget === 'LOCK' ? 'bg-[#A91F35] hover:bg-[#851627]' : 'bg-emerald-700 hover:bg-emerald-800'
                    }`}
                  >
                    {isLockActionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{lockConfirmTarget === 'LOCK' ? 'Yes, Lock Allotment' : 'Yes, Unlock Allotment'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
            <div>
              <h2 className="text-lg font-bold text-stone-900">Competition Registration Monitoring</h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Verified participant rosters, Registration / Chest Numbers, and squad breakdowns across all {allRegistryCompetitions.length} official competitions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <span className="px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold whitespace-nowrap">
                {monitoredRegistrations.length} Competitions • {monitoredRegistrations.reduce((s, c) => s + c.scopedParticipants.length, 0)} Participations
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Admin PDF Report Type"
                  value={selectedAdminReportType}
                  onChange={(e) => setSelectedAdminReportType(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-stone-300 bg-[#F7F3E9]/60 text-xs font-bold text-stone-800 focus:outline-none focus:border-[#A91F35]"
                >
                  <option value="overall">Overall Competition PDF</option>
                  <option value="competition_wise">Competition-Wise PDF</option>
                  <option value="team_wise">Team-Wise Report PDF</option>
                  <option value="category_wise">Category-Wise Report PDF</option>
                  <option value="student_wise">Student-Wise Report PDF</option>
                </select>
                <button
                  type="button"
                  disabled={isPdfGenerating}
                  onClick={() => handleGenerateAdminPdf(selectedAdminReportType)}
                  className="px-3.5 py-2 rounded-xl bg-stone-900 text-white hover:bg-stone-800 text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  {isPdfGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Download className="w-3.5 h-3.5 text-[#E6A916] shrink-0" />}
                  <span>Download PDF</span>
                </button>
              </div>
              <button
                type="button"
                disabled={isPdfGenerating}
                onClick={() => handleGenerateAdminPdf('competition_wise', { print: true, useMonitoredFilter: true })}
                className="px-3.5 py-2 rounded-xl bg-[#A91F35] text-white hover:bg-[#851627] text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Print Participant List</span>
              </button>
            </div>
          </div>

          {/* Search & Filters Toolbar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={regSearchQuery}
                onChange={(e) => setRegSearchQuery(e.target.value)}
                placeholder="Search student, code, title..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-900 focus:outline-none focus:border-[#A91F35]"
              />
            </div>
            <select
              value={regClassificationFilter}
              onChange={(e) => setRegClassificationFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
            >
              <option value="all">All Classifications</option>
              <option value="Stage">ON STAGE</option>
              <option value="Off Stage">OFF STAGE</option>
              <option value="General">GENERAL</option>
            </select>
            <select
              value={regCategoryFilter}
              onChange={(e) => setRegCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
            >
              <option value="all">All Categories</option>
              <option value="General">General</option>
              <option value="Students">Students (All Divisions)</option>
              <option value="Sub Junior">Sub Junior</option>
              <option value="Junior">Junior</option>
              <option value="Senior">Senior</option>
            </select>
            <select
              value={regTeamFilter}
              onChange={(e) => setRegTeamFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
            >
              <option value="all">All Teams (🏆 NAJMOVA & 🔥 HIKMORA)</option>
              <option value="team-1">Team 01 — 🏆 NAJMOVA</option>
              <option value="team-2">Team 02 — 🔥 HIKMORA</option>
            </select>
            <select
              value={regCompFilter}
              onChange={(e) => setRegCompFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
            >
              <option value="all">All Competitions ({allRegistryCompetitions.length})</option>
              {allRegistryCompetitions.map(c => (
                <option key={c.id} value={c.id}>
                  [{c.code}] {c.title} ({c.category})
                </option>
              ))}
            </select>
          </div>

          {(regClassificationFilter === 'General' || regCategoryFilter === 'General') ? (
            <GeneralTeamProgrammesPanel
              teamSnapshots={festivalStore.getGeneralTeamWiseSnapshot()}
              searchQuery={regSearchQuery}
              canSyncOfficial={true}
              actorSession={userSession || { role: 'MAIN_ADMIN', name: 'Main Admin' }}
              onInspectTeamRoster={(prog, teamId) => handleOpenDetailsModal(prog, 'participants', teamId)}
              onOpenTeamEnroll={(prog, teamId) => handleOpenEnrollModal(prog, teamId)}
              onAfterSync={() => {
                refreshData();
                showToast('Official HIKMORA & NAJMOVA General Programme enrollments synced to Firebase!');
              }}
            />
          ) : monitoredRegistrations.length === 0 ? (
            <div className="p-12 text-center bg-stone-50 rounded-2xl border border-dashed border-stone-200 text-xs text-stone-500">
              No competition registrations match your selected filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {monitoredRegistrations.map((comp) => {
                const scopedList = comp.scopedParticipants || [];
                const dazCount = scopedList.filter(p => p.teamId === 'team-1').length;
                const dynCount = scopedList.filter(p => p.teamId === 'team-2').length;
                return (
                  <div key={comp.id} className="p-5 rounded-3xl border border-stone-200 bg-stone-50/50 space-y-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-[#A91F35] bg-red-100/60 px-2 py-0.5 rounded">
                          {comp.code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            comp.classification === 'Stage' ? 'bg-rose-100 text-[#A91F35]' : comp.classification === 'Off Stage' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                          }`}>
                            {comp.classification === 'Stage' ? 'ON STAGE' : comp.classification === 'Off Stage' ? 'OFF STAGE' : 'GENERAL'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-800">
                            {comp.category}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenEditComp(comp)}
                            className="p-1 rounded-lg text-stone-500 hover:text-[#A91F35] hover:bg-white transition-colors"
                            title="Edit Competition"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {!comp.isOfficialCharter && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomComp(comp)}
                              className="p-1 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Delete Custom Competition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <h3 className="text-sm font-bold text-stone-900 mt-2">{comp.title}</h3>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {comp.type || 'Individual'}
                        {comp.requiredMembers && (comp.type === 'Group' || comp.type === 'Team')
                          ? ` (${comp.requiredMembers} Members)`
                          : ''}
                        {comp.eligibility && comp.eligibility !== 'NAJMOVA & HIKMORA' ? ` • ${comp.eligibility}` : ''}
                        {' • '}
                        {comp.venue ? `${comp.venue}${comp.date ? ` • ${comp.date}` : ''}` : 'Venue & Schedule Pending'}
                      </p>

                      {/* Registered Participants / Team Entries Count */}
                      <div className="mt-3 p-3 rounded-2xl bg-white border border-stone-200/80 space-y-1.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-stone-700">
                            {isGroupOrGeneralProgramme(comp) ? 'Team Group Entries (1 Leader / Team)' : 'Enrolled Participants'}
                          </span>
                          <span className="text-[#A91F35]">
                            {isGroupOrGeneralProgramme(comp)
                              ? `${scopedList.length} / 2 Teams`
                              : `${scopedList.length}${comp.maxParticipants ? ` / ${comp.maxParticipants} max` : ''}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-stone-600">
                          <span>🏆 NAJMOVA: <strong>{dazCount}</strong></span>
                          <span>🔥 HIKMORA: <strong>{dynCount}</strong></span>
                        </div>
                        {comp.maxParticipants && (
                          <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#A91F35]"
                              style={{ width: `${Math.min(100, Math.round((scopedList.length / comp.maxParticipants) * 100))}%` }}
                            />
                          </div>
                        )}
                      </div>

                      {/* Actual Participant Roster Preview */}
                      <div className="mt-3 pt-3 border-t border-stone-200/60 space-y-1.5">
                        {scopedList.length === 0 ? (
                          <div className="text-[11px] text-stone-400 italic">No registered entries listed.</div>
                        ) : (
                          scopedList.slice(0, 5).map((pt, i) => (
                            <div key={`${pt.studentId}-${i}`} className="flex items-center justify-between text-[11px] text-stone-700">
                              <span className="font-semibold truncate max-w-[165px]">
                                {isGroupOrGeneralProgramme(comp)
                                  ? `${normalizeOfficialTeamName(pt.teamId, pt.teamName)} • Leader: ${pt.name}`
                                  : pt.name}
                              </span>
                              <span className="font-mono text-stone-500 text-[10px]">
                                {isGroupOrGeneralProgramme(comp)
                                  ? `Team Entry (${pt.chestNo})`
                                  : `${pt.chestNo} (${pt.studentId}) • ${normalizeOfficialTeamName(pt.teamId, pt.teamName)}`}
                              </span>
                            </div>
                          ))
                        )}
                        {scopedList.length > 5 && (
                          <div className="text-[10px] text-[#A91F35] font-bold">
                            +{scopedList.length - 5} more participant(s) — click View Roster
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
                      {festivalStore.isStudentProgrammeLockedForCompetition(comp, userSession || { role: 'MAIN_ADMIN' }) ? (
                        <span className="flex-1 py-1.5 px-3 rounded-xl bg-stone-100 border border-stone-200 text-stone-500 text-[11px] font-bold inline-flex items-center justify-center gap-1">
                          <Lock className="w-3 h-3 text-[#A91F35]" /> Read-Only (Locked)
                        </span>
                      ) : (
                        <button
                          onClick={() => handleOpenEnrollModal(comp)}
                          className="flex-1 py-1.5 px-3 rounded-xl bg-white border border-stone-300 hover:border-[#A91F35] text-stone-800 text-xs font-bold transition-all"
                        >
                          + Enroll Scholar
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isPdfGenerating}
                        onClick={() => handleGenerateAdminPdf('competition_wise', { competition: comp })}
                        className="py-1.5 px-2.5 rounded-xl bg-white border border-stone-300 hover:border-[#A91F35] text-stone-700 hover:text-[#A91F35] text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                        title="Download Competition Participant Report PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleOpenDetailsModal(comp, 'participants')}
                        className="py-1.5 px-3 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#851627] transition-all"
                      >
                        View Roster ({scopedList.length})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: ADJUDICATOR & RUBRIC SYNC */}
      {/* ========================================================================= */}
      {activeTab === 'judges' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-stone-900">Adjudicator Panel & Evaluation Rubrics</h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Verify judge assignments and configure 100-mark evaluation rubrics synchronized with the Judge Portal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {competitions.map((comp) => (
              <div key={comp.id} className="p-5 rounded-3xl border border-stone-200 bg-stone-50/50 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono font-bold text-xs text-[#A91F35] bg-red-100/60 px-2 py-0.5 rounded">
                      {comp.code}
                    </span>
                    <h3 className="text-sm font-bold text-stone-900 mt-1">{comp.title}</h3>
                    <p className="text-xs text-stone-500">{comp.category} • {comp.venue}</p>
                  </div>
                  <button
                    onClick={() => handleOpenCriteriaModal(comp)}
                    className="p-2 rounded-xl bg-white border border-stone-200 hover:border-[#A91F35] text-stone-700 text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <Settings className="w-3.5 h-3.5 text-purple-700" />
                    Configure Rubric
                  </button>
                </div>

                {/* Assigned Judges List */}
                <div className="p-3.5 rounded-2xl bg-white border border-stone-200 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    Adjudication Panel ({comp.assignedJudgesCount} Judges)
                  </div>
                  {comp.assignedJudgesCount === 0 ? (
                    <div className="text-xs text-amber-700 flex items-center gap-2 font-semibold">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>No judges assigned yet. Please assign in Judge Management module.</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {comp.assignedJudges?.map((j, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs text-stone-800">
                          <span className="font-bold">{j.name}</span>
                          <span className="text-[10px] text-stone-500">{j.designation || 'Official Adjudicator'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Rubric Preview */}
                <div className="text-xs space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Evaluation Rubric (100 Marks Max)</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {comp.evaluationCriteria?.map((crit, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-xl bg-purple-50 text-purple-800 text-[10px] font-bold border border-purple-200/60">
                        {crit.name}: {crit.maxMarks}m
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: REPORTS & EXPORTS */}
      {/* ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-stone-900">Official Competition Reports & Schedules</h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Printable schedules, participant allocations, and administrative records.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'Overall Competition Report (PDF)',
                desc: `Summary & participant counts across all ${competitions.length} official competitions.`,
                action: () => handleGenerateAdminPdf('overall'),
                btnLabel: 'Download Overall PDF'
              },
              {
                title: 'Competition-Wise Participant Report (PDF)',
                desc: 'Detailed competition-by-competition roster showing chest numbers, names, teams & categories.',
                action: () => handleGenerateAdminPdf('competition_wise'),
                btnLabel: 'Download Competition-Wise PDF'
              },
              {
                title: 'Team-Wise Participation Report (PDF)',
                desc: 'Full 🏆 NAJMOVA vs 🔥 HIKMORA squad participation breakdown and assigned competitions per scholar.',
                action: () => handleGenerateAdminPdf('team_wise'),
                btnLabel: 'Download Team-Wise PDF'
              },
              {
                title: 'Category-Wise Report (PDF)',
                desc: 'Division summary & rosters grouped by Sub Junior, Junior, Senior & General categories.',
                action: () => handleGenerateAdminPdf('category_wise'),
                btnLabel: 'Download Category-Wise PDF'
              },
              {
                title: 'Student-Wise Participation Report (PDF)',
                desc: 'Complete student-by-student assignment matrix listing every student and their enrolled items.',
                action: () => handleGenerateAdminPdf('student_wise'),
                btnLabel: 'Download Student-Wise PDF'
              },
              {
                title: 'Master Competition Schedule (CSV)',
                desc: `Spreadsheet export of all ${competitions.length} competitions with stages, dates & participant totals.`,
                action: handleExportCSV,
                btnLabel: 'Download Full CSV'
              }
            ].map((rep, idx) => (
              <div key={idx} className="p-5 rounded-2xl border border-stone-200 bg-stone-50/50 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-stone-900">{rep.title}</h3>
                  <p className="text-xs text-stone-600 mt-2 leading-relaxed">{rep.desc}</p>
                </div>
                <button
                  onClick={rep.action}
                  className="mt-4 w-full py-2.5 px-4 rounded-xl bg-white border border-stone-300 hover:border-[#A91F35] text-stone-800 hover:text-[#A91F35] font-bold text-xs transition-all shadow-sm"
                >
                  {rep.btnLabel}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: COMPETITION DETAILS (5 Sub-Tabs) */}
      {/* ========================================================================= */}
      {isDetailsModalOpen && activeCompDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border border-stone-100 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-stone-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-xs bg-red-100 text-[#A91F35] px-2.5 py-1 rounded-lg">
                    {activeCompDetails.code}
                  </span>
                  <h3 className="text-xl font-bold text-stone-900">{activeCompDetails.title}</h3>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  ID: {activeCompDetails.competitionId || activeCompDetails.id} • {activeCompDetails.classification} • {activeCompDetails.category} • {activeCompDetails.venue || 'Venue Not Configured'}
                </p>
              </div>
              <button
                onClick={() => setIsDetailsModalOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Details Sub-Tabs */}
            <div className="flex items-center gap-2 border-b border-stone-200 pb-2 overflow-x-auto no-scrollbar">
              {[
                { id: 'basic', label: 'Basic Info' },
                { id: 'participants', label: `Participants (${activeCompDetails.totalParticipants})` },
                { id: 'judges', label: `Adjudicators (${activeCompDetails.assignedJudges?.length || 0})` },
                { id: 'criteria', label: 'Evaluation Rubric' },
                { id: 'results', label: 'Published Laurels' }
              ].map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setDetailsSubTab(sub.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    detailsSubTab === sub.id
                      ? 'bg-[#A91F35] text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {/* Sub-Tab 1: Basic Info */}
            {detailsSubTab === 'basic' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 uppercase">Type</span>
                    <div className="font-bold text-stone-900 mt-1">{activeCompDetails.type} Event</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 uppercase">Division</span>
                    <div className="font-bold text-stone-900 mt-1">{activeCompDetails.eligibility}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 uppercase">Date & Time</span>
                    <div className="font-bold text-stone-900 mt-1">
                      {activeCompDetails.date ? `${activeCompDetails.date}${activeCompDetails.time ? ` • ${activeCompDetails.time}` : ''}` : 'Not Scheduled'}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 uppercase">Status</span>
                    <div className="font-bold text-emerald-700 mt-1">{activeCompDetails.status}</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                  <div className="font-bold text-stone-900">Description</div>
                  <p className="text-stone-600 leading-relaxed">{activeCompDetails.description}</p>
                </div>

                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                  <div className="font-bold text-stone-900">Rules & Instructions</div>
                  <p className="text-stone-600 leading-relaxed">{activeCompDetails.rules}</p>
                </div>
              </div>
            )}

            {/* Sub-Tab 2: Participants */}
            {detailsSubTab === 'participants' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-stone-800">
                    Enrolled Scholars: {activeCompDetails.participants?.length || 0}
                    {activeCompDetails.maxParticipants ? ` / ${activeCompDetails.maxParticipants}` : ''}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isPdfGenerating}
                      onClick={() => handleGenerateAdminPdf('competition_wise', { competition: activeCompDetails })}
                      className="px-3 py-1.5 rounded-xl bg-[#F7F3E9] hover:bg-[#efe6d0] border border-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#A91F35]" />
                      Download PDF
                    </button>
                    <button
                      type="button"
                      disabled={isPdfGenerating}
                      onClick={() => handleGenerateAdminPdf('competition_wise', { competition: activeCompDetails, print: true })}
                      className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Roster
                    </button>
                    {!festivalStore.isStudentProgrammeLockedForCompetition(activeCompDetails, userSession || { role: 'MAIN_ADMIN' }) && (
                      <button
                        onClick={() => handleOpenEnrollModal(activeCompDetails)}
                        className="px-3 py-1.5 rounded-xl bg-[#A91F35] text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Enroll Participant
                      </button>
                    )}
                  </div>
                </div>

                {(() => {
                  const scopedDetailParticipants = (activeCompDetails.participants || []).filter(
                    (pt) => detailsTeamScope === 'all' || pt.teamId === detailsTeamScope
                  );
                  return (
                    <>
                      {detailsTeamScope !== 'all' && (
                        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs">
                          <span className="font-bold text-stone-700">
                            Showing Enrolled Students for:{' '}
                            <span className={detailsTeamScope === 'team-2' ? 'text-[#A91F35]' : 'text-[#9A6800]'}>
                              {detailsTeamScope === 'team-2' ? '🔥 HIKMORA (حكمة) – IRFAN' : '🏆 NAJMOVA (نجم) – NOUFAL'}
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold text-stone-500">
                            {scopedDetailParticipants.length} record(s)
                          </span>
                        </div>
                      )}
                      {scopedDetailParticipants.length === 0 ? (
                        <div className="p-8 text-center text-xs text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
                          No participants enrolled for this selection yet.
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-stone-200 overflow-hidden">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-stone-50 font-bold uppercase text-[10px] text-stone-600">
                              <tr>
                                <th className="p-3">#</th>
                                <th className="p-3">Reg ID</th>
                                <th className="p-3">Chest No</th>
                                <th className="p-3">{isGroupOrGeneralProgramme(activeCompDetails) && !isTalkMasterArabicProgramme(activeCompDetails) ? 'Group Leader' : 'Candidate Name'}</th>
                                <th className="p-3">{isGroupOrGeneralProgramme(activeCompDetails) ? 'Represented Team' : 'Team'}</th>
                                <th className="p-3">{isGroupOrGeneralProgramme(activeCompDetails) ? 'Entry Status' : 'Category'}</th>
                                <th className="p-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {scopedDetailParticipants.map((pt, i) => (
                                <tr key={`${pt.studentId}-${i}`} className="hover:bg-stone-50">
                                  <td className="p-3 font-mono text-stone-400">{i + 1}</td>
                                  <td className="p-3 font-mono text-stone-600">{pt.studentId}</td>
                                  <td className="p-3 font-mono font-bold text-[#A91F35]">{pt.chestNo}</td>
                                  <td className="p-3 font-semibold text-stone-900">{pt.name}</td>
                                  <td className="p-3 font-medium text-stone-700">{normalizeOfficialTeamName(pt.teamId, pt.teamName)}</td>
                                  <td className="p-3 text-stone-600">
                                    {isTalkMasterArabicProgramme(activeCompDetails) ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-900">
                                        {normalizeOfficialTeamName(pt.teamId, pt.teamName)} — Team {pt.entryIndex || 1}
                                      </span>
                                    ) : isGroupOrGeneralProgramme(activeCompDetails) ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                                        Team Entry (Group Leader)
                                      </span>
                                    ) : (pt.category || activeCompDetails.category)}
                                  </td>
                                  <td className="p-3 text-right">
                                    {festivalStore.isStudentProgrammeLockedForCompetition(activeCompDetails, userSession || { role: 'MAIN_ADMIN' }) ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-400">
                                        <Lock className="w-3 h-3" /> Locked
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={isParticipantSaving}
                                        onClick={() => handleRemoveParticipant(activeCompDetails, pt.studentId)}
                                        className="p-1 rounded text-red-600 hover:bg-red-50 disabled:opacity-40"
                                        title="Remove Candidate"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {/* Sub-Tab 3: Judges */}
            {detailsSubTab === 'judges' && (
              <div className="space-y-4">
                <div className="text-xs font-bold text-stone-800">
                  Assigned Adjudication Panel ({activeCompDetails.assignedJudges?.length || 0})
                </div>

                {activeCompDetails.assignedJudges?.length === 0 ? (
                  <div className="p-6 text-center text-xs text-amber-700 bg-amber-50 rounded-2xl border border-amber-200">
                    No judges currently assigned to this competition. Please configure in Judge Management.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeCompDetails.assignedJudges.map((j, i) => (
                      <div key={i} className="p-4 rounded-2xl border border-stone-200 bg-stone-50 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#A91F35] text-white flex items-center justify-center font-bold text-xs">
                          {j.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-stone-900 text-xs">{j.name}</div>
                          <div className="text-[10px] text-stone-500">{j.designation} • {j.institution}</div>
                          <div className="text-[9px] font-mono text-[#A91F35] mt-0.5">ID: {j.id}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Sub-Tab 4: Rubric */}
            {detailsSubTab === 'criteria' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-stone-800">
                    Evaluation Criteria (Total: {activeCompDetails.totalMaxMarks || 100} Marks)
                  </div>
                  <button
                    onClick={() => {
                      setIsDetailsModalOpen(false);
                      handleOpenCriteriaModal(activeCompDetails);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-purple-700 text-white text-xs font-bold"
                  >
                    Edit Rubric
                  </button>
                </div>

                <div className="space-y-2">
                  {activeCompDetails.evaluationCriteria?.map((crit, i) => (
                    <div key={i} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-900">{crit.name}</span>
                      <span className="px-2.5 py-1 rounded-xl bg-purple-100 text-purple-900 font-black font-mono">
                        {crit.maxMarks} Marks
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sub-Tab 5: Results */}
            {detailsSubTab === 'results' && (
              <div className="space-y-4">
                {activeCompDetails.resultPoster ? (
                  <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                      <Trophy className="w-4 h-4 text-amber-700" />
                      <span>Official Published Results Available</span>
                    </div>
                    <div className="space-y-2 text-xs">
                      {activeCompDetails.resultPoster.firstPrize && (
                        <div className="flex justify-between p-2 rounded-xl bg-white border border-amber-200">
                          <span className="font-bold text-stone-900">🥇 1st: {activeCompDetails.resultPoster.firstPrize.name} ({activeCompDetails.resultPoster.firstPrize.chestNo})</span>
                          <span className="font-bold text-amber-900">{activeCompDetails.resultPoster.firstPrize.teamName} • {activeCompDetails.resultPoster.firstPrize.score}</span>
                        </div>
                      )}
                      {activeCompDetails.resultPoster.secondPrize && (
                        <div className="flex justify-between p-2 rounded-xl bg-white border border-amber-200">
                          <span className="font-bold text-stone-900">🥈 2nd: {activeCompDetails.resultPoster.secondPrize.name} ({activeCompDetails.resultPoster.secondPrize.chestNo})</span>
                          <span className="font-bold text-amber-900">{activeCompDetails.resultPoster.secondPrize.teamName} • {activeCompDetails.resultPoster.secondPrize.score}</span>
                        </div>
                      )}
                      {activeCompDetails.resultPoster.thirdPrize && (
                        <div className="flex justify-between p-2 rounded-xl bg-white border border-amber-200">
                          <span className="font-bold text-stone-900">🥉 3rd: {activeCompDetails.resultPoster.thirdPrize.name} ({activeCompDetails.resultPoster.thirdPrize.chestNo})</span>
                          <span className="font-bold text-amber-900">{activeCompDetails.resultPoster.thirdPrize.teamName} • {activeCompDetails.resultPoster.thirdPrize.score}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
                    Results are still under adjudication or tabulating.
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 flex items-center justify-end border-t border-stone-100">
              <button
                onClick={() => setIsDetailsModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#851627]"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: ENROLL PARTICIPANT */}
      {/* ========================================================================= */}
      {isEnrollModalOpen && activeComp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-100 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  {isGroupOrGeneralProgramme(activeComp) ? 'Register Group Entry (Leader Only)' : 'Enroll Candidate'}
                </h3>
                <p className="text-xs text-stone-600 line-clamp-1">
                  {activeComp.title || activeComp.competitionTitle} • {activeComp.classification === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE'} • {isGroupOrGeneralProgramme(activeComp) ? 'GROUP' : 'INDIVIDUAL'}
                </p>
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleEnrollSubmit} className="space-y-3 text-xs font-semibold">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={enrollSearchQuery}
                  onChange={(e) => setEnrollSearchQuery(e.target.value)}
                  placeholder="Search students by name, chest number, or ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-medium focus:outline-none focus:border-[#A91F35]"
                />
              </div>

              {/* Student Filters (General allows all 3 age categories; Students restricts strictly to selected age category) */}
              {(() => {
                const compTax = resolveCompetitionTaxonomy(activeComp);
                const isGen = compTax.competitionCategory === 'GENERAL';
                const ageChips = isGen
                  ? [
                      { label: 'Sub Junior', active: enrollCatFilter === 'Sub Junior', onClick: () => setEnrollCatFilter(prev => prev === 'Sub Junior' ? 'all' : 'Sub Junior') },
                      { label: 'Junior', active: enrollCatFilter === 'Junior', onClick: () => setEnrollCatFilter(prev => prev === 'Junior' ? 'all' : 'Junior') },
                      { label: 'Senior', active: enrollCatFilter === 'Senior', onClick: () => setEnrollCatFilter(prev => prev === 'Senior' ? 'all' : 'Senior') }
                    ]
                  : [];
                const chips = [
                  {
                    label: isGen ? 'All Students' : `All Eligible (${compTax.studentAgeCategory || 'Students'})`,
                    active: enrollTeamFilter === 'all' && enrollCatFilter === 'all',
                    onClick: () => { setEnrollTeamFilter('all'); setEnrollCatFilter('all'); }
                  },
                  { label: '🏆 NAJMOVA', active: enrollTeamFilter === 'team-1', onClick: () => setEnrollTeamFilter(prev => prev === 'team-1' ? 'all' : 'team-1') },
                  { label: '🔥 HIKMORA', active: enrollTeamFilter === 'team-2', onClick: () => setEnrollTeamFilter(prev => prev === 'team-2' ? 'all' : 'team-2') },
                  ...ageChips
                ];
                return (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {chips.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={chip.onClick}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                          chip.active
                            ? 'bg-[#A91F35] text-white border-[#A91F35]'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-[#A91F35]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                );
              })()}

              <div className="max-h-56 overflow-y-auto border border-stone-200 rounded-2xl divide-y divide-stone-100">
                {(() => {
                  const eligibleTeams = resolveEligibleTeamIds(activeComp);
                  const compTax = resolveCompetitionTaxonomy(activeComp);
                  const requiredAgeCat = compTax.competitionCategory === 'GENERAL' ? null : compTax.studentAgeCategory;
                  const q = enrollSearchQuery.trim().toLowerCase();
                  const enrolledIds = new Set((activeComp.participants || []).map((p) => p.studentId));
                  const filteredList = students
                    .filter((s) => {
                      if (s.status === 'Inactive') return false;
                      if (s.teamId && eligibleTeams.length > 0 && !eligibleTeams.includes(s.teamId)) return false;
                      if (enrollTeamFilter !== 'all' && s.teamId !== enrollTeamFilter) return false;
                      const stuCat = normalizeCategoryName(s.classCategory || s.category, { migrateLegacy: true });
                      if (requiredAgeCat && stuCat !== requiredAgeCat) return false;
                      if (!requiredAgeCat && enrollCatFilter !== 'all' && stuCat.toLowerCase() !== enrollCatFilter.toLowerCase()) return false;
                      if (!q) return true;
                      return (
                        (s.name || '').toLowerCase().includes(q) ||
                        (s.chestNo || '').toLowerCase().includes(q) ||
                        (s.id || '').toLowerCase().includes(q)
                      );
                    })
                    .sort((a, b) => String(a.chestNo || '').localeCompare(String(b.chestNo || ''), undefined, { numeric: true }));

                  if (filteredList.length === 0) {
                    return (
                      <div className="p-6 text-center text-xs text-stone-500">
                        No eligible students match the selected filters.
                      </div>
                    );
                  }

                  const isGroupMode = isGroupOrGeneralProgramme(activeComp);
                  const registeredTeamIds = new Set(
                    (activeComp.participants || []).map((p) => p.teamId).filter(Boolean)
                  );
                  return filteredList.map((s) => {
                    const alreadyIn = enrolledIds.has(s.id);
                    const teamAlreadyHasLeader = isGroupMode && !alreadyIn && registeredTeamIds.has(s.teamId);
                    const isBlocked = alreadyIn || teamAlreadyHasLeader;
                    const isChecked = enrollSelectedIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer ${
                          isBlocked ? 'bg-emerald-50/40 opacity-70 cursor-not-allowed' : isChecked ? 'bg-rose-50/60' : 'hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type={isGroupMode ? 'radio' : 'checkbox'}
                            name={isGroupMode ? 'groupLeaderSelect' : undefined}
                            disabled={isBlocked}
                            checked={alreadyIn || isChecked}
                            onChange={() => {
                              if (isBlocked) return;
                              if (isGroupMode) {
                                setEnrollSelectedIds([s.id]);
                              } else {
                                setEnrollSelectedIds((prev) =>
                                  prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                                );
                              }
                            }}
                            className="w-4 h-4 accent-[#A91F35] rounded shrink-0"
                          />
                          <span className="px-1.5 py-0.5 rounded bg-[#A91F35]/10 text-[#A91F35] font-mono text-[10px] font-bold shrink-0">
                            {s.chestNo}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-stone-900 truncate">{s.name}</div>
                            <div className="text-[10px] text-stone-500">
                              {s.teamName} • {s.classCategory}
                            </div>
                          </div>
                        </div>
                        {alreadyIn && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
                            {isGroupMode ? 'Registered Group Leader' : 'Enrolled'}
                          </span>
                        )}
                        {teamAlreadyHasLeader && (
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                            Team Leader Already Set
                          </span>
                        )}
                      </label>
                    );
                  });
                })()}
              </div>

              {isGroupOrGeneralProgramme(activeComp) && (() => {
                const selectedLeader = enrollSelectedIds[0] ? students.find(s => s.id === enrollSelectedIds[0]) : null;
                return (
                  <div className="p-3 rounded-xl bg-amber-50/80 border border-[#E6A916]/50 text-[11px] text-stone-800 space-y-1.5">
                    <div className="font-bold text-[#A91F35] uppercase text-[10px] tracking-wider">
                      Group Leader Summary (1 Leader = 1 Team Group Entry)
                    </div>
                    {selectedLeader ? (
                      <div className="grid grid-cols-3 gap-2 pt-0.5">
                        <div>
                          <div className="text-[10px] text-stone-500">Leader Name</div>
                          <div className="font-bold text-stone-900 truncate">{selectedLeader.name}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-stone-500">Chest No</div>
                          <div className="font-mono font-bold text-[#A91F35]">{selectedLeader.chestNo}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-stone-500">Team</div>
                          <div className="font-bold text-stone-900 truncate">{selectedLeader.teamName}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-stone-600">
                        Select one student above as the Group Leader. Other group members are not required.
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-[11px] text-stone-600 space-y-1">
                <div>
                  • Classification: <strong>{activeComp.classification === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE'}</strong> • Category: <strong>{activeComp.category}</strong> • Mode: <strong>{isGroupOrGeneralProgramme(activeComp) ? 'GROUP (Leader Only)' : (activeComp.type || 'Individual')}</strong>
                </div>
                <div>• Team Applicability: <strong>{activeComp.eligibility || 'NAJMOVA & HIKMORA'}</strong> (🏆 NAJMOVA: {activeComp.dazzlersCount || 0}, 🔥 HIKMORA: {activeComp.dynamosCount || 0})</div>
                <div>
                  • Current enrollment: {activeComp.registeredCount || 0} {isGroupOrGeneralProgramme(activeComp) ? 'group leader entry(s)' : 'candidate(s)'}.
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsEnrollModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isParticipantSaving || enrollSelectedIds.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#851627] disabled:opacity-50 transition-all shadow-md"
                >
                  {isParticipantSaving ? 'Saving to Firebase...' : `Confirm Enrolment (${enrollSelectedIds.length})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: CONFIGURE EVALUATION CRITERIA */}
      {/* ========================================================================= */}
      {isCriteriaModalOpen && activeComp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900">Configure Rubric Criteria</h3>
                <p className="text-xs text-stone-600">{activeComp.title || activeComp.competitionTitle}</p>
              </div>
              <button
                onClick={() => setIsCriteriaModalOpen(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCriteriaSubmit} className="space-y-4 text-xs font-semibold">
              <div className="space-y-3">
                {criteriaList.map((crit, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Criterion Name"
                      value={crit.name}
                      onChange={(e) => {
                        const copy = [...criteriaList];
                        copy[idx].name = e.target.value;
                        setCriteriaList(copy);
                      }}
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs"
                    />
                    <div className="flex items-center gap-1 w-24">
                      <input
                        type="number"
                        required
                        min="1"
                        max="100"
                        value={crit.maxMarks}
                        onChange={(e) => {
                          const copy = [...criteriaList];
                          copy[idx].maxMarks = parseInt(e.target.value, 10) || 0;
                          setCriteriaList(copy);
                        }}
                        className="w-16 px-2 py-2 rounded-xl border border-stone-200 text-xs text-center font-bold"
                      />
                      <span className="text-stone-500 font-mono">pts</span>
                    </div>
                    {criteriaList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCriteriaList(criteriaList.filter((_, i) => i !== idx))}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setCriteriaList([...criteriaList, { id: `c${criteriaList.length + 1}`, name: 'New Criterion', maxMarks: 10 }])}
                  className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold"
                >
                  + Add Criterion
                </button>
                <div className="text-xs font-bold">
                  Total Marks: <span className={criteriaList.reduce((a, b) => a + (b.maxMarks || 0), 0) === 100 ? 'text-emerald-700' : 'text-red-600'}>
                    {criteriaList.reduce((a, b) => a + (b.maxMarks || 0), 0)} / 100
                  </span>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsCriteriaModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#851627]"
                >
                  Save Rubric
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UnifiedCompetitionFormModal
        isOpen={isCompFormModalOpen}
        onClose={() => setIsCompFormModalOpen(false)}
        editingCompetition={editingComp}
        actorSession={userSession}
        defaultRole="MAIN_ADMIN"
        stages={festivalStore.getProgrammeStages()}
        onSaved={(savedComp, isEdit) => {
          refreshData();
          if (savedComp) {
            showToast(
              isEdit
                ? `Updated "${savedComp.competitionTitle}" (${savedComp.competitionCode}) in Firebase.`
                : `Saved "${savedComp.competitionTitle}" (${savedComp.competitionCode}) to Firebase — synced across Admin & Convener.`
            );
          }
        }}
      />

      <ProgrammeChartDualModal
        isOpen={isTwoPageChartOpen}
        onClose={() => setIsTwoPageChartOpen(false)}
        canConfigure={false}
      />
    </div>
  );
}
