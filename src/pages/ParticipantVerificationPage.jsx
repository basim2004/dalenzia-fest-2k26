import React, { useState, useEffect } from 'react';
import {
  CheckCircle, ShieldCheck, Clock, Calendar, MapPin, Award,
  Trophy, AlertTriangle, ArrowLeft, ExternalLink, RefreshCw,
  Sparkles, Check, User, Users, ChevronRight
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import { ID_CARD_CONFIG } from '../config/idCardConfig';
import {
  fetchStudentsFromFirebase,
  fetchStudentProgrammeAllocationsFromFirebase,
  fetchCompetitionsFromFirebase,
  fetchPublishedResultsFromFirebase,
  fetchOffStageSchedulesFromFirebase,
  subscribeToPublishedResults
} from '../firebase/firebaseService';
import { flattenOfficialGeneralEnrollments } from '../admin/data/officialGeneralTeamEnrollments';
import OfficialResultPosterGrid from '../components/OfficialResultPosterGrid';

/**
 * Robust URL parameter parser supporting all historical and current QR URL structures:
 * 1. Hash query: #/verify?chest=101&id=STU-1001 or #verify?chest=101&id=STU-1001
 * 2. Standard search query: /verify?chest=101&id=STU-1001 or /?chest=101&id=STU-1001
 * 3. Token URLs: /verify/id?chest=101&token=DLZ2K26_STU_STU-1001
 * 4. Path tokens: /verify/101, /verify/STU-1001, /verify/DLZ2K26_STU_STU-1001
 * 5. Hash path tokens: #/verify/101, #verify/STU-1001
 */
export function parseVerificationParams() {
  if (typeof window === 'undefined') return { chest: '', id: '', token: '' };

  let chest = '';
  let id = '';
  let token = '';

  const fullUrl = window.location.href;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  const pathname = window.location.pathname || '';

  // 1. Search in URLSearchParams (both search and hash query strings)
  const searchParamsList = [];
  if (search) {
    try { searchParamsList.push(new URLSearchParams(search)); } catch (e) {}
  }
  if (hash.includes('?')) {
    try { searchParamsList.push(new URLSearchParams(hash.split('?')[1])); } catch (e) {}
  }
  try {
    const fallbackUrl = new URL(fullUrl.replace('#', '?hash_prefix='));
    searchParamsList.push(fallbackUrl.searchParams);
  } catch (e) {}

  for (const p of searchParamsList) {
    if (!chest) {
      const val = p.get('chest') || p.get('chestno') || p.get('chest_no') || p.get('c');
      if (val) chest = val.trim();
    }
    if (!id) {
      const val = p.get('id') || p.get('studentid') || p.get('student_id') || p.get('reg') || p.get('regno');
      if (val) id = val.trim();
    }
    if (!token) {
      const val = p.get('token') || p.get('t') || p.get('participanttoken');
      if (val) token = val.trim();
    }
  }

  // 2. Parse Path Segments e.g. /verify/101, /verify/STU-1001, /verify/id?chest=101
  const pathParts = pathname.split('/').filter(Boolean);
  const verifyIdx = pathParts.findIndex(p => p.toLowerCase() === 'verify');
  if (verifyIdx !== -1 && pathParts[verifyIdx + 1]) {
    const segment = decodeURIComponent(pathParts[verifyIdx + 1]).split('?')[0].trim();
    if (segment && segment.toLowerCase() !== 'id') {
      if (!token && !chest && !id) {
        token = segment;
      }
    }
  }

  // Also check hash path segment e.g. #/verify/101 or #verify/101
  if (hash) {
    const cleanHash = hash.replace(/^#\/?/, '').split('?')[0];
    const hashParts = cleanHash.split('/').filter(Boolean);
    const hashVerifyIdx = hashParts.findIndex(p => p.toLowerCase() === 'verify');
    if (hashVerifyIdx !== -1 && hashParts[hashVerifyIdx + 1]) {
      const segment = decodeURIComponent(hashParts[hashVerifyIdx + 1]).trim();
      if (segment && segment.toLowerCase() !== 'id') {
        if (!token && !chest && !id) {
          token = segment;
        }
      }
    }
  }

  // 3. Resolve Token: e.g. DLZ2K26_STU_STU-1001, DLZ2K26_STU_1001, STU-1001, C-101, 101
  if (token) {
    const matchStu = token.match(/STU[-_]?(\d+)/i);
    if (matchStu) {
      if (!id) id = `STU-${matchStu[1]}`;
    }
    const matchChest = token.match(/^C[-_]?(\d+)$/i);
    if (matchChest) {
      if (!chest) chest = matchChest[1];
    } else if (/^\d{1,4}$/.test(token)) {
      if (!chest) chest = token;
    }
  }

  return { chest, id, token };
}

export default function ParticipantVerificationPage({ onNavigateHome }) {
  const [participant, setParticipant] = useState(null);
  const [scheduleData, setScheduleData] = useState({
    today: [],
    onStage: [],
    offStage: [],
    general: [],
    allCompetitions: []
  });
  const [results, setResults] = useState([]);
  const [studentPosters, setStudentPosters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorTitle, setErrorTitle] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    loadParticipant();
  }, []);

  const canonCompKey = (rec) => {
    if (!rec) return '';
    const code = String(rec.competitionCode || rec.programmeCode || rec.code || '').trim().toUpperCase();
    if (code) return code.replace(/^(PRG|RES|POSTER|COMP)-/i, '');
    const id = String(rec.competitionId || rec.programmeId || rec.id || '').trim().toUpperCase();
    if (id) return id.replace(/^(POSTER-|RES-|PRG-|COMP-)+/i, '');
    return String(rec.competitionTitle || rec.programmeName || rec.title || '').trim().toUpperCase();
  };

  const cleanNameTokens = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return [];
    const tokens = new Set();
    const norm = (x) =>
      String(x || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const base = norm(s);
    if (base) tokens.add(base);
    // Extract inside brackets e.g. "Midlaj P (Midlaj Kadampuzha)" -> "midlaj kadampuzha"
    const m = s.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
    if (m) {
      const outside = norm(m[1]).replace(/\s+[a-z]{1,2}$/, '').trim();
      const inside = norm(m[2]);
      if (outside.length >= 3) tokens.add(outside);
      if (inside.length >= 3) tokens.add(inside);
    }
    // Strip trailing 1-2 char initial
    const noInit = base.replace(/\s+[a-z]{1,2}$/, '').trim();
    if (noInit.length >= 3) tokens.add(noInit);
    return Array.from(tokens);
  };

  // Build enriched, strictly student-scoped programme snapshot (On-Stage, Off-Stage, General + real schedules & statuses)
  const buildCandidateSnapshot = (studentObj) => {
    const rawCompetitions = festivalStore.getStudentCompetitions(studentObj.id) || [];
    const rawStudentResults = festivalStore.getStudentPublishedResults(studentObj.id) || [];
    const rawPosters = festivalStore.getStudentPublishedResultPosters(studentObj) || [];
    const allPublishedPosters = festivalStore.getPublishedResultPosters ? (festivalStore.getPublishedResultPosters() || []) : [];

    // Deduplicate published posters strictly by canonical competition key (zero duplicate posters/points)
    const uniquePublishedMap = new Map();
    allPublishedPosters.forEach((p) => {
      if (!p || p.isTeamStandingsSnapshot) return;
      const stLower = String(p.status || p.resultStatus || '').toLowerCase();
      if (['unpublished', 'reverted', 'cancelled', 'draft', 'verified', 'approved'].includes(stLower)) return;
      const ck = canonCompKey(p);
      if (!ck) return;
      if (!uniquePublishedMap.has(ck)) uniquePublishedMap.set(ck, p);
    });

    // Strict student matcher (Individual + Group A/B + General)
    const stuId = String(studentObj.id || '').trim();
    const stuChest = String(studentObj.chestNo || '').trim().toUpperCase();
    const stuTeam = String(studentObj.teamName || '').trim().toUpperCase();
    const stuNameTokens = cleanNameTokens(studentObj.name);

    const slotMatchesStudent = (slot) => {
      if (!slot) return false;
      if (stuId && (slot.studentId === stuId || slot.leaderStudentId === stuId)) return true;
      if (stuChest && String(slot.chestNo || '').trim().toUpperCase() === stuChest) return true;
      if (Array.isArray(slot.memberIds) && stuId && slot.memberIds.includes(stuId)) return true;
      if (Array.isArray(slot.members)) {
        const hit = slot.members.some((mem) => {
          if (typeof mem === 'string') return stuNameTokens.some((t) => mem.toLowerCase().includes(t));
          return (stuId && mem?.studentId === stuId) || (stuChest && String(mem?.chestNo || '').toUpperCase() === stuChest);
        });
        if (hit) return true;
      }
      // Team check before name match to prevent cross-team namesake collisions
      const slotTeamRaw = String(slot.teamName || slot.teamId || '').toUpperCase();
      const slotTeamNorm = slotTeamRaw.includes('TEAM-1') || slotTeamRaw.includes('NAJMOVA')
        ? 'NAJMOVA'
        : slotTeamRaw.includes('TEAM-2') || slotTeamRaw.includes('HIKMORA')
        ? 'HIKMORA'
        : '';
      if (slotTeamNorm && stuTeam && slotTeamNorm !== stuTeam) return false;

      const slotNameStr = String(slot.name || slot.studentName || slot.leaderName || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!slotNameStr) return false;
      return stuNameTokens.some((tok) => tok.length >= 4 && (slotNameStr === tok || slotNameStr.includes(tok)));
    };

    // Merge published results with strict canonical deduplication (1 entry per competition, zero duplicate points)
    const resultsByComp = new Map();

    // 1. Scan all genuinely published posters first (authoritative Firebase published_results)
    const matchedPostersByComp = new Map();
    uniquePublishedMap.forEach((p, ck) => {
      const slots = [
        { rank: 1, label: '1st Place', slot: p.firstPrize || p.podium?.first },
        { rank: 2, label: '2nd Place', slot: p.secondPrize || p.podium?.second },
        { rank: 3, label: '3rd Place', slot: p.thirdPrize || p.podium?.third }
      ];
      const matched = slots.filter(({ slot }) => slotMatchesStudent(slot));
      if (matched.length > 0) {
        const top = matched[0];
        const isGroup = String(p.type || '').toLowerCase() === 'group' || String(p.category || '').toLowerCase() === 'general';
        const fallbackPts = top.rank === 1 ? (isGroup ? 15 : 5) : top.rank === 2 ? (isGroup ? 10 : 3) : (isGroup ? 5 : 1);
        const pts = Number(top.slot?.points ?? top.slot?.pointsAwarded ?? fallbackPts) || 0;
        resultsByComp.set(ck, {
          competitionId: p.competitionId || p.id,
          competitionCode: p.competitionCode || ck,
          programmeName: p.competitionTitle || p.title || 'Official Competition',
          category: p.category || '',
          position: top.label,
          grade: top.slot?.grade || null,
          points: pts,
          status: 'Published'
        });
        matchedPostersByComp.set(ck, {
          ...p,
          matchedPositions: matched.map((m) => ({
            rank: m.rank,
            label: m.label,
            points: Number(m.slot?.points ?? m.slot?.pointsAwarded ?? 0) || 0
          }))
        });
      }
    });

    // 2. Include any additional store-resolved published results ONLY if not already present (zero duplicates)
    rawStudentResults.forEach((r) => {
      if (!r) return;
      const ck = canonCompKey(r);
      if (!ck || resultsByComp.has(ck)) return;
      resultsByComp.set(ck, {
        ...r,
        programmeName: r.programmeName || r.competitionTitle || 'Official Competition'
      });
    });

    // 3. Also keep any poster from rawPosters deduplicated by canonical competition key
    rawPosters.forEach((p) => {
      if (!p) return;
      const ck = canonCompKey(p);
      if (ck && !matchedPostersByComp.has(ck) && uniquePublishedMap.has(ck)) {
        matchedPostersByComp.set(ck, p);
      }
    });

    const posters = Array.from(matchedPostersByComp.values());
    const studentResults = Array.from(resultsByComp.values());
    const offSchedules = festivalStore.getOffStageSchedules ? (festivalStore.getOffStageSchedules() || []) : [];
    const onSchedules = festivalStore.getOnStageSchedules ? (festivalStore.getOnStageSchedules() || []) : [];
    const publishedPosters = Array.from(uniquePublishedMap.values());

    const offSchedByComp = new Map();
    [...offSchedules, ...onSchedules].forEach((sch) => {
      if (!sch) return;
      if (sch.competitionId) offSchedByComp.set(String(sch.competitionId), sch);
      if (sch.programmeId) offSchedByComp.set(String(sch.programmeId), sch);
      if (sch.programmeCode) offSchedByComp.set(String(sch.programmeCode).toUpperCase(), sch);
    });

    const publishedCompSet = new Set();
    publishedPosters.forEach((p) => {
      if (p?.competitionId) publishedCompSet.add(String(p.competitionId));
      if (p?.competitionCode) publishedCompSet.add(String(p.competitionCode).toUpperCase());
    });

    const enriched = rawCompetitions.map((comp) => {
      const compId = String(comp.id || comp.competitionId || '');
      const compCode = String(comp.code || comp.competitionCode || '').toUpperCase();
      const offSch = offSchedByComp.get(compId) || offSchedByComp.get(compCode) || null;
      const isPublished = Boolean(
        comp.isPublished ||
        publishedCompSet.has(compId) ||
        publishedCompSet.has(compCode)
      );
      const rawStatus = String(comp.status || '').toLowerCase();
      const isCompleted = Boolean(
        isPublished ||
        rawStatus === 'completed' ||
        rawStatus === 'concluded' ||
        rawStatus === 'evaluated' ||
        rawStatus === 'approved' ||
        offSch?.attendanceStatus === 'Submitted' ||
        offSch?.status === 'Completed'
      );

      const schedDate = offSch?.date || comp.date || null;
      const schedStart = offSch?.startTime || comp.startTime || comp.time || null;
      const schedEnd = offSch?.endTime || comp.endTime || null;
      const schedReporting = offSch?.reportingTime || null;
      const schedVenue = offSch?.stageName || offSch?.venue || comp.venue || comp.stage || null;
      const isScheduled = Boolean(schedDate || schedStart || schedVenue);

      const timeDisplay = schedStart && schedEnd
        ? `${schedStart} – ${schedEnd}`
        : (schedStart || null);

      const statusBadge = isPublished
        ? { label: 'Result Published', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
        : isCompleted
        ? { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
        : isScheduled
        ? { label: 'Scheduled', cls: 'bg-amber-100 text-amber-900 border-amber-200' }
        : { label: 'Schedule Pending', cls: 'bg-stone-100 text-stone-600 border-stone-200' };

      // Check General Group A / B label if applicable
      const matchedPt = (comp.participants || []).find(
        (p) => p && (p.studentId === studentObj.id || p.leaderStudentId === studentObj.id)
      );
      const groupLabel = matchedPt?.groupLabel || null;

      return {
        ...comp,
        schedDate,
        schedReporting,
        timeDisplay,
        schedVenue,
        isScheduled,
        isCompleted,
        isPublished,
        statusBadge,
        groupLabel
      };
    });

    const isGeneralItem = (comp) => {
      const cat = String(comp.category || comp.competitionCategory || '').toLowerCase();
      const code = String(comp.code || comp.competitionCode || '').toUpperCase();
      return cat.includes('general') || code.startsWith('GEN');
    };
    const isOffStageItem = (comp) => {
      const cls = String(comp.classification || comp.format || '').toLowerCase();
      const code = String(comp.code || comp.competitionCode || '').toUpperCase();
      return cls.includes('off') || code.includes('OFF');
    };

    const general = enriched.filter((c) => isGeneralItem(c));
    const nonGeneral = enriched.filter((c) => !isGeneralItem(c));
    const offStage = nonGeneral.filter((c) => isOffStageItem(c));
    const onStage = nonGeneral.filter((c) => !isOffStageItem(c));

    const today = enriched.filter((comp) => {
      const d = String(comp.schedDate || '').toLowerCase();
      return (d.includes('21') || d.includes('day 1') || d.includes('today')) && !comp.isCompleted;
    });
    const upcoming = enriched.filter((comp) => comp.isScheduled && !comp.isCompleted);
    const previous = enriched.filter((comp) => comp.isCompleted);

    return {
      scheduleData: {
        today,
        upcoming,
        previous,
        onStage,
        offStage,
        general,
        allCompetitions: enriched
      },
      results: studentResults,
      posters
    };
  };

  // Keep schedules, published results & personal result posters live-synced with festivalStore + Firebase
  useEffect(() => {
    if (!participant?.id) return undefined;
    const syncStudentLive = () => {
      try {
        const snap = buildCandidateSnapshot(participant);
        setScheduleData(snap.scheduleData);
        setResults(snap.results);
        setStudentPosters(snap.posters);
      } catch {
        // non-fatal
      }
    };
    syncStudentLive();
    const unsubStore = festivalStore.subscribe(syncStudentLive);
    const unsubPub = subscribeToPublishedResults((cloudResults) => {
      if (!Array.isArray(cloudResults)) return;
      const byKey = new Map();
      cloudResults.forEach((r) => {
        if (!r || r.isTeamStandingsSnapshot) return;
        const ck = canonCompKey(r) || r.id || r.competitionId;
        const stLower = String(r.status || '').toLowerCase();
        const genuinelyPub = (r.isPublished === true || r.isOfficialPublished === true) && !['unpublished', 'reverted', 'verified', 'approved', 'draft', 'correction required', 'cancelled'].includes(stLower);
        if (ck && genuinelyPub) {
          byKey.set(ck, { ...r, isPublished: true, isOfficialPublished: true });
        }
      });
      festivalStore.data.resultPosters = Array.from(byKey.values());
      syncStudentLive();
    });
    return () => {
      if (typeof unsubStore === 'function') unsubStore();
      if (typeof unsubPub === 'function') unsubPub();
    };
  }, [participant]);

  const loadParticipant = async () => {
    setIsLoading(true);
    setError(null);
    setErrorTitle('');

    try {
      const { chest: chestParam, id: idParam, token: tokenParam } = parseVerificationParams();

      // If no lookup parameter was provided in the URL, strictly reject: "Candidate Record Not Found"
      if (!chestParam && !idParam && !tokenParam) {
        setErrorTitle('Candidate Record Not Found');
        setError('No Candidate ID, Chest Number, or valid Verification Token was detected in the scanned QR code.');
        setIsLoading(false);
        return;
      }

      // 1. Refresh from live Firebase Student Database first (if reachable), falling back to local store
      if (typeof window !== 'undefined') {
        await festivalStore.refreshStudentsFromFirebase().catch(() => {});
      }
      let allStudents = festivalStore.getStudents() || [];

      // 2. Matching algorithm supporting chest numbers, IDs, and tokens
      const matchCandidate = (students) => {
        let byChest = null;
        let byId = null;

        if (chestParam) {
          const cleanChest = chestParam.replace(/^C-?/i, '').trim().toLowerCase();
          byChest = students.find(s => {
            const sChest = String(s.chestNo || '').replace(/^C-?/i, '').trim().toLowerCase();
            return sChest === cleanChest;
          });
        }

        if (idParam) {
          const cleanId = idParam.trim().toLowerCase();
          byId = students.find(s => {
            const sId = String(s.id || '').trim().toLowerCase();
            return sId === cleanId || sId.replace(/^stu-?/i, '') === cleanId.replace(/^stu-?/i, '');
          });
        }

        if (tokenParam && !byChest && !byId) {
          const cleanToken = tokenParam.trim().toLowerCase();
          const byToken = students.find(s => {
            const sId = String(s.id || '').trim().toLowerCase();
            const sChest = String(s.chestNo || '').replace(/^C-?/i, '').trim().toLowerCase();
            return cleanToken.includes(sId) || sChest === cleanToken.replace(/^c-?/i, '');
          });
          if (byToken) return { candidate: byToken, mismatch: false };
        }

        if (chestParam && idParam) {
          if (!byChest || !byId) return { candidate: null, mismatch: true };
          if (byChest.id !== byId.id) {
            return { candidate: null, mismatch: true };
          }
          return { candidate: byChest, mismatch: false };
        }

        return { candidate: byChest || byId, mismatch: false };
      };

      let result = matchCandidate(allStudents);

      // If not found in local store, attempt direct Firebase Firestore cloud fallback
      if (!result.candidate && !result.mismatch && typeof window !== 'undefined') {
        try {
          const fbRes = await fetchStudentsFromFirebase();
          if (fbRes.success && Array.isArray(fbRes.students) && fbRes.students.length > 0) {
            allStudents = fbRes.students;
            result = matchCandidate(allStudents);
          }
        } catch (e) {
          console.warn('Firebase direct fallback lookup error:', e);
        }
      }

      // Query Integrity Validation: If both chest and ID were supplied, verify they match the exact same record
      if (result.mismatch) {
        setErrorTitle('Verification Failed');
        setError('Candidate ID and Chest Number do not match an authentic registered record.');
        setIsLoading(false);
        return;
      }

      const foundStudent = result.candidate;
      if (!foundStudent) {
        setErrorTitle('Candidate Record Not Found');
        const queryLabel = idParam ? `Candidate ID: ${idParam}` : chestParam ? `Chest Number: ${chestParam}` : `Token: ${tokenParam}`;
        setError(`No authentic festival candidate record found matching ${queryLabel}.`);
        setIsLoading(false);
        return;
      }

      // 3. Strict Candidate Status & Eligibility Validation
      const status = String(foundStudent.status || 'Active').toLowerCase();
      if (status === 'inactive' || status === 'revoked' || status === 'suspended') {
        setErrorTitle('Verification Failed');
        setError('This candidate credential has been deactivated or revoked. Arena access prohibited.');
        setIsLoading(false);
        return;
      }

      if (!foundStudent.id || !foundStudent.chestNo || !foundStudent.name) {
        setErrorTitle('Verification Failed');
        setError('Candidate profile has incomplete or corrupted credentials.');
        setIsLoading(false);
        return;
      }

      setParticipant(foundStudent);

      // 4. Hydrate live Firebase allocations, schedules & published results for this verified student
      //    so mobile/public QR scans always show complete On-Stage, Off-Stage, General & Result Posters.
      if (typeof window !== 'undefined') {
        try {
          const [allocRes, compsRes, pubResultsRes, offSchedRes] = await Promise.allSettled([
            fetchStudentProgrammeAllocationsFromFirebase({ role: 'STUDENT', studentId: foundStudent.id }),
            fetchCompetitionsFromFirebase(),
            fetchPublishedResultsFromFirebase(),
            fetchOffStageSchedulesFromFirebase()
          ]);

          let needsRebuild = false;

          if (compsRes.status === 'fulfilled' && Array.isArray(compsRes.value) && compsRes.value.length > 0) {
            const compMap = new Map(
              (festivalStore.data.programmeAssignments || []).map((c) => [c.id, c])
            );
            compsRes.value.forEach((cloudComp) => {
              if (!cloudComp?.id) return;
              const existing = compMap.get(cloudComp.id);
              if (existing) {
                Object.assign(existing, cloudComp, {
                  participants: existing.participants || [],
                  generalEntries: existing.generalEntries || []
                });
              }
            });
            needsRebuild = true;
          }

          if (allocRes.status === 'fulfilled' && allocRes.value?.success && Array.isArray(allocRes.value.records)) {
            const existingAllocs = Array.isArray(festivalStore.data.studentProgrammeAllocations)
              ? festivalStore.data.studentProgrammeAllocations
              : [];
            const otherAllocs = existingAllocs.filter((a) => a && a.studentId !== foundStudent.id);
            festivalStore.data.studentProgrammeAllocations = [...otherAllocs, ...allocRes.value.records];
            needsRebuild = true;
          } else {
            // Fallback: ensure verified official General Programme entries for this student are still visible on public phones
            const existingAllocs = Array.isArray(festivalStore.data.studentProgrammeAllocations)
              ? festivalStore.data.studentProgrammeAllocations
              : [];
            const hasStudentGen = existingAllocs.some(
              (a) => a && a.studentId === foundStudent.id && String(a.programmeId || '').startsWith('PRG-GEN-')
            );
            if (!hasStudentGen) {
              const officialGenForStudent = flattenOfficialGeneralEnrollments('all')
                .filter((r) => r.studentId === foundStudent.id)
                .map((r, idx) => ({
                  id: `QR-GEN-${foundStudent.id}-${r.programmeId}-${idx}`,
                  studentId: foundStudent.id,
                  studentName: foundStudent.name,
                  chestNo: foundStudent.chestNo,
                  teamId: r.teamId,
                  teamName: r.teamName,
                  programmeId: r.programmeId,
                  entryIndex: r.entryIndex,
                  groupLabel: r.groupLabel,
                  displayLabel: r.displayLabel,
                  isGroupLeaderOnly: r.isGroupLeaderOnly,
                  category: 'General'
                }));
              if (officialGenForStudent.length > 0) {
                festivalStore.data.studentProgrammeAllocations = [...existingAllocs, ...officialGenForStudent];
                needsRebuild = true;
              }
            }
          }

          const offSchedRecords = offSchedRes.status === 'fulfilled' && offSchedRes.value?.success
            ? (offSchedRes.value.schedules || offSchedRes.value.records || [])
            : [];
          if (Array.isArray(offSchedRecords) && offSchedRecords.length > 0) {
            const existingOff = Array.isArray(festivalStore.data.offStageSchedules)
              ? festivalStore.data.offStageSchedules
              : [];
            const byId = new Map(existingOff.map((s) => [s.id, s]));
            offSchedRecords.forEach((rec) => {
              if (rec?.id) byId.set(rec.id, rec);
            });
            festivalStore.data.offStageSchedules = Array.from(byId.values());
          }

          if (pubResultsRes.status === 'fulfilled' && pubResultsRes.value?.success && Array.isArray(pubResultsRes.value.results)) {
            const existingPosters = Array.isArray(festivalStore.data.resultPosters)
              ? festivalStore.data.resultPosters
              : [];
            const byKey = new Map(existingPosters.map((p) => [p.id || p.competitionId, p]));
            pubResultsRes.value.results.forEach((r) => {
              if (!r) return;
              const k = r.id || r.competitionId;
              const stLower = String(r.status || '').toLowerCase();
              const genuinelyPub = (r.isPublished === true || r.isOfficialPublished === true) && !['unpublished', 'verified', 'approved', 'draft', 'correction required', 'cancelled'].includes(stLower);
              if (k) byKey.set(k, { ...byKey.get(k), ...r, isPublished: genuinelyPub, isOfficialPublished: genuinelyPub });
            });
            festivalStore.data.resultPosters = Array.from(byKey.values());
          }

          if (needsRebuild && typeof festivalStore._rebuildProgrammeParticipantsFromAllocations === 'function') {
            festivalStore._rebuildProgrammeParticipantsFromAllocations(festivalStore.data);
          }
        } catch (cloudErr) {
          console.warn('QR Verification live cloud hydration warning:', cloudErr);
        }
      }

      // 5. Build enriched On-Stage, Off-Stage, General, Published Results & My Result Posters snapshot
      try {
        const snap = buildCandidateSnapshot(foundStudent);
        setScheduleData(snap.scheduleData);
        setResults(snap.results);
        setStudentPosters(snap.posters);
      } catch (err) {
        console.warn('Could not load candidate competitions:', err);
      }

    } catch (err) {
      console.error('Participant verification error:', err);
      setErrorTitle('Verification Failed');
      setError(err.message || 'Verification could not be processed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F3E9] text-[#1C1917] font-sans">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-xs">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => {
              if (onNavigateHome) onNavigateHome();
              else window.location.hash = '#home';
            }}
            className="flex items-center gap-2 text-xs font-bold text-stone-600 hover:text-[#A91F35] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Festival Home</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-500">
              Live Secure Verification
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {isLoading ? (
          <div className="py-24 text-center space-y-4">
            <RefreshCw className="w-8 h-8 text-[#A91F35] animate-spin mx-auto" />
            <div className="text-sm font-bold text-stone-700">Verifying Participant Credentials...</div>
            <p className="text-xs text-stone-500">Checking official festival records & stage schedule.</p>
          </div>
        ) : error ? (
          <div className="p-8 sm:p-12 rounded-3xl bg-white border border-red-200 shadow-sm text-center space-y-4 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black text-stone-900 tracking-tight">{errorTitle || 'Verification Alert'}</h2>
            <p className="text-xs text-stone-600 leading-relaxed max-w-md mx-auto">{error}</p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                onClick={loadParticipant}
                className="px-5 py-2.5 rounded-2xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#851627] transition-all"
              >
                Retry Verification
              </button>
              <button
                onClick={() => {
                  if (onNavigateHome) onNavigateHome();
                  else window.location.hash = '#home';
                }}
                className="px-5 py-2.5 rounded-2xl bg-stone-100 text-stone-800 text-xs font-bold hover:bg-stone-200 transition-all"
              >
                Festival Home
              </button>
            </div>
          </div>
        ) : participant && (
          <div className="space-y-6">
            {/* Verification Success Hero Banner */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8E1729] via-[#A91F35] to-[#6F101E] text-white p-6 sm:p-8 shadow-xl">
              {/* Background ambient accents */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-6 border-b border-white/15">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold mb-3">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>OFFICIALLY VERIFIED CANDIDATE</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                    {participant.name || participant.fullName}
                  </h1>
                  <p className="text-xs text-stone-300 font-mono mt-1">
                    Candidate ID: {participant.id} • Issued for DALENZIA FEST 2K26
                  </p>
                </div>

                {/* Chest Number Badge */}
                <div className="shrink-0 flex flex-col items-center justify-center px-6 py-4 rounded-2xl bg-black/40 border-2 border-[#E5A91A] shadow-lg">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#E5A91A]">
                    CHEST NO
                  </span>
                  <span className="text-3xl sm:text-4xl font-black font-mono text-white mt-0.5">
                    {String(participant.chestNo || '').replace(/^C-/, '')}
                  </span>
                </div>
              </div>

              {/* Participant Badges Grid */}
              <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-3 pt-6 text-xs">
                {/* Squad */}
                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                  <div className="text-[10px] uppercase font-bold text-[#E5A91A] tracking-wider">Assigned Squad</div>
                  <div className="text-sm font-black text-white mt-0.5">{participant.teamName || participant.team || 'HIKMORA'}</div>
                </div>

                {/* Category */}
                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                  <div className="text-[10px] uppercase font-bold text-stone-300 tracking-wider">Category</div>
                  <div className="text-sm font-bold text-white mt-0.5">{participant.classCategory || participant.category || 'Senior'}</div>
                </div>

                {/* Institution */}
                <div className="col-span-2 sm:col-span-1 p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                  <div className="text-[10px] uppercase font-bold text-stone-300 tracking-wider">Institution</div>
                  <div className="text-xs font-semibold text-white mt-0.5 truncate">{participant.institution || 'Dalailussunna Dars'}</div>
                </div>
              </div>
            </div>

            {/* SECTION 1: Today's Scheduled Events */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#A91F35]" />
                  <h2 className="text-base font-black text-stone-900">Today's Scheduled Events</h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  {scheduleData.today.length} Events Active
                </span>
              </div>

              {scheduleData.today.length > 0 ? (
                <div className="space-y-3">
                  {scheduleData.today.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="font-bold text-stone-900 text-sm truncate">{item.title || item.competitionTitle || item.name}</div>
                        <div className="text-xs text-stone-500 flex items-center gap-3 mt-1">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#A91F35]" />
                            {item.venue || item.stage || 'Main Arena'}
                          </span>
                          <span>•</span>
                          <span>{item.time || item.startTime || 'Schedule Confirmed'}</span>
                        </div>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800">
                        {item.status || 'Scheduled'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-stone-500">
                  No stage calls currently ongoing for this candidate today. Check enrolled competitions below.
                </div>
              )}
            </div>

            {/* Quick Summary Strip: On-Stage, Off-Stage, General, Completed, Result Posters */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { label: 'On-Stage', value: (scheduleData.onStage || []).length, tone: 'text-[#A91F35] bg-white border-[#A91F35]/20' },
                { label: 'Off-Stage', value: (scheduleData.offStage || []).length, tone: 'text-amber-800 bg-white border-amber-300/70' },
                { label: 'General', value: (scheduleData.general || []).length, tone: 'text-stone-800 bg-white border-stone-300' },
                { label: 'Completed', value: (scheduleData.previous || []).length, tone: 'text-emerald-800 bg-white border-emerald-200' },
                { label: 'My Posters', value: studentPosters.length, tone: 'text-[#A91F35] bg-[#FAF7F0] border-[#E6A916]/60' }
              ].map((stat) => (
                <div key={stat.label} className={`rounded-2xl border p-3 text-center shadow-2xs ${stat.tone}`}>
                  <div className="text-xl font-black font-mono">{stat.value}</div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500 mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>

            {/* SECTION 2: Enrolled Competitions — Separated On-Stage, Off-Stage & General */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#E5A91A]" />
                  <h2 className="text-base font-black text-stone-900">Enrolled Programmes &amp; Schedule</h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-stone-100 text-stone-600">
                  {scheduleData.allCompetitions.length} Enrolled
                </span>
              </div>

              {scheduleData.allCompetitions.length > 0 ? (
                <div className="space-y-5">
                  {/* On-Stage Programmes */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#A91F35]">
                        On-Stage Programmes
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#A91F35]/10 text-[#A91F35]">
                        {(scheduleData.onStage || []).length}
                      </span>
                    </div>
                    {(scheduleData.onStage || []).length > 0 ? (
                      <div className="space-y-2">
                        {scheduleData.onStage.map((comp, idx) => (
                          <div key={`on-${idx}`} className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#A91F35]/15 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-stone-900">
                                {comp.title || comp.name || comp.competitionTitle}
                                {comp.code && <span className="ml-1.5 font-mono text-[10px] text-stone-400">({comp.code})</span>}
                              </div>
                              <div className="text-[11px] text-stone-600 mt-0.5">
                                Stage: <strong>{comp.schedVenue || 'To Be Announced'}</strong>
                                {comp.schedDate ? ` • ${comp.schedDate}` : ''}
                                {comp.timeDisplay ? ` • ${comp.timeDisplay}` : ''}
                              </div>
                            </div>
                            <span className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${comp.statusBadge?.cls || 'bg-stone-100 text-stone-600 border-stone-200'}`}>
                              {comp.statusBadge?.label || 'Scheduled'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-stone-50 text-[11px] text-stone-500">
                        No On-Stage programmes enrolled.
                      </div>
                    )}
                  </div>

                  {/* Off-Stage Programmes */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-800">
                        Off-Stage Programmes
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                        {(scheduleData.offStage || []).length}
                      </span>
                    </div>
                    {(scheduleData.offStage || []).length > 0 ? (
                      <div className="space-y-2">
                        {scheduleData.offStage.map((comp, idx) => (
                          <div key={`off-${idx}`} className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-stone-900">
                                {comp.title || comp.name || comp.competitionTitle}
                                {comp.code && <span className="ml-1.5 font-mono text-[10px] text-stone-400">({comp.code})</span>}
                              </div>
                              <div className="text-[11px] text-stone-600 mt-0.5">
                                Venue: <strong>{comp.schedVenue || 'To Be Announced'}</strong>
                                {comp.schedDate ? ` • ${comp.schedDate}` : ''}
                                {comp.schedReporting ? ` • Reporting: ${comp.schedReporting}` : ''}
                                {comp.timeDisplay ? ` • ${comp.timeDisplay}` : ''}
                              </div>
                            </div>
                            <span className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${comp.statusBadge?.cls || 'bg-amber-100 text-amber-900 border-amber-200'}`}>
                              {comp.statusBadge?.label || 'Scheduled'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-stone-50 text-[11px] text-stone-500">
                        No Off-Stage programmes enrolled.
                      </div>
                    )}
                  </div>

                  {/* General Programmes (Separate Section) */}
                  <div className="space-y-2.5 pt-2 border-t border-stone-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-stone-800">
                        General Programmes
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-800">
                        {(scheduleData.general || []).length}
                      </span>
                    </div>
                    {(scheduleData.general || []).length > 0 ? (
                      <div className="space-y-2">
                        {scheduleData.general.map((comp, idx) => (
                          <div key={`gen-${idx}`} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-stone-900 flex flex-wrap items-center gap-1.5">
                                <span>{comp.title || comp.name || comp.competitionTitle}</span>
                                {comp.groupLabel && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#A91F35]/10 text-[#A91F35] text-[10px] font-black">
                                    {comp.groupLabel}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-stone-600 mt-0.5">
                                {comp.type || 'General'} • Venue: <strong>{comp.schedVenue || 'To Be Announced'}</strong>
                                {comp.schedDate ? ` • ${comp.schedDate}` : ''}
                                {comp.timeDisplay ? ` • ${comp.timeDisplay}` : ''}
                              </div>
                            </div>
                            <span className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${comp.statusBadge?.cls || 'bg-stone-100 text-stone-700 border-stone-200'}`}>
                              {comp.statusBadge?.label || 'Enrolled'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-stone-50 text-[11px] text-stone-500">
                        No General Programmes enrolled.
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center bg-stone-50 rounded-2xl border border-dashed border-stone-200 space-y-1">
                  <Trophy className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <div className="text-xs font-black text-stone-800 uppercase tracking-wide">
                    No Competitions Enrolled Yet
                  </div>
                  <p className="text-[11px] text-stone-500">
                    This candidate has no confirmed competition registrations in the database.
                  </p>
                </div>
              )}
            </div>

            {/* SECTION 2B: Upcoming & Prior Programme Schedules (If applicable) */}
            {scheduleData.upcoming && scheduleData.upcoming.length > 0 && (
              <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-600" />
                    <h2 className="text-base font-black text-stone-900">Upcoming Festival Programmes</h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-purple-50 text-purple-800 border border-purple-200">
                    {scheduleData.upcoming.length} Future Items
                  </span>
                </div>
                <div className="space-y-3">
                  {scheduleData.upcoming.map((comp, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-purple-50/40 border border-purple-100 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-stone-900">{comp.title || comp.name || comp.competitionTitle}</div>
                        <div className="text-[11px] text-stone-500 mt-0.5">
                          Date: <strong>{comp.date || 'Day 2 / Day 3'}</strong> • Stage: {comp.venue || comp.stage || 'To Be Announced'} ({comp.time || 'Scheduled'})
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-purple-100 text-purple-800">
                        Upcoming
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 2C: Previous-Day / Concluded Programmes (Where available) */}
            {scheduleData.previous && scheduleData.previous.length > 0 && (
              <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                    <h2 className="text-base font-black text-stone-900">Concluded Programmes & Past Events</h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {scheduleData.previous.length} Evaluated
                  </span>
                </div>
                <div className="space-y-3">
                  {scheduleData.previous.map((comp, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-emerald-50/30 border border-emerald-100 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-stone-900">{comp.title || comp.name || comp.competitionTitle}</div>
                        <div className="text-[11px] text-stone-500 mt-0.5">
                          Status: Evaluated by Jury • Stage: {comp.venue || comp.stage || 'Arena'}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        Completed
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 3: Officially Published Results */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  <h2 className="text-base font-black text-stone-900">Published Results & Recognitions</h2>
                </div>
              </div>

              {results.length > 0 ? (
                <div className="space-y-3">
                  {results.map((res, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-stone-900 text-xs">{res.programmeName || res.competitionTitle}</div>
                        <div className="text-[11px] text-amber-900 mt-0.5">
                          {res.grade ? `Grade: ${res.grade} • ` : ''}Points: {res.points ?? 0}
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-xl text-xs font-black bg-amber-500 text-stone-900">
                        {res.position || 'Rank Secured'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-stone-50 border border-dashed border-stone-300 text-center text-xs text-stone-500">
                  Competition results are verified and published live by the judging committee after stage completion.
                </div>
              )}
            </div>

            {/* SECTION 4: My Result Posters (Strictly Scoped to Verified Student) */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#A91F35]" />
                  <h2 className="text-base font-black text-stone-900">My Result Posters</h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#A91F35]/10 text-[#A91F35]">
                  {studentPosters.length} {studentPosters.length === 1 ? 'Poster' : 'Posters'}
                </span>
              </div>

              <OfficialResultPosterGrid
                posters={studentPosters}
                compact
                emptyTitle="No Personal Result Posters Yet"
                emptyDescription="Once your competition results are officially verified and published, your personalized 1080 × 1440 px result posters will appear here for viewing and download."
              />
            </div>

            {/* Festival Security Footer Stamp */}
            <div className="p-5 rounded-3xl bg-stone-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3 text-center sm:text-left">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-stone-900 flex items-center justify-center font-black">
                  DF
                </div>
                <div>
                  <div className="font-bold text-amber-400">DALAILUSSUNNA DARS • NUEVA ERA</div>
                  <div className="text-[10px] text-stone-400">Venue: Masjidul Liwah, Kandu Bazaar, Ayiroor</div>
                </div>
              </div>

              <button
                onClick={() => {
                  if (onNavigateHome) onNavigateHome();
                  else window.location.hash = '#home';
                }}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all text-xs"
              >
                Go to Festival Portal &rarr;
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
