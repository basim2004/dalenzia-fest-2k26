import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Download,
  Printer,
  Search,
  Users,
  Trophy,
  Calendar,
  Shield,
  UserPlus,
  Compass,
  CheckCircle2,
  X,
  Eye,
  Crown,
  Award,
  Layers
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import {
  subscribeToPublishedResults,
  fetchStagesAndOffStageRegistryFromConfig
} from '../../firebase/firebaseService';
import {
  generateDalenziaPortalReportPdf,
  generateAllReportsMasterPdf,
  generateChampionsReportPdf,
  generateStudentWiseParticipationPdf,
  generateDetailedTeamReportPdf,
  generateFullResultLedgerWithCodeLettersPdf
} from '../../services/dalenziaPdfReportService';
import DayScheduleMatrixPdfButton from '../../components/DayScheduleMatrixPdfButton';
import PdfPreviewModal from '../../components/PdfPreviewModal';

export default function ConvenerReports() {
  const [reportType, setReportType] = useState('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNotice, setExportNotice] = useState(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfResult, setPdfResult] = useState(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [syncRev, setSyncRev] = useState(0);
  const [livePublishedResults, setLivePublishedResults] = useState([]);

  useEffect(() => {
    const unsubStore = festivalStore.subscribe(() => setSyncRev((r) => r + 1));
    const unsubPub = subscribeToPublishedResults((list) => {
      if (Array.isArray(list)) setLivePublishedResults(list);
    });
    return () => {
      if (typeof unsubStore === 'function') unsubStore();
      if (typeof unsubPub === 'function') unsubPub();
    };
  }, []);

  const students = useMemo(() => festivalStore.getStudents(), [syncRev]);
  const teams = useMemo(() => festivalStore.getTeams(), [syncRev]);
  const programmes = useMemo(() => festivalStore.getProgrammes(), [syncRev]);
  const competitions = useMemo(() => festivalStore.getCompetitions(), [syncRev]);
  const judges = useMemo(() => festivalStore.getJudges(), [syncRev]);
  const guests = useMemo(() => festivalStore.getProgrammeGuests(), [syncRev]);
  const schedules = useMemo(() => festivalStore.getProgrammeSchedules(), [syncRev]);

  const buildLiveChampionsPayload = () => {
    const cleanName = (raw) => {
      let n = String(raw || '').trim();
      const bm = n.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
      if (bm) n = bm[2].trim().split(/\s+/).length >= 2 ? bm[2].trim() : bm[1].trim();
      return n.replace(/\s+[A-Z]{1,2}\.?$/g, '').trim() || 'Student';
    };
    const normTeam = (id, name) => {
      const s = `${id || ''} ${name || ''}`.toLowerCase();
      if (s.includes('team-1') || s.includes('najmova')) return 'NAJMOVA';
      if (s.includes('team-2') || s.includes('hikmora')) return 'HIKMORA';
      return name || '';
    };
    const byCat = { 'Sub Junior': new Map(), Junior: new Map(), Senior: new Map() };
    const counts = { 'Sub Junior': 0, Junior: 0, Senior: 0 };
    const seen = new Set();
    const src = livePublishedResults.length > 0 ? livePublishedResults : (festivalStore.getPublishedResultPosters?.() || []);

    src.forEach((r) => {
      if (!r || r.isTeamStandingsSnapshot) return;
      const cat = String(r.category || '').trim();
      if (!byCat[cat] || String(r.type || '').toLowerCase() === 'group') return;
      const ck = String(r.competitionCode || r.code || r.competitionId || r.id).toUpperCase().replace(/^(POSTER-|RES-|PRG-)+/i, '');
      if (!ck || seen.has(ck)) return;
      seen.add(ck);
      counts[cat] += 1;
      [
        { rank: 1, label: '1st', pts: 5, slot: r.firstPrize || r.podium?.first },
        { rank: 2, label: '2nd', pts: 3, slot: r.secondPrize || r.podium?.second },
        { rank: 3, label: '3rd', pts: 1, slot: r.thirdPrize || r.podium?.third }
      ].forEach(({ rank, label, pts, slot }) => {
        if (!slot) return;
        const key = String(slot.studentId || slot.chestNo || slot.name || '').trim();
        if (!key) return;
        const cur = byCat[cat].get(key) || {
          id: slot.studentId || key,
          name: cleanName(slot.name || slot.studentName),
          chestNo: slot.chestNo || '',
          teamName: normTeam(slot.teamId, slot.teamName),
          points: 0,
          firstPlaces: 0,
          secondPlaces: 0,
          thirdPlaces: 0,
          eligibleCompetitionsCount: 0,
          winningItems: []
        };
        const aw = Number(slot.points ?? slot.pointsAwarded ?? pts) || pts;
        cur.points += aw;
        if (rank === 1) cur.firstPlaces += 1;
        if (rank === 2) cur.secondPlaces += 1;
        if (rank === 3) cur.thirdPlaces += 1;
        cur.eligibleCompetitionsCount += 1;
        cur.winningItems.push({ programmeCode: ck, programmeTitle: r.competitionTitle || r.title || 'Item', rank, rankLabel: label, points: aw });
        byCat[cat].set(key, cur);
      });
    });

    return [
      { category: 'Sub Junior', title: 'SUB JUNIOR CHAMPION' },
      { category: 'Junior', title: 'JUNIOR CHAMPION' },
      { category: 'Senior', title: 'SENIOR CHAMPION' }
    ].map(({ category, title }) => {
      const ranked = Array.from(byCat[category].values()).sort(
        (a, b) => b.points - a.points || b.firstPlaces - a.firstPlaces || b.secondPlaces - a.secondPlaces || b.thirdPlaces - a.thirdPlaces
      );
      const top = ranked[0] || null;
      const tied = top ? ranked.filter((c) => c.points === top.points && c.firstPlaces === top.firstPlaces && c.secondPlaces === top.secondPlaces && c.thirdPlaces === top.thirdPlaces) : [];
      return {
        category,
        title,
        champion: tied.length > 1 ? null : top,
        isTied: tied.length > 1,
        tiedPoints: tied.length > 1 ? top.points : 0,
        tiedCandidates: tied,
        topCandidates: ranked.slice(0, 5),
        allCandidates: ranked,
        eligibleCompetitionsCount: counts[category]
      };
    });
  };

  const handleQuickMasterReport = async (kind) => {
    setPdfGenerating(true);
    try {
      let res;
      if (kind === 'champions') {
        res = await generateChampionsReportPdf({
          champions: buildLiveChampionsPayload(),
          generatedBy: 'FESTIVAL CONVENER (OPERATIONAL REPORTS)',
          download: true,
          filename: 'DALENZIA_2K26_Category_Champions_Full_Proof.pdf'
        });
      } else if (kind === 'master') {
        res = await generateAllReportsMasterPdf({
          overviewData: festivalStore.getFestivalAnalyticsOverview ? festivalStore.getFestivalAnalyticsOverview() : {},
          teamReports: festivalStore.getTeamPerformanceReports ? festivalStore.getTeamPerformanceReports({}) : teams,
          studentReports: festivalStore.getStudentPerformanceReports ? festivalStore.getStudentPerformanceReports({}) : students,
          competitionReports: festivalStore.getCompetitionReports ? festivalStore.getCompetitionReports({}) : competitions,
          judgeReports: festivalStore.getJudgeActivityReports ? festivalStore.getJudgeActivityReports({}) : judges,
          resultReports: festivalStore.getResultScoringReports ? festivalStore.getResultScoringReports({}) : {},
          generatedBy: 'FESTIVAL CONVENER',
          download: true
        });
      } else if (kind === 'full_ledger') {
        const cloudReg = await fetchStagesAndOffStageRegistryFromConfig().catch(() => null);
        const localSnap = festivalStore.loadData() || {};
        const mergedStore = {
          ...localSnap,
          stageDrawResults: Array.isArray(cloudReg?.data?.stageDrawResults) && cloudReg.data.stageDrawResults.length > 0
            ? cloudReg.data.stageDrawResults
            : (localSnap.stageDrawResults || [])
        };
        res = await generateFullResultLedgerWithCodeLettersPdf({
          publishedResults: livePublishedResults.length > 0 ? livePublishedResults : (festivalStore.getPublishedResultPosters?.() || []),
          storeData: mergedStore,
          generatedBy: 'FESTIVAL CONVENER (OPERATIONAL REPORTS)',
          download: true
        });
      } else if (kind === 'results') {
        res = await generateDalenziaPortalReportPdf({
          reportType: 'results',
          role: 'CONVENER',
          data: {
            students,
            teams,
            competitions,
            winnersList: festivalStore.getResultScoringReports ? festivalStore.getResultScoringReports().winnersList : []
          },
          download: true
        });
      } else if (kind === 'student_wise') {
        res = await generateStudentWiseParticipationPdf({
          students,
          competitions,
          generatedBy: 'FESTIVAL CONVENER',
          download: true
        });
      } else if (kind === 'teams_detailed') {
        res = await generateDetailedTeamReportPdf({
          teamReports: festivalStore.getTeamPerformanceReports ? festivalStore.getTeamPerformanceReports({}) : teams,
          students,
          competitions,
          generatedBy: 'FESTIVAL CONVENER',
          download: true
        });
      }
      if (res?.filename) {
        setExportNotice(`Downloaded ${res.filename} (${res.pageCount || 1} pages).`);
        setTimeout(() => setExportNotice(null), 3500);
      }
    } catch (err) {
      setExportNotice(`Export error: ${err?.message || 'Unable to generate PDF'}`);
      setTimeout(() => setExportNotice(null), 4000);
    } finally {
      setPdfGenerating(false);
    }
  };

  const exportCsv = () => {
    let filename = `convener_${reportType}_${new Date().toISOString().slice(0, 10)}.csv`;
    let headers = [];
    let rows = [];

    if (reportType === 'students') {
      headers = ['Chest No', 'Student ID', 'Name', 'Team', 'Category', 'Institution', 'Status'];
      rows = students.map(s => [
        s.chestNo,
        s.id,
        `"${s.name}"`,
        `"${s.teamName}"`,
        s.classCategory,
        `"${s.institution}"`,
        s.status
      ]);
    } else if (reportType === 'teams') {
      headers = ['Rank', 'Team Code', 'Team Name', 'Zone', 'Squad Leader', 'Leader Contact', 'Members', 'Points'];
      rows = teams.map(t => [
        t.rank,
        t.code,
        `"${t.name}"`,
        `"${t.subname || ''}"`,
        `"${t.leader || ''}"`,
        `"${t.leaderContact || ''}"`,
        t.members || 0,
        t.points || 0
      ]);
    } else if (reportType === 'programmes') {
      headers = ['Code', 'Title', 'Category', 'Date', 'Time', 'Venue', 'Coordinator', 'Status'];
      rows = programmes.map(p => [
        p.code,
        `"${p.title}"`,
        `"${p.category}"`,
        p.date,
        `"${p.time}"`,
        `"${p.venue}"`,
        `"${p.coordinatorName || ''}"`,
        p.status
      ]);
    } else if (reportType === 'competitions') {
      headers = ['Code', 'Title', 'Arena Category', 'Type', 'Venue', 'Date', 'Registered Participants', 'Status'];
      rows = competitions.map(c => [
        c.code || c.competitionCode,
        `"${c.title || c.competitionTitle}"`,
        `"${c.category}"`,
        c.type || 'Individual',
        `"${c.venue}"`,
        c.date,
        c.participants?.length || 0,
        c.status
      ]);
    } else if (reportType === 'judges') {
      headers = ['Judge ID', 'Name', 'Designation', 'Institution', 'Phone', 'Assigned Events', 'Status'];
      rows = judges.map(j => [
        j.id,
        `"${j.name}"`,
        `"${j.designation}"`,
        `"${j.institution}"`,
        `"${j.phone}"`,
        j.assignedCompIds?.length || 0,
        j.status
      ]);
    } else if (reportType === 'guests') {
      headers = ['Guest ID', 'Name', 'Designation', 'Institution', 'Category', 'Invitation Status'];
      rows = guests.map(g => [
        g.id,
        `"${g.name}"`,
        `"${g.designation}"`,
        `"${g.institution}"`,
        `"${g.category}"`,
        g.invitationStatus
      ]);
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportNotice(`Exported ${reportType.toUpperCase()} roster successfully.`);
    setTimeout(() => setExportNotice(null), 3000);
  };

  const handleConvenerPdf = async (download = false) => {
    setPdfGenerating(true);
    try {
      const mappedType = reportType === 'programmes' ? 'schedule' : (reportType === 'guests' ? 'students' : reportType);
      const res = await generateDalenziaPortalReportPdf({
        reportType: mappedType,
        role: 'CONVENER',
        filters: { search: searchQuery },
        data: {
          students,
          teams,
          competitions,
          judges: festivalStore.getJudgeActivityReports ? festivalStore.getJudgeActivityReports() : judges,
          winnersList: festivalStore.getResultScoringReports ? festivalStore.getResultScoringReports().winnersList : [],
          scheduleItems: festivalStore.getPublicProgrammeSchedule()
        },
        download
      });
      if (!download) {
        setPdfResult(res);
        setPdfModalOpen(true);
      } else {
        setExportNotice(`Downloaded ${res.filename} (${res.pageCount} pages).`);
        setTimeout(() => setExportNotice(null), 3000);
      }
    } finally {
      setPdfGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-serif font-bold text-stone-900">Convener Operational Reports & Exports</h2>
          <p className="text-xs text-stone-500">Official rosters, participant allocations, stage schedules, and jury rosters</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleConvenerPdf(false)}
            disabled={pdfGenerating}
            className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] text-[#A91F35] text-xs font-bold hover:bg-[#A91F35] hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Preview PDF</span>
          </button>
          <button
            onClick={() => handleConvenerPdf(true)}
            disabled={pdfGenerating}
            className="px-4 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#8B1A2C] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#E6A916]" />
            <span>Download PDF</span>
          </button>
          <button
            onClick={exportCsv}
            className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-bold hover:bg-stone-50 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* All-In-One Official PDF Export Hub (Live Firebase Synced) */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-[#A91F35]">
              One-Click Official Festival PDF Reports (Live Firebase)
            </h3>
            <p className="text-[11px] text-stone-500">
              All major championship, results, schedule &amp; participation PDFs right inside Operational Reports
            </p>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            {livePublishedResults.length} Live Published Results
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pdfGenerating}
            onClick={() => handleQuickMasterReport('full_ledger')}
            className="px-3.5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-black flex items-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Full Result Ledger PDF (Code Letters)</span>
          </button>

          <button
            type="button"
            disabled={pdfGenerating}
            onClick={() => handleQuickMasterReport('champions')}
            className="px-3.5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-black flex items-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Full Champions Proof PDF</span>
          </button>

          <button
            type="button"
            disabled={pdfGenerating}
            onClick={() => handleQuickMasterReport('master')}
            className="px-3.5 py-2 rounded-xl bg-[#E6A916] hover:bg-[#d99e0f] text-[#1c1917] text-xs font-black flex items-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Reports Master PDF</span>
          </button>

          <button
            type="button"
            disabled={pdfGenerating}
            onClick={() => handleQuickMasterReport('results')}
            className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] hover:bg-amber-100 text-[#A91F35] border border-[#A91F35]/20 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Published Results PDF</span>
          </button>

          <DayScheduleMatrixPdfButton
            label="Day Schedule Matrix PDF"
            className="px-3.5 py-2 rounded-xl bg-[#F7F3E9] hover:bg-amber-100 text-[#A91F35] border border-[#A91F35]/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          />

          <button
            type="button"
            disabled={pdfGenerating}
            onClick={() => handleQuickMasterReport('student_wise')}
            className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Student-Wise Participation PDF</span>
          </button>

          <button
            type="button"
            disabled={pdfGenerating}
            onClick={() => handleQuickMasterReport('teams_detailed')}
            className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-[#A91F35]" />
            <span>Detailed Team Report PDF</span>
          </button>
        </div>
      </div>

      {/* Export notification */}
      <AnimatePresence>
        {exportNotice && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold flex items-center justify-between shadow-xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{exportNotice}</span>
            </div>
            <button onClick={() => setExportNotice(null)} className="text-emerald-600 hover:text-emerald-800">
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Select Report Domain */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'students', label: 'Students Roster', count: students.length },
          { id: 'teams', label: 'Team Squads', count: teams.length },
          { id: 'programmes', label: 'Programmes', count: programmes.length },
          { id: 'competitions', label: 'Competitions & Events', count: competitions.length },
          { id: 'judges', label: 'Jury Panels', count: judges.length },
          { id: 'guests', label: 'Guest Dignitaries', count: guests.length }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setReportType(tab.id)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
              reportType === tab.id
                ? 'bg-[#A91F35] text-white shadow-sm font-black'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`ml-1.5 px-1.5 py-0.2 rounded text-[10px] ${
              reportType === tab.id ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-500'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Report Data Preview Table */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-stone-100 flex items-center justify-between">
          <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wider">
            Operational Dataset Preview ({reportType.toUpperCase()})
          </h3>
          <span className="text-[11px] text-stone-400">Official Dalenzia Fest 2K26 Roster</span>
        </div>

        <div className="overflow-x-auto">
          {reportType === 'students' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Chest & ID</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Assigned Squad</th>
                  <th className="py-3 px-4">Division</th>
                  <th className="py-3 px-4">Institution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium">
                {students.map(s => (
                  <tr key={s.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono font-bold text-[#A91F35]">{s.chestNo} ({s.id})</td>
                    <td className="py-3 px-4 font-bold text-stone-900">{s.name}</td>
                    <td className="py-3 px-4">{s.teamName}</td>
                    <td className="py-3 px-4">{s.classCategory}</td>
                    <td className="py-3 px-4 text-stone-600">{s.institution}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'teams' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Team Name & Code</th>
                  <th className="py-3 px-4">Squad Leader</th>
                  <th className="py-3 px-4">Members</th>
                  <th className="py-3 px-4 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium">
                {teams.map(t => (
                  <tr key={t.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono font-bold">#{t.rank}</td>
                    <td className="py-3 px-4 font-bold text-stone-900">{t.name} ({t.code})</td>
                    <td className="py-3 px-4">{t.leader}</td>
                    <td className="py-3 px-4">{t.members} Students</td>
                    <td className="py-3 px-4 text-right font-mono font-black text-[#A91F35]">{t.points} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'programmes' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Session Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Date & Timing</th>
                  <th className="py-3 px-4">Venue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium">
                {programmes.map(p => (
                  <tr key={p.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono font-bold text-[#A91F35]">{p.code}</td>
                    <td className="py-3 px-4 font-bold text-stone-900">{p.title}</td>
                    <td className="py-3 px-4">{p.category}</td>
                    <td className="py-3 px-4">{p.date} ({p.time})</td>
                    <td className="py-3 px-4 text-stone-700">{p.venue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'competitions' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Event Code</th>
                  <th className="py-3 px-4">Competition Title</th>
                  <th className="py-3 px-4">Arena</th>
                  <th className="py-3 px-4">Venue</th>
                  <th className="py-3 px-4">Participants</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium">
                {competitions.map(c => (
                  <tr key={c.id || c.competitionId} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono font-bold text-[#A91F35]">{c.code || c.competitionCode}</td>
                    <td className="py-3 px-4 font-bold text-stone-900">{c.title || c.competitionTitle}</td>
                    <td className="py-3 px-4">{c.category}</td>
                    <td className="py-3 px-4">{c.venue}</td>
                    <td className="py-3 px-4 font-mono">{c.participants?.length || 0} Enrolled</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'judges' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Judge ID</th>
                  <th className="py-3 px-4">Adjudicator Name</th>
                  <th className="py-3 px-4">Institution</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium">
                {judges.map(j => (
                  <tr key={j.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono font-bold text-[#A91F35]">{j.id}</td>
                    <td className="py-3 px-4 font-bold text-stone-900">{j.name}</td>
                    <td className="py-3 px-4">{j.institution}</td>
                    <td className="py-3 px-4 font-mono">{j.phone}</td>
                    <td className="py-3 px-4">{j.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'guests' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Guest ID</th>
                  <th className="py-3 px-4">Scholar / Dignitary</th>
                  <th className="py-3 px-4">Designation & Institution</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Invitation Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium">
                {guests.map(g => (
                  <tr key={g.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3 px-4 font-mono font-bold text-[#A91F35]">{g.id}</td>
                    <td className="py-3 px-4 font-bold text-stone-900">{g.name}</td>
                    <td className="py-3 px-4">{g.designation} • {g.institution}</td>
                    <td className="py-3 px-4">{g.category}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">{g.invitationStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <PdfPreviewModal
        isOpen={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        pdfResult={pdfResult}
        title="Convener Portal — Official PDF Report Preview"
      />
    </div>
  );
}
