import React, { useState, useMemo } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Users,
  Edit2,
  Trash2,
  CheckCheck,
  AlertTriangle,
  RotateCcw,
  Ban,
  RefreshCw,
  Clock,
  Award,
  SlidersHorizontal,
  History,
  Unlock,
  CheckCircle2,
  Plus
} from 'lucide-react';
import { festivalStore } from '../data/festivalStore';
import {
  resolveCompetitionTaxonomy,
  normalizeClassification,
  isGroupOrGeneralProgramme
} from '../data/scoringEngine';

const STATUS_BADGE_MAP = {
  'Published': 'bg-purple-100 text-purple-900 border-purple-300',
  'Completed – Not Published': 'bg-sky-100 text-sky-900 border-sky-300',
  'Approved – Not Published': 'bg-emerald-100 text-emerald-800 border-emerald-300',
  'Verified': 'bg-teal-100 text-teal-900 border-teal-300',
  'Ready for Approval': 'bg-blue-100 text-blue-800 border-blue-300',
  'Calculated': 'bg-indigo-100 text-indigo-800 border-indigo-300',
  'Validation Required': 'bg-amber-100 text-amber-800 border-amber-300',
  'Correction Required': 'bg-rose-100 text-rose-800 border-rose-300',
  'Calculating': 'bg-purple-100 text-purple-800 border-purple-300',
  'Pending Judge Marks': 'bg-stone-100 text-stone-700 border-stone-300',
  'Cancelled': 'bg-stone-200 text-stone-700 border-stone-400 line-through'
};

