import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Send,
  EyeOff,
  CheckCircle2,
  RefreshCw,
  History,
  Flame,
  Crown,
  Edit2,
  Lock,
  Download
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import {
  subscribeToPublicTeamStandingsSnapshot,
  syncPublicTeamStandingsSnapshotToFirebase,
  subscribeToPublishedResults
} from '../firebase/firebaseService';
import { generateChampionsReportPdf } from '../services/dalenziaPdfReportService';

const MILESTONE_PRESETS = [
  { label: 'After 10', count: 10 },
  { label: 'After 20', count: 20 },
  { label: 'After 30', count: 30 },
  { label: 'After 40', count: 40 },
  { label: 'After 50', count: 50 },
  { label: 'After 60', count: 60 },
  { label: 'After 70', count: 70 },
  { label: 'Final', count: null }
];

function normalizeTeamKey(teamId, teamName) {
  const s = `${teamId || ''} ${teamName || ''}`.toLowerCase();
  if (s.includes('team-1') || s.includes('najmova') || s.includes('dazzler') || s.includes('victoria')) return 'NAJMOVA';
  if (s.includes('team-2') || s.includes('hikmora') || s.includes('dynamo') || s.includes('phoenix')) return 'HIKMORA';
  return '';
}

function parseMilestoneCount(label) {
  const s = String(label || '').trim().toLowerCase();
  if (s.includes('final') || s.includes('all')) return null;
  const m = s.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

export default function TeamStandingsPublisherPanel({ actorName = 'Festival Convener', actorRole = 'CONVENER' }) {
  const [storeSnap, setStoreSnap] = useState(() => festivalStore.loadData());
  const [cloudSnapshot, setCloudSnapshot] = useState(null);
  const [livePublishedResults, setLivePublishedResults] = useState([]);
  const [selectedMilestone, setSelectedMilestone] = useState('After 10');
  const [customMilestone, setCustomMilestone] = useState('');
  const [manualEditMode, setManualEditMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Form values (auto-synced from exact milestone slice unless manualEditMode is enabled)
  const [najmovaPts, setNajmovaPts] = useState(0);
  const [najmova1st, setNajmova1st] = useState(0);
  const [najmova2nd, setNajmova2nd] = useState(0);
  const [najmova3rd, setNajmova3rd] = useState(0);

  const [hikmoraPts, setHikmoraPts] = useState(0);
  const [hikmora1st, setHikmora1st] = useState(0);
  const [hikmora2nd, setHikmora2nd] = useState(0);
  const [hikmora3rd, setHikmora3rd] = useState(0);

  useEffect(() => {
    const unsubStore = festivalStore.subscribe(() => {
      setStoreSnap({ ...festivalStore.loadData() });
    });
    const unsubCloud = subscribeToPublicTeamStandingsSnapshot((snap) => {
      setCloudSnapshot(snap);
    });
    const unsubPub = subscribeToPublishedResults((list) => {
      if (Array.isArray(list)) {
        setLivePublishedResults(list);
      }
    });
    return () => {
      unsubStore();
      unsubCloud();
      unsubPub();
    };
  }, []);

  // Chronologically ordered published results (#01, #02, #03, ..., #N)
  const orderedPublishedResults = useMemo(() => {
    const source = livePublishedResults.length > 0
      ? livePublishedResults
      : (festivalStore.getPublishedResultPosters ? festivalStore.getPublishedResultPosters() : []);

    const parseTs = (r) => {
      const raw = r?.publishedAtIso || r?.publishedAt || r?.createdAt || 0;
      const t = Date.parse(raw);
      return Number.isNaN(t) ? 0 : t;
    };

    const seen = new Set();
    return [...(source || [])]
      .filter((r) => {
        if (!r || r.isTeamStandingsSnapshot) return false;
        const st = String(r.status || r.resultStatus || '').toUpperCase();
        if (st && ['REVERTED', 'UNPUBLISHED', 'CANCELLED', 'DRAFT', 'VERIFIED', 'APPROVED'].includes(st)) return false;
        const k = r.competitionId || r.id;
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => {
        const diff = parseTs(a) - parseTs(b);
        if (diff !== 0) return diff;
        return String(a.competitionCode || a.code || a.competitionId || '').localeCompare(
          String(b.competitionCode || b.code || b.competitionId || '')
        );
      });
  }, [livePublishedResults, storeSnap]);

  const effectiveMilestone = (customMilestone.trim() || selectedMilestone || 'After 10').trim();
  const targetSliceCount = parseMilestoneCount(effectiveMilestone);

  // Automatic exact calculation for the selected milestone (e.g. After 10 -> strictly Results #01..#10)
  const milestoneCalculated = useMemo(() => {
    const teams = festivalStore.getTeams ? festivalStore.getTeams() : (storeSnap.teams || []);
    const najMeta = teams.find((t) => t.id === 'team-1' || String(t.name || '').toUpperCase().includes('NAJMOVA')) || {
      id: 'team-1', name: 'NAJMOVA', leader: 'NOUFAL', members: 23
    };
    const hikMeta = teams.find((t) => t.id === 'team-2' || String(t.name || '').toUpperCase().includes('HIKMORA')) || {
      id: 'team-2', name: 'HIKMORA', leader: 'IRFAN', members: 23
    };

    const slice = targetSliceCount
      ? orderedPublishedResults.slice(0, targetSliceCount)
      : orderedPublishedResults;

    const totals = {
      NAJMOVA: { pts: 0, p1: 0, p2: 0, p3: 0 },
      HIKMORA: { pts: 0, p1: 0, p2: 0, p3: 0 }
    };

    slice.forEach((r) => {
      const isGen = String(r.category || '').toLowerCase() === 'general' || String(r.type || '').toLowerCase() === 'group';
      const slots = [
        { k: 'p1', slot: r.firstPrize, fallbackPts: isGen ? 15 : 5 },
        { k: 'p2', slot: r.secondPrize, fallbackPts: isGen ? 10 : 3 },
        { k: 'p3', slot: r.thirdPrize, fallbackPts: isGen ? 5 : 1 }
      ];
      slots.forEach(({ k, slot, fallbackPts }) => {
        if (!slot) return;
        const tk = normalizeTeamKey(slot.teamId, slot.teamName);
        if (!tk || !totals[tk]) return;
        const pts = Number(slot.points ?? slot.pointsAwarded ?? fallbackPts) || 0;
        totals[tk].pts += pts;
        totals[tk][k] += 1;
      });
    });

    return {
      naj: { ...najMeta, points: totals.NAJMOVA.pts, firstPlaces: totals.NAJMOVA.p1, secondPlaces: totals.NAJMOVA.p2, thirdPlaces: totals.NAJMOVA.p3 },
      hik: { ...hikMeta, points: totals.HIKMORA.pts, firstPlaces: totals.HIKMORA.p1, secondPlaces: totals.HIKMORA.p2, thirdPlaces: totals.HIKMORA.p3 },
      includedCount: slice.length,
      totalPublishedCount: orderedPublishedResults.length
    };
  }, [orderedPublishedResults, targetSliceCount, storeSnap]);

  const applyAutoCalculated = () => {
    setNajmovaPts(milestoneCalculated.naj.points);
    setNajmova1st(milestoneCalculated.naj.firstPlaces);
    setNajmova2nd(milestoneCalculated.naj.secondPlaces);
    setNajmova3rd(milestoneCalculated.naj.thirdPlaces);

    setHikmoraPts(milestoneCalculated.hik.points);
    setHikmora1st(milestoneCalculated.hik.firstPlaces);
    setHikmora2nd(milestoneCalculated.hik.secondPlaces);
    setHikmora3rd(milestoneCalculated.hik.thirdPlaces);
  };

  // Automatically update points whenever milestone or published results change (unless manually editing)
  useEffect(() => {
    if (!manualEditMode) {
      applyAutoCalculated();
    }
  }, [
    manualEditMode,
    milestoneCalculated.naj.points,
    milestoneCalculated.naj.firstPlaces,
    milestoneCalculated.naj.secondPlaces,
    milestoneCalculated.naj.thirdPlaces,
    milestoneCalculated.hik.points,
    milestoneCalculated.hik.firstPlaces,
    milestoneCalculated.hik.secondPlaces,
    milestoneCalculated.hik.thirdPlaces,
    effectiveMilestone
  ]);

  const handlePublishSnapshot = async () => {
    const confirmMsg = `Publish Official Team Standings (${effectiveMilestone}) to the Public Website?\n\nAuto-calculated from Results #01 – #${String(milestoneCalculated.includedCount).padStart(2, '0')}:\nHIKMORA: ${hikmoraPts} pts\nNAJMOVA: ${najmovaPts} pts\n\nAll public devices will update immediately to "${effectiveMilestone}".`;
    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    setFeedback(null);
    try {
      const nowIso = new Date().toISOString();
      const prevHistory = Array.isArray(cloudSnapshot?.history) ? cloudSnapshot.history : [];
      const newEntry = {
        milestone: effectiveMilestone,
        najmovaPoints: Number(najmovaPts) || 0,
        hikmoraPoints: Number(hikmoraPts) || 0,
        najmova1st: Number(najmova1st) || 0,
        najmova2nd: Number(najmova2nd) || 0,
        najmova3rd: Number(najmova3rd) || 0,
        hikmora1st: Number(hikmora1st) || 0,
        hikmora2nd: Number(hikmora2nd) || 0,
        hikmora3rd: Number(hikmora3rd) || 0,
        publishedResultsCount: milestoneCalculated.includedCount,
        publishedAt: nowIso,
        publishedBy: actorName,
        publishedByRole: actorRole
      };

      const filteredHistory = prevHistory.filter(
        (h) => String(h.milestone || '').toLowerCase() !== effectiveMilestone.toLowerCase()
      );
      const nextHistory = [...filteredHistory, newEntry];

      const payload = {
        ...(cloudSnapshot || {}),
        isPublished: true,
        currentMilestone: effectiveMilestone,
        publishedResultsCount: milestoneCalculated.includedCount,
        teams: {
          NAJMOVA: {
            id: 'team-1',
            name: 'NAJMOVA',
            points: Number(najmovaPts) || 0,
            firstPlaces: Number(najmova1st) || 0,
            secondPlaces: Number(najmova2nd) || 0,
            thirdPlaces: Number(najmova3rd) || 0,
            leader: milestoneCalculated.naj.leader || 'NOUFAL',
            members: milestoneCalculated.naj.members || 23
          },
          HIKMORA: {
            id: 'team-2',
            name: 'HIKMORA',
            points: Number(hikmoraPts) || 0,
            firstPlaces: Number(hikmora1st) || 0,
            secondPlaces: Number(hikmora2nd) || 0,
            thirdPlaces: Number(hikmora3rd) || 0,
            leader: milestoneCalculated.hik.leader || 'IRFAN',
            members: milestoneCalculated.hik.members || 23
          }
        },
        history: nextHistory,
        publishedAt: nowIso,
        publishedBy: actorName,
        publishedByRole: actorRole
      };

      const res = await syncPublicTeamStandingsSnapshotToFirebase(payload);
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to publish Team Standings to Firebase.');
      }
      setManualEditMode(false);
      setFeedback({ type: 'success', text: `Official Team Standings (${effectiveMilestone}) published live to Public Website!` });
      setCustomMilestone('');
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Error publishing Team Standings.' });
    } finally {
      setBusy(false);
    }
  };

  const handleHideStandings = async () => {
    if (!window.confirm('Hide Team Standings from the Public Website until the next official milestone is published?')) return;
    setBusy(true);
    setFeedback(null);
    try {
      const payload = {
        ...(cloudSnapshot || {}),
        isPublished: false,
        unpublishedAt: new Date().toISOString(),
        unpublishedBy: actorName
      };
      const res = await syncPublicTeamStandingsSnapshotToFirebase(payload);
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to hide Team Standings.');
      }
      setFeedback({ type: 'success', text: 'Team Standings hidden from Public Website until you publish the next milestone.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Error hiding Team Standings.' });
    } finally {
      setBusy(false);
    }
  };

  const liveCategoryChampions = useMemo(() => {
    const cleanChampName = (raw) => {
      let n = String(raw || '').trim();
      const bm = n.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
      if (bm) n = bm[2].trim().split(/\s+/).length >= 2 ? bm[2].trim() : bm[1].trim();
      return n.replace(/\s+[A-Z]{1,2}\.?$/g, '').trim() || 'Student';
    };

    const categories = [
      { category: 'Sub Junior', title: 'SUB JUNIOR CHAMPION' },
      { category: 'Junior', title: 'JUNIOR CHAMPION' },
      { category: 'Senior', title: 'SENIOR CHAMPION' }
    ];

    const byCat = {
      'Sub Junior': new Map(),
      Junior: new Map(),
      Senior: new Map()
    };
    const itemCountByCat = { 'Sub Junior': 0, Junior: 0, Senior: 0 };
    const seenComp = new Set();

    orderedPublishedResults.forEach((r) => {
      const cat = String(r.category || '').trim();
      if (!byCat[cat]) return;
      if (String(r.type || '').toLowerCase() === 'group') return;
      const ck = String(r.competitionCode || r.code || r.competitionId || r.id)
        .toUpperCase()
        .replace(/^(POSTER-|RES-|PRG-)+/i, '');
      if (!ck || seenComp.has(ck)) return;
      seenComp.add(ck);
      itemCountByCat[cat] += 1;

      const slots = [
        { rank: 1, label: '1st', pts: 5, slot: r.firstPrize || r.podium?.first },
        { rank: 2, label: '2nd', pts: 3, slot: r.secondPrize || r.podium?.second },
        { rank: 3, label: '3rd', pts: 1, slot: r.thirdPrize || r.podium?.third }
      ];

      slots.forEach(({ rank, label, pts, slot }) => {
        if (!slot) return;
        const key = String(slot.studentId || slot.chestNo || slot.name || '').trim();
        if (!key) return;
        const tm = normalizeTeamKey(slot.teamId, slot.teamName) || slot.teamName || '';
        const existing = byCat[cat].get(key) || {
          id: slot.studentId || key,
          name: cleanChampName(slot.name || slot.studentName),
          chestNo: slot.chestNo || '',
          teamName: tm,
          points: 0,
          firstPlaces: 0,
          secondPlaces: 0,
          thirdPlaces: 0,
          eligibleCompetitionsCount: 0,
          winningItems: []
        };
        const awarded = Number(slot.points ?? slot.pointsAwarded ?? pts) || pts;
        existing.points += awarded;
        if (rank === 1) existing.firstPlaces += 1;
        if (rank === 2) existing.secondPlaces += 1;
        if (rank === 3) existing.thirdPlaces += 1;
        existing.eligibleCompetitionsCount += 1;
        existing.winningItems.push({
          programmeCode: r.competitionCode || r.code || ck,
          programmeTitle: r.competitionTitle || r.title || 'Competition',
          rank,
          rankLabel: label,
          points: awarded
        });
        byCat[cat].set(key, existing);
      });
    });

    return categories.map(({ category, title }) => {
      const ranked = Array.from(byCat[category].values()).sort(
        (a, b) =>
          b.points - a.points ||
          b.firstPlaces - a.firstPlaces ||
          b.secondPlaces - a.secondPlaces ||
          b.thirdPlaces - a.thirdPlaces
      );
      const top = ranked[0] || null;
      const tiedCandidates = top
        ? ranked.filter(
            (c) =>
              c.points === top.points &&
              c.firstPlaces === top.firstPlaces &&
              c.secondPlaces === top.secondPlaces &&
              c.thirdPlaces === top.thirdPlaces
          )
        : [];
      const isTied = tiedCandidates.length > 1;
      return {
        category,
        title,
        champion: isTied ? null : top,
        isTied,
        tiedPoints: isTied ? top.points : 0,
        tiedCandidates,
        topCandidates: ranked.slice(0, 5),
        allCandidates: ranked,
        eligibleCompetitionsCount: itemCountByCat[category]
      };
    });
  }, [orderedPublishedResults]);

  const handleToggleCategoryChampions = async (publishFlag) => {
    const msg = publishFlag
      ? 'Officially declare & publish the Final Category Champions (Sub Junior, Junior, Senior) on the Public Website?'
      : 'Hide Official Category Champions from the Public Website until final declaration?';
    if (!window.confirm(msg)) return;

    setBusy(true);
    setFeedback(null);
    try {
      const nowIso = new Date().toISOString();
      const payload = {
        ...(cloudSnapshot || {}),
        categoryChampionsPublished: Boolean(publishFlag),
        categoryChampionsSnapshot: liveCategoryChampions,
        categoryChampionsPublishedAt: publishFlag ? nowIso : null,
        categoryChampionsPublishedBy: publishFlag ? actorName : null
      };
      const res = await syncPublicTeamStandingsSnapshotToFirebase(payload);
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to update Category Champions visibility.');
      }
      setFeedback({
        type: 'success',
        text: publishFlag
          ? 'Official Category Champions (Sub Junior, Junior, Senior) are now LIVE on the Public Website!'
          : 'Official Category Champions are now HIDDEN from the Public Website.'
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Error updating Category Champions visibility.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#A91F35]/10 text-[#A91F35] text-[10px] font-black uppercase tracking-wider">
            <Trophy className="w-3 h-3" />
            <span>Automatic Milestone Team Standings (After 10, 20, 30...)</span>
          </div>
          <h3 className="text-lg font-serif font-black text-stone-900">
            Official Team Standings Publishing Control
          </h3>
          <p className="text-xs text-stone-500 max-w-2xl">
            Selecting <strong>After 10</strong> automatically totals strictly <strong>Results #01 – #10</strong>, <strong>After 20</strong> totals <strong>#01 – #20</strong>, etc. Optional manual edit is available if ever needed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
              cloudSnapshot?.isPublished
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {cloudSnapshot?.isPublished
              ? `Live on Public: ${cloudSnapshot.currentMilestone}`
              : 'Public Standings: Hidden / Awaiting Milestone'}
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Milestone Picker + Automatic Team Score Snapshot */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div>
            <h4 className="text-sm font-black text-stone-900">1. Select Milestone Order</h4>
            <p className="text-[11px] text-stone-500">
              Auto-calculating from{' '}
              <strong className="text-[#A91F35]">
                Results #01 – #{String(milestoneCalculated.includedCount).padStart(2, '0')}
              </strong>{' '}
              (out of <strong>{milestoneCalculated.totalPublishedCount}</strong> total published results in Firebase).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (manualEditMode) {
                  setManualEditMode(false);
                  applyAutoCalculated();
                } else {
                  setManualEditMode(true);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                manualEditMode
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200'
              }`}
            >
              {manualEditMode ? <Lock className="w-3.5 h-3.5" /> : <Edit2 className="w-3.5 h-3.5" />}
              <span>{manualEditMode ? 'Back to Auto-Calc' : 'Edit Manually'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setManualEditMode(false);
                applyAutoCalculated();
              }}
              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Recalculate</span>
            </button>
          </div>
        </div>

        {/* Preset Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {MILESTONE_PRESETS.map((m) => {
            const alreadyPublished = (cloudSnapshot?.history || []).some(
              (h) => String(h.milestone || '').toLowerCase() === m.label.toLowerCase()
            );
            const active = !customMilestone.trim() && selectedMilestone === m.label;
            return (
              <button
                key={m.label}
                type="button"
                onClick={() => {
                  setSelectedMilestone(m.label);
                  setCustomMilestone('');
                  setManualEditMode(false);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer border ${
                  active
                    ? 'bg-[#A91F35] text-white border-[#A91F35] shadow-sm'
                    : alreadyPublished
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-[#F7F3E9] text-stone-700 border-stone-200 hover:border-[#A91F35]'
                }`}
              >
                <span>{m.label}</span>
                {alreadyPublished && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>
            );
          })}

          <input
            type="text"
            value={customMilestone}
            onChange={(e) => {
              setCustomMilestone(e.target.value);
              setManualEditMode(false);
            }}
            placeholder="Or custom (e.g. After 15)"
            className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-bold text-stone-800 w-44 focus:outline-none focus:border-[#A91F35]"
          />
        </div>

        {/* Team Score Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* HIKMORA */}
          <div className="p-4 rounded-2xl bg-rose-50/50 border-2 border-[#A91F35]/30 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#A91F35]" />
                <span className="font-serif font-black text-base text-stone-900">HIKMORA</span>
              </div>
              <span className="text-[11px] font-bold text-stone-500">
                {effectiveMilestone} Auto: {milestoneCalculated.hik.points} pts
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">Total Pts</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={hikmoraPts}
                  onChange={(e) => setHikmoraPts(Number(e.target.value) || 0)}
                  className={`w-full mt-1 px-2.5 py-2 rounded-xl border text-sm font-black text-[#A91F35] ${
                    manualEditMode ? 'border-[#A91F35] bg-white' : 'border-[#A91F35]/20 bg-white/75'
                  }`}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">1st</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={hikmora1st}
                  onChange={(e) => setHikmora1st(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">2nd</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={hikmora2nd}
                  onChange={(e) => setHikmora2nd(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">3rd</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={hikmora3rd}
                  onChange={(e) => setHikmora3rd(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-800"
                />
              </div>
            </div>
          </div>

          {/* NAJMOVA */}
          <div className="p-4 rounded-2xl bg-amber-50/50 border-2 border-[#E6A916]/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#E6A916]" />
                <span className="font-serif font-black text-base text-stone-900">NAJMOVA</span>
              </div>
              <span className="text-[11px] font-bold text-stone-500">
                {effectiveMilestone} Auto: {milestoneCalculated.naj.points} pts
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">Total Pts</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={najmovaPts}
                  onChange={(e) => setNajmovaPts(Number(e.target.value) || 0)}
                  className={`w-full mt-1 px-2.5 py-2 rounded-xl border text-sm font-black text-[#9E6D04] ${
                    manualEditMode ? 'border-[#E6A916] bg-white' : 'border-[#E6A916]/30 bg-white/75'
                  }`}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">1st</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={najmova1st}
                  onChange={(e) => setNajmova1st(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">2nd</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={najmova2nd}
                  onChange={(e) => setNajmova2nd(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase">3rd</label>
                <input
                  type="number"
                  readOnly={!manualEditMode}
                  value={najmova3rd}
                  onChange={(e) => setNajmova3rd(Number(e.target.value) || 0)}
                  className="w-full mt-1 px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-800"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Publish & Hide Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <button
            type="button"
            disabled={busy || !cloudSnapshot?.isPublished}
            onClick={handleHideStandings}
            className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-700 border border-stone-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <EyeOff className="w-4 h-4" />
            <span>Hide Standings from Public</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handlePublishSnapshot}
            className="px-5 py-2.5 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-black flex items-center gap-2 shadow-md disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4 text-[#E6A916]" />
            <span>{busy ? 'Publishing...' : `Publish Team Standings (${effectiveMilestone})`}</span>
          </button>
        </div>
      </div>

      {/* Official Category Champions — Final Declaration Control */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-wider">
              <Crown className="w-3 h-3" />
              <span>Final Ceremony Declaration Only</span>
            </div>
            <h4 className="text-base font-serif font-black text-stone-900">
              Official Category Champions (Sub Junior · Junior · Senior)
            </h4>
            <p className="text-xs text-stone-500">
              Remains strictly hidden on the Public Website until the Convener/Admin declares the final champions at the end of the festival.
            </p>
          </div>
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-black border shrink-0 self-start ${
              cloudSnapshot?.categoryChampionsPublished
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-stone-100 text-stone-700 border-stone-200'
            }`}
          >
            {cloudSnapshot?.categoryChampionsPublished ? 'LIVE on Public Website' : 'Private (Hidden from Public)'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {liveCategoryChampions.map((cat) => (
            <div key={cat.category} className="p-4 rounded-2xl bg-[#F7F3E9]/70 border border-stone-200 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#A91F35]">{cat.title}</span>
                  <span className="text-[10px] font-bold text-stone-500">{cat.eligibleCompetitionsCount} Indiv. Published</span>
                </div>

                <div>
                  <div className="text-base font-serif font-black text-stone-900">
                    {cat.isTied ? `Tied (${cat.tiedPoints || 0} pts)` : (cat.champion?.name || 'Pending')}
                  </div>
                  <div className="text-xs text-stone-600 font-bold">
                    {cat.champion
                      ? `${cat.champion.chestNo || ''} · ${cat.champion.teamName || ''} · ${cat.champion.points || 0} pts (${cat.champion.firstPlaces}×1st, ${cat.champion.secondPlaces}×2nd, ${cat.champion.thirdPlaces}×3rd)`
                      : 'Awaiting eligible results'}
                  </div>
                </div>

                {/* Exact Item-by-Item Winning Breakdown */}
                {cat.champion?.winningItems?.length > 0 && (
                  <div className="pt-2 border-t border-stone-200/80 space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-stone-500">
                      How Champion Scored ({cat.champion.points} pts):
                    </div>
                    {cat.champion.winningItems.map((wi, idx) => (
                      <div key={`${wi.programmeCode}-${idx}`} className="flex items-center justify-between text-[11px] bg-white px-2.5 py-1 rounded-lg border border-stone-200/70">
                        <span className="font-semibold text-stone-800 truncate pr-2">{wi.programmeTitle}</span>
                        <span className="font-mono font-black text-[#A91F35] shrink-0">
                          {wi.rankLabel} (+{wi.points})
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Top Contenders Ranking */}
                {cat.topCandidates?.length > 1 && (
                  <div className="pt-2 border-t border-stone-200/80 space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-stone-500">
                      Category Top {cat.topCandidates.length} Standings:
                    </div>
                    {cat.topCandidates.map((cand, cIdx) => (
                      <div key={cand.id || cIdx} className="flex items-center justify-between text-[11px] text-stone-700">
                        <span className="truncate pr-2">
                          <strong className="text-stone-900">#{cIdx + 1}</strong> {cand.name}{' '}
                          <span className="text-[10px] text-stone-400">({cand.teamName})</span>
                        </span>
                        <span className="font-mono font-bold text-stone-900 shrink-0">{cand.points} pts</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || !cloudSnapshot?.categoryChampionsPublished}
              onClick={() => handleToggleCategoryChampions(false)}
              className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-700 border border-stone-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
              <span>Hide Champions from Public</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await generateChampionsReportPdf({
                    champions: liveCategoryChampions,
                    generatedBy: `${actorName} (${actorRole})`,
                    download: true,
                    filename: 'DALENZIA_2K26_Category_Champions_Full_Proof.pdf'
                  });
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#E6A916]" />
              <span>Download Full Champions Proof PDF</span>
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleToggleCategoryChampions(true)}
            className="px-5 py-2.5 rounded-xl bg-[#E6A916] hover:bg-[#d99e0f] text-[#1c1917] text-xs font-black flex items-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
          >
            <Crown className="w-4 h-4 text-[#A91F35]" />
            <span>
              {cloudSnapshot?.categoryChampionsPublished
                ? 'Update Published Category Champions'
                : 'Publish Official Category Champions (Final)'}
            </span>
          </button>
        </div>
      </div>

      {/* Published Milestone History */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#A91F35]" />
          <h4 className="text-sm font-black text-stone-900">Published Standings Milestones History</h4>
        </div>

        {!Array.isArray(cloudSnapshot?.history) || cloudSnapshot.history.length === 0 ? (
          <div className="p-6 text-center text-xs text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
            No Team Standings milestones published yet. Select <strong>After 10</strong> above and click <strong>Publish Team Standings</strong> when ready.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-black text-stone-500 uppercase">
                  <th className="py-2.5 px-3">Milestone</th>
                  <th className="py-2.5 px-3">HIKMORA</th>
                  <th className="py-2.5 px-3">NAJMOVA</th>
                  <th className="py-2.5 px-3">Leader</th>
                  <th className="py-2.5 px-3">Published By</th>
                  <th className="py-2.5 px-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {cloudSnapshot.history.map((h, i) => {
                  const diff = Math.abs((h.najmovaPoints || 0) - (h.hikmoraPoints || 0));
                  const lead = (h.najmovaPoints || 0) > (h.hikmoraPoints || 0)
                    ? `NAJMOVA (+${diff})`
                    : (h.hikmoraPoints || 0) > (h.najmovaPoints || 0)
                    ? `HIKMORA (+${diff})`
                    : 'Tied';
                  return (
                    <tr key={`${h.milestone}-${i}`} className="hover:bg-stone-50">
                      <td className="py-2.5 px-3 font-black text-[#A91F35]">{h.milestone}</td>
                      <td className="py-2.5 px-3 font-bold text-stone-900">{h.hikmoraPoints} pts</td>
                      <td className="py-2.5 px-3 font-bold text-stone-900">{h.najmovaPoints} pts</td>
                      <td className="py-2.5 px-3 font-bold text-emerald-700">{lead}</td>
                      <td className="py-2.5 px-3 text-stone-600">{h.publishedBy || 'Convener'}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-stone-500">
                        {h.publishedAt ? new Date(h.publishedAt).toLocaleString() : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
