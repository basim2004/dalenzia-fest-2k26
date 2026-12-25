import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Shield,
  Award,
  CheckCircle,
  Clock,
  FileText,
  Search,
  Filter,
  Plus,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  Key,
  Eye,
  Check,
  AlertTriangle,
  Send,
  Download,
  Share2,
  ChevronRight,
  ChevronDown,
  Calendar,
  Sparkles,
  RefreshCw,
  X,
  ExternalLink,
  SlidersHorizontal,
  Printer,
  FileSpreadsheet,
  CheckCheck,
  QrCode
} from 'lucide-react';
import { festivalStore } from '../data/festivalStore';
import { normalizeCategoryName, normalizeClassification, isGroupOrGeneralProgramme } from '../data/scoringEngine';
import CompetitionJudgeControlPanel from './CompetitionJudgeControlPanel';
import DemoResultCleanupModal from '../../components/DemoResultCleanupModal';
import JudgeBadgeQrModal from './JudgeBadgeQrModal';

export default function JudgeManagementModule({ initialTab = 'dashboard', actorSession = null, portalRole = 'admin' }) {
  // Navigation tabs matching Section 14
  const [activeTab, setActiveTab] = useState(initialTab);
  const [storeData, setStoreData] = useState(() => festivalStore.loadData());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    festivalStore.refreshOperationalCloudData(actorSession || { role: portalRole }).catch(() => {});
    const unsub = festivalStore.subscribe(() => {
      setStoreData({ ...festivalStore.loadData() });
    });
    return () => unsub();
  }, []);

  // Modals state
  const [isAddJudgeModalOpen, setIsAddJudgeModalOpen] = useState(false);
  const [editingJudgeId, setEditingJudgeId] = useState(null);
  const [selectedJudgeProfile, setSelectedJudgeProfile] = useState(null);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedAssignmentForModal, setSelectedAssignmentForModal] = useState(null);
  const [assignCompFilter, setAssignCompFilter] = useState('all');
  const [assignPreselectJudgeId, setAssignPreselectJudgeId] = useState('');
  const [assignError, setAssignError] = useState('');
  const [isAssignSaving, setIsAssignSaving] = useState(false);
  const [correctionModalItem, setCorrectionModalItem] = useState(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctMarksTarget, setCorrectMarksTarget] = useState(null);
  const [correctMarksError, setCorrectMarksError] = useState('');
  const [actionReasonModal, setActionReasonModal] = useState(null);
  const [actionReasonError, setActionReasonError] = useState('');
  const [posterViewMode, setPosterViewMode] = useState('active');
  const [previewPosterItem, setPreviewPosterItem] = useState(null);
  const [notificationToast, setNotificationToast] = useState(null);
  const [isDemoCleanupOpen, setIsDemoCleanupOpen] = useState(false);
  const [isJudgeBadgeQrOpen, setIsJudgeBadgeQrOpen] = useState(false);

  // Assignment view sub-toggle: 'judge-wise' | 'programme-wise'
  const [assignmentViewMode, setAssignmentViewMode] = useState('programme-wise');
  const [assignmentScopeMode, setAssignmentScopeMode] = useState('scheduled'); // 'scheduled' | 'all'
  const [assignModalScope, setAssignModalScope] = useState('scheduled'); // 'scheduled' | 'all'

  // New Judge Form State
  const [newJudgeForm, setNewJudgeForm] = useState({
    name: '',
    designation: '',
    institution: '',
    phone: '',
    email: '',
    qualification: '',
    password: 'judge' + Math.floor(1000 + Math.random() * 9000)
  });

  // Assign Programme Form State
  const [assignForm, setAssignForm] = useState({
    competitionId: '',
    judgeIds: [],
    instructions: 'Grade strictly based on the official rubric. Maintain absolute confidentiality.'
  });

  // Refresh helper
  const refreshState = () => {
    setStoreData({ ...festivalStore.loadData() });
  };

  const showToast = (message) => {
    setNotificationToast(message);
    setTimeout(() => setNotificationToast(null), 3500);
  };

  const allJudges = Array.isArray(storeData?.judges) ? storeData.judges : [];
  const allAssignments = Array.isArray(storeData?.programmeAssignments) ? storeData.programmeAssignments : [];
  const scheduledAssignments = useMemo(() => {
    return allAssignments.filter(a => festivalStore.isCompetitionScheduledForJudging(a));
  }, [allAssignments, storeData]);
  const visibleAssignments = assignmentScopeMode === 'scheduled' ? scheduledAssignments : allAssignments;
  const allEvaluations = Array.isArray(storeData?.submittedEvaluations) ? storeData.submittedEvaluations : [];
  const allPosters = Array.isArray(storeData?.resultPosters) ? storeData.resultPosters : [];

  const getSafeAssignedJudgeIds = (comp) => (
    Array.isArray(comp?.assignedJudgeIds)
      ? Array.from(new Set(comp.assignedJudgeIds.filter(Boolean)))
      : []
  );

  // KPI Metrics
  const stats = useMemo(() => {
    return festivalStore.getJudgeStats();
  }, [storeData]);

  // Filtered Judges (null-safe on all optional Firebase fields)
  const filteredJudges = useMemo(() => {
    const q = String(searchQuery || '').toLowerCase().trim();
    return allJudges.filter(j => {
      if (!j) return false;
      const matchSearch =
        !q ||
        String(j.name || '').toLowerCase().includes(q) ||
        String(j.id || '').toLowerCase().includes(q) ||
        String(j.email || '').toLowerCase().includes(q) ||
        String(j.designation || '').toLowerCase().includes(q) ||
        String(j.institution || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'All' || (j.status || 'Active') === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [allJudges, searchQuery, statusFilter]);

  // Filtered competitions inside Assign Programme modal (defaults to Scheduled Programmes; supports Students, General, On Stage, Off Stage)
  const modalSelectableCompetitions = useMemo(() => {
    const basePool = assignModalScope === 'scheduled' ? scheduledAssignments : allAssignments;
    return basePool.filter((prog) => {
      if (!prog) return false;
      const normCat = normalizeCategoryName(prog.category, { migrateLegacy: true });
      const normCls = normalizeClassification(prog.classification || prog.format, normCat);
      if (assignCompFilter === 'general') return normCat === 'General';
      if (assignCompFilter === 'students') return normCat !== 'General';
      if (assignCompFilter === 'on_stage') return normCls === 'Stage';
      if (assignCompFilter === 'off_stage') return normCls === 'Off Stage';
      return true;
    });
  }, [allAssignments, scheduledAssignments, assignModalScope, assignCompFilter]);

  const selectedModalCompetition = useMemo(() => {
    const targetId = String(assignForm?.competitionId || '').trim();
    if (!targetId) return null;
    return allAssignments.find(a =>
      a && (a.competitionId === targetId || a.id === targetId || a.competitionCode === targetId)
    ) || null;
  }, [allAssignments, assignForm?.competitionId]);

  const openAssignModal = ({ competitionId = '', judgeIdToInclude = '', filter = 'all' } = {}) => {
    const normalizedFilter = filter || 'all';
    setAssignCompFilter(normalizedFilter);
    setAssignModalScope(scheduledAssignments.length > 0 ? 'scheduled' : 'all');
    setAssignError('');
    setAssignPreselectJudgeId(judgeIdToInclude || '');

    const defaultPool = scheduledAssignments.length > 0 ? scheduledAssignments : allAssignments;
    const targetComp =
      (competitionId
        ? allAssignments.find(a => a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId))
        : null) ||
      defaultPool[0] ||
      allAssignments[0] ||
      null;

    const resolvedCompId = targetComp ? (targetComp.competitionId || targetComp.id || '') : '';
    const existingIds = getSafeAssignedJudgeIds(targetComp);
    const initialJudgeIds = judgeIdToInclude
      ? Array.from(new Set([...existingIds, judgeIdToInclude]))
      : existingIds;

    setSelectedAssignmentForModal(targetComp);
    setAssignForm({
      competitionId: resolvedCompId,
      judgeIds: initialJudgeIds,
      instructions: targetComp?.instructions || 'Grade strictly based on the official rubric. Maintain absolute confidentiality.'
    });
    setIsAssignModalOpen(true);
  };

  const handleAssignCompetitionChange = (newCompId) => {
    setAssignError('');
    const targetComp = allAssignments.find(a =>
      a && (a.competitionId === newCompId || a.id === newCompId || a.competitionCode === newCompId)
    ) || null;
    const existingIds = getSafeAssignedJudgeIds(targetComp);
    const nextJudgeIds = assignPreselectJudgeId
      ? Array.from(new Set([...existingIds, assignPreselectJudgeId]))
      : existingIds;

    setSelectedAssignmentForModal(targetComp);
    setAssignForm({
      competitionId: newCompId,
      judgeIds: nextJudgeIds,
      instructions: targetComp?.instructions || assignForm.instructions || 'Grade strictly based on the official rubric. Maintain absolute confidentiality.'
    });
  };

  // Open Add Judge Modal (reset edit state)
  const openAddJudgeModal = () => {
    setEditingJudgeId(null);
    setNewJudgeForm({
      name: '',
      designation: '',
      institution: '',
      phone: '',
      email: '',
      qualification: '',
      password: 'judge' + Math.floor(1000 + Math.random() * 9000)
    });
    setIsAddJudgeModalOpen(true);
  };

  // Open Edit Judge Modal
  const openEditJudgeModal = (judge) => {
    if (!judge) return;
    setEditingJudgeId(judge.id);
    setNewJudgeForm({
      name: judge.name || '',
      designation: judge.designation || '',
      institution: judge.institution || '',
      phone: judge.phone || '',
      email: judge.email || '',
      qualification: judge.qualification || '',
      password: ''
    });
    setIsAddJudgeModalOpen(true);
  };

  // Handle Add / Edit Judge
  const handleAddJudgeSubmit = (e) => {
    e.preventDefault();
    if (!newJudgeForm.name || !newJudgeForm.email) {
      alert('Please provide judge name and email.');
      return;
    }
    try {
      if (editingJudgeId) {
        const updatePayload = {
          name: newJudgeForm.name.trim(),
          designation: newJudgeForm.designation.trim(),
          institution: newJudgeForm.institution.trim(),
          phone: newJudgeForm.phone.trim(),
          email: newJudgeForm.email.trim(),
          qualification: newJudgeForm.qualification.trim()
        };
        if (newJudgeForm.password && newJudgeForm.password.trim()) {
          updatePayload.password = newJudgeForm.password.trim();
        }
        festivalStore.updateJudge(editingJudgeId, updatePayload);
        refreshState();
        setIsAddJudgeModalOpen(false);
        setEditingJudgeId(null);
        showToast(`Judge ${updatePayload.name} (${editingJudgeId}) updated & synced to Firebase!`);
      } else {
        const res = festivalStore.addJudge(newJudgeForm);
        refreshState();
        setIsAddJudgeModalOpen(false);
        setNewJudgeForm({
          name: '',
          designation: '',
          institution: '',
          phone: '',
          email: '',
          qualification: '',
          password: 'judge' + Math.floor(1000 + Math.random() * 9000)
        });
        showToast(`Judge ${res.judge.name} (${res.judge.id}) added with active credentials!`);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Toggle Judge Status
  const handleToggleStatus = (judgeId) => {
    try {
      const res = festivalStore.toggleJudgeStatus(judgeId);
      refreshState();
      showToast(`Judge ${res.judge.name} status updated to ${res.judge.status}.`);
    } catch (err) {
      alert(err.message);
    }
  };

  // Reset Credentials
  const handleResetCredentials = (judgeId) => {
    try {
      const res = festivalStore.resetJudgeCredentials(judgeId);
      refreshState();
      showToast(`Credentials reset successfully! Invitation token: ${res.token}`);
    } catch (err) {
      alert(err.message);
    }
  };

  // Handle Programme Assignment
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setAssignError('');
    const targetCompId = String(assignForm?.competitionId || '').trim();
    const safeJudgeIds = Array.isArray(assignForm?.judgeIds)
      ? Array.from(new Set(assignForm.judgeIds.filter(Boolean)))
      : [];

    if (!targetCompId) {
      setAssignError('Please select a valid competition or programme from the list.');
      return;
    }
    if (safeJudgeIds.length === 0) {
      setAssignError('Please select at least one judge for the adjudication panel.');
      return;
    }
    setIsAssignSaving(true);
    try {
      const res = await festivalStore.assignJudgesToProgramme({
        competitionId: targetCompId,
        judgeIds: safeJudgeIds,
        instructions: assignForm.instructions,
        allowOverlap: Boolean(assignForm.allowOverlap),
        actorSession
      });
      refreshState();
      setIsAssignModalOpen(false);
      setAssignPreselectJudgeId('');
      showToast(`Assigned ${safeJudgeIds.length} judge(s) to ${res?.assignment?.competitionTitle || targetCompId} and saved to Firebase!`);
    } catch (err) {
      setAssignError(err?.message || 'Failed to save judge assignment. Please try again.');
    } finally {
      setIsAssignSaving(false);
    }
  };

  // Open direct Admin/Convener Mark Entry / Correction modal for ANY competition's judge sheet (pending or submitted)
  const openCorrectMarksModal = (comp, evalItem) => {
    if (!comp || !evalItem) return;
    setCorrectMarksError('');
    const maxMarks = Number(comp.maxMarks || comp.totalMaxMarks || 100);
    const isGroup = isGroupOrGeneralProgramme(comp);

    let rows = [];
    if (Array.isArray(evalItem.scores) && evalItem.scores.length > 0) {
      rows = evalItem.scores.map((sc, idx) => ({
        ...sc,
        entryIndex: sc.entryIndex || (idx + 1),
        total: Number(sc.total ?? sc.score ?? sc.marks ?? 0),
        remarks: sc.remarks || ''
      }));
    } else if (isGroup) {
      const rawGe = Array.isArray(comp.generalEntries) && comp.generalEntries.length > 0
        ? comp.generalEntries
        : (Array.isArray(comp.participants) ? comp.participants : []);
      if (rawGe.length > 0) {
        rows = rawGe.map((ge, idx) => {
          const eIdx = Number(ge.entryIndex || (idx + 1));
          const grpLabel = ge.groupLabel || (eIdx === 2 ? 'Group B' : 'Group A');
          const lName = ge.leaderName || ge.name || '';
          const label = ge.entryLabel || (lName ? `${ge.teamName} — ${grpLabel}: ${lName}` : `${ge.teamName} — ${grpLabel}`);
          return {
            studentId: null,
            isTeamEntry: true,
            isGroupEntry: true,
            teamId: ge.teamId,
            teamName: ge.teamName,
            entryIndex: eIdx,
            groupLabel: grpLabel,
            entryLabel: label,
            name: label,
            chestNo: ge.leaderChestNo || ge.chestNo || `${ge.teamId}-E${eIdx}`,
            leaderStudentId: ge.leaderStudentId || ge.studentId || null,
            leaderName: lName || null,
            total: 0,
            remarks: ''
          };
        });
      } else {
        rows = (storeData.teams || []).map((t) => ({
          studentId: null,
          isTeamEntry: true,
          isGroupEntry: true,
          teamId: t.id,
          teamName: t.displayName || t.name,
          entryIndex: 1,
          groupLabel: 'Group A',
          entryLabel: `${t.displayName || t.name} — Group A`,
          name: `${t.displayName || t.name} — Group A`,
          chestNo: `${t.id}-E1`,
          total: 0,
          remarks: ''
        }));
      }
    } else {
      const enrolled = Array.isArray(comp.participants) && comp.participants.length > 0
        ? comp.participants
        : [];
      rows = enrolled.map((p) => ({
        studentId: p.studentId || p.id,
        chestNo: p.chestNo || '',
        name: p.name || p.studentName || 'Participant',
        studentName: p.name || p.studentName || 'Participant',
        teamId: p.teamId || '',
        teamName: p.teamName || '',
        total: 0,
        remarks: ''
      }));
    }

    setCorrectMarksTarget({
      comp,
      evalItem,
      maxMarks,
      rows,
      reason: evalItem.isNewEntry ? 'Direct Convener/Admin official marksheet entry' : ''
    });
  };

  const handleSaveMarkCorrectionSubmit = (e) => {
    e.preventDefault();
    if (!correctMarksTarget) return;
    setCorrectMarksError('');
    const reasonTrimmed = String(correctMarksTarget.reason || '').trim();
    if (!reasonTrimmed) {
      setCorrectMarksError('A mandatory reason is required.');
      return;
    }
    try {
      const comp = correctMarksTarget.comp;
      const compId = comp.competitionId || comp.id;
      if (correctMarksTarget.evalItem?.isNewEntry) {
        if (!correctMarksTarget.rows || correctMarksTarget.rows.length === 0) {
          setCorrectMarksError('No enrolled participants found for this programme.');
          return;
        }
        festivalStore.submitJudgeEvaluation({
          assignmentId: comp.id,
          competitionId: compId,
          judgeId: correctMarksTarget.evalItem.judgeId,
          judgeName: correctMarksTarget.evalItem.judgeName,
          type: comp.type || 'Individual',
          category: comp.category || 'General',
          scores: correctMarksTarget.rows.map(r => ({
            ...r,
            total: Number(r.total || 0),
            score: Number(r.total || 0)
          })),
          remarks: reasonTrimmed,
          actorSession
        });
        refreshState();
        setCorrectMarksTarget(null);
        showToast(`Official marks saved for ${correctMarksTarget.evalItem.judgeName} & calculated!`);
      } else {
        const res = festivalStore.adminCorrectJudgeEvaluation({
          competitionId: compId,
          evalId: correctMarksTarget.evalItem.id,
          judgeId: correctMarksTarget.evalItem.judgeId,
          updatedScores: correctMarksTarget.rows,
          reason: reasonTrimmed,
          actorSession
        });
        refreshState();
        setCorrectMarksTarget(null);
        showToast(`Corrected marks saved for ${correctMarksTarget.evalItem.judgeName} & recalculated (${res.assignment.resultStatus}).`);
      }
    } catch (err) {
      setCorrectMarksError(err?.message || 'Failed to save marks.');
    }
  };

  const openActionReasonModal = ({ type, comp, evalItem = null }) => {
    setActionReasonError('');
    setActionReasonModal({ type, comp, evalItem, reason: '' });
  };

  const handleActionReasonSubmit = (e) => {
    e.preventDefault();
    if (!actionReasonModal) return;
    setActionReasonError('');
    const trimmed = String(actionReasonModal.reason || '').trim();
    if (!trimmed) {
      setActionReasonError('Please enter a mandatory reason before confirming.');
      return;
    }
    const compId = actionReasonModal.comp?.competitionId || actionReasonModal.comp?.id;
    try {
      if (actionReasonModal.type === 'revert') {
        festivalStore.revertPublishedResult(compId, { reason: trimmed, actorSession });
        showToast(`Published result reverted to Correction Required & removed from public results.`);
      } else if (actionReasonModal.type === 'cancel') {
        festivalStore.cancelCompetitionScoringSession(compId, { reason: trimmed, actorSession });
        showToast(`Scoring session cancelled cleanly and excluded from team points.`);
      } else if (actionReasonModal.type === 'reopen' && actionReasonModal.evalItem) {
        festivalStore.reopenJudgeEvaluation(compId, actionReasonModal.evalItem.id, { reason: trimmed, actorSession });
        showToast(`Evaluation sheet reopened for ${actionReasonModal.evalItem.judgeName}.`);
      }
      refreshState();
      setActionReasonModal(null);
    } catch (err) {
      setActionReasonError(err?.message || 'Operation failed.');
    }
  };

  // Handle Request Correction
  const handleRequestCorrectionSubmit = () => {
    if (!correctionReason.trim()) {
      alert('Please specify the reason for mark sheet correction.');
      return;
    }
    try {
      festivalStore.reopenJudgeEvaluation(
        correctionModalItem.competitionId,
        correctionModalItem.id,
        { reason: correctionReason, actorSession }
      );
      refreshState();
      setCorrectionModalItem(null);
      setCorrectionReason('');
      showToast('Evaluation sheet reopened for correction with audit trail logged.');
    } catch (err) {
      alert(err.message);
    }
  };

  // Handle Result Verification ONLY (VERIFY != APPROVE != COMPLETE != PUBLISH)
  const handleVerifyResultOnly = (competitionId) => {
    if (window.confirm('Verify all judge marks and calculated rankings? This keeps the result UNPUBLISHED and forwards it to Results & Publishing.')) {
      try {
        const res = festivalStore.verifyResult(competitionId, { actorSession });
        refreshState();
        showToast(`Result VERIFIED for ${res.assignment.competitionTitle} (still unpublished — ready in Results & Publishing).`);
      } catch (err) {
        alert(err.message);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* TOP HEADER & SECTION SUB-NAVBAR (Section 14)                             */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-[#E6A916]/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-100 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#A91F35] text-white flex items-center justify-center shadow-md">
              <Shield className="w-6 h-6 text-[#E6A916]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#A91F35] font-serif tracking-tight">
                  Judge Management Control Centre
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6A916]/20 text-[#A91F35] border border-[#E6A916]/40 uppercase tracking-wider">
                  {portalRole === 'convener' ? 'Convener Authorized' : 'Admin Authorized'}
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium mt-0.5">
                Centralized adjudication governance, live mark-sheet cross tabulation & result verification (VERIFY ≠ APPROVE ≠ COMPLETE ≠ PUBLISH).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <a
              href="#judge"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#F7F3E9] text-[#A91F35] hover:bg-[#E6A916]/20 transition-all border border-[#A91F35]/20 shadow-sm"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#E6A916]" />
              <span>Open Judge Portal</span>
            </a>

            <button
              onClick={openAddJudgeModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] transition-all shadow-md active:scale-95"
            >
              <Plus className="w-4 h-4 text-[#E6A916]" />
              <span>Add New Judge</span>
            </button>

            <button
              type="button"
              onClick={() => setIsJudgeBadgeQrOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#F7F3E9] text-[#A91F35] hover:bg-[#E6A916]/25 border border-[#A91F35]/25 transition-all cursor-pointer"
              title="View & download approved DALENZIA 2K26 Judge Badge with common Judge Portal Login QR"
            >
              <QrCode className="w-3.5 h-3.5 text-[#A91F35]" />
              <span>Judge Badge (QR)</span>
            </button>

            {portalRole !== 'convener' && (
              <button
                type="button"
                onClick={() => setIsDemoCleanupOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-300 transition-all cursor-pointer"
                title="Audit & clean demo test results without deleting competition programmes"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#A91F35]" />
                <span>Clean Test Results</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Navigation Bar matching Section 14 */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-4 scrollbar-none text-xs">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: Shield },
            { id: 'judges', label: 'Judge List', count: storeData.judges.length, icon: Users },
            { id: 'assignments', label: 'Programme Assignments', count: scheduledAssignments.length, icon: Calendar },
            { id: 'monitoring', label: 'Evaluation Monitoring', icon: Clock },
            { id: 'marks', label: 'Submitted Marks', count: storeData.submittedEvaluations.length, icon: FileText },
            { id: 'verification', label: 'Result Verification', icon: CheckCircle },
            { id: 'posters', label: 'Result Posters', count: festivalStore.getPublishedResultPosters().length, icon: Award },
            { id: 'reports', label: 'Judge Reports', icon: Printer }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-[#A91F35] text-white shadow-sm'
                    : 'text-stone-600 hover:bg-[#F7F3E9] hover:text-[#A91F35]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#E6A916]' : 'text-stone-400'}`} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isActive ? 'bg-[#E6A916] text-[#A91F35]' : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Toast Notification Alert */}
      <AnimatePresence>
        {notificationToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-5 right-5 z-50 bg-[#A91F35] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-[#E6A916]/40 text-xs font-bold"
          >
            <Sparkles className="w-4 h-4 text-[#E6A916] animate-spin" />
            <span>{notificationToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* SUB-VIEW 1: JUDGE MANAGEMENT DASHBOARD (Section 2)                        */}
      {/* ========================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Summary KPI Cards (Live Firebase Metrics) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
            {[
              { label: 'Total Judges', value: stats.totalJudges, color: '#A91F35', icon: Users, sub: `${stats.activeJudges} Active`, tab: 'judges' },
              { label: 'Assigned Judges', value: stats.assignedJudges, color: '#047857', icon: CheckCircle, sub: `${stats.assignedProgrammes} Competitions Assigned`, tab: 'assignments' },
              { label: 'Pending Judge Assignments', value: stats.pendingJudgeAssignments, color: '#b45309', icon: Calendar, sub: 'Awaiting Panel Assignment', tab: 'assignments' },
              { label: 'Marks Submission Status', value: `${stats.submittedSheets}/${stats.expectedSheets}`, color: '#7c3aed', icon: FileText, sub: `${stats.marksSubmissionRate}% Sheets Submitted`, tab: 'monitoring' },
              { label: 'Awaiting Results', value: stats.competitionsAwaitingResults, color: '#e11d48', icon: Clock, sub: 'Not Yet Published', tab: 'verification' },
              { label: 'Ready for Approval', value: stats.resultsReadyForApproval, color: '#2563eb', icon: CheckCheck, sub: 'Auto-Calculated & Validated', tab: 'verification' },
              { label: 'Published Results', value: stats.publishedResults, color: '#E6A916', icon: Award, sub: 'Live on Leaderboard', tab: 'posters' },
              { label: 'Requiring Correction', value: stats.resultsRequiringCorrection, color: '#be123c', icon: AlertTriangle, sub: `${stats.cancelledSessions || 0} Cancelled Sessions`, tab: 'verification' }
            ].map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setActiveTab(kpi.tab)}
                  className="text-left bg-white rounded-2xl p-4 shadow-sm border border-stone-200/80 hover:shadow-md hover:border-[#E6A916] transition-all relative overflow-hidden"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">{kpi.label}</span>
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: kpi.color }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-stone-900 tracking-tight font-serif">{kpi.value}</div>
                  <div className="text-[10px] text-stone-400 font-medium mt-1">{kpi.sub}</div>
                </button>
              );
            })}
          </div>

          {/* Quick Action Banner & Adjudication Status */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Live Activity & Performance Summary */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200">
              <div className="flex items-center justify-between mb-4 border-b border-stone-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#A91F35] font-serif">Judge Performance & Evaluation Overview</h3>
                  <p className="text-xs text-stone-500">Live progress across official academic adjudication panels</p>
                </div>
                <button
                  onClick={() => setActiveTab('monitoring')}
                  className="text-xs font-bold text-[#A91F35] hover:text-[#E6A916] flex items-center gap-1"
                >
                  <span>Detailed Tracker</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3.5 max-h-[540px] overflow-y-auto pr-1">
                {allAssignments.map((prog) => {
                  const progJudgeIds = getSafeAssignedJudgeIds(prog);
                  const compId = prog.competitionId || prog.id;
                  const evalsCount = allEvaluations.filter(e =>
                    e && e.competitionId === compId && e.sessionCancelled !== true && String(e.status || '').toLowerCase() !== 'cancelled'
                  ).length;
                  const totalAssigned = progJudgeIds.length;
                  const pct = totalAssigned > 0 ? Math.min(100, Math.round((evalsCount / totalAssigned) * 100)) : 0;
                  const wfStatus = festivalStore.getCompetitionWorkflowStatus(prog);
                  return (
                    <div
                      key={prog.id}
                      className="p-3.5 rounded-2xl bg-[#F7F3E9]/60 border border-stone-200 hover:border-[#E6A916] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] font-black text-[#A91F35]">{prog.competitionCode || prog.code}</span>
                          <span className="font-bold text-xs text-stone-900">{prog.competitionTitle || prog.title}</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-[#A91F35] border border-stone-200">
                            {prog.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              wfStatus === 'Published'
                                ? 'bg-emerald-100 text-emerald-800'
                                : wfStatus === 'Ready for Approval'
                                ? 'bg-blue-100 text-blue-800'
                                : wfStatus === 'Correction Required'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {wfStatus}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-500 flex items-center gap-2 flex-wrap">
                          <span>{prog.venue || 'Not Configured'}</span>
                          <span>•</span>
                          <span>{prog.type || (isGroupOrGeneralProgramme(prog) ? 'Group' : 'Individual')}</span>
                          <span>•</span>
                          <span>{totalAssigned} Judges Assigned</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-32">
                          <div className="flex justify-between text-[10px] font-bold text-stone-600 mb-1">
                            <span>Sheets: {evalsCount}/{totalAssigned}</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                            <div
                              className="h-full bg-[#A91F35] transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            if (wfStatus === 'Published') {
                              const poster = allPosters.find(p => p.competitionId === compId);
                              if (poster && poster.isPublished !== false) setPreviewPosterItem(poster);
                              else setActiveTab('verification');
                            } else {
                              setActiveTab('verification');
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            wfStatus === 'Published'
                              ? 'bg-[#E6A916] text-[#A91F35] hover:bg-[#d4970f]'
                              : 'bg-[#A91F35] text-white hover:bg-[#8B1A2C]'
                          }`}
                        >
                          {wfStatus === 'Published' ? 'Poster' : 'Control'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Actions & Recent Submissions */}
            <div className="space-y-4">
              {/* Quick Actions Card */}
              <div className="bg-gradient-to-br from-[#A91F35] to-[#7f1425] rounded-3xl p-5 text-white shadow-md">
                <h4 className="text-sm font-bold font-serif mb-1 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#E6A916]" />
                  <span>Adjudication Hub Actions</span>
                </h4>
                <p className="text-xs text-white/80 mb-4">
                  Direct administrative overrides and allocation triggers.
                </p>

                <div className="space-y-2">
                  <button
                    onClick={() => openAssignModal()}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition-all text-xs font-bold flex items-center justify-between"
                  >
                    <span>Assign Adjudication Panel</span>
                    <Plus className="w-4 h-4 text-[#E6A916]" />
                  </button>

                  <button
                    onClick={() => setActiveTab('marks')}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition-all text-xs font-bold flex items-center justify-between"
                  >
                    <span>Inspect Raw Evaluation Sheets</span>
                    <FileText className="w-4 h-4 text-[#E6A916]" />
                  </button>

                  <button
                    onClick={() => setActiveTab('verification')}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition-all text-xs font-bold flex items-center justify-between"
                  >
                    <span>Verify Calculated Ranks</span>
                    <CheckCheck className="w-4 h-4 text-[#E6A916]" />
                  </button>
                </div>
              </div>

              {/* Recent Audit Actions */}
              <div className="bg-white rounded-3xl p-5 shadow-sm border border-stone-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                  Adjudication Audit Trail
                </h4>
                <div className="space-y-2.5">
                  {storeData.auditLogs.slice(0, 4).map((log) => (
                    <div key={log.id} className="text-[11px] pb-2 border-b border-stone-100 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between text-stone-400 font-medium mb-0.5">
                        <span className="font-bold text-[#A91F35]">{log.action}</span>
                        <span>{log.timestamp.slice(-5)}</span>
                      </div>
                      <p className="text-stone-700 font-medium">{log.details}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 2: JUDGE ACCOUNT MANAGEMENT (Section 3)                          */}
      {/* ========================================================================= */}
      {activeTab === 'judges' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200 space-y-5">
          {/* Controls: Search, Filter, Add */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search judge by name, ID, qualification or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-[#A91F35] bg-[#F7F3E9]/40"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-[#F7F3E9] p-1 rounded-xl text-xs font-bold text-stone-600">
                {['All', 'Active', 'Inactive'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      statusFilter === st ? 'bg-[#A91F35] text-white shadow-xs' : 'hover:text-[#A91F35]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <button
                onClick={openAddJudgeModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] transition-all shadow-sm"
              >
                <Plus className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Add Judge</span>
              </button>
            </div>
          </div>

          {/* Judges Table */}
          <div className="overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F3E9] text-stone-700 font-bold border-b border-stone-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Judge ID & Name</th>
                  <th className="py-3 px-4">Academic Designation & Institution</th>
                  <th className="py-3 px-4">Contact Details</th>
                  <th className="py-3 px-4 text-center">Assigned</th>
                  <th className="py-3 px-4 text-center">Evaluation Status</th>
                  <th className="py-3 px-4 text-center">Account</th>
                  <th className="py-3 px-4 text-right">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredJudges.map((judge) => {
                  const assignedCount = judge.assignedCompIds ? judge.assignedCompIds.length : 0;
                  const submittedCount = judge.submittedCompIds ? judge.submittedCompIds.length : 0;
                  return (
                    <tr key={judge.id} className="hover:bg-[#F7F3E9]/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-xs shadow-xs"
                            style={{ backgroundColor: judge.avatarColor || '#A91F35' }}
                          >
                            {judge.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-stone-900">{judge.name}</div>
                            <div className="text-[10px] font-mono font-bold text-[#A91F35]">{judge.id}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-stone-800">{judge.designation}</div>
                        <div className="text-[11px] text-stone-500">{judge.institution}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[11px] text-stone-800">{judge.phone}</div>
                        <div className="text-[10px] text-stone-500">{judge.email}</div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-[#E6A916]/20 text-[#A91F35] border border-[#E6A916]/40">
                          {assignedCount} Progs
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            judge.evaluationStatus === 'Completed' || judge.evaluationStatus === 'Submitted'
                              ? 'bg-emerald-100 text-emerald-800'
                              : judge.evaluationStatus === 'In Progress'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {judge.evaluationStatus || 'Not Started'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => handleToggleStatus(judge.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                            judge.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                          }`}
                        >
                          {judge.status === 'Active' ? 'Active' : 'Inactive'}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditJudgeModal(judge)}
                            title="Edit Judge Details"
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-[#F7F3E9] hover:text-[#A91F35] transition-all cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => setSelectedJudgeProfile(judge)}
                            title="View Judge Profile"
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-[#F7F3E9] hover:text-[#A91F35] transition-all"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleResetCredentials(judge.id)}
                            title="Reset Credentials & Send Token"
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-[#F7F3E9] hover:text-[#E6A916] transition-all"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              setActiveTab('assignments');
                              const firstUnassignedComp = allAssignments.find(a => !getSafeAssignedJudgeIds(a).includes(judge.id)) || allAssignments[0];
                              openAssignModal({
                                competitionId: firstUnassignedComp ? (firstUnassignedComp.competitionId || firstUnassignedComp.id) : '',
                                judgeIdToInclude: judge.id
                              });
                            }}
                            title="Assign Programme"
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-[#F7F3E9] hover:text-[#A91F35] transition-all"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 3: PROGRAMME ASSIGNMENT SYSTEM (Section 4)                       */}
      {/* ========================================================================= */}
      {activeTab === 'assignments' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200 space-y-5">
          {/* View Mode Switcher: Judge-wise vs Programme-wise */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-[#A91F35] font-serif">Programme &amp; Adjudicator Assignments</h3>
              <p className="text-xs text-stone-500">
                Showing {assignmentScopeMode === 'scheduled' ? `${scheduledAssignments.length} Scheduled Programmes (from Stage Management)` : `All ${allAssignments.length} Master Competitions`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-emerald-50 border border-emerald-200 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setAssignmentScopeMode('scheduled')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    assignmentScopeMode === 'scheduled' ? 'bg-emerald-700 text-white shadow-xs' : 'text-emerald-900 hover:bg-emerald-100'
                  }`}
                >
                  Scheduled Only ({scheduledAssignments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAssignmentScopeMode('all')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    assignmentScopeMode === 'all' ? 'bg-stone-800 text-white shadow-xs' : 'text-stone-700 hover:bg-stone-200/70'
                  }`}
                >
                  All ({allAssignments.length})
                </button>
              </div>

              <div className="flex items-center bg-[#F7F3E9] p-1 rounded-xl text-xs font-bold text-stone-600">
                <button
                  onClick={() => setAssignmentViewMode('programme-wise')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    assignmentViewMode === 'programme-wise' ? 'bg-[#A91F35] text-white shadow-xs' : 'hover:text-[#A91F35]'
                  }`}
                >
                  Programme-wise View
                </button>
                <button
                  onClick={() => setAssignmentViewMode('judge-wise')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    assignmentViewMode === 'judge-wise' ? 'bg-[#A91F35] text-white shadow-xs' : 'hover:text-[#A91F35]'
                  }`}
                >
                  Judge-wise View
                </button>
              </div>

              <button
                onClick={() => openAssignModal()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] transition-all shadow-sm"
              >
                <Plus className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Assign Panel</span>
              </button>
            </div>
          </div>

          {/* 1. Programme-wise Competition Control Panel */}
          {assignmentViewMode === 'programme-wise' && (
            <CompetitionJudgeControlPanel
              assignments={visibleAssignments}
              judges={allJudges}
              evaluations={allEvaluations}
              posters={allPosters}
              actorSession={actorSession}
              onOpenAssignModal={openAssignModal}
              onOpenCorrectMarksModal={openCorrectMarksModal}
              onOpenActionReasonModal={openActionReasonModal}
              onOpenPreviewPoster={setPreviewPosterItem}
              onDataChanged={refreshState}
              showToast={showToast}
              emptyMessage={
                assignmentScopeMode === 'scheduled' && scheduledAssignments.length === 0
                  ? 'No programmes have been scheduled in Stage Management yet. Schedule Off Stage / On Stage items in Stage Management or switch to "All" above.'
                  : ''
              }
            />
          )}

          {/* 2. Judge-wise Assignment View */}
          {assignmentViewMode === 'judge-wise' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allJudges.map((judge) => {
                const assignedProgs = allAssignments.filter(a =>
                  getSafeAssignedJudgeIds(a).includes(judge.id)
                );
                return (
                  <div
                    key={judge.id}
                    className="p-4 rounded-2xl bg-[#F7F3E9]/50 border border-stone-200 hover:border-[#A91F35]/40 transition-all space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl text-white font-bold text-xs flex items-center justify-center shadow-xs"
                          style={{ backgroundColor: judge.avatarColor || '#A91F35' }}
                        >
                          {judge.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="font-bold text-xs text-stone-900">{judge.name}</h4>
                          <p className="text-[10px] text-stone-500">{judge.designation}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#A91F35] text-white">
                        {assignedProgs.length} Programmes
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {assignedProgs.length === 0 ? (
                        <div className="text-xs text-stone-400 italic py-2">No programmes currently assigned.</div>
                      ) : (
                        assignedProgs.map((prog) => {
                          const hasSubmitted = storeData.submittedEvaluations.some(
                            e => e.competitionId === prog.competitionId && e.judgeId === judge.id
                          );
                          const progStatusNorm = String(prog.resultStatus || prog.status || '').trim().toLowerCase();
                          const hasPublishedPoster = allPosters.some((p) => {
                            if (!p) return false;
                            const st = String(p.status || '').trim().toLowerCase();
                            if (p.isPublished === false || st === 'unpublished' || st === 'reverted') return false;
                            const isPub = p.isPublished === true || st === 'published' || st === 'officially published';
                            if (!isPub) return false;
                            return (
                              (prog.competitionId && (p.competitionId === prog.competitionId || p.id === prog.competitionId)) ||
                              (prog.id && (p.competitionId === prog.id || p.id === prog.id)) ||
                              (prog.competitionCode && p.competitionCode && String(p.competitionCode).toUpperCase() === String(prog.competitionCode).toUpperCase())
                            );
                          });
                          const isPublished = progStatusNorm === 'published' || progStatusNorm === 'officially published' || hasPublishedPoster;
                          const badgeLabel = isPublished ? 'Published' : (hasSubmitted ? 'Submitted' : 'Pending');
                          const badgeCls = isPublished
                            ? (hasSubmitted ? 'bg-emerald-100 text-emerald-800' : 'bg-teal-100 text-teal-800')
                            : (hasSubmitted ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800');
                          return (
                            <div
                              key={prog.id}
                              className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs flex items-center justify-between"
                            >
                              <div className="truncate pr-2">
                                <div className="font-bold text-stone-800 truncate">{prog.competitionTitle}</div>
                                <div className="text-[10px] text-stone-500">{prog.date} • {prog.venue}</div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${badgeCls}`}
                              >
                                {badgeLabel}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 4: EVALUATION MONITORING (Section 5)                              */}
      {/* ========================================================================= */}
      {activeTab === 'monitoring' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#A91F35] font-serif">Live Adjudication Status & Completion Tracker</h3>
            <p className="text-xs text-stone-500">Real-time inspection of score entry progress across all festival stages</p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F3E9] text-stone-700 font-bold border-b border-stone-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Programme / Competition</th>
                  <th className="py-3 px-4">Panel Assigned</th>
                  <th className="py-3 px-4 text-center">Participants</th>
                  <th className="py-3 px-4 text-center">Sheets Submitted</th>
                  <th className="py-3 px-4">Completion Bar</th>
                  <th className="py-3 px-4 text-center">Current Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {allAssignments.map((prog) => {
                  const progJudgeIds = getSafeAssignedJudgeIds(prog);
                  const evalsCount = allEvaluations.filter(e => e.competitionId === prog.competitionId).length;
                  const totalAssigned = progJudgeIds.length;
                  const pct = totalAssigned > 0 ? Math.round((evalsCount / totalAssigned) * 100) : 0;
                  const missingJudges = allJudges.filter(
                    j => j && progJudgeIds.includes(j.id) &&
                    !allEvaluations.some(e => e.competitionId === prog.competitionId && e.judgeId === j.id)
                  );

                  return (
                    <tr key={prog.id || prog.competitionId} className="hover:bg-[#F7F3E9]/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900">{prog.competitionTitle || prog.title}</div>
                        <div className="text-[10px] text-stone-500">{prog.venue || 'Not Configured'} • {prog.date || 'Not Scheduled'}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex -space-x-1.5 overflow-hidden">
                          {progJudgeIds.map((jId) => {
                            const j = allJudges.find(item => item && item.id === jId);
                            if (!j) return null;
                            return (
                              <div
                                key={jId}
                                title={j.name}
                                className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-[8px] font-bold text-white shadow-xs"
                                style={{ backgroundColor: j.avatarColor || '#A91F35' }}
                              >
                                {(j.name || 'J').slice(0, 1)}
                              </div>
                            );
                          })}
                        </div>
                        {missingJudges.length > 0 && (
                          <div className="text-[10px] text-rose-600 font-medium mt-1">
                            Pending: {missingJudges.map(m => m.name.split(' ')[0]).join(', ')}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold text-stone-800">
                        {prog.totalParticipants}
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold text-[#A91F35]">
                        {evalsCount} / {totalAssigned}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="w-36">
                          <div className="flex justify-between text-[10px] font-bold text-stone-600 mb-1">
                            <span>{pct}% Completed</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                            <div
                              className="h-full bg-[#A91F35] transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            prog.isPublished
                              ? 'bg-emerald-100 text-emerald-800'
                              : prog.status === 'Under Verification'
                              ? 'bg-amber-100 text-amber-800'
                              : prog.status === 'Submitted'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {prog.isPublished ? 'Published' : prog.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            if (prog.isPublished) {
                              const poster = storeData.resultPosters.find(p => p.competitionId === prog.competitionId);
                              if (poster) setPreviewPosterItem(poster);
                              else setActiveTab('posters');
                            } else {
                              setActiveTab('verification');
                            }
                          }}
                          className="px-3 py-1 rounded-xl text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] transition-all"
                        >
                          {prog.isPublished ? 'Poster' : 'Review'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 5: SUBMITTED MARKS MANAGEMENT (Section 6)                        */}
      {/* ========================================================================= */}
      {activeTab === 'marks' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-[#A91F35] font-serif">Submitted Evaluation Sheets & Scores</h3>
              <p className="text-xs text-stone-500">Cross-tabulated individual judge marks, remarks and discrepancy review</p>
            </div>
            <div className="text-xs font-bold text-[#A91F35] bg-[#F7F3E9] px-3.5 py-1.5 rounded-xl border border-[#A91F35]/20">
              Total Sheets Logged: {storeData.submittedEvaluations.length}
            </div>
          </div>

          <div className="space-y-4">
            {storeData.submittedEvaluations.map((ev) => {
              const comp = storeData.programmeAssignments.find(a => a.competitionId === ev.competitionId);
              return (
                <div
                  key={ev.id}
                  className="p-5 rounded-2xl bg-[#F7F3E9]/50 border border-stone-200 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200/60 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[#A91F35] text-white text-xs font-bold flex items-center justify-center">
                        <FileText className="w-4 h-4 text-[#E6A916]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-stone-900">{ev.judgeName}</span>
                          <span className="text-[10px] font-mono text-stone-500">({ev.judgeId})</span>
                        </div>
                        <div className="text-[11px] text-[#A91F35] font-bold">
                          {comp ? comp.competitionTitle : ev.competitionId}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] text-stone-400 font-medium">
                        Submitted: {ev.submittedAt ? new Date(ev.submittedAt).toLocaleString() : 'Recent'}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                          ev.status === 'APPROVED' || ev.status === 'Verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ['reopened', 'returned', 'correction requested', 'correction required', 'cancelled'].includes(String(ev.status || '').toLowerCase())
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ev.status}
                      </span>
                      {comp && ev.sessionCancelled !== true && String(ev.status || '').toLowerCase() !== 'cancelled' && (
                        <>
                          <button
                            onClick={() => openCorrectMarksModal(comp, ev)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C]"
                          >
                            Correct Marks
                          </button>
                          <button
                            onClick={() => openActionReasonModal({ type: 'reopen', comp, evalItem: ev })}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-stone-700 hover:bg-stone-100 border border-stone-200"
                          >
                            Reopen Sheet
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Candidate Scores Breakdown */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs bg-white rounded-xl border border-stone-200">
                      <thead className="bg-stone-50 text-stone-600 text-[10px] font-bold uppercase border-b border-stone-200">
                        <tr>
                          <th className="py-2 px-3">Chest No</th>
                          <th className="py-2 px-3">Student Name</th>
                          <th className="py-2 px-3">Team</th>
                          <th className="py-2 px-3 text-center">Criteria Breakdown</th>
                          <th className="py-2 px-3 text-center">Total Score</th>
                          <th className="py-2 px-3">Judge Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-stone-800">
                        {ev.scores.map((sc, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 px-3 font-mono font-bold text-[#A91F35]">{sc.chestNo}</td>
                            <td className="py-2.5 px-3 font-bold">{sc.name}</td>
                            <td className="py-2.5 px-3 text-[11px] text-stone-600">{sc.teamName}</td>
                            <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                              {sc.criteriaMarks ? (
                                <span className="text-stone-600">
                                  {Object.entries(sc.criteriaMarks).map(([k, v]) => `${k.toUpperCase()}:${v}`).join(' | ')}
                                </span>
                              ) : (
                                '-'
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-black text-xs text-[#A91F35]">
                              {sc.total} / 100
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-stone-600 italic">
                              "{sc.remarks || 'No remarks entered'}"
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 6: RESULT VERIFICATION, CORRECTION, REVERT & PUBLISHING          */}
      {/* ========================================================================= */}
      {activeTab === 'verification' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200 space-y-6">
          <div className="border-b border-stone-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#A91F35] font-serif">
                Result Verification & Mark-Sheet Audit Control (Private)
              </h3>
              <p className="text-xs text-stone-500">
                Inspect judge-wise marks, verify calculated rankings, or correct marks with reason. Verification NEVER publishes results — Official Publication happens manually in Results & Publishing.
              </p>
            </div>
          </div>

          <CompetitionJudgeControlPanel
            assignments={allAssignments}
            judges={allJudges}
            evaluations={allEvaluations}
            posters={allPosters}
            actorSession={actorSession}
            onOpenAssignModal={openAssignModal}
            onOpenCorrectMarksModal={openCorrectMarksModal}
            onOpenActionReasonModal={openActionReasonModal}
            onOpenPreviewPoster={setPreviewPosterItem}
            onDataChanged={refreshState}
            showToast={showToast}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 7: RESULT POSTERS MANAGEMENT (Section 9)                         */}
      {/* ========================================================================= */}
      {activeTab === 'posters' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-[#A91F35] font-serif">Official Competition Result Posters</h3>
              <p className="text-xs text-stone-500">
                Live published celebration posters & reverted / archived historical versions
              </p>
            </div>
            <div className="flex items-center gap-2 bg-[#F7F3E9] p-1 rounded-xl text-xs font-bold text-stone-600">
              <button
                type="button"
                onClick={() => setPosterViewMode('active')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  posterViewMode === 'active' ? 'bg-[#A91F35] text-white shadow-xs' : 'hover:text-[#A91F35]'
                }`}
              >
                Active Published ({festivalStore.getPublishedResultPosters().length})
              </button>
              <button
                type="button"
                onClick={() => setPosterViewMode('history')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  posterViewMode === 'history' ? 'bg-[#A91F35] text-white shadow-xs' : 'hover:text-[#A91F35]'
                }`}
              >
                All / Reverted ({allPosters.length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(posterViewMode === 'active' ? festivalStore.getPublishedResultPosters() : allPosters).map((poster) => (
              <div
                key={poster.id}
                className={`rounded-3xl p-5 text-white shadow-lg border flex flex-col justify-between relative overflow-hidden ${
                  poster.isPublished === false
                    ? 'bg-gradient-to-b from-stone-700 to-stone-900 border-rose-400/60'
                    : 'bg-gradient-to-b from-[#A91F35] to-[#731221] border-[#E6A916]/40'
                }`}
              >
                {/* Header Branding */}
                <div className="text-center border-b border-white/10 pb-4 mb-4">
                  <div className="text-[10px] tracking-widest uppercase font-bold text-[#E6A916]">
                    DALENZIA FEST 2K26 • {poster.isPublished === false ? (poster.status || 'REVERTED') : `PUBLISHED v${poster.version || 1}`}
                  </div>
                  <h4 className="text-base font-black font-serif tracking-tight mt-1">
                    {poster.competitionTitle}
                  </h4>
                  <div className="text-[10px] text-white/70 mt-0.5">{poster.category} • {poster.date}</div>
                </div>

                {/* 1st, 2nd, 3rd Prize Showcase */}
                <div className="space-y-2.5 my-2">
                  {/* 1st Prize */}
                  {poster.firstPrize && (
                    <div className="p-3 rounded-2xl bg-white/10 border border-[#E6A916]/50 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-[#E6A916] text-[#A91F35] flex items-center justify-center font-black text-xs shadow-xs">
                          1
                        </span>
                        <div>
                          <div className="font-black text-xs text-white">{poster.firstPrize.name}</div>
                          <div className="text-[10px] text-white/80">{poster.firstPrize.teamName} ({poster.firstPrize.chestNo})</div>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-black text-[#E6A916]">
                        {poster.firstPrize.score}
                      </span>
                    </div>
                  )}

                  {/* 2nd Prize */}
                  {poster.secondPrize && (
                    <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-stone-300 text-stone-900 flex items-center justify-center font-bold text-[10px]">
                          2
                        </span>
                        <div>
                          <div className="font-bold text-white text-[11px]">{poster.secondPrize.name}</div>
                          <div className="text-[9px] text-white/70">{poster.secondPrize.teamName}</div>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#E6A916]/90">
                        {poster.secondPrize.score}
                      </span>
                    </div>
                  )}

                  {/* 3rd Prize */}
                  {poster.thirdPrize && (
                    <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-amber-700 text-white flex items-center justify-center font-bold text-[10px]">
                          3
                        </span>
                        <div>
                          <div className="font-bold text-white text-[11px]">{poster.thirdPrize.name}</div>
                          <div className="text-[9px] text-white/70">{poster.thirdPrize.teamName}</div>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#E6A916]/90">
                        {poster.thirdPrize.score}
                      </span>
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="pt-4 border-t border-white/10 flex items-center justify-between mt-3">
                  <span className="text-[10px] text-white/60">Verified by Secretariat</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setPreviewPosterItem(poster)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#A91F35] hover:bg-stone-100 flex items-center gap-1 shadow-xs"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview</span>
                    </button>
                    <button
                      onClick={() => {
                        window.print();
                      }}
                      className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-all"
                      title="Download / Print"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 8: JUDGE REPORTS & ANALYTICS (Section 11)                         */}
      {/* ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-stone-200 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-[#A91F35] font-serif">Official Adjudication Reports & Analytics</h3>
              <p className="text-xs text-stone-500">Exportable evaluation audits, judge attendance and scoring summaries</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#F7F3E9] text-[#A91F35] hover:bg-[#E6A916]/20 border border-[#A91F35]/20 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Print Report</span>
              </button>
              <button
                onClick={() => {
                  alert('Exported Adjudication Report to CSV format.');
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Report Table */}
          <div className="overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F3E9] text-stone-700 font-bold border-b border-stone-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Judge ID</th>
                  <th className="py-3 px-4">Judge Name</th>
                  <th className="py-3 px-4">Institution</th>
                  <th className="py-3 px-4 text-center">Assigned Events</th>
                  <th className="py-3 px-4 text-center">Submitted Sheets</th>
                  <th className="py-3 px-4 text-center">Completion Rate</th>
                  <th className="py-3 px-4 text-center">Account Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {storeData.judges.map((j) => {
                  const assignedCount = j.assignedCompIds ? j.assignedCompIds.length : 0;
                  const submittedCount = j.submittedCompIds ? j.submittedCompIds.length : 0;
                  const rate = assignedCount > 0 ? Math.round((submittedCount / assignedCount) * 100) : 100;
                  return (
                    <tr key={j.id} className="hover:bg-[#F7F3E9]/40">
                      <td className="py-3 px-4 font-mono font-bold text-[#A91F35]">{j.id}</td>
                      <td className="py-3 px-4 font-bold text-stone-900">{j.name}</td>
                      <td className="py-3 px-4 text-stone-600">{j.institution}</td>
                      <td className="py-3 px-4 text-center font-bold">{assignedCount}</td>
                      <td className="py-3 px-4 text-center font-bold text-[#A91F35]">{submittedCount}</td>
                      <td className="py-3 px-4 text-center font-bold">
                        <span className={`px-2 py-0.5 rounded text-[10px] ${rate === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {rate}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-[10px] font-bold text-stone-700">{j.status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD NEW JUDGE MODAL (Section 3)                                  */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isAddJudgeModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#A91F35] text-white flex items-center justify-center">
                    {editingJudgeId ? <Edit2 className="w-4 h-4 text-[#E6A916]" /> : <Plus className="w-5 h-5 text-[#E6A916]" />}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 font-serif">
                      {editingJudgeId ? `Edit Judge Profile (${editingJudgeId})` : 'Add New Judge & Create Account'}
                    </h3>
                    <p className="text-xs text-stone-500">
                      {editingJudgeId ? 'Update judge details and sync across all devices' : 'Auto-generated ID & secure credential provisioning'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsAddJudgeModalOpen(false);
                    setEditingJudgeId(null);
                  }}
                  className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddJudgeSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Full Name with Scholastic Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Sayyid Munawwar Ali"
                    value={newJudgeForm.name}
                    onChange={(e) => setNewJudgeForm({ ...newJudgeForm, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Designation *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Professor of Classical Arabic"
                      value={newJudgeForm.designation}
                      onChange={(e) => setNewJudgeForm({ ...newJudgeForm, designation: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Institution / Council</label>
                    <input
                      type="text"
                      placeholder="e.g. Calicut University"
                      value={newJudgeForm.institution}
                      onChange={(e) => setNewJudgeForm({ ...newJudgeForm, institution: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Mobile Phone Number *</label>
                    <input
                      type="text"
                      required
                      placeholder="+91 94470 12345"
                      value={newJudgeForm.phone}
                      onChange={(e) => setNewJudgeForm({ ...newJudgeForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Official Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="judge@dalenziafest.in"
                      value={newJudgeForm.email}
                      onChange={(e) => setNewJudgeForm({ ...newJudgeForm, email: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Academic Qualifications / Sanad</label>
                  <input
                    type="text"
                    placeholder="e.g. Ph.D, Sanad in Tajweed, Al-Azhar Specialization"
                    value={newJudgeForm.qualification}
                    onChange={(e) => setNewJudgeForm({ ...newJudgeForm, qualification: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                  />
                </div>

                {editingJudgeId ? (
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Update Password (Optional)</label>
                    <input
                      type="text"
                      placeholder="Leave blank to keep existing password"
                      value={newJudgeForm.password || ''}
                      onChange={(e) => setNewJudgeForm({ ...newJudgeForm, password: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                    />
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-[#F7F3E9] border border-[#E6A916]/40 text-stone-700">
                    <div className="text-[11px] font-bold text-[#A91F35] mb-0.5">Secure Login Provisioning</div>
                    <div className="text-[11px] text-stone-600">
                      A secure password invitation will be dispatched to <strong>{newJudgeForm.email || 'the provided email'}</strong> upon submission.
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddJudgeModalOpen(false);
                      setEditingJudgeId(null);
                    }}
                    className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] shadow-md cursor-pointer"
                  >
                    {editingJudgeId ? 'Save Judge Changes' : 'Create Judge Account'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 2: ASSIGN PROGRAMME / PANEL MODAL (Section 4)                       */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isAssignModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#A91F35] text-white flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-[#E6A916]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 font-serif">Assign Programme to Judges</h3>
                    <p className="text-xs text-stone-500">Multi-judge panel allocation & rubric configuration</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsAssignModalOpen(false)}
                  className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAssignSubmit} className="space-y-3.5 text-xs">
                {assignError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{assignError}</span>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <label className="font-bold text-stone-700">Select Competition / Programme</label>
                    <div className="flex items-center gap-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setAssignModalScope('scheduled')}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                          assignModalScope === 'scheduled'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        Scheduled Only ({scheduledAssignments.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssignModalScope('all')}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                          assignModalScope === 'all'
                            ? 'bg-stone-800 text-white'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        All ({allAssignments.length})
                      </button>
                      {[
                        { id: 'all', label: 'All Types' },
                        { id: 'students', label: 'Students' },
                        { id: 'general', label: 'General' },
                        { id: 'on_stage', label: 'On Stage' },
                        { id: 'off_stage', label: 'Off Stage' }
                      ].map(f => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setAssignCompFilter(f.id);
                            const basePool = assignModalScope === 'scheduled' ? scheduledAssignments : allAssignments;
                            const nextPool = basePool.filter((prog) => {
                              if (!prog) return false;
                              const normCat = normalizeCategoryName(prog.category, { migrateLegacy: true });
                              const normCls = normalizeClassification(prog.classification || prog.format, normCat);
                              if (f.id === 'general') return normCat === 'General';
                              if (f.id === 'students') return normCat !== 'General';
                              if (f.id === 'on_stage') return normCls === 'Stage';
                              if (f.id === 'off_stage') return normCls === 'Off Stage';
                              return true;
                            });
                            if (nextPool.length > 0 && !nextPool.some(p => (p.competitionId || p.id) === assignForm.competitionId)) {
                              handleAssignCompetitionChange(nextPool[0].competitionId || nextPool[0].id);
                            }
                          }}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                            assignCompFilter === f.id
                              ? 'bg-[#A91F35] text-white'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <select
                    value={assignForm.competitionId}
                    onChange={(e) => handleAssignCompetitionChange(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35] bg-white"
                  >
                    {modalSelectableCompetitions.length === 0 ? (
                      <option value="">No matching competitions found</option>
                    ) : (
                      modalSelectableCompetitions.map((prog) => {
                        const cid = prog.competitionId || prog.id;
                        const normCat = normalizeCategoryName(prog.category, { migrateLegacy: true });
                        const normCls = normalizeClassification(prog.classification || prog.format, normCat);
                        return (
                          <option key={cid} value={cid}>
                            {prog.competitionCode || prog.code || cid} — {prog.competitionTitle || prog.title} ({normCat} • {normCls === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE'})
                          </option>
                        );
                      })
                    )}
                  </select>
                  {selectedModalCompetition && (
                    <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-[#F7F3E9] text-[#A91F35] font-bold border border-[#E6A916]/40">
                        {normalizeCategoryName(selectedModalCompetition.category, { migrateLegacy: true })}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 font-bold">
                        {normalizeClassification(selectedModalCompetition.classification || selectedModalCompetition.format, selectedModalCompetition.category) === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE'}
                      </span>
                      <span className="text-stone-500 font-medium">
                        Already Assigned: <strong>{getSafeAssignedJudgeIds(selectedModalCompetition).length}</strong> judge(s)
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Select Adjudication Panel (Check multiple judges)
                  </label>
                  <div className="max-h-44 overflow-y-auto border border-stone-200 rounded-xl p-2 space-y-1.5 bg-[#F7F3E9]/30">
                    {allJudges
                      .filter(j => j && ((j.status || 'Active') === 'Active' || getSafeAssignedJudgeIds(selectedModalCompetition).includes(j.id)))
                      .map((judge) => {
                        const safeFormJudgeIds = Array.isArray(assignForm?.judgeIds) ? assignForm.judgeIds : [];
                        const isSelected = safeFormJudgeIds.includes(judge.id);
                        const wasAlreadyAssigned = getSafeAssignedJudgeIds(selectedModalCompetition).includes(judge.id);
                        const availRes = selectedModalCompetition
                          ? festivalStore.getJudgeAssignmentConflicts(
                              selectedModalCompetition.competitionId || selectedModalCompetition.id,
                              [judge.id]
                            )
                          : { available: true, conflicts: [] };
                        const firstConflict = availRes.conflicts[0] || null;
                        return (
                          <label
                            key={judge.id}
                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                              isSelected ? 'bg-[#A91F35] text-white' : 'hover:bg-white text-stone-800'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  setAssignError('');
                                  if (e.target.checked) {
                                    setAssignForm({
                                      ...assignForm,
                                      judgeIds: Array.from(new Set([...safeFormJudgeIds, judge.id]))
                                    });
                                  } else {
                                    setAssignForm({
                                      ...assignForm,
                                      judgeIds: safeFormJudgeIds.filter(id => id !== judge.id)
                                    });
                                  }
                                }}
                                className="accent-[#E6A916]"
                              />
                              <span className="font-bold text-xs truncate">{judge.name || 'Adjudicator'}</span>
                              {wasAlreadyAssigned && (
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                                  isSelected ? 'bg-[#E6A916] text-[#A91F35]' : 'bg-emerald-100 text-emerald-800'
                                }`}>
                                  Assigned
                                </span>
                              )}
                              {firstConflict ? (
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                                    isSelected ? 'bg-amber-300 text-stone-900' : 'bg-amber-100 text-amber-900 border border-amber-200'
                                  }`}
                                  title={`${firstConflict.competitionTitle} (${firstConflict.date} • ${firstConflict.timeWindow})`}
                                >
                                  Overlap: {firstConflict.competitionCode}
                                </span>
                              ) : (
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                                    isSelected ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  Available
                                </span>
                              )}
                            </div>
                            <span className={`text-[10px] shrink-0 ml-2 ${isSelected ? 'text-white/80' : 'text-stone-400'}`}>
                              {judge.id}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                  {selectedModalCompetition && (() => {
                    const selectedOverlap = festivalStore.getJudgeAssignmentConflicts(
                      selectedModalCompetition.competitionId || selectedModalCompetition.id,
                      Array.isArray(assignForm?.judgeIds) ? assignForm.judgeIds : []
                    );
                    if (selectedOverlap.available) return null;
                    return (
                      <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1.5">
                        <div className="font-black">Judge Schedule Overlap Detected:</div>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {selectedOverlap.conflicts.map((c, idx) => (
                            <li key={idx}>
                              <strong>{c.judgeName}</strong> → {c.competitionTitle} ({c.competitionCode}) on {c.date} [{c.timeWindow}]
                            </li>
                          ))}
                        </ul>
                        <label className="flex items-center gap-2 font-bold cursor-pointer pt-0.5">
                          <input
                            type="checkbox"
                            checked={Boolean(assignForm.allowOverlap)}
                            onChange={(e) => setAssignForm({ ...assignForm, allowOverlap: e.target.checked })}
                          />
                          <span>Confirm intentional overlapping judge assignment</span>
                        </label>
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Adjudication Instructions</label>
                  <textarea
                    rows={2}
                    value={assignForm.instructions}
                    onChange={(e) => setAssignForm({ ...assignForm, instructions: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setIsAssignModalOpen(false)}
                    disabled={isAssignSaving}
                    className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAssignSaving}
                    className="px-5 py-2 rounded-xl font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] shadow-md disabled:opacity-60"
                  >
                    {isAssignSaving ? 'Saving...' : 'Confirm Assignment'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 3: VIEW JUDGE PROFILE MODAL (Section 3)                             */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {selectedJudgeProfile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white text-base shadow-sm"
                    style={{ backgroundColor: selectedJudgeProfile.avatarColor || '#A91F35' }}
                  >
                    {selectedJudgeProfile.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 font-serif">{selectedJudgeProfile.name}</h3>
                    <div className="text-xs text-[#A91F35] font-mono font-bold">{selectedJudgeProfile.id}</div>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedJudgeProfile(null)}
                  className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-stone-700">
                <div className="p-3 rounded-xl bg-[#F7F3E9] border border-stone-200 space-y-1.5">
                  <div><strong>Designation:</strong> {selectedJudgeProfile.designation}</div>
                  <div><strong>Institution:</strong> {selectedJudgeProfile.institution}</div>
                  <div><strong>Qualifications:</strong> {selectedJudgeProfile.qualification}</div>
                  <div><strong>Phone:</strong> {selectedJudgeProfile.phone}</div>
                  <div><strong>Email:</strong> {selectedJudgeProfile.email}</div>
                  <div><strong>Account Status:</strong> <span className="font-bold text-emerald-700">{selectedJudgeProfile.status}</span></div>
                </div>

                <div className="text-[11px] text-stone-500">
                  Assigned to <strong>{selectedJudgeProfile.assignedCompIds ? selectedJudgeProfile.assignedCompIds.length : 0}</strong> programmes.
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  onClick={() => setSelectedJudgeProfile(null)}
                  className="px-4 py-2 rounded-xl font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C]"
                >
                  Close Profile
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 4: REQUEST CORRECTION MODAL (Section 6)                             */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {correctionModalItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <h3 className="text-base font-bold text-stone-900 font-serif">Request Score Correction</h3>
                </div>
                <button
                  onClick={() => setCorrectionModalItem(null)}
                  className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="text-xs space-y-2">
                <p className="text-stone-600">
                  Send an official correction request to <strong>{correctionModalItem.judgeName}</strong> ({correctionModalItem.judgeId}) for mark sheet <strong>{correctionModalItem.id}</strong>.
                </p>

                <textarea
                  rows={3}
                  placeholder="Specify the reason or discrepancy noticed (e.g., criteria sum discrepancy or missing chest number evaluation)..."
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-[#A91F35] text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setCorrectionModalItem(null)}
                  className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRequestCorrectionSubmit}
                  className="px-4 py-2 rounded-xl font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] text-xs"
                >
                  Dispatch Request
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 5: POSTER PREVIEW MODAL (Section 9)                                 */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {previewPosterItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="text-base font-bold text-stone-900 font-serif">Official Result Poster Preview</h3>
                <button
                  onClick={() => setPreviewPosterItem(null)}
                  className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Render Poster */}
              <div className="bg-gradient-to-b from-[#A91F35] via-[#8B1A2C] to-[#5a0c1a] rounded-3xl p-6 text-white text-center shadow-xl border-4 border-[#E6A916]">
                <div className="text-[10px] uppercase font-bold tracking-widest text-[#E6A916] mb-1">
                  DALENZIA FEST 2K26 • OFFICIAL AWARD POSTER
                </div>
                <div className="text-xs text-white/80 mb-4 font-serif">NUEVA ERA — SECOND EDITION</div>

                <div className="bg-white/10 p-3 rounded-2xl mb-5">
                  <h2 className="text-lg font-black font-serif text-white tracking-tight">
                    {previewPosterItem.competitionTitle}
                  </h2>
                  <div className="text-xs text-[#E6A916] font-bold mt-0.5">
                    {previewPosterItem.category} • {previewPosterItem.venue}
                  </div>
                </div>

                <div className="space-y-3 text-left">
                  {previewPosterItem.firstPrize && (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#E6A916]/20 to-transparent border border-[#E6A916] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-full bg-[#E6A916] text-[#A91F35] font-black text-sm flex items-center justify-center">
                          1st
                        </span>
                        <div>
                          <div className="font-black text-sm text-white">{previewPosterItem.firstPrize.name}</div>
                          <div className="text-xs text-[#E6A916] font-bold">{previewPosterItem.firstPrize.teamName} ({previewPosterItem.firstPrize.chestNo})</div>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-black text-[#E6A916]">
                        {previewPosterItem.firstPrize.score}
                      </span>
                    </div>
                  )}

                  {previewPosterItem.secondPrize && (
                    <div className="p-3 rounded-2xl bg-white/5 border border-white/20 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-stone-300 text-stone-900 font-bold text-xs flex items-center justify-center">
                          2nd
                        </span>
                        <div>
                          <div className="font-bold text-xs text-white">{previewPosterItem.secondPrize.name}</div>
                          <div className="text-[11px] text-white/70">{previewPosterItem.secondPrize.teamName} ({previewPosterItem.secondPrize.chestNo})</div>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-[#E6A916]">
                        {previewPosterItem.secondPrize.score}
                      </span>
                    </div>
                  )}

                  {previewPosterItem.thirdPrize && (
                    <div className="p-3 rounded-2xl bg-white/5 border border-white/20 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-amber-700 text-white font-bold text-xs flex items-center justify-center">
                          3rd
                        </span>
                        <div>
                          <div className="font-bold text-xs text-white">{previewPosterItem.thirdPrize.name}</div>
                          <div className="text-[11px] text-white/70">{previewPosterItem.thirdPrize.teamName} ({previewPosterItem.thirdPrize.chestNo})</div>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-[#E6A916]">
                        {previewPosterItem.thirdPrize.score}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-white/10 text-[10px] text-white/70 flex justify-between items-center">
                  <span>Dalailussunna Dars, Ayiroor</span>
                  <span className="text-[#E6A916] font-bold">Published: {previewPosterItem.publishedAt}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] text-xs flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#E6A916]" />
                  <span>Download / Print Poster</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* ========================================================================= */}
      {/* MODAL 6: ADMIN / CONVENER MARK CORRECTION MODAL                           */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {correctMarksTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#A91F35] font-serif">
                    Correct Judge Marks — {correctMarksTarget.comp.competitionTitle || correctMarksTarget.comp.title}
                  </h3>
                  <p className="text-xs text-stone-500">
                    Judge: <strong>{correctMarksTarget.evalItem.judgeName} ({correctMarksTarget.evalItem.judgeId})</strong> • Max: {correctMarksTarget.maxMarks} Marks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCorrectMarksTarget(null)}
                  className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {correctMarksError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {correctMarksError}
                </div>
              )}

              <form onSubmit={handleSaveMarkCorrectionSubmit} className="space-y-4 text-xs">
                <div className="overflow-x-auto rounded-xl border border-stone-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF7F0] text-stone-600 text-[10px] font-bold uppercase border-b border-stone-200">
                      <tr>
                        <th className="py-2.5 px-3">Chest / Entry</th>
                        <th className="py-2.5 px-3">Participant / Team</th>
                        <th className="py-2.5 px-3 text-center">Corrected Score (0–{correctMarksTarget.maxMarks})</th>
                        <th className="py-2.5 px-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {correctMarksTarget.rows.map((row, idx) => (
                        <tr key={row.studentId || `${row.teamId}-${row.entryIndex || idx}`}>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#A91F35]">
                            {row.chestNo || `${row.teamId}-E${row.entryIndex || 1}`}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-stone-900">
                            {row.entryLabel || row.name}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="number"
                              min="0"
                              max={correctMarksTarget.maxMarks}
                              step="0.5"
                              required
                              value={row.total}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCorrectMarksTarget(prev => ({
                                  ...prev,
                                  rows: prev.rows.map((r, i) => (i === idx ? { ...r, total: val } : r))
                                }));
                              }}
                              className="w-24 px-2.5 py-1.5 rounded-lg border border-stone-300 text-center font-mono font-bold focus:outline-none focus:border-[#A91F35]"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={row.remarks || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCorrectMarksTarget(prev => ({
                                  ...prev,
                                  rows: prev.rows.map((r, i) => (i === idx ? { ...r, remarks: val } : r))
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 focus:outline-none focus:border-[#A91F35]"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Mandatory Correction Reason *
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Document why these marks are being corrected (saved permanently in audit history)..."
                    value={correctMarksTarget.reason}
                    onChange={(e) => setCorrectMarksTarget(prev => ({ ...prev, reason: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 focus:outline-none focus:border-[#A91F35]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setCorrectMarksTarget(null)}
                    className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C] shadow-md"
                  >
                    Save Correction & Recalculate
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 7: REVERT / CANCEL / REOPEN CONFIRMATION MODAL                      */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {actionReasonModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="text-base font-bold text-stone-900 font-serif">
                  {actionReasonModal.type === 'revert'
                    ? 'Revert / Unpublish Official Result'
                    : actionReasonModal.type === 'cancel'
                    ? 'Cancel Competition Scoring Session'
                    : 'Reopen Judge Evaluation Sheet'}
                </h3>
                <button
                  type="button"
                  onClick={() => setActionReasonModal(null)}
                  className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {actionReasonError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {actionReasonError}
                </div>
              )}

              <form onSubmit={handleActionReasonSubmit} className="space-y-3.5 text-xs">
                <p className="text-stone-600 leading-relaxed">
                  {actionReasonModal.type === 'revert'
                    ? `Confirm reverting published results for "${actionReasonModal.comp?.competitionTitle}". Public result displays and team leaderboard points for this event will be suspended until republished.`
                    : actionReasonModal.type === 'cancel'
                    ? `Confirm cancelling the active scoring session for "${actionReasonModal.comp?.competitionTitle}". Scores will be excluded from rankings and team points while preserving historical records.`
                    : `Reopen evaluation sheet (${actionReasonModal.evalItem?.judgeName}) for "${actionReasonModal.comp?.competitionTitle}" so marks can be corrected.`}
                </p>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Mandatory Reason *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Enter exact administrative reason for audit history..."
                    value={actionReasonModal.reason}
                    onChange={(e) => setActionReasonModal(prev => ({ ...prev, reason: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 focus:outline-none focus:border-[#A91F35]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setActionReasonModal(null)}
                    className="px-4 py-2 rounded-xl font-bold text-stone-600 hover:bg-stone-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl font-bold bg-[#A91F35] text-white hover:bg-[#8B1A2C]"
                  >
                    {actionReasonModal.type === 'revert'
                      ? 'Confirm Revert Result'
                      : actionReasonModal.type === 'cancel'
                      ? 'Confirm Cancel Session'
                      : 'Reopen Sheet'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <JudgeBadgeQrModal
        isOpen={isJudgeBadgeQrOpen}
        onClose={() => setIsJudgeBadgeQrOpen(false)}
      />

      <DemoResultCleanupModal
        isOpen={isDemoCleanupOpen}
        onClose={() => setIsDemoCleanupOpen(false)}
        actorSession={actorSession}
        onRestored={(res) => {
          setStoreData({ ...festivalStore.loadData() });
          setNotificationToast({
            type: 'success',
            msg: `Cleaned demo test results for ${res.restoredCompetitions.map(c => c.code).join(', ')} without deleting programmes.`
          });
          setTimeout(() => setNotificationToast(null), 4000);
        }}
      />
    </div>
  );
}
