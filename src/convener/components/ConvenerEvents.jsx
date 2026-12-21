import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  X,
  Users,
  UserPlus,
  AlertCircle,
  Lock,
  Loader2,
  Check,
  Download
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import DayScheduleMatrixPdfButton from '../../components/DayScheduleMatrixPdfButton';
import { normalizeOfficialTeamName, resolveCompetitionTaxonomy, resolveEligibleTeamIds, isGroupOrGeneralProgramme, isTalkMasterArabicProgramme } from '../../admin/data/scoringEngine';
import UnifiedCompetitionFormModal from '../../components/UnifiedCompetitionFormModal';
import GeneralTeamProgrammesPanel from '../../components/GeneralTeamProgrammesPanel';
import { generateCompetitionParticipationPdf } from '../../services/dalenziaPdfReportService';

const normalizeCat = (val) => String(val || '').trim().toLowerCase();

export default function ConvenerEvents({ convenerSession = null }) {
  const [competitions, setCompetitions] = useState(() =>
    festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })
  );
  const [students, setStudents] = useState(() => festivalStore.getStudents() || []);
  const [allocations, setAllocations] = useState(() =>
    festivalStore.getStudentProgrammeAllocations() || []
  );
  const [stages, setStages] = useState(() => festivalStore.getProgrammeStages());

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassification, setSelectedClassification] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Enrollment modal state (tracks competition ID so counts/lists update reactively)
  const [activeCompId, setActiveCompId] = useState(null);
  const [enrollmentTab, setEnrollmentTab] = useState('enrolled'); // 'enrolled' | 'add'
  const [enrolledFilterQuery, setEnrolledFilterQuery] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [studentTeamFilter, setStudentTeamFilter] = useState('all');
  const [studentCategoryScope, setStudentCategoryScope] = useState('compatible');
  const [busyStudentId, setBusyStudentId] = useState(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [isBatchEnrolling, setIsBatchEnrolling] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [modalError, setModalError] = useState(null);
  const [modalSuccess, setModalSuccess] = useState(null);
  const [isRefreshingAllocations, setIsRefreshingAllocations] = useState(false);
  const [pdfBusyKey, setPdfBusyKey] = useState(null);

  const handleDownloadPdfReport = async (mode, targetComp = null) => {
    const busyId = targetComp ? `comp-${targetComp.id || targetComp.competitionId}` : mode;
    setPdfBusyKey(busyId);
    try {
      await Promise.allSettled([
        festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'CONVENER' })
      ]);
      const latestComps = festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });

      if (mode === 'individual' && targetComp) {
        const tId = targetComp.id || targetComp.competitionId;
        const freshComp = latestComps.find((c) => (c.id || c.competitionId) === tId) || targetComp;
        await generateCompetitionParticipationPdf({
          competitions: [freshComp],
          role: 'CONVENER',
          mode: 'individual',
          download: true
        });
        showToast(`Downloaded participant PDF for ${freshComp.code || freshComp.competitionCode}.`);
      } else if (mode === 'filtered') {
        const q = searchQuery.toLowerCase().trim();
        const latestFiltered = latestComps.filter((c) => {
          const matchesSearch =
            q === '' ||
            (c.title || c.competitionTitle || '').toLowerCase().includes(q) ||
            (c.code || c.competitionCode || '').toLowerCase().includes(q) ||
            (c.venue || '').toLowerCase().includes(q) ||
            (c.participants || []).some(
              (p) => (p.name || '').toLowerCase().includes(q) || (p.chestNo || '').toLowerCase().includes(q)
            );
          const matchesCls =
            selectedClassification === 'all' ||
            (selectedClassification.toLowerCase() === 'general'
              ? normalizeCat(c.category) === 'general' || (c.classification || '').toLowerCase() === 'general'
              : (c.classification || '').toLowerCase() === selectedClassification.toLowerCase());
          const matchesCat =
            selectedCategory === 'all' ||
            (c.category || '').toLowerCase() === selectedCategory.toLowerCase();
          return matchesSearch && matchesCls && matchesCat;
        });
        await generateCompetitionParticipationPdf({
          competitions: latestFiltered,
          role: 'CONVENER',
          mode: 'filtered',
          filters: {
            search: searchQuery,
            classification: selectedClassification,
            category: selectedCategory
          },
          download: true
        });
        showToast(`Downloaded filtered report PDF (${latestFiltered.length} competition(s)).`);
      } else {
        await generateCompetitionParticipationPdf({
          competitions: latestComps,
          role: 'CONVENER',
          mode: 'full',
          download: true
        });
        showToast(`Downloaded full competition participation PDF (${latestComps.length} events).`);
      }
    } catch (err) {
      alert(err?.message || 'Failed to generate competition PDF report.');
    } finally {
      setPdfBusyKey(null);
    }
  };

  const [regLock, setRegLock] = useState(() => festivalStore.getStudentProgrammeRegistrationLock());

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      festivalStore.refreshCompetitionsFromFirebase(),
      festivalStore.refreshStudentsFromFirebase(),
      festivalStore.refreshStudentProgrammeRegistrationLockFromFirebase(),
      festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'CONVENER' })
    ]).finally(() => {
      if (!active) return;
      setCompetitions([...festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })]);
      setStudents([...(festivalStore.getStudents() || [])]);
      setAllocations([...(festivalStore.getStudentProgrammeAllocations() || [])]);
      setStages([...festivalStore.getProgrammeStages()]);
      setRegLock(festivalStore.getStudentProgrammeRegistrationLock());
    });

    const unsub = festivalStore.subscribe(() => {
      setCompetitions([...festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })]);
      setStudents([...(festivalStore.getStudents() || [])]);
      setAllocations([...(festivalStore.getStudentProgrammeAllocations() || [])]);
      setStages([...festivalStore.getProgrammeStages()]);
      setRegLock(festivalStore.getStudentProgrammeRegistrationLock());
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const reloadData = () => {
    setCompetitions([...festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })]);
    setStudents([...(festivalStore.getStudents() || [])]);
    setAllocations([...(festivalStore.getStudentProgrammeAllocations() || [])]);
  };

  const actorInfo = useMemo(
    () =>
      convenerSession || {
        role: 'CONVENER',
        name: 'Festival Convener'
      },
    [convenerSession]
  );

  const activeEnrollmentComp = useMemo(() => {
    if (!activeCompId) return null;
    return (
      competitions.find(
        (c) => (c.id || c.competitionId) === activeCompId || c.competitionCode === activeCompId
      ) || null
    );
  }, [activeCompId, competitions]);

  const openEnrollmentDrawer = async (comp, initialTab = 'enrolled') => {
    const cid = comp.id || comp.competitionId;
    setActiveCompId(cid);
    setEnrollmentTab(initialTab);
    setEnrolledFilterQuery('');
    setStudentSearchQuery('');
    setStudentTeamFilter('all');
    setSelectedStudentIds([]);
    const tax = resolveCompetitionTaxonomy(comp);
    setStudentCategoryScope(tax.competitionCategory === 'GENERAL' ? 'all' : 'compatible');
    setConfirmRemoveId(null);
    setModalError(null);
    setModalSuccess(null);

    setIsRefreshingAllocations(true);
    try {
      await festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'CONVENER' });
      reloadData();
    } catch {
      // Non-fatal if already hydrated locally
    } finally {
      setIsRefreshingAllocations(false);
    }
  };

  const closeEnrollmentDrawer = () => {
    setActiveCompId(null);
    setSelectedStudentIds([]);
    setConfirmRemoveId(null);
    setModalError(null);
    setModalSuccess(null);
    setBusyStudentId(null);
  };

  // Derive live enrolled list from allocations + comp.participants (allocations takes priority to keep studentId/allocationId accurate)
  const activeEnrolledStudents = useMemo(() => {
    if (!activeEnrollmentComp) return [];
    const compId = activeEnrollmentComp.id || activeEnrollmentComp.competitionId;
    const studentById = new Map(students.map((s) => [s.id, s]));

    const compAllocs = allocations.filter(
      (a) =>
        a.programmeId === compId ||
        (activeEnrollmentComp.code && a.programmeCode === activeEnrollmentComp.code)
    );

    if (compAllocs.length > 0) {
      const seen = new Set();
      return compAllocs
        .filter((a) => {
          if (!a.studentId || seen.has(a.studentId)) return false;
          seen.add(a.studentId);
          return true;
        })
        .map((a) => {
          const master = studentById.get(a.studentId);
          return {
            allocationId: a.id,
            studentId: a.studentId,
            chestNo: master?.chestNo || a.chestNo || '—',
            name: master?.name || a.studentName || 'Unknown Student',
            teamId: master?.teamId || a.teamId || '',
            teamName: normalizeOfficialTeamName(master?.teamId || a.teamId, master?.teamName || a.teamName),
            category: master?.classCategory || a.category || activeEnrollmentComp.category
          };
        });
    }

    return (activeEnrollmentComp.participants || []).map((pt) => {
      const master = studentById.get(pt.studentId);
      return {
        allocationId: null,
        studentId: pt.studentId,
        chestNo: master?.chestNo || pt.chestNo || '—',
        name: master?.name || pt.name || 'Unknown Student',
        teamId: master?.teamId || pt.teamId || '',
        teamName: normalizeOfficialTeamName(master?.teamId || pt.teamId, master?.teamName || pt.teamName),
        category: master?.classCategory || pt.category || activeEnrollmentComp.category
      };
    });
  }, [activeEnrollmentComp, allocations, students]);

  const enrolledStudentIdSet = useMemo(
    () => new Set(activeEnrolledStudents.map((item) => item.studentId)),
    [activeEnrolledStudents]
  );

  const filteredEnrolledStudents = useMemo(() => {
    const q = enrolledFilterQuery.trim().toLowerCase();
    const teamScoped = studentTeamFilter === 'all'
      ? activeEnrolledStudents
      : activeEnrolledStudents.filter((pt) => pt.teamId === studentTeamFilter);
    if (!q) return teamScoped;
    return teamScoped.filter(
      (pt) =>
        (pt.name || '').toLowerCase().includes(q) ||
        (pt.chestNo || '').toLowerCase().includes(q) ||
        (pt.teamName || '').toLowerCase().includes(q) ||
        (pt.studentId || '').toLowerCase().includes(q) ||
        (pt.category || '').toLowerCase().includes(q)
    );
  }, [activeEnrolledStudents, enrolledFilterQuery, studentTeamFilter]);

  const filteredRegistryStudents = useMemo(() => {
    if (!activeEnrollmentComp) return [];
    const tax = resolveCompetitionTaxonomy(activeEnrollmentComp);
    const isGeneralComp = tax.competitionCategory === 'GENERAL';
    const requiredAgeCat = !isGeneralComp && tax.studentAgeCategory ? normalizeCat(tax.studentAgeCategory) : null;
    const eligibleTeamIds = resolveEligibleTeamIds(activeEnrollmentComp);
    const q = studentSearchQuery.trim().toLowerCase();

    return students
      .filter((s) => {
        if (s.status === 'Inactive') return false;
        if (eligibleTeamIds.length > 0 && s.teamId && !eligibleTeamIds.includes(s.teamId)) return false;
        if (studentTeamFilter !== 'all' && s.teamId !== studentTeamFilter) return false;

        const stuCatNorm = normalizeCat(s.classCategory);
        if (requiredAgeCat) {
          if (stuCatNorm !== requiredAgeCat) return false;
        } else if (studentCategoryScope !== 'all' && studentCategoryScope !== 'compatible') {
          if (stuCatNorm !== normalizeCat(studentCategoryScope)) {
            return false;
          }
        }

        if (!q) return true;
        return (
          (s.name || '').toLowerCase().includes(q) ||
          (s.chestNo || '').toLowerCase().includes(q) ||
          (s.id || '').toLowerCase().includes(q) ||
          (s.teamName || '').toLowerCase().includes(q) ||
          (s.classCategory || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aEnrolled = enrolledStudentIdSet.has(a.id) ? 1 : 0;
        const bEnrolled = enrolledStudentIdSet.has(b.id) ? 1 : 0;
        if (aEnrolled !== bEnrolled) return aEnrolled - bEnrolled;
        return String(a.chestNo || '').localeCompare(String(b.chestNo || ''), undefined, {
          numeric: true
        });
      });
  }, [
    activeEnrollmentComp,
    students,
    studentTeamFilter,
    studentCategoryScope,
    studentSearchQuery,
    enrolledStudentIdSet
  ]);

  const isAdminRegLockedForActive = Boolean(
    activeEnrollmentComp && festivalStore.isStudentProgrammeLockedForCompetition(activeEnrollmentComp, actorInfo)
  );

  const isCompLocked = Boolean(
    activeEnrollmentComp &&
      (isAdminRegLockedForActive ||
        activeEnrollmentComp.status === 'Submitted' ||
        activeEnrollmentComp.status === 'Verified' ||
        activeEnrollmentComp.status === 'Approved' ||
        activeEnrollmentComp.isOfficialPublished ||
        activeEnrollmentComp.isPublished)
  );

  const handleEnrollStudent = async (student) => {
    if (!activeEnrollmentComp || busyStudentId) return;
    if (enrolledStudentIdSet.has(student.id)) {
      setModalError(`${student.name} (${student.chestNo}) is already enrolled in this competition.`);
      return;
    }

    setBusyStudentId(student.id);
    setModalError(null);
    setModalSuccess(null);

    try {
      const compId = activeEnrollmentComp.id || activeEnrollmentComp.competitionId;
      const isGroupMode = isGroupOrGeneralProgramme(activeEnrollmentComp) && !isTalkMasterArabicProgramme(activeEnrollmentComp);
      if (isGroupMode) {
        await festivalStore.registerGeneralTeamEntry(
          {
            competitionId: compId,
            teamId: student.teamId,
            leaderStudentId: student.id
          },
          actorInfo
        );
        reloadData();
        const msg = `Registered Group Leader ${student.name} (${student.chestNo}, ${student.teamName}) in ${activeEnrollmentComp.title || activeEnrollmentComp.competitionTitle}.`;
        setModalSuccess(msg);
        showToast(msg);
      } else {
        await festivalStore.assignStudentToProgramme(
          {
            studentId: student.id,
            programmeId: compId
          },
          actorInfo
        );
        reloadData();
        const msg = `Enrolled ${student.name} (${student.chestNo}) in ${activeEnrollmentComp.title || activeEnrollmentComp.competitionTitle}.`;
        setModalSuccess(msg);
        showToast(msg);
      }
    } catch (err) {
      setModalError(err?.message || 'Failed to save student enrollment to Firebase.');
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleRemoveEnrollment = async (enrolledItem) => {
    if (!activeEnrollmentComp || busyStudentId) return;
    setBusyStudentId(enrolledItem.studentId);
    setModalError(null);
    setModalSuccess(null);

    try {
      const compId = activeEnrollmentComp.id || activeEnrollmentComp.competitionId;
      await festivalStore.removeStudentFromProgramme(
        {
          allocationId: enrolledItem.allocationId,
          studentId: enrolledItem.studentId,
          programmeId: compId
        },
        actorInfo
      );
      setConfirmRemoveId(null);
      reloadData();
      const msg = `Removed ${enrolledItem.name} (${enrolledItem.chestNo}) from ${activeEnrollmentComp.title || activeEnrollmentComp.competitionTitle}.`;
      setModalSuccess(msg);
      showToast(msg);
    } catch (err) {
      setModalError(err?.message || 'Failed to remove student enrollment from Firebase.');
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleToggleStudentSelect = (studentId) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleBatchEnrollSelected = async () => {
    if (!activeEnrollmentComp || isBatchEnrolling || selectedStudentIds.length === 0) return;
    setIsBatchEnrolling(true);
    setModalError(null);
    setModalSuccess(null);
    try {
      const compId = activeEnrollmentComp.id || activeEnrollmentComp.competitionId;
      const res = await festivalStore.enrollMultipleParticipantsForCompetition(compId, selectedStudentIds, actorInfo);
      reloadData();
      setSelectedStudentIds([]);
      const okCount = res.enrolled?.length || 0;
      const errNote = res.errors?.length ? ` (${res.errors.length} skipped: ${res.errors[0].reason})` : '';
      const msg = `Enrolled ${okCount} student(s) in ${activeEnrollmentComp.title || activeEnrollmentComp.competitionTitle}.${errNote}`;
      setModalSuccess(msg);
      showToast(msg);
    } catch (err) {
      setModalError(err?.message || 'Failed to save selected students to Firebase.');
    } finally {
      setIsBatchEnrolling(false);
    }
  };

  const filteredCompetitions = useMemo(() => {
    const clsFilterNorm = selectedClassification.toLowerCase().replace(/[\s_-]/g, '');
    const catFilterNorm = selectedCategory.toLowerCase().replace(/[\s_-]/g, '');

    return competitions.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        q === '' ||
        (c.title || c.competitionTitle || '').toLowerCase().includes(q) ||
        (c.code || c.competitionCode || '').toLowerCase().includes(q) ||
        (c.venue || '').toLowerCase().includes(q) ||
        (c.participants || []).some(
          (p) =>
            (p.name || '').toLowerCase().includes(q) || (p.chestNo || '').toLowerCase().includes(q)
        );

      const compClsNorm = String(c.classification || c.format || '').toLowerCase().replace(/[\s_-]/g, '');
      const compCatNorm = String(c.category || '').toLowerCase().replace(/[\s_-]/g, '');

      const matchesCls =
        clsFilterNorm === 'all' ||
        (clsFilterNorm === 'general'
          ? compCatNorm === 'general' || compClsNorm === 'general'
          : clsFilterNorm === 'stage' || clsFilterNorm === 'onstage'
            ? compClsNorm === 'stage' || compClsNorm === 'onstage'
            : clsFilterNorm === 'offstage'
              ? compClsNorm === 'offstage'
              : compClsNorm === clsFilterNorm);

      const matchesCat =
        catFilterNorm === 'all' ||
        (catFilterNorm === 'students' ? compCatNorm !== 'general' : compCatNorm === catFilterNorm);

      return matchesSearch && matchesCls && matchesCat;
    });
  }, [competitions, searchQuery, selectedClassification, selectedCategory]);

  const openCreateModal = () => {
    setEditingComp(null);
    setIsModalOpen(true);
  };

  const openEditModal = (comp) => {
    setEditingComp(comp);
    setIsModalOpen(true);
  };

  const handleDeleteCustomComp = async (comp) => {
    if (comp.isOfficialCharter) return;
    if (
      !window.confirm(
        `Permanently delete competition "${comp.title || comp.competitionTitle}" (${comp.code || comp.competitionCode}) from Firebase?`
      )
    ) {
      return;
    }
    try {
      await festivalStore.deleteCompetition(
        comp.id || comp.competitionId,
        false,
        actorInfo
      );
      reloadData();
      showToast(`Deleted "${comp.title || comp.competitionTitle}" from Firebase.`);
    } catch (err) {
      alert(err.message || 'Failed to delete competition.');
    }
  };

  return (
    <div className="space-y-6">
      {regLock.isLocked && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-[#A91F35] text-xs font-bold flex items-start gap-2.5">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div>Student Programme Allotment is currently locked by Main Admin. New allotments and modifications are not permitted.</div>
            <div className="text-[11px] font-medium text-stone-600 mt-0.5">
              Existing allotment records and participant lists remain visible in read-only mode. General Programme registrations remain open.
            </div>
          </div>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-serif font-bold text-stone-900">
            Competitions & Event Directory ({competitions.length})
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Central official competition directory, student enrollments, arenas & judge alignment
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            disabled={pdfBusyKey !== null}
            onClick={() => handleDownloadPdfReport('full')}
            className="px-3 py-2.5 rounded-2xl bg-[#F7F3E9] border border-stone-200 hover:border-[#A91F35] text-stone-800 hover:text-[#A91F35] text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            title="Download Full Competition Participation Report PDF"
          >
            {pdfBusyKey === 'full' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 text-[#A91F35]" />}
            <span>Full Report PDF</span>
          </button>
          <button
            type="button"
            disabled={pdfBusyKey !== null}
            onClick={() => handleDownloadPdfReport('filtered')}
            className="px-3 py-2.5 rounded-2xl bg-[#F7F3E9] border border-stone-200 hover:border-[#A91F35] text-stone-800 hover:text-[#A91F35] text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            title="Download Filtered Competition Participation Report PDF"
          >
            {pdfBusyKey === 'filtered' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 text-[#A91F35]" />}
            <span>Filtered PDF ({filteredCompetitions.length})</span>
          </button>
          <DayScheduleMatrixPdfButton
            label="Day Schedule PDF"
            className="px-4 py-2.5 rounded-2xl bg-[#E6A916] hover:bg-[#d99e0f] text-[#1c1917] text-xs font-black shadow-xs flex items-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer"
          />
          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-2xl bg-[#A91F35] text-white hover:bg-[#8B1A2C] text-xs font-bold shadow-md flex items-center gap-2 transition-all active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Competition Event</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold flex items-center justify-between shadow-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="break-words">{toastMessage}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search and Category Filter */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-stone-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search competitions by code, title, venue, or student..."
            className="w-full pl-10 pr-4 py-2 bg-[#F7F3E9]/50 border border-stone-300 rounded-xl text-xs font-medium text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#A91F35]"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <select
            value={selectedClassification}
            onChange={(e) => setSelectedClassification(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-[#F7F3E9]/50 border border-stone-300 rounded-xl text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="all">All Classifications</option>
            <option value="Stage">ON STAGE</option>
            <option value="Off Stage">OFF STAGE</option>
            <option value="General">GENERAL</option>
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-[#F7F3E9]/50 border border-stone-300 rounded-xl text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="all">All Categories</option>
            <option value="General">General</option>
            <option value="Students">Students (All Divisions)</option>
            <option value="Sub Junior">Sub Junior</option>
            <option value="Junior">Junior</option>
            <option value="Senior">Senior</option>
          </select>
        </div>
      </div>

      {/* Competitions Grid / Empty State */}
      {filteredCompetitions.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 sm:p-12 border border-dashed border-stone-300 text-center space-y-3">
          <p className="text-sm font-bold text-stone-800">No competitions match your current search or filter.</p>
          <p className="text-xs text-stone-500">
            Adjust the classification or category filter above to view matching festival competitions.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedClassification('all');
              setSelectedCategory('all');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#8B1A2C] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : null}

      {/* Team-Wise General Programmes View when General is selected */}
      {(selectedClassification === 'General' || selectedCategory === 'General') ? (
        <GeneralTeamProgrammesPanel
          teamSnapshots={festivalStore.getGeneralTeamWiseSnapshot()}
          searchQuery={searchQuery}
          canSyncOfficial={false}
          actorSession={convenerSession}
          onInspectTeamRoster={(prog, teamId) => {
            setStudentTeamFilter(teamId || 'all');
            setEnrolledFilterQuery('');
            setActiveCompId(prog.id || prog.competitionId);
            setEnrollmentTab('enrolled');
          }}
          onOpenTeamEnroll={(prog, teamId) => {
            setStudentTeamFilter(teamId || 'all');
            setStudentSearchQuery('');
            setActiveCompId(prog.id || prog.competitionId);
            setEnrollmentTab('add');
          }}
        />
      ) : (
      /* Competitions Grid */
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCompetitions.map((comp) => (
          <div
            key={comp.id || comp.competitionId}
            className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200 shadow-xs hover:border-[#A91F35]/40 transition-all flex flex-col justify-between space-y-4 min-w-0"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-[#A91F35]/10 text-[#A91F35] font-mono font-bold text-[10px]">
                    {comp.code || comp.competitionCode}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                      comp.classification === 'Off Stage'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-rose-50 text-[#A91F35]'
                    }`}
                  >
                    {comp.classification === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE'}
                  </span>
                  {normalizeCat(comp.category) === 'general' && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[10px]">
                      GENERAL
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-stone-900 text-sm mt-1.5 line-clamp-1">
                  {comp.title || comp.competitionTitle}
                </h3>
                <div className="text-[10px] text-stone-500 font-medium">
                  {comp.category} • {comp.type || 'Individual'}
                  {comp.requiredMembers && (comp.type === 'Group' || comp.type === 'Team')
                    ? ` (${comp.requiredMembers} Members)`
                    : ''}
                  {comp.eligibility && comp.eligibility !== 'NAJMOVA & HIKMORA' ? ` • ${comp.eligibility}` : ''}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={pdfBusyKey !== null}
                  onClick={() => handleDownloadPdfReport('individual', comp)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-[#A91F35] hover:bg-[#F7F3E9] transition-colors disabled:opacity-50 cursor-pointer"
                  title="Download Individual Participant Report PDF"
                >
                  {pdfBusyKey === `comp-${comp.id || comp.competitionId}` ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#A91F35]" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => openEditModal(comp)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-[#A91F35] hover:bg-stone-100 transition-colors"
                  title="Edit Event"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                {!comp.isOfficialCharter && (
                  <button
                    onClick={() => handleDeleteCustomComp(comp)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete Custom Competition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#F7F3E9]/60 border border-stone-200/60 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500 font-medium shrink-0">Stage & Venue</span>
                <span className="font-bold text-stone-800 truncate">{comp.venue || 'Not Configured'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500 font-medium shrink-0">Date & Timing</span>
                <span className="font-mono text-stone-700 truncate">
                  {comp.date ? `${comp.date}${comp.time ? ` (${comp.time})` : ''}` : 'Not Scheduled'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500 font-medium shrink-0">Enrolled Students</span>
                <span className="font-mono font-bold text-stone-900">
                  {comp.participants?.length || 0} {comp.maxParticipants ? `/ ${comp.maxParticipants}` : 'Enrolled'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-stone-600">
                <span>
                  🏆 NAJMOVA: <strong>{comp.dazzlersCount ?? (comp.participants || []).filter((p) => p.teamId === 'team-1').length}</strong>
                </span>
                <span>
                  🔥 HIKMORA: <strong>{comp.dynamosCount ?? (comp.participants || []).filter((p) => p.teamId === 'team-2').length}</strong>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500 font-medium shrink-0">Assigned Jury</span>
                <span
                  className={`font-mono font-bold ${comp.assignedJudgeIds?.length > 0 ? 'text-[#047857]' : 'text-amber-700'}`}
                >
                  {comp.assignedJudgeIds?.length > 0 ? `${comp.assignedJudgeIds.length} Judges` : 'Not Assigned'}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  comp.isPublished
                    ? 'bg-emerald-50 text-emerald-800'
                    : comp.status === 'Under Verification'
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-stone-100 text-stone-700'
                }`}
              >
                {comp.isPublished ? 'Published Result' : comp.status || 'Upcoming'}
              </span>

              <button
                type="button"
                onClick={() => openEnrollmentDrawer(comp, 'enrolled')}
                className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-[#A91F35] text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Enrolled Students ({comp.participants?.length || 0})</span>
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Compact Mobile-Friendly Enrolled Students & Add Students Drawer/Modal */}
      {activeEnrollmentComp && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enrolled Students Manager"
        >
          <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[86vh] flex flex-col border border-stone-200 overflow-hidden">
            {/* Drawer Header */}
            <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-stone-100 flex items-start justify-between gap-3 bg-[#F7F3E9]/40">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-[#A91F35]/10 text-[#A91F35] text-[10px] font-mono font-bold">
                    {activeEnrollmentComp.code || activeEnrollmentComp.competitionCode}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[10px] font-bold">
                    {activeEnrollmentComp.category} • {activeEnrollmentComp.type || 'Individual'}
                  </span>
                  {isCompLocked && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                      <Lock className="w-3 h-3" />
                      Locked
                    </span>
                  )}
                </div>
                <h3 className="font-serif font-bold text-base sm:text-lg text-stone-900 mt-1 truncate">
                  {activeEnrollmentComp.title || activeEnrollmentComp.competitionTitle}
                </h3>
                <p className="text-[11px] text-stone-500">
                  {activeEnrolledStudents.length}
                  {activeEnrollmentComp.maxParticipants
                    ? ` / ${activeEnrollmentComp.maxParticipants}`
                    : ''}{' '}
                  student{activeEnrolledStudents.length === 1 ? '' : 's'} enrolled
                  {isRefreshingAllocations ? ' • Syncing Firebase...' : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={pdfBusyKey !== null}
                  onClick={() => handleDownloadPdfReport('individual', activeEnrollmentComp)}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 hover:border-[#A91F35] text-stone-800 hover:text-[#A91F35] text-[11px] font-bold flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
                  title="Download Competition Participant Report PDF"
                >
                  {pdfBusyKey === `comp-${activeEnrollmentComp.id || activeEnrollmentComp.competitionId}` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#A91F35]" />
                  )}
                  <span className="hidden xs:inline">Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={closeEnrollmentDrawer}
                  className="p-2 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors shrink-0"
                  aria-label="Close enrollment panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mode Switcher Tabs: Enrolled Students | Add Students */}
            <div className="px-4 sm:px-6 py-2.5 border-b border-stone-100 bg-white grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEnrollmentTab('enrolled');
                  setModalError(null);
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  enrollmentTab === 'enrolled'
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Enrolled ({activeEnrolledStudents.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEnrollmentTab('add');
                  setModalError(null);
                  setConfirmRemoveId(null);
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  enrollmentTab === 'add'
                    ? 'bg-[#A91F35] text-white shadow-xs'
                    : 'bg-[#A91F35]/10 text-[#A91F35] hover:bg-[#A91F35]/20'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Add Students</span>
              </button>
            </div>

            {/* Inline Status Feedback */}
            {(modalError || modalSuccess) && (
              <div className="px-4 sm:px-6 pt-3 space-y-2">
                {modalError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span className="font-medium break-words">{modalError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModalError(null)}
                      className="text-rose-500 hover:text-rose-800 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {modalSuccess && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="font-medium break-words">{modalSuccess}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModalSuccess(null)}
                      className="text-emerald-600 hover:text-emerald-900 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Drawer Body */}
            <div className="overflow-y-auto px-4 sm:px-6 py-4 flex-1 space-y-3">
              {enrollmentTab === 'enrolled' ? (
                <>
                  {activeEnrolledStudents.length > 0 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={enrolledFilterQuery}
                        onChange={(e) => setEnrolledFilterQuery(e.target.value)}
                        placeholder="Filter enrolled students by name, chest no, or team..."
                        className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#A91F35]"
                      />
                    </div>
                  )}

                  {activeEnrolledStudents.length === 0 ? (
                    <div className="p-6 text-center bg-[#F7F3E9]/50 rounded-2xl border border-stone-200 space-y-3">
                      <p className="text-xs text-stone-600 font-medium">
                        No students are currently enrolled in this competition.
                      </p>
                      {!isCompLocked && (
                        <button
                          type="button"
                          onClick={() => setEnrollmentTab('add')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#8B1A2C] transition-colors cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add Students from Registry</span>
                        </button>
                      )}
                    </div>
                  ) : filteredEnrolledStudents.length === 0 ? (
                    <div className="p-6 text-center text-xs text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
                      No enrolled students match &ldquo;{enrolledFilterQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredEnrolledStudents.map((pt, idx) => {
                        const isRemoving = busyStudentId === pt.studentId;
                        const isConfirming = confirmRemoveId === pt.studentId;
                        return (
                          <div
                            key={`${pt.studentId}-${idx}`}
                            className="p-3 rounded-2xl border border-stone-200 bg-white flex flex-col xs:flex-row sm:flex-row sm:items-center justify-between gap-2.5 hover:border-stone-300 transition-colors"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="px-2 py-1 rounded-lg bg-[#A91F35]/10 text-[#A91F35] font-mono font-bold text-[11px] shrink-0">
                                {pt.chestNo}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-stone-900 break-words">
                                  {pt.name}
                                </div>
                                <div className="text-[11px] text-stone-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                  <span className="font-semibold text-stone-700">{pt.teamName}</span>
                                  <span>•</span>
                                  <span>{pt.category}</span>
                                  <span>•</span>
                                  <span className="font-mono text-[10px] text-stone-400">
                                    {pt.studentId}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-1.5 shrink-0">
                              {isCompLocked ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-100 text-stone-500 text-[10px] font-semibold">
                                  <Lock className="w-3 h-3" />
                                  Locked
                                </span>
                              ) : isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isRemoving}
                                    onClick={() => handleRemoveEnrollment(pt)}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    {isRemoving ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Trash2 className="w-3 h-3" />
                                    )}
                                    <span>Confirm</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isRemoving}
                                    onClick={() => setConfirmRemoveId(null)}
                                    className="px-2 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveId(pt.studentId)}
                                  className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-rose-50 hover:text-rose-700 text-stone-600 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Add Students Search & Quick Optional Filters */}
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={studentSearchQuery}
                        onChange={(e) => setStudentSearchQuery(e.target.value)}
                        placeholder="Search student registry by name, chest no, or ID..."
                        className="w-full pl-9 pr-3 py-2 bg-[#F7F3E9]/50 border border-stone-300 rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#A91F35]"
                      />
                    </div>

                    {/* Quick Student Filters: General allows all 3 age categories; Students restricts strictly to selected age category */}
                    {(() => {
                      const activeTax = resolveCompetitionTaxonomy(activeEnrollmentComp);
                      const isGen = activeTax.competitionCategory === 'GENERAL';
                      const ageChips = isGen
                        ? [
                            { label: 'Sub Junior', active: studentCategoryScope === 'Sub Junior', onClick: () => setStudentCategoryScope(prev => prev === 'Sub Junior' ? 'all' : 'Sub Junior') },
                            { label: 'Junior', active: studentCategoryScope === 'Junior', onClick: () => setStudentCategoryScope(prev => prev === 'Junior' ? 'all' : 'Junior') },
                            { label: 'Senior', active: studentCategoryScope === 'Senior', onClick: () => setStudentCategoryScope(prev => prev === 'Senior' ? 'all' : 'Senior') }
                          ]
                        : [];
                      const chips = [
                        {
                          label: isGen ? 'All Students' : `All Eligible (${activeTax.studentAgeCategory || 'Students'})`,
                          active: studentTeamFilter === 'all' && (studentCategoryScope === 'all' || studentCategoryScope === 'compatible'),
                          onClick: () => { setStudentTeamFilter('all'); setStudentCategoryScope(isGen ? 'all' : 'compatible'); }
                        },
                        { label: '🏆 NAJMOVA', active: studentTeamFilter === 'team-1', onClick: () => setStudentTeamFilter(prev => prev === 'team-1' ? 'all' : 'team-1') },
                        { label: '🔥 HIKMORA', active: studentTeamFilter === 'team-2', onClick: () => setStudentTeamFilter(prev => prev === 'team-2' ? 'all' : 'team-2') },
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
                                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-[#A91F35]'
                              }`}
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                      );
                    })()}

                    {selectedStudentIds.length > 0 && !isCompLocked && !isGroupOrGeneralProgramme(activeEnrollmentComp) && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-900">
                          {selectedStudentIds.length} student(s) selected
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentIds([])}
                            className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            disabled={isBatchEnrolling}
                            onClick={handleBatchEnrollSelected}
                            className="px-3 py-1 rounded-lg bg-[#A91F35] hover:bg-[#8B1A2C] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {isBatchEnrolling ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            <span>Enrol Selected ({selectedStudentIds.length})</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {normalizeCat(activeEnrollmentComp.category) === 'general' && (
                    <div className="p-2.5 rounded-xl bg-amber-50/80 border border-[#E6A916]/40 text-[11px] text-amber-950 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1 font-bold">
                        <span>
                          General Programme ({activeEnrollmentComp.classification === 'Off Stage' ? 'OFF STAGE' : 'ON STAGE'}) • {isGroupOrGeneralProgramme(activeEnrollmentComp) ? 'GROUP (Leader Only)' : 'INDIVIDUAL'}
                        </span>
                        <span className="text-[10px] font-mono text-[#A91F35]">
                          {activeEnrollmentComp.eligibility || 'NAJMOVA & HIKMORA'}
                        </span>
                      </div>
                      <div className="text-[10px] text-amber-900">
                        {isGroupOrGeneralProgramme(activeEnrollmentComp)
                          ? 'Select one student as Group Leader to represent their team. Leader Name, Chest No & Team are saved automatically; no extra member names needed.'
                          : 'All Sub Junior, Junior & Senior students are eligible without altering their profile category.'}
                      </div>
                    </div>
                  )}

                  {isCompLocked && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        {isAdminRegLockedForActive
                          ? 'Student Programme Allotment is currently locked by Main Admin. New allotments and modifications are not permitted.'
                          : 'Enrollment is locked because judging or result publication has started.'}
                      </span>
                    </div>
                  )}

                  {/* Student Registry Selection Cards */}
                  {filteredRegistryStudents.length === 0 ? (
                    <div className="p-6 text-center text-xs text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
                      No students in the registry match your current search or category filter.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredRegistryStudents.map((stu) => {
                        const alreadyEnrolled = enrolledStudentIdSet.has(stu.id);
                        const isAdding = busyStudentId === stu.id;
                        return (
                          <div
                            key={stu.id}
                            className={`p-3 rounded-2xl border transition-colors flex items-center justify-between gap-2.5 ${
                              alreadyEnrolled
                                ? 'border-emerald-200 bg-emerald-50/40'
                                : 'border-stone-200 bg-white hover:border-[#A91F35]/40'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              {!alreadyEnrolled && !isCompLocked && !isGroupOrGeneralProgramme(activeEnrollmentComp) && (
                                <input
                                  type="checkbox"
                                  checked={selectedStudentIds.includes(stu.id)}
                                  onChange={() => handleToggleStudentSelect(stu.id)}
                                  className="mt-1.5 w-4 h-4 accent-[#A91F35] rounded cursor-pointer shrink-0"
                                  aria-label={`Select ${stu.name}`}
                                />
                              )}
                              <span className="px-2 py-1 rounded-lg bg-[#A91F35]/10 text-[#A91F35] font-mono font-bold text-[11px] shrink-0">
                                {stu.chestNo}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-stone-900 break-words">
                                  {stu.name}
                                </div>
                                <div className="text-[11px] text-stone-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                  <span className="font-semibold text-stone-700">
                                    {stu.teamName}
                                  </span>
                                  <span>•</span>
                                  <span>{stu.classCategory}</span>
                                  <span>•</span>
                                  <span className="font-mono text-[10px] text-stone-400">
                                    {stu.id}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {alreadyEnrolled ? (
                              <span className="px-2.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1 shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                <span>Enrolled</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={isCompLocked || Boolean(busyStudentId)}
                                onClick={() => handleEnrollStudent(stu)}
                                className="px-3 py-1.5 rounded-xl bg-[#A91F35] hover:bg-[#8B1A2C] disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                              >
                                {isAdding ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <UserPlus className="w-3.5 h-3.5" />
                                )}
                                <span>{isAdding ? 'Saving...' : isGroupOrGeneralProgramme(activeEnrollmentComp) ? 'Select Leader' : 'Add'}</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-6 py-3 border-t border-stone-100 bg-stone-50 flex items-center justify-between gap-3">
              <span className="text-[11px] text-stone-500 font-medium truncate">
                Changes save directly to Firebase
              </span>
              <button
                type="button"
                onClick={closeEnrollmentDrawer}
                className="px-4 py-1.5 rounded-xl bg-white border border-stone-300 text-stone-700 hover:bg-stone-100 text-xs font-bold shrink-0 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Competition Creation / Edit Modal (Shared with Admin Panel) */}
      <UnifiedCompetitionFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingCompetition={editingComp}
        actorSession={convenerSession}
        defaultRole="CONVENER"
        stages={stages}
        onSaved={(savedComp, isEdit) => {
          reloadData();
          if (savedComp) {
            showToast(
              isEdit
                ? `Updated "${savedComp.competitionTitle}" (${savedComp.competitionCode}) in Firebase.`
                : `Saved "${savedComp.competitionTitle}" (${savedComp.competitionCode}) to Firebase — synced across Convener & Admin.`
            );
          }
        }}
      />
    </div>
  );
}