export default function CompetitionJudgeControlPanel({
  assignments = [],
  judges = [],
  evaluations = [],
  posters = [],
  actorSession = null,
  onOpenAssignModal,
  onOpenCorrectMarksModal,
  onOpenActionReasonModal,
  onOpenPreviewPoster,
  onDataChanged,
  showToast,
  defaultExpandedId = null,
  filterFocus = 'all',
  emptyMessage = ''
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [classificationFilter, setClassificationFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState(filterFocus);
  const [expandedIds, setExpandedIds] = useState(() => (defaultExpandedId ? { [defaultExpandedId]: true } : {}));
  const [historyOpenIds, setHistoryOpenIds] = useState({});

  const toggleExpand = (compId) => {
    setExpandedIds(prev => ({ ...prev, [compId]: !prev[compId] }));
  };

  const toggleHistory = (compId) => {
    setHistoryOpenIds(prev => ({ ...prev, [compId]: !prev[compId] }));
  };

  const safeJudges = useMemo(() => (Array.isArray(judges) ? judges.filter(Boolean) : []), [judges]);
  const safeEvaluations = useMemo(() => (Array.isArray(evaluations) ? evaluations.filter(Boolean) : []), [evaluations]);
  const safePosters = useMemo(() => (Array.isArray(posters) ? posters.filter(Boolean) : []), [posters]);

  const enrichedCompetitions = useMemo(() => {
    return (Array.isArray(assignments) ? assignments : [])
      .filter(Boolean)
      .map((comp) => {
        const compId = comp.competitionId || comp.id;
        const tax = resolveCompetitionTaxonomy(comp);
        const clsLabel = tax.classification === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE';
        const isGroup = isGroupOrGeneralProgramme(comp);
        const participationLabel = comp.type || (isGroup ? 'Group' : 'Individual');

        const assignedJudgeIds = Array.isArray(comp.assignedJudgeIds)
          ? Array.from(new Set(comp.assignedJudgeIds.filter(Boolean)))
          : [];
        const assignedJudges = assignedJudgeIds
          .map(jId => safeJudges.find(j => j.id === jId) || { id: jId, name: jId, institution: '' });

        const compCodeUpper = String(comp.competitionCode || comp.code || '').trim().toUpperCase();
        const rawSessionEvals = safeEvaluations.filter(e =>
          (
            e.competitionId === compId ||
            e.assignmentId === comp.id ||
            (compCodeUpper && String(e.competitionCode || '').trim().toUpperCase() === compCodeUpper)
          ) &&
          e.sessionCancelled !== true &&
          String(e.status || '').toLowerCase() !== 'cancelled'
        );

        // Deduplicate per judgeId keeping latest submission
        const evalByJudge = new Map();
        rawSessionEvals.forEach(ev => {
          const jk = String(ev.judgeId || ev.id);
          const prev = evalByJudge.get(jk);
          if (!prev || (Date.parse(ev.submittedAt || '') || 0) >= (Date.parse(prev.submittedAt || '') || 0)) {
            evalByJudge.set(jk, ev);
          }
        });
        const sessionEvals = Array.from(evalByJudge.values());

        const completedEvals = sessionEvals.filter(e =>
          !['reopened', 'returned', 'correction requested', 'correction required'].includes(String(e.status || '').toLowerCase())
        );

        const wfStatus = festivalStore.getCompetitionWorkflowStatus(comp);
        const calcStatus = comp.calculationStatus || (
          wfStatus === 'Cancelled' ? 'Cancelled' :
          completedEvals.length === 0 ? 'Pending Judge Marks' :
          wfStatus === 'Validation Required' ? 'Validation Required' : 'Calculated'
        );

        const agg = festivalStore.calculateAggregatedResults(compId, {
          aggregationMode: comp.aggregationMode || 'average'
        });
        const poster = safePosters.find(p => p.competitionId === compId || p.competitionCode === comp.competitionCode);
        const scheduleRecord = festivalStore.getCompetitionScheduleRecord(comp);

        return {
          comp,
          compId,
          tax,
          clsLabel,
          isGroup,
          participationLabel,
          assignedJudgeIds,
          assignedJudges,
          sessionEvals,
          completedEvals,
          wfStatus,
          calcStatus,
          agg,
          poster,
          scheduleRecord
        };
      });
  }, [assignments, safeJudges, safeEvaluations, safePosters]);

  const filteredCompetitions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedCompetitions.filter((item) => {
      const { comp, tax, clsLabel, assignedJudges, wfStatus } = item;
      const matchesQuery =
        !q ||
        String(comp.competitionTitle || comp.title || '').toLowerCase().includes(q) ||
        String(comp.competitionCode || comp.code || '').toLowerCase().includes(q) ||
        assignedJudges.some(j => String(j.name || '').toLowerCase().includes(q) || String(j.id || '').toLowerCase().includes(q));

      if (!matchesQuery) return false;

      if (categoryFilter === 'STUDENTS' && tax.competitionCategory !== 'STUDENTS') return false;
      if (categoryFilter === 'GENERAL' && tax.competitionCategory !== 'GENERAL') return false;
      if (['Sub Junior', 'Junior', 'Senior'].includes(categoryFilter) && tax.studentAgeCategory !== categoryFilter) return false;

      if (classificationFilter !== 'All' && clsLabel !== classificationFilter) return false;

      if (statusFilter !== 'all' && statusFilter !== 'All') {
        if (statusFilter === 'awaiting') {
          if (wfStatus === 'Published' || wfStatus === 'Cancelled') return false;
        } else if (statusFilter === 'Pending Judge Marks') {
          const isAlreadySubmittedOrBeyond =
            item.completedEvals.length > 0 ||
            ['Verified', 'Approved – Not Published', 'Completed – Not Published', 'Published', 'Ready for Approval', 'Calculated'].includes(wfStatus);
          if (isAlreadySubmittedOrBeyond) return false;
        } else if (wfStatus !== statusFilter) {
          return false;
        }
      }

      return true;
    });
  }, [enrichedCompetitions, searchQuery, categoryFilter, classificationFilter, statusFilter]);

  const handleRemoveJudge = (comp, judge) => {
    if (!window.confirm(`Remove ${judge.name} (${judge.id}) from "${comp.competitionTitle || comp.title}"?`)) {
      return;
    }
    try {
      festivalStore.removeJudgeFromProgramme(comp.id || comp.competitionId, judge.id, actorSession);
      onDataChanged?.();
      showToast?.(`Removed ${judge.name} from ${comp.competitionCode || comp.competitionTitle}.`);
    } catch (err) {
      alert(err?.message || 'Failed to remove judge.');
    }
  };

  const handleAggregationChange = (compId, nextMode) => {
    try {
      festivalStore.recalculateCompetitionWorkflow(compId, { aggregationMode: nextMode });
      onDataChanged?.();
      showToast?.(`Updated calculation method to ${nextMode === 'sum' ? 'Sum Total' : 'Mean Average'} and recalculated.`);
    } catch (err) {
      alert(err?.message || 'Failed to recalculate.');
    }
  };

  const handleVerifyResultOnly = (comp) => {
    if (!window.confirm(`Verify judge marks and calculated rankings for "${comp.competitionTitle || comp.title}"?\n\nVerification ONLY checks marks and forwards the result to Results & Publishing. It will NOT publish to the Public Website, Leaderboard, or Posters.`)) {
      return;
    }
    try {
      festivalStore.verifyResult(comp.competitionId || comp.id, { actorSession });
      onDataChanged?.();
      showToast?.(`Result VERIFIED for ${comp.competitionTitle || comp.title}. Forwarded to Results & Publishing (still UNPUBLISHED).`);
    } catch (err) {
      alert(err?.message || 'Failed to verify result.');
    }
  };

  const handleUnpublishToVerified = (comp) => {
    const reason = window.prompt(
      `Unpublish "${comp.competitionTitle || comp.title}" and restore it to VERIFIED (unpublished)?\n\nAll genuine judge marks, verified scores, rankings, and poster assets will be preserved, while public visibility is removed immediately.\n\nEnter audit reason:`,
      'Restored to Verified — awaiting Convener Final Approval & manual Official Publication'
    );
    if (!reason || !reason.trim()) return;
    try {
      festivalStore.unpublishResultToVerified(comp.competitionId || comp.id, {
        reason: reason.trim(),
        actorSession
      });
      onDataChanged?.();
      showToast?.(`${comp.competitionTitle || comp.title} restored to VERIFIED & removed from Public Website.`);
    } catch (err) {
      alert(err?.message || 'Failed to unpublish result.');
    }
  };

  const handleStartReplacementSession = (comp) => {
    if (!window.confirm(`Start a fresh replacement scoring session for "${comp.competitionTitle || comp.title}"? Previous cancelled sheets will remain in audit history.`)) {
      return;
    }
    try {
      const res = festivalStore.startReplacementScoringSession(comp.competitionId || comp.id, {
        reason: 'Authorized replacement scoring session',
        actorSession
      });
      onDataChanged?.();
      showToast?.(`Replacement Scoring Session #${res.sessionNumber} started.`);
    } catch (err) {
      alert(err?.message || 'Failed to start replacement session.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="bg-[#F7F3E9]/60 rounded-2xl p-3.5 border border-stone-200 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by competition title, code, or assigned judge..."
            className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-xs font-medium text-stone-800 focus:outline-none focus:border-[#A91F35]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="All">All Categories</option>
            <option value="STUDENTS">STUDENTS (All Ages)</option>
            <option value="Sub Junior">STUDENTS — Sub Junior</option>
            <option value="Junior">STUDENTS — Junior</option>
            <option value="Senior">STUDENTS — Senior</option>
            <option value="GENERAL">GENERAL</option>
          </select>

          <select
            value={classificationFilter}
            onChange={(e) => setClassificationFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="All">All Classifications</option>
            <option value="ON STAGE">ON STAGE</option>
            <option value="OFF STAGE">OFF STAGE</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="All">All Statuses</option>
            <option value="Pending Judge Marks">Pending Judge Marks</option>
            <option value="Validation Required">Validation Required</option>
            <option value="Ready for Approval">Ready for Approval</option>
            <option value="Verified">Verified (Unpublished)</option>
            <option value="Approved – Not Published">Approved – Not Published</option>
            <option value="Completed – Not Published">Completed – Not Published</option>
            <option value="Published">Officially Published</option>
            <option value="Correction Required">Correction Required</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 px-1">
        <span>Showing {filteredCompetitions.length} of {enrichedCompetitions.length} competitions</span>
        {(searchQuery || categoryFilter !== 'All' || classificationFilter !== 'All' || statusFilter !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCategoryFilter('All');
              setClassificationFilter('All');
              setStatusFilter('All');
            }}
            className="text-[#A91F35] hover:underline"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Competition List */}
      {filteredCompetitions.length === 0 ? (
        <div className="p-8 rounded-2xl bg-stone-50 border border-stone-200 text-center text-xs text-stone-500">
          {emptyMessage || 'No competitions match the selected filters.'}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredCompetitions.map((item) => {
            const {
              comp,
              compId,
              tax,
              clsLabel,
              isGroup,
              participationLabel,
              assignedJudges,
              sessionEvals,
              completedEvals,
              wfStatus,
              calcStatus,
              agg,
              poster,
              scheduleRecord
            } = item;

            const isExpanded = Boolean(expandedIds[compId]);
            const isHistoryOpen = Boolean(historyOpenIds[compId]);
            const totalAssigned = assignedJudges.length;
            const submittedCount = completedEvals.length;
            const pct = totalAssigned > 0 ? Math.min(100, Math.round((submittedCount / totalAssigned) * 100)) : (submittedCount > 0 ? 100 : 0);
            const validationSummary = comp.validationSummary || {};
            const maxMarks = Number(comp.maxMarks || comp.totalMaxMarks || 100);

            const historyRecords = [
              ...(Array.isArray(comp.correctionHistory) ? comp.correctionHistory : []),
              ...(Array.isArray(comp.publicationHistory) ? comp.publicationHistory : [])
            ].sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());

            return (
              <div
                key={compId}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  wfStatus === 'Correction Required'
                    ? 'bg-rose-50/30 border-rose-300'
                    : wfStatus === 'Cancelled'
                    ? 'bg-stone-100/70 border-stone-300'
                    : 'bg-[#F7F3E9]/50 border-stone-200 hover:border-[#E6A916]/80'
                }`}
              >
                {/* Header Summary Row */}
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-black text-[#A91F35]">
                        {comp.competitionCode || comp.code}
                      </span>
                      <h4 className="font-bold text-sm text-stone-900">
                        {comp.competitionTitle || comp.title}
                      </h4>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#E6A916]/20 text-[#A91F35] border border-[#E6A916]/40">
                        {tax.competitionCategory === 'GENERAL'
                          ? 'GENERAL'
                          : `STUDENTS${tax.studentAgeCategory ? ` • ${tax.studentAgeCategory.toUpperCase()}` : ''}`}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-stone-700 border border-stone-200">
                        {clsLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-stone-100 text-stone-700 border border-stone-200">
                        {participationLabel} ({isGroup ? '15/10/5 pts' : '5/3/1 pts'})
                      </span>
                      {scheduleRecord ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {scheduleRecord.stageName} • {scheduleRecord.date} • {scheduleRecord.timeDisplay}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          Not Scheduled Yet
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
                      <span>
                        Assigned Judges:{' '}
                        <strong>
                          {assignedJudges.length > 0
                            ? assignedJudges.map(j => j.name).join(', ')
                            : 'Unassigned'}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        Marks Progress:{' '}
                        <strong>
                          {submittedCount === 0 && ['Verified', 'Approved – Not Published', 'Completed – Not Published', 'Published'].includes(wfStatus)
                            ? `${totalAssigned || 1} / ${totalAssigned || 1} Sheets (100% • ${wfStatus})`
                            : `${submittedCount} / ${totalAssigned || 0} Sheets (${pct}%)`}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        Calculation: <strong>{calcStatus}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${STATUS_BADGE_MAP[wfStatus] || STATUS_BADGE_MAP['Pending Judge Marks']}`}>
                      {wfStatus === 'Published' && (poster?.version || comp.publishVersion)
                        ? `Published (v${poster?.version || comp.publishVersion})`
                        : wfStatus}
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenAssignModal?.({ competitionId: compId })}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-stone-700 hover:bg-stone-100 border border-stone-300 flex items-center gap-1"
                    >
                      <Users className="w-3.5 h-3.5 text-[#A91F35]" />
                      <span>{totalAssigned > 0 ? 'Change Judges' : 'Assign Judges'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpand(compId)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] flex items-center gap-1 shadow-xs"
                    >
                      {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#E6A916]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#E6A916]" />}
                      <span>{isExpanded ? 'Hide Panel' : 'Manage & Score'}</span>
                    </button>
                  </div>
                </div>

                {/* Expandable Competition Control Detail Panel */}
                {isExpanded && (
                  <div className="border-t border-stone-200 bg-white p-4 sm:p-5 space-y-5">
                    {/* Cancelled Banner */}
                    {wfStatus === 'Cancelled' && (
                      <div className="p-3.5 rounded-xl bg-stone-100 border border-stone-300 text-xs text-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-stone-900">
                            Scoring Session Cancelled — Excluded from Active Rankings & Team Points
                          </div>
                          <div className="text-[11px] text-stone-600 mt-0.5">
                            Reason: "{comp.cancelReason || 'Session cancelled by Secretariat'}" • Master record & student enrolments preserved.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleStartReplacementSession(comp)}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] flex items-center gap-1.5 self-start sm:self-auto shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#E6A916]" />
                          <span>Start Replacement Scoring Session</span>
                        </button>
                      </div>
                    )}

                    {/* Correction Required Banner */}
                    {wfStatus === 'Correction Required' && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900">
                        <div className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>Correction Required — Removed from Public Results Until Corrected & Republished</span>
                        </div>
                        {(comp.revertReason || comp.returnReason) && (
                          <div className="text-[11px] text-rose-700 mt-1">
                            Reason: "{comp.revertReason || comp.returnReason}"
                          </div>
                        )}
                      </div>
                    )}

                    {/* 1. Assigned Adjudication Panel & Direct Judge Submission Controls */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="text-xs font-black uppercase tracking-wider text-stone-600">
                          Assigned Judges & Submitted Mark Sheets ({submittedCount}/{totalAssigned})
                        </h5>
                        <button
                          type="button"
                          onClick={() => onOpenAssignModal?.({ competitionId: compId })}
                          className="text-xs font-bold text-[#A91F35] hover:underline flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Assign / Edit Panel</span>
                        </button>
                      </div>

                      {assignedJudges.length === 0 && sessionEvals.length === 0 ? (
                        <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-500">
                          No judges assigned to this competition yet. Click "Assign Judges" to configure the adjudication panel.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {assignedJudges.map((judge) => {
                            const ev = sessionEvals.find(e => e.judgeId === judge.id);
                            const isEvReopened = ev && ['reopened', 'returned', 'correction requested'].includes(String(ev.status || '').toLowerCase());
                            const isSubmitted = Boolean(ev && !isEvReopened);

                            return (
                              <div
                                key={judge.id}
                                className="p-3.5 rounded-xl bg-[#FAF7F0] border border-stone-200 flex flex-col justify-between gap-2.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="font-bold text-xs text-stone-900">{judge.name}</div>
                                    <div className="text-[10px] font-mono text-stone-500">
                                      {judge.id}{judge.institution ? ` • ${judge.institution}` : ''}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      isEvReopened
                                        ? 'bg-rose-100 text-rose-800'
                                        : isSubmitted
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {isEvReopened ? 'Reopened' : isSubmitted ? `Submitted (${ev.scores?.length || 0})` : 'Pending'}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-200/70">
                                  {wfStatus !== 'Cancelled' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenCorrectMarksModal?.(
                                          comp,
                                          ev || { isNewEntry: true, judgeId: judge.id, judgeName: judge.name }
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] flex items-center gap-1 cursor-pointer"
                                    >
                                      <Edit2 className="w-3 h-3 text-[#E6A916]" />
                                      <span>{ev ? 'Edit / Correct Marks' : 'Enter / Edit Marks'}</span>
                                    </button>
                                  )}
                                  {ev && wfStatus !== 'Cancelled' && !isEvReopened && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenActionReasonModal?.({
                                        type: 'reopen',
                                        comp,
                                        evalItem: ev
                                      })}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-900 hover:bg-amber-200 flex items-center gap-1 cursor-pointer"
                                    >
                                      <Unlock className="w-3 h-3" />
                                      <span>Reopen Sheet</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveJudge(comp, judge)}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-rose-700 hover:bg-rose-50 border border-rose-200 flex items-center gap-1 ml-auto"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Remove</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 2. Automatic Calculation Results & Validation Controls */}
                    {wfStatus !== 'Cancelled' && (
                      <div className="space-y-3 pt-2 border-t border-stone-100">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h5 className="text-xs font-black uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
                              <SlidersHorizontal className="w-3.5 h-3.5 text-[#A91F35]" />
                              <span>Automatic Calculation & Validation Summary</span>
                            </h5>
                            <p className="text-[11px] text-stone-500">
                              Official Points: <strong>{isGroup ? '1st: 15, 2nd: 10, 3rd: 5 PTS (Fixed per Team Entry)' : '1st: 5, 2nd: 3, 3rd: 1 PT'}</strong> • Official Grades: <strong>A+, A, B, C</strong>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-[11px] font-bold text-stone-500">Aggregation:</span>
                            <select
                              value={comp.aggregationMode || 'average'}
                              onChange={(e) => handleAggregationChange(compId, e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-[#FAF7F0] text-xs font-bold text-stone-800 focus:outline-none focus:border-[#A91F35]"
                            >
                              <option value="average">Mean Average</option>
                              <option value="sum">Sum Total</option>
                            </select>
                          </div>
                        </div>

                        {(validationSummary.warnings?.length > 0 || validationSummary.errors?.length > 0) && (
                          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                            {(validationSummary.errors || []).map((errMsg, idx) => (
                              <div key={`err-${idx}`} className="font-bold text-rose-700">Error: {errMsg}</div>
                            ))}
                            {(validationSummary.warnings || []).map((warnMsg, idx) => (
                              <div key={`warn-${idx}`}>Note: {warnMsg}</div>
                            ))}
                          </div>
                        )}

                        {agg && agg.rankedParticipants?.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-stone-200">
                            <table className="w-full text-left text-xs bg-white">
                              <thead className="bg-[#A91F35] text-white text-[10px] font-bold uppercase">
                                <tr>
                                  <th className="py-2.5 px-3 text-center">Rank</th>
                                  <th className="py-2.5 px-3 text-center">Code Letter</th>
                                  <th className="py-2.5 px-3 text-center">Order No</th>
                                  <th className="py-2.5 px-3">{isGroup ? 'Entry' : 'Chest No'}</th>
                                  <th className="py-2.5 px-3">{isGroup ? 'Team / Squad Entry' : 'Participant'}</th>
                                  <th className="py-2.5 px-3">Team</th>
                                  <th className="py-2.5 px-3 text-center">Judge Scores</th>
                                  <th className="py-2.5 px-3 text-center">Final Score</th>
                                  <th className="py-2.5 px-3 text-center">Grade</th>
                                  <th className="py-2.5 px-3 text-center">Team Points</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100 text-stone-800">
                                {agg.rankedParticipants.map((p, rIdx) => (
                                  <tr key={p.studentId || `${p.teamId}-${p.entryIndex || rIdx}`} className={p.rank === 1 ? 'bg-amber-50/60 font-semibold' : ''}>
                                    <td className="py-2.5 px-3 text-center">
                                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-black ${
                                        p.rank === 1 ? 'bg-[#E6A916] text-[#A91F35]'
                                        : p.rank === 2 ? 'bg-stone-300 text-stone-800'
                                        : p.rank === 3 ? 'bg-amber-700 text-white'
                                        : 'text-stone-500'
                                      }`}>
                                        {p.rank}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                      {(() => {
                                        const snap = festivalStore.loadData() || {};
                                        const sid = p.studentId || p.id || '';
                                        const chest = String(p.chestNo || '').trim().toUpperCase();
                                        const drawM = (snap.stageDrawResults || []).find(
                                          (r) =>
                                            r &&
                                            (r.competitionId === comp.competitionId || r.competitionCode === comp.competitionCode) &&
                                            ((sid && r.studentId === sid) || (chest && String(r.chestNo || '').trim().toUpperCase() === chest))
                                        );
                                        const codeM = (snap.competitionCodeAssignments || []).find(
                                          (c) =>
                                            c &&
                                            (c.competitionId === comp.competitionId || c.competitionCode === comp.competitionCode) &&
                                            ((sid && c.studentId === sid) || (chest && String(c.chestNo || '').trim().toUpperCase() === chest))
                                        );
                                        const letter = drawM?.code || drawM?.codeLetter || codeM?.code || codeM?.codeLetter || p.codeLetter || '—';
                                        return (
                                          <span className="inline-flex items-center justify-center min-w-[26px] px-2 py-0.5 rounded-lg bg-[#A91F35] text-[#E6A916] font-mono font-black text-xs">
                                            {letter}
                                          </span>
                                        );
                                      })()}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-mono font-bold text-stone-700">
                                      {(() => {
                                        const snap = festivalStore.loadData() || {};
                                        const sid = p.studentId || p.id || '';
                                        const chest = String(p.chestNo || '').trim().toUpperCase();
                                        const drawM = (snap.stageDrawResults || []).find(
                                          (r) =>
                                            r &&
                                            (r.competitionId === comp.competitionId || r.competitionCode === comp.competitionCode) &&
                                            ((sid && r.studentId === sid) || (chest && String(r.chestNo || '').trim().toUpperCase() === chest))
                                        );
                                        const ord = drawM?.drawOrder || drawM?.drawPosition || null;
                                        return ord ? `#${ord}` : '—';
                                      })()}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono font-bold text-[#A91F35]">
                                      {p.chestNo || `${p.teamId}-E${p.entryIndex || 1}`}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-stone-900">
                                      {p.entryLabel || p.name}
                                      {p.isTie && (
                                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black">
                                          TIE
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 text-stone-600">{p.teamName}</td>
                                    <td className="py-2.5 px-3 text-center font-mono text-[11px] text-stone-600">
                                      {(p.judgeScores || []).map(js => `${js.judgeId}: ${js.total}`).join(' | ')}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-black text-[#A91F35]">
                                      {p.averageScore} / {maxMarks}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-bold text-stone-700">
                                      {p.grade && p.grade !== 'Pending Admin' ? p.grade : 'Pending Cutoff'}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-bold text-emerald-700">
                                      {p.pointsAwarded > 0 ? `+${p.pointsAwarded} PTS` : '-'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-500">
                            Awaiting mark sheets from assigned judges for automatic calculation.
                          </div>
                        )}
                      </div>
                    )}

                    {/* 3. Publish / Revert / Republish / Cancel Session Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => toggleHistory(compId)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 text-stone-700 hover:bg-stone-200 flex items-center gap-1.5"
                      >
                        <History className="w-3.5 h-3.5 text-[#A91F35]" />
                        <span>{isHistoryOpen ? 'Hide Audit History' : `Correction & Version History (${historyRecords.length})`}</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {poster && wfStatus === 'Published' && (
                          <button
                            type="button"
                            onClick={() => onOpenPreviewPoster?.(poster)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#F7F3E9] text-[#A91F35] hover:bg-[#E6A916]/20 border border-[#A91F35]/20 flex items-center gap-1"
                          >
                            <Award className="w-3.5 h-3.5 text-[#E6A916]" />
                            <span>View Poster</span>
                          </button>
                        )}

                        {wfStatus === 'Published' && (
                          <button
                            type="button"
                            onClick={() => handleUnpublishToVerified(comp)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 flex items-center gap-1.5 shadow-xs cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Unpublish → Return to Verified</span>
                          </button>
                        )}

                        {!['Published', 'Cancelled', 'Verified', 'Approved – Not Published', 'Completed – Not Published'].includes(wfStatus) && agg?.rankedParticipants?.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleVerifyResultOnly(comp)}
                            disabled={(validationSummary.reopenedCount || 0) > 0 || (validationSummary.errors?.length || 0) > 0 || comp.needsCorrectionRecalc === true}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 flex items-center gap-1.5 shadow-sm cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-200" />
                            <span>Verify Result (Private)</span>
                          </button>
                        )}

                        {['Verified', 'Approved – Not Published', 'Completed – Not Published'].includes(wfStatus) && (
                          <span className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-teal-50 text-teal-900 border border-teal-200">
                            {wfStatus} — Publish manually in Results & Publishing
                          </span>
                        )}

                        {wfStatus !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => onOpenActionReasonModal?.({ type: 'cancel', comp })}
                            className="px-3 py-2 rounded-xl text-xs font-bold bg-stone-100 text-stone-700 hover:bg-rose-50 hover:text-rose-700 border border-stone-300 flex items-center gap-1"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Cancel Scoring Session</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 4. Correction & Publication Audit Timeline */}
                    {isHistoryOpen && (
                      <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5">
                        <div className="text-[11px] font-black uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#A91F35]" />
                          <span>Complete Correction, Revert & Publication Audit Trail</span>
                        </div>
                        {historyRecords.length === 0 ? (
                          <div className="text-xs text-stone-500 italic">No corrections, reverts, or prior published versions recorded yet.</div>
                        ) : (
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {historyRecords.map((h, hIdx) => (
                              <div key={h.id || hIdx} className="p-3 rounded-lg bg-white border border-stone-200 text-xs space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-black text-[#A91F35] text-[10px] uppercase tracking-wider">
                                    {h.action || 'AUDIT_EVENT'}{h.version ? ` (v${h.version})` : ''}
                                  </span>
                                  <span className="text-[10px] text-stone-500 font-mono">
                                    {h.actorName ? `${h.actorName} (${h.actorRole || 'STAFF'}) • ` : ''}
                                    {h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}
                                  </span>
                                </div>
                                {h.judgeName && (
                                  <div className="text-[11px] text-stone-700">
                                    Judge Sheet: <strong>{h.judgeName} ({h.judgeId})</strong>
                                  </div>
                                )}
                                {h.reason && (
                                  <div className="text-[11px] text-stone-700">
                                    Reason: <em>"{h.reason}"</em>
                                  </div>
                                )}
                                {Array.isArray(h.previousScores) && Array.isArray(h.correctedScores) && (
                                  <div className="text-[10px] font-mono bg-[#F7F3E9] p-2 rounded border border-stone-200 mt-1 space-y-0.5">
                                    {h.correctedScores.map((cs, cIdx) => {
                                      const prevMatch = h.previousScores.find(ps =>
                                        (cs.studentId && ps.studentId === cs.studentId) ||
                                        (cs.teamId && ps.teamId === cs.teamId && (ps.entryIndex || 1) === (cs.entryIndex || 1))
                                      );
                                      return (
                                        <div key={cIdx}>
                                          {cs.name || cs.chestNo || cs.teamName}: <strong>{prevMatch?.total ?? '-'}</strong> &rarr; <strong className="text-[#A91F35]">{cs.total}</strong>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                                {h.previousPoster?.firstPrize && (
                                  <div className="text-[10px] text-stone-500">
                                    Previous Podium: 1st {h.previousPoster.firstPrize.name} ({h.previousPoster.firstPrize.score})
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
