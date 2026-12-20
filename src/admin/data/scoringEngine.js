/**
 * DALENZIA FEST 2K26 — CENTRALIZED RESULT CALCULATION & RULE VALIDATION ENGINE
 * Single Source of Truth for:
 *   - Category & Programme Classification Rules (Sub Junior, Junior, Senior, General)
 *   - Participation Eligibility & Limits (4+5 SubJunior, 5+6 Junior/Senior, Team 3 Ind / 2 Grp)
 *   - Mark Validation & Grade Allocation (Official grades: A+, A, B, C — active only when Admin confirms thresholds/points)
 *   - Tie Detection & Handling
 *   - Position Points (Individual: 5-3-1, Group/General: 15-10-5 from scoringConfig)
 *   - Standings & Leaderboard Aggregation (Strictly from APPROVED / Published results, zero double-counting)
 */

export const OFFICIAL_STUDENT_CATEGORIES = ['Sub Junior', 'Junior', 'Senior'];
export const OFFICIAL_ALL_CATEGORIES = ['Sub Junior', 'Junior', 'Senior', 'General', 'Students'];
export const OFFICIAL_CLASSIFICATIONS = ['Stage', 'Off Stage', 'General'];
export const OFFICIAL_APPROVED_STATUSES = ['APPROVED', 'PUBLISHED', 'Approved', 'Published', 'Verified'];

/**
 * Canonical official team ID resolver:
 *   team-1 -> NAJMOVA (legacy: DAZZLERS, VICTORIA)
 *   team-2 -> HIKMORA (legacy: DYNAMOS, PHOENIX)
 */
export function normalizeOfficialTeamId(teamId, rawName = '') {
  const id = String(teamId || '').trim().toLowerCase();
  const s = String(rawName || '').trim().toLowerCase();
  if (
    id === 'team-1' ||
    s.includes('najmova') ||
    s.includes('victoria') ||
    s.includes('dazzler') ||
    s === 'team 1' ||
    s === 'njm'
  ) {
    return 'team-1';
  }
  if (
    id === 'team-2' ||
    s.includes('hikmora') ||
    s.includes('phoenix') ||
    s.includes('dynamo') ||
    s === 'team 2' ||
    s === 'hkm'
  ) {
    return 'team-2';
  }
  return teamId || null;
}

/**
 * Canonical official team display name resolver — guarantees legacy names
 * (DAZZLERS, DYNAMOS, VICTORIA, PHOENIX) are NEVER rendered in active UI/PDFs.
 */
export function normalizeOfficialTeamName(teamId, rawName = '') {
  const canonicalId = normalizeOfficialTeamId(teamId, rawName);
  if (canonicalId === 'team-1') return 'NAJMOVA';
  if (canonicalId === 'team-2') return 'HIKMORA';
  const cleaned = String(rawName || '').trim();
  return cleaned || '-';
}
const DEPRECATED_ARENA_CATEGORIES = new Set([
  'literary arena',
  'islamic heritage',
  'public speaking',
  'visual arts',
  'media & cultural'
]);

/**
 * Normalize legacy or hyphenated category names to official Charter 2K26 labels.
 * Optionally migrates deprecated 'Minor' to 'Sub Junior' when migrateLegacy=true.
 */
export function normalizeCategoryName(category, { migrateLegacy = false } = {}) {
  const raw = String(category || '').trim();
  const compact = raw.toLowerCase().replace(/[\s_-]/g, '');
  if (compact === 'subjunior') return 'Sub Junior';
  if (compact === 'junior') return 'Junior';
  if (compact === 'senior') return 'Senior';
  if (compact === 'students' || compact === 'student') return 'Students';
  if (compact === 'general' || compact === 'open' || compact === 'team') return 'General';
  if (compact === 'minor') return migrateLegacy ? 'Sub Junior' : 'Minor';
  if (DEPRECATED_ARENA_CATEGORIES.has(raw.toLowerCase())) {
    return migrateLegacy ? 'Senior' : raw;
  }
  return raw || 'Sub Junior';
}

/**
 * Normalize programme competition type/classification: 'Stage' | 'Off Stage'
 * (Preserves On Stage / Off Stage for General category programmes as well!)
 */
export function normalizeClassification(classification, category) {
  const c = String(classification || '').trim().toLowerCase().replace(/[\s_-]/g, '');
  if (c === 'offstage') return 'Off Stage';
  if (c === 'stage' || c === 'onstage') return 'Stage';
  if (c === 'general') return 'General';
  const cat = normalizeCategoryName(category);
  if (cat === 'General') return 'Stage';
  return 'Stage';
}

/**
 * Resolve competition taxonomy into explicit competitionCategory ('STUDENTS' | 'GENERAL')
 * and studentAgeCategory ('Sub Junior' | 'Junior' | 'Senior' | null).
 */
export function resolveCompetitionTaxonomy(competition = {}) {
  const rawCat = normalizeCategoryName(competition?.category, { migrateLegacy: true });
  const rawCompCat = String(competition?.competitionCategory || '').trim().toUpperCase();
  const rawCls = String(competition?.classification || competition?.format || '').trim().toLowerCase().replace(/[\s_-]/g, '');
  const isGeneral = rawCompCat === 'GENERAL' || rawCat === 'General' || rawCls === 'general';

  const normalizedCls = normalizeClassification(competition?.classification || competition?.format, isGeneral ? 'General' : rawCat);
  const safeCls = normalizedCls === 'General'
    ? (String(competition?.format || '').trim().toLowerCase() === 'off stage' ? 'Off Stage' : 'Stage')
    : normalizedCls;

  if (isGeneral) {
    return {
      competitionCategory: 'GENERAL',
      studentAgeCategory: null,
      category: 'General',
      classification: safeCls
    };
  }

  const rawAge = competition?.studentAgeCategory
    ? normalizeCategoryName(competition.studentAgeCategory, { migrateLegacy: true })
    : '';
  const ageCat = OFFICIAL_STUDENT_CATEGORIES.includes(rawAge)
    ? rawAge
    : (OFFICIAL_STUDENT_CATEGORIES.includes(rawCat) ? rawCat : null);

  return {
    competitionCategory: 'STUDENTS',
    studentAgeCategory: ageCat,
    category: ageCat || 'Students',
    classification: safeCls
  };
}

export function isTalkMasterArabicProgramme(item = {}) {
  if (!item) return false;
  const code = String(item.code || item.competitionCode || '').trim().toUpperCase();
  const id = String(item.id || item.competitionId || '').trim().toUpperCase();
  const title = String(item.title || item.name || item.competitionTitle || '').trim().toLowerCase();
  return code === 'GEN-14' || id === 'PRG-GEN-14' || title === 'talk master arabic' || Boolean(item.allowTwoTeamEntries);
}

/**
 * Determine whether a programme or competition uses Group/Team scoring & membership rules.
 * Respects explicit Individual participation type even under General student category.
 */
export function isGroupOrGeneralProgramme(item = {}) {
  if (!item) return false;
  const type = String(item.type || item.eventType || item.participationType || '').trim().toLowerCase();
  if (type === 'individual') return false;
  if (type === 'group' || type === 'team' || type === 'general') return true;
  const tax = resolveCompetitionTaxonomy(item);
  const cls = String(item.classification || '').trim().toLowerCase();
  if (tax.competitionCategory === 'GENERAL' || cls === 'general') return true;
  return false;
}

/**
 * Determine strictly whether a competition qualifies for SUB JUNIOR / JUNIOR / SENIOR
 * Individual Champion calculation:
 * - Published STUDENTS – ON STAGE or STUDENTS – OFF STAGE only
 * - Individual participation type only (no Group / Team / General items)
 */
export function isEligibleChampionCompetition(competition = {}) {
  if (!competition) return { eligible: false, ageCategory: null, classification: null };
  if (isGroupOrGeneralProgramme(competition)) {
    return { eligible: false, ageCategory: null, classification: null };
  }
  const pType = String(competition.participationType || competition.type || competition.eventType || 'Individual').trim().toLowerCase();
  if (pType === 'group' || pType === 'team' || pType === 'general') {
    return { eligible: false, ageCategory: null, classification: null };
  }
  const tax = resolveCompetitionTaxonomy(competition);
  const validAgeCat = ['Sub Junior', 'Junior', 'Senior'].includes(tax.studentAgeCategory) ? tax.studentAgeCategory : null;
  const validCls = tax.classification === 'Stage' || tax.classification === 'Off Stage' ? tax.classification : null;
  const eligible = tax.competitionCategory === 'STUDENTS' && Boolean(validAgeCat) && Boolean(validCls);
  return { eligible, ageCategory: validAgeCat, classification: validCls };
}

function formatOfficialChampionTeamDisplay(rawTeamName, teamId = '') {
  const s = String(rawTeamName || '').trim().toLowerCase();
  if (teamId === 'team-2' || s.includes('hikmora') || s.includes('phoenix') || s.includes('dynamo') || s === 'team 2') {
    return { teamId: teamId || 'team-2', teamName: 'HIKMORA', teamDisplayName: 'HIKMORA (حكمة)', arabicName: 'حكمة' };
  }
  if (teamId === 'team-1' || s.includes('najmova') || s.includes('victoria') || s.includes('dazzler') || s === 'team 1') {
    return { teamId: teamId || 'team-1', teamName: 'NAJMOVA', teamDisplayName: 'NAJMOVA (نجم)', arabicName: 'نجم' };
  }
  const cleanName = rawTeamName ? String(rawTeamName).trim() : 'Unassigned';
  return { teamId: teamId || '', teamName: cleanName, teamDisplayName: cleanName, arabicName: '' };
}

/**
 * Resolve eligible team IDs for a competition based on eligibleTeamIds and eligibility string.
 */
export function resolveEligibleTeamIds(competition = {}) {
  if (Array.isArray(competition.eligibleTeamIds) && competition.eligibleTeamIds.length > 0) {
    return competition.eligibleTeamIds.map((t) => String(t).trim()).filter(Boolean);
  }
  const elig = String(competition.eligibility || '').trim().toLowerCase();
  const isTeam1 = (elig.includes('victoria') || elig.includes('najmova')) || elig.includes('dazzler');
  const isTeam2 = (elig.includes('phoenix') || elig.includes('hikmora')) || elig.includes('dynamo');
  if (isTeam1 && !isTeam2) return ['team-1'];
  if (isTeam2 && !isTeam1) return ['team-2'];
  return ['team-1', 'team-2'];
}

/**
 * Safely read current position point rules from scoringConfig.
 */
export function getPositionPointsTable(scoringConfig = {}) {
  const pos = scoringConfig?.positionPoints || {};
  const ind = pos.individual || {};
  const grp = pos.group || {};
  return {
    individual: {
      1: Number.isFinite(Number(ind.first)) ? Number(ind.first) : 5,
      2: Number.isFinite(Number(ind.second)) ? Number(ind.second) : 3,
      3: Number.isFinite(Number(ind.third)) ? Number(ind.third) : 1,
    },
    group: {
      1: Number.isFinite(Number(grp.first)) ? Number(grp.first) : 15,
      2: Number.isFinite(Number(grp.second)) ? Number(grp.second) : 10,
      3: Number.isFinite(Number(grp.third)) ? Number(grp.third) : 5,
    },
  };
}

/**
 * Retrieve category-specific per-student Stage & Off-Stage entry limits.
 */
export function getStudentEntryLimits(category, scoringConfig = {}) {
  const normalized = normalizeCategoryName(category, { migrateLegacy: true });
  const byCat = scoringConfig?.entryLimits?.byCategory || {};
  const catRule = byCat[normalized] || {};

  if (normalized === 'Sub Junior') {
    return {
      maxStage: Number(catRule.maxStageItemsPerStudent ?? 4),
      maxOffStage: Number(catRule.maxOffStageItemsPerStudent ?? 5),
      maxEntriesPerTeamIndividual: Number(scoringConfig?.entryLimits?.maxEntriesPerTeamIndividual ?? 3),
      maxEntriesPerTeamGroup: Number(scoringConfig?.entryLimits?.maxEntriesPerTeamGroup ?? 2),
    };
  }
  if (normalized === 'Junior' || normalized === 'Senior') {
    return {
      maxStage: Number(catRule.maxStageItemsPerStudent ?? 5),
      maxOffStage: Number(catRule.maxOffStageItemsPerStudent ?? 6),
      maxEntriesPerTeamIndividual: Number(scoringConfig?.entryLimits?.maxEntriesPerTeamIndividual ?? 3),
      maxEntriesPerTeamGroup: Number(scoringConfig?.entryLimits?.maxEntriesPerTeamGroup ?? 2),
    };
  }
  return {
    maxStage: Number(scoringConfig?.entryLimits?.maxStageItemsPerStudent ?? 4),
    maxOffStage: Number(scoringConfig?.entryLimits?.maxOffStageItemsPerStudent ?? 5),
    maxEntriesPerTeamIndividual: Number(scoringConfig?.entryLimits?.maxEntriesPerTeamIndividual ?? 3),
    maxEntriesPerTeamGroup: Number(scoringConfig?.entryLimits?.maxEntriesPerTeamGroup ?? 2),
  };
}

/**
 * Compute official Grade (A+, A, B, C) and optional Grade Points from scoringConfig.
 * Never invents missing thresholds or point values: if minMarks are null, returns grade=null.
 */
export function calculateGradeForScore({
  rawMarks,
  maxMarks = 100,
  scoringConfig = {},
  isGroup = false,
  requiredMembers = null,
}) {
  const numericScore = Number(rawMarks);
  const numericMax = Number(maxMarks) > 0 ? Number(maxMarks) : 100;
  if (!Number.isFinite(numericScore) || numericScore < 0) {
    return {
      grade: null,
      gradePoints: 0,
      percentage: 0,
      hasConfiguredThresholds: false,
      gradePointsApplied: false,
      note: 'Invalid score',
    };
  }

  const percentage = Math.min(100, Math.max(0, (numericScore / numericMax) * 100));
  const grades = Array.isArray(scoringConfig?.grades) ? scoringConfig.grades : [];

  // Only grades with explicit numeric minMarks configured by Admin participate in matching
  const configuredGrades = grades
    .filter((g) => g && g.isActive !== false && g.minMarks !== null && g.minMarks !== undefined && Number.isFinite(Number(g.minMarks)))
    .sort((a, b) => Number(b.minMarks) - Number(a.minMarks));

  if (configuredGrades.length === 0) {
    return {
      grade: null,
      gradePoints: 0,
      percentage: Number(percentage.toFixed(2)),
      hasConfiguredThresholds: false,
      gradePointsApplied: false,
      note: 'Grade mark thresholds pending Admin confirmation',
    };
  }

  const matched = configuredGrades.find((g) => percentage >= Number(g.minMarks));
  const grade = matched ? matched.grade : 'No Grade';

  // Charter p.4 note: Group grade applies to >3 / 3+ members ("മൂന്നിലധികം അംഗങ്ങൾ") unless Admin overrides
  const twoMemberGroupBlocked =
    isGroup &&
    requiredMembers !== null &&
    requiredMembers !== undefined &&
    Number(requiredMembers) <= 2 &&
    scoringConfig?.gradeRules?.allowTwoMemberGroupGradePoints !== true;

  let gradePoints = 0;
  let gradePointsApplied = false;
  if (matched && scoringConfig?.isGradePointsActive === true && !twoMemberGroupBlocked) {
    const rawPt = isGroup ? matched.groupPoints : matched.individualPoints;
    if (rawPt !== null && rawPt !== undefined && Number.isFinite(Number(rawPt))) {
      gradePoints = Number(rawPt);
      gradePointsApplied = true;
    }
  }

  return {
    grade,
    gradePoints,
    percentage: Number(percentage.toFixed(2)),
    hasConfiguredThresholds: true,
    gradePointsApplied,
    note: twoMemberGroupBlocked
      ? '2-member General item grade points await Admin confirmation (Charter p.4 note)'
      : matched
        ? matched.label || matched.grade
        : 'Below configured minimum pass grade threshold',
  };
}

/**
 * Validate mark entries before judge submission or result calculation.
 */
export function validateMarkEntries(entries = [], { maxMarks = 100, isGroup = false } = {}) {
  const errors = [];
  const warnings = [];
  const maxAllowed = Number(maxMarks) > 0 ? Number(maxMarks) : 100;

  if (!Array.isArray(entries) || entries.length === 0) {
    errors.push('At least one scored participant/team entry is required before submitting.');
    return { isValid: false, errors, warnings };
  }

  const seenKeys = new Set();
  entries.forEach((entry, idx) => {
    const raw = entry.score ?? entry.totalScore ?? entry.total ?? entry.marks ?? entry.totalMarks;
    const label = entry.name || entry.studentName || entry.teamName || `Entry #${idx + 1}`;
    const num = Number(raw);

    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(num)) {
      errors.push(`${label}: Marks must be a valid number.`);
    } else if (num < 0 || num > maxAllowed) {
      errors.push(`${label}: Marks (${num}) must be between 0 and ${maxAllowed}.`);
    }

    const dedupeKey = isGroup
      ? `${entry.teamId || 'team'}::${entry.entryIndex || entry.entryId || entry.studentId || idx}`
      : `${entry.studentId || entry.chestNo || entry.codeLetter || label}`;

    if (seenKeys.has(dedupeKey)) {
      errors.push(`Duplicate mark entry detected for ${label}.`);
    }
    seenKeys.add(dedupeKey);

    if (isGroup && !entry.teamId) {
      warnings.push(`${label}: Missing explicit teamId reference.`);
    }
  });

  // Check duplicate numeric scores for ties (warning)
  const scoreMap = new Map();
  entries.forEach((entry) => {
    const num = Number(entry.score ?? entry.totalScore ?? entry.total ?? entry.marks ?? entry.totalMarks);
    if (Number.isFinite(num) && num > 0) {
      scoreMap.set(num, (scoreMap.get(num) || 0) + 1);
    }
  });
  scoreMap.forEach((count, scoreVal) => {
    if (count > 1) {
      warnings.push(`Tie detected at score ${scoreVal} (${count} entries tied).`);
    }
  });

  return { isValid: errors.length === 0, errors, warnings };
}

/**
 * Validate whether a student (or team entry) is eligible to register in a competition.
 * Supports:
 *   - Sub Junior: 4 Stage + 5 Off Stage
 *   - Junior / Senior: 5 Stage + 6 Off Stage
 *   - Team limit: max 3 per Individual competition, max 2 entries per Group/General competition
 */
export function validateParticipantRegistration({
  student,
  competition,
  allCompetitions = [],
  scoringConfig = {},
  isGroupLeaderOnly = false,
}) {
  if (!student) {
    return { allowed: false, reason: 'Student record not found.' };
  }
  if (!competition) {
    return { allowed: false, reason: 'Competition not found.' };
  }
  if (student.status === 'Inactive') {
    return { allowed: false, reason: `${student.name} is marked Inactive.` };
  }

  const isGroup = isGroupOrGeneralProgramme(competition);
  const taxonomy = resolveCompetitionTaxonomy(competition);
  const compCat = taxonomy.category;
  const stuCat = normalizeCategoryName(student.classCategory || student.category, { migrateLegacy: true });

  // Team applicability restriction (supports Dazzlers & Dynamos, Dazzlers Only, Dynamos Only)
  const eligibleTeams = resolveEligibleTeamIds(competition);
  if (student.teamId && eligibleTeams.length > 0 && !eligibleTeams.includes(student.teamId)) {
    return {
      allowed: false,
      reason: `Team applicability restriction: ${student.name} (${student.teamName || student.teamId}) is not eligible because "${competition.title || competition.name}" is configured for ${competition.eligibility || eligibleTeams.join(' & ')}.`,
    };
  }

  // Category eligibility check:
  // GENERAL competitions allow eligible students across Sub Junior, Junior, Senior without altering profile categories.
  // STUDENTS competitions strictly filter by their configured Student Age Category (Sub Junior / Junior / Senior).
  if (taxonomy.competitionCategory === 'GENERAL') {
    if (!OFFICIAL_STUDENT_CATEGORIES.includes(stuCat)) {
      return {
        allowed: false,
        reason: `${student.name} must belong to Sub Junior, Junior, or Senior to participate in this General competition.`,
      };
    }
  } else if (taxonomy.studentAgeCategory) {
    if (stuCat !== taxonomy.studentAgeCategory) {
      return {
        allowed: false,
        reason: `Category mismatch: ${student.name} is in ${stuCat}, whereas "${competition.title || competition.name}" is restricted to ${taxonomy.studentAgeCategory}.`,
      };
    }
  } else if (!OFFICIAL_STUDENT_CATEGORIES.includes(stuCat)) {
    return {
      allowed: false,
      reason: `${student.name} must belong to Sub Junior, Junior, or Senior to participate in this competition.`,
    };
  }

  const existingParticipants = Array.isArray(competition.participants) ? competition.participants : [];
  if (existingParticipants.some((p) => p.studentId === student.id)) {
    return { allowed: false, reason: `${student.name} is already registered in this programme.` };
  }

  // Team quota & official member capacity checks within this competition
  const teamId = student.teamId;
  const isGeneralGroup = taxonomy.competitionCategory === 'GENERAL' && isGroup;
  const limits = getStudentEntryLimits(stuCat, scoringConfig);
  const maxEntriesPerTeam = isGeneralGroup
    ? 2
    : (Number(competition.maxEntriesPerTeam) > 0
        ? Number(competition.maxEntriesPerTeam)
        : (String(competition.type || '').trim().toLowerCase() === 'team'
            ? 1
            : isGroup
              ? limits.maxEntriesPerTeamGroup
              : limits.maxEntriesPerTeamIndividual));

  if (teamId) {
    const teamEntries = existingParticipants.filter((p) => p.teamId === teamId);
    const existingGenEntries = isGeneralGroup && Array.isArray(competition.generalEntries)
      ? competition.generalEntries.filter((g) => g.teamId === teamId)
      : [];
    if (!isGroup) {
      if (teamEntries.length >= maxEntriesPerTeam) {
        return {
          allowed: false,
          reason: `Team entry limit reached: max ${maxEntriesPerTeam} entries per team in Individual items.`,
        };
      }
    } else if (isGeneralGroup) {
      if (teamEntries.length >= 2 || existingGenEntries.length >= 2) {
        return {
          allowed: false,
          reason: `Maximum 2 Group entries (Group A & Group B) are allowed per team for General Group items (${student.teamName || teamId}).`,
        };
      }
    } else {
      const reqMembers = Number(competition.requiredMembers || 0);
      if (isGroupLeaderOnly || reqMembers === 0) {
        if (maxEntriesPerTeam > 0 && teamEntries.length >= maxEntriesPerTeam) {
          return {
            allowed: false,
            reason: maxEntriesPerTeam === 1
              ? `Duplicate team registration prevented: ${student.teamName || teamId} already has a registered Group Leader entry for this Group item.`
              : `Team Group entry limit reached for ${student.teamName || teamId}: max ${maxEntriesPerTeam} Group Leader entries per team.`,
          };
        }
      } else if (reqMembers > 0 && teamEntries.length >= reqMembers * maxEntriesPerTeam) {
        return {
          allowed: false,
          reason: `Team member capacity reached for ${student.teamName || teamId}: max ${maxEntriesPerTeam} entr${maxEntriesPerTeam === 1 ? 'y' : 'ies'} (${reqMembers} members each = ${reqMembers * maxEntriesPerTeam} max).`,
        };
      }
      const capNum = Number(competition.maxParticipants || 0);
      if (capNum > 0 && existingParticipants.length >= capNum && maxEntriesPerTeam <= 0) {
        return {
          allowed: false,
          reason: `Programme participant capacity (${capNum}) has been reached.`,
        };
      }
    }
  }

  // Individual student Stage vs Off-Stage limits apply strictly to age-category programmes
  // (General category programmes allow cross-category participation separately from Sub Junior/Junior/Senior personal quotas)
  if (compCat !== 'General') {
    const targetCls = normalizeClassification(competition.classification || competition.format, compCat);
    let stageCount = 0;
    let offStageCount = 0;

    allCompetitions.forEach((c) => {
      if (isGroupOrGeneralProgramme(c) || resolveCompetitionTaxonomy(c).competitionCategory === 'GENERAL') return;
      const inComp = (c.participants || []).some((p) => p.studentId === student.id);
      if (!inComp) return;
      const cCls = normalizeClassification(c.classification || c.format, c.category);
      if (cCls === 'Off Stage') offStageCount += 1;
      else if (cCls === 'Stage') stageCount += 1;
    });

    if (targetCls === 'Stage' && stageCount >= limits.maxStage) {
      return {
        allowed: false,
        reason: `${stuCat} Stage limit reached: ${student.name} is already in ${stageCount}/${limits.maxStage} Stage items.`,
      };
    }
    if (targetCls === 'Off Stage' && offStageCount >= limits.maxOffStage) {
      return {
        allowed: false,
        reason: `${stuCat} Off-Stage limit reached: ${student.name} is already in ${offStageCount}/${limits.maxOffStage} Off-Stage items.`,
      };
    }
  }

  return { allowed: true, limits };
}

/**
 * Calculate ranked results, grades, position points, grade points, ties, and team point totals
 * for a single competition evaluation.
 */
export function calculateCompetitionResults({
  competition = {},
  scores = [],
  scoringConfig = {},
  teams = [],
  registeredStudents = [],
}) {
  const isGroup = isGroupOrGeneralProgramme(competition);
  const taxonomy = resolveCompetitionTaxonomy(competition);
  const usesGeneralPointsTable = isGroup || taxonomy.competitionCategory === 'GENERAL';
  const maxMarks = Number(competition.maxMarks || competition.totalMaxMarks || 100);
  const requiredMembers = competition.requiredMembers ?? null;
  const posTable = getPositionPointsTable(scoringConfig);
  const pointsMap = usesGeneralPointsTable ? posTable.group : posTable.individual;
  const tieMode = scoringConfig?.tieHandlingMode || 'FLAG_FOR_ADMIN';

  const teamLookup = new Map((teams || []).map((t) => [t.id, t]));
  const studentLookup = new Map((registeredStudents || []).map((s) => [s.id, s]));
  const studentByChestLookup = new Map();
  (registeredStudents || []).forEach((s) => {
    const rawChest = String(s.chestNo || '').trim().toUpperCase();
    if (!rawChest) return;
    studentByChestLookup.set(rawChest, s);
    studentByChestLookup.set(rawChest.replace(/^C-/, ''), s);
  });

  const taxForCalc = resolveCompetitionTaxonomy(competition);
  const isGeneralGroupCalc = taxForCalc.competitionCategory === 'GENERAL' && isGroup;

  // Normalize & enrich raw input scores
  const rawNormalized = (scores || []).map((item, idx) => {
    const chestKey = String(item.chestNo || item.leaderChestNo || '').trim().toUpperCase();
    const stu =
      (item.leaderStudentId ? studentLookup.get(item.leaderStudentId) : null) ||
      (item.studentId ? studentLookup.get(item.studentId) : null) ||
      (chestKey ? studentByChestLookup.get(chestKey) || studentByChestLookup.get(chestKey.replace(/^C-/, '')) : null);
    const resolvedStudentId = isGroup ? null : (item.studentId || stu?.id || null);
    const resolvedTeamId = item.teamId || stu?.teamId || null;
    const team = resolvedTeamId ? teamLookup.get(resolvedTeamId) : null;
    const resolvedTeamName = item.teamName || team?.name || stu?.teamName || 'Unassigned';
    const resolvedLeaderId = isGroup ? (item.leaderStudentId || item.studentId || stu?.id || null) : null;
    const resolvedLeaderName = isGroup ? (item.leaderName || stu?.name || item.studentName || null) : null;
    const resolvedLeaderChest = isGroup ? (item.leaderChestNo || stu?.chestNo || item.chestNo || '') : '';
    const rawScore = Number(item.score ?? item.totalScore ?? item.total ?? item.marks ?? item.totalMarks ?? 0);

    const resolvedEntryIndex = Number(item.entryIndex || 1);
    const resolvedGroupLabel = item.groupLabel || (resolvedEntryIndex === 2 ? 'Group B' : 'Group A');
    const resolvedGroupDisplayName = item.entryLabel || (
      resolvedLeaderName
        ? `${resolvedTeamName} — ${resolvedGroupLabel}: ${resolvedLeaderName}`
        : `${resolvedTeamName} — ${resolvedGroupLabel}`
    );

    return {
      ...item,
      studentId: resolvedStudentId,
      isTeamEntry: isGroup,
      isGroupEntry: isGroup,
      leaderStudentId: resolvedLeaderId,
      leaderName: resolvedLeaderName,
      leaderChestNo: resolvedLeaderChest,
      chestNo: isGroup ? (resolvedLeaderChest || item.chestNo || '') : (item.chestNo || stu?.chestNo || ''),
      codeLetter: item.codeLetter || '',
      groupLabel: isGroup ? resolvedGroupLabel : (item.groupLabel || null),
      name: isGroup
        ? resolvedGroupDisplayName
        : (item.name || item.studentName || stu?.name || resolvedTeamName || `Entry ${idx + 1}`),
      teamId: resolvedTeamId,
      teamName: resolvedTeamName,
      entryIndex: resolvedEntryIndex,
      entryLabel: isGroup ? resolvedGroupDisplayName : (item.entryLabel || null),
      memberIds: Array.isArray(item.memberIds) ? item.memberIds : [],
      memberNames: Array.isArray(item.memberNames) ? item.memberNames : [],
      totalScore: Number.isFinite(rawScore) ? Number(rawScore.toFixed(2)) : 0,
      criteriaScores: item.criteriaScores || {},
    };
  });

  // For General Group items, deduplicate strictly per (teamId + entryIndex) so Group A & Group B both rank cleanly
  const normalized = isGeneralGroupCalc
    ? Array.from(
        rawNormalized.reduce((m, row) => {
          const k = `${row.teamId || row.name}::${row.entryIndex || 1}`;
          if (!m.has(k) || row.totalScore > m.get(k).totalScore) m.set(k, row);
          return m;
        }, new Map()).values()
      )
    : rawNormalized;

  // Deterministic sort: highest score first; tie-breaker fallback by codeLetter/chestNo for display order
  const sorted = [...normalized].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return String(a.codeLetter || a.chestNo || a.name).localeCompare(String(b.codeLetter || b.chestNo || b.name));
  });

  // Assign standard competition ranking (1, 1, 3...) and detect ties
  const scoreGroups = new Map();
  sorted.forEach((row) => {
    const k = row.totalScore;
    if (!scoreGroups.has(k)) scoreGroups.set(k, []);
    scoreGroups.get(k).push(row);
  });

  const tieDetails = [];
  let currentRank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const row = sorted[i];
    const group = scoreGroups.get(row.totalScore) || [row];
    const isTied = group.length > 1 && row.totalScore > 0;

    if (i > 0 && row.totalScore < sorted[i - 1].totalScore) {
      currentRank = i + 1;
    }
    row.rank = currentRank;
    row.isTied = isTied;

    if (isTied && currentRank <= 3 && !tieDetails.some((t) => t.score === row.totalScore)) {
      tieDetails.push({
        rank: currentRank,
        score: row.totalScore,
        entries: group.map((g) => ({
          name: g.entryLabel || g.name,
          teamId: g.teamId,
          teamName: g.teamName,
          studentId: g.studentId,
        })),
      });
    }
  }

  // Calculate Position Points & Grades per row
  const teamPointsDelta = {};
  (teams || []).forEach((t) => {
    teamPointsDelta[t.id] = 0;
  });

  const computedEntries = sorted.map((row) => {
    const tieCount = (scoreGroups.get(row.totalScore) || [row]).length;
    let positionPoints = 0;

    if (row.totalScore > 0) {
      if (!row.isTied || tieMode === 'FULL_POINTS' || tieMode === 'FLAG_FOR_ADMIN') {
        positionPoints = pointsMap[row.rank] || 0;
      } else if (tieMode === 'SPLIT_POINTS') {
        let sum = 0;
        for (let r = row.rank; r < row.rank + tieCount; r++) {
          sum += pointsMap[r] || 0;
        }
        positionPoints = Number((sum / tieCount).toFixed(2));
      }
    }

    const gradeRes = calculateGradeForScore({
      rawMarks: row.totalScore,
      maxMarks,
      scoringConfig,
      isGroup,
      requiredMembers,
    });

    const totalPoints = Number((positionPoints + (gradeRes.gradePoints || 0)).toFixed(2));

    if (row.teamId) {
      teamPointsDelta[row.teamId] = Number(((teamPointsDelta[row.teamId] || 0) + totalPoints).toFixed(2));
    }

    return {
      ...row,
      isGroup,
      maxMarks,
      positionLabel:
        row.rank === 1 ? '1st Place' : row.rank === 2 ? '2nd Place' : row.rank === 3 ? '3rd Place' : `${row.rank}th Place`,
      positionPoints,
      grade: gradeRes.grade,
      gradePoints: gradeRes.gradePoints,
      gradePercentage: gradeRes.percentage,
      hasConfiguredGradeThresholds: gradeRes.hasConfiguredThresholds,
      gradePointsApplied: gradeRes.gradePointsApplied,
      gradeNote: gradeRes.note,
      totalPoints,
    };
  });

  const firstPlace = computedEntries.find((e) => e.rank === 1) || null;
  const secondPlace = computedEntries.find((e) => e.rank === 2) || null;
  const thirdPlace = computedEntries.find((e) => e.rank === 3) || null;

  return {
    competitionId: competition.id,
    competitionCode: competition.code || competition.competitionCode,
    competitionTitle: competition.title || competition.name || competition.competitionTitle,
    category: normalizeCategoryName(competition.category, { migrateLegacy: true }),
    classification: normalizeClassification(competition.classification || competition.format, competition.category),
    isGroup,
    maxMarks,
    requiredMembers,
    positionPointRule: isGroup ? posTable.group : posTable.individual,
    entries: computedEntries,
    winners: {
      first: firstPlace,
      second: secondPlace,
      third: thirdPlace,
    },
    hasTie: tieDetails.length > 0,
    tieDetails,
    tieHandlingMode: tieMode,
    isGradePointsActive: Boolean(scoringConfig?.isGradePointsActive),
    hasConfiguredGradeThresholds: computedEntries.some((e) => e.hasConfiguredGradeThresholds),
    teamPointsDelta,
  };
}

/**
 * Check if an evaluation or poster status is officially Approved / Published.
 */
export function isOfficiallyApprovedStatus(status) {
  if (!status) return false;
  const norm = String(status).trim().toLowerCase();
  return (
    norm === 'approved' ||
    norm === 'published' ||
    norm === 'verified' ||
    norm === 'approved by convener' ||
    norm === 'approved by admin'
  );
}

/**
 * Centralized aggregator calculating Team, Category, and Student leaderboards
 * strictly from APPROVED / Published competition evaluations (no double-counting).
 * Excludes reverted ('Correction Required') and cancelled ('Cancelled') competitions.
 */
export function calculateStandingsFromApprovedResults({
  teams = [],
  registeredStudents = [],
  submittedEvaluations = [],
  resultPosters = [],
  programmeAssignments = [],
  scoringConfig = {},
}) {
  const assignmentMap = new Map();
  (programmeAssignments || []).forEach((a) => {
    if (!a) return;
    if (a.id) assignmentMap.set(a.id, a);
    if (a.competitionId) assignmentMap.set(a.competitionId, a);
  });

  const isBlockedCompOrStatus = (comp, statusValue, isPubFlag) => {
    const compStatus = String(comp?.status || '').trim().toLowerCase();
    const compResStatus = String(comp?.resultStatus || '').trim().toLowerCase();
    const sNorm = String(statusValue || '').trim().toLowerCase();
    if (
      comp?.scoringSessionCancelled === true ||
      comp?.withdrawn === true ||
      compStatus === 'cancelled' ||
      compStatus === 'withdrawn' ||
      compResStatus === 'cancelled' ||
      compResStatus === 'withdrawn' ||
      compResStatus === 'unpublished' ||
      sNorm === 'cancelled' ||
      sNorm === 'withdrawn' ||
      sNorm === 'unpublished'
    ) {
      return true;
    }
    if (
      compStatus === 'correction required' ||
      compResStatus === 'correction required' ||
      sNorm === 'correction required' ||
      sNorm === 'reopened' ||
      sNorm === 'returned' ||
      sNorm === 'correction requested'
    ) {
      return true;
    }
    if (comp?.isPublished === false && (comp?.wasReverted === true || compStatus === 'correction required' || compResStatus === 'unpublished')) {
      return true;
    }
    if (isPubFlag === false) return true;
    return false;
  };

  const isGenuinelyPublishedRecord = (comp, statusValue, isPubFlag) => {
    if (isPubFlag === false || comp?.isPublished === false || comp?.isOfficialPublished === false) {
      return false;
    }
    const sNorm = String(statusValue || '').trim().toLowerCase();
    const compSt = String(comp?.status || '').trim().toLowerCase();
    const compResSt = String(comp?.resultStatus || '').trim().toLowerCase();
    return (
      isPubFlag === true ||
      comp?.isPublished === true ||
      comp?.isOfficialPublished === true ||
      sNorm === 'published' ||
      sNorm === 'officially published' ||
      compSt === 'published' ||
      compSt === 'officially published' ||
      compResSt === 'published' ||
      compResSt === 'officially published'
    );
  };

  const approvedByComp = new Map();

  // 0. Authoritative competition-level genuinely PUBLISHED records ONLY (APPROVED ≠ PUBLISHED)
  (programmeAssignments || []).forEach((comp) => {
    if (!comp) return;
    const compId = comp.competitionId || comp.id;
    if (!compId) return;
    if (isBlockedCompOrStatus(comp, comp.resultStatus || comp.status, comp.isPublished === false ? false : undefined)) {
      return;
    }
    if (!isGenuinelyPublishedRecord(comp, comp.resultStatus || comp.status, comp.isPublished)) {
      return;
    }
    const rawEntries = Array.isArray(comp.calculatedResults?.entries) ? comp.calculatedResults.entries : [];
    if (rawEntries.length === 0) return;
    approvedByComp.set(compId, {
      _ts: new Date(comp.publishedAt || comp.approvedAt || comp.updatedAt || 0).getTime(),
      competition: comp,
      scores: rawEntries,
      evaluation: {
        id: comp.latestEvaluationId || `CALC-${compId}`,
        approvedAt: comp.approvedAt || comp.publishedAt || '',
        publishedAt: comp.publishedAt || comp.approvedAt || '',
        isPublished: true,
        status: 'PUBLISHED'
      },
    });
  });

  // 1. Primary fallback: submittedEvaluations that are genuinely PUBLISHED
  (submittedEvaluations || []).forEach((ev) => {
    if (!ev || !ev.competitionId || ev.sessionCancelled === true) return;
    const compObj = assignmentMap.get(ev.competitionId);
    if (isBlockedCompOrStatus(compObj, ev.status, ev.isPublished)) return;
    if (!isGenuinelyPublishedRecord(compObj, ev.status, ev.isPublished)) return;
    if (approvedByComp.has(ev.competitionId)) return;

    const rawEntries = ev.calculatedEntries || ev.calculatedResults?.entries || ev.scores || [];
    if (rawEntries.length === 0) return;

    const comp = compObj || {
      id: ev.competitionId,
      code: ev.competitionCode,
      title: ev.competitionTitle,
      category: ev.category,
      classification: ev.classification,
      type: ev.type || (normalizeCategoryName(ev.category) === 'General' ? 'Group' : 'Individual'),
      requiredMembers: ev.requiredMembers ?? null,
      maxMarks: ev.maxMarks || 100,
    };

    const existing = approvedByComp.get(ev.competitionId);
    const ts = new Date(ev.approvedAt || ev.updatedAt || ev.submittedAt || 0).getTime();
    if (!existing || ts >= existing._ts) {
      approvedByComp.set(ev.competitionId, {
        _ts: ts,
        competition: comp,
        scores: rawEntries,
        evaluation: ev,
      });
    }
  });

  // 2. Published resultPosters fallback whose competitionId is not already represented above
  (resultPosters || []).forEach((poster) => {
    if (!poster || !poster.competitionId) return;
    const compObj = assignmentMap.get(poster.competitionId);
    if (isBlockedCompOrStatus(compObj, poster.status, poster.isPublished)) return;
    if (!isGenuinelyPublishedRecord(compObj, poster.status, poster.isPublished)) return;
    if (approvedByComp.has(poster.competitionId)) return;

    const posterCalcEntries = Array.isArray(poster.calculatedResults?.entries) ? poster.calculatedResults.entries : [];
    const legacyScores = posterCalcEntries.length > 0 ? posterCalcEntries : [];
    if (legacyScores.length === 0) {
      if (poster.firstPrize) {
        legacyScores.push({
          ...poster.firstPrize,
          score: poster.firstPrize.numericScore ?? poster.firstPrize.score ?? poster.firstPrize.totalScore ?? 90,
        });
      }
      if (poster.secondPrize) {
        legacyScores.push({
          ...poster.secondPrize,
          score: poster.secondPrize.numericScore ?? poster.secondPrize.score ?? poster.secondPrize.totalScore ?? 80,
        });
      }
      if (poster.thirdPrize) {
        legacyScores.push({
          ...poster.thirdPrize,
          score: poster.thirdPrize.numericScore ?? poster.thirdPrize.score ?? poster.thirdPrize.totalScore ?? 70,
        });
      }
    }
    if (legacyScores.length === 0) return;

    const comp = compObj || {
      id: poster.competitionId,
      code: poster.competitionCode,
      title: poster.competitionTitle,
      category: poster.category,
      classification: poster.classification,
      type: poster.type || (normalizeCategoryName(poster.category) === 'General' ? 'Group' : 'Individual'),
      maxMarks: poster.maxMarks || 100,
    };

    approvedByComp.set(poster.competitionId, {
      _ts: new Date(poster.publishedAt || 0).getTime(),
      competition: comp,
      scores: legacyScores,
      evaluation: poster,
    });
  });

  // Initialize accumulators
  const teamStatsMap = new Map();
  (teams || []).forEach((t) => {
    teamStatsMap.set(t.id, {
      id: t.id,
      name: t.name,
      displayName: t.displayName || t.name,
      code: t.code,
      color: t.color,
      leader: t.leader,
      asstLeader: t.asstLeader,
      points: 0,
      individualPoints: 0,
      groupGeneralPoints: 0,
      positionPoints: 0,
      gradePoints: 0,
      goldCount: 0,
      silverCount: 0,
      bronzeCount: 0,
      winsCount: 0,
      approvedCompetitionsCount: 0,
      categoryPoints: {
        'Sub Junior': 0,
        Junior: 0,
        Senior: 0,
        General: 0,
      },
    });
  });

  const studentStatsMap = new Map();
  (registeredStudents || []).forEach((s) => {
    studentStatsMap.set(s.id, {
      id: s.id,
      chestNo: s.chestNo,
      name: s.name,
      teamId: s.teamId,
      teamName: s.teamName,
      classCategory: normalizeCategoryName(s.classCategory || s.category, { migrateLegacy: true }),
      points: 0,
      individualPoints: 0,
      groupParticipations: 0,
      positionPoints: 0,
      gradePoints: 0,
      firstCount: 0,
      secondCount: 0,
      thirdCount: 0,
      championPoints: 0,
      championEventsCount: 0,
      championFirstCount: 0,
      championSecondCount: 0,
      championThirdCount: 0,
      championCompetitions: [],
      competitions: [],
    });
  });

  const computedCompetitions = [];
  const eligibleChampionCompIdsByCategory = {
    'Sub Junior': new Set(),
    Junior: new Set(),
    Senior: new Set(),
  };

  // Recompute cleanly across every unique approved competition
  approvedByComp.forEach(({ competition, scores, evaluation }) => {
    const calc = calculateCompetitionResults({
      competition,
      scores,
      scoringConfig,
      teams,
      registeredStudents,
    });
    const isOfficiallyPublishedResult =
      competition?.isPublished === true ||
      evaluation?.isPublished === true ||
      String(evaluation?.status || '').trim().toLowerCase() === 'published' ||
      String(competition?.resultStatus || '').trim().toLowerCase() === 'published' ||
      (competition?.isPublished !== false &&
        evaluation?.isPublished !== false &&
        isOfficiallyApprovedStatus(evaluation?.status || competition?.resultStatus || competition?.status));

    const champMeta = isEligibleChampionCompetition(competition);
    if (isOfficiallyPublishedResult && champMeta.eligible && eligibleChampionCompIdsByCategory[champMeta.ageCategory]) {
      eligibleChampionCompIdsByCategory[champMeta.ageCategory].add(calc.competitionId);
    }

    computedCompetitions.push({ ...calc, evaluationId: evaluation.id, approvedAt: evaluation.approvedAt || evaluation.publishedAt });

    const seenTeamsInComp = new Set();
    calc.entries.forEach((entry) => {
      if (entry.teamId && teamStatsMap.has(entry.teamId)) {
        const ts = teamStatsMap.get(entry.teamId);
        ts.points = Number((ts.points + entry.totalPoints).toFixed(2));
        ts.positionPoints = Number((ts.positionPoints + entry.positionPoints).toFixed(2));
        ts.gradePoints = Number((ts.gradePoints + entry.gradePoints).toFixed(2));
        if (calc.isGroup) {
          ts.groupGeneralPoints = Number((ts.groupGeneralPoints + entry.totalPoints).toFixed(2));
        } else {
          ts.individualPoints = Number((ts.individualPoints + entry.totalPoints).toFixed(2));
        }
        const catKey = calc.category in ts.categoryPoints ? calc.category : 'General';
        ts.categoryPoints[catKey] = Number(((ts.categoryPoints[catKey] || 0) + entry.totalPoints).toFixed(2));

        if (entry.totalScore > 0) {
          if (entry.rank === 1) {
            ts.goldCount += 1;
            ts.winsCount += 1;
          } else if (entry.rank === 2) {
            ts.silverCount += 1;
            ts.winsCount += 1;
          } else if (entry.rank === 3) {
            ts.bronzeCount += 1;
            ts.winsCount += 1;
          }
        }
        if (!seenTeamsInComp.has(entry.teamId)) {
          ts.approvedCompetitionsCount += 1;
          seenTeamsInComp.add(entry.teamId);
        }
      }

      // Attribute Individual points directly to Student only for eligible Students Individual events
      // (General Individual, Group, Pending, Cancelled, Reverted, and Kalaprathibha are strictly excluded from Champions)
      if (!calc.isGroup && entry.studentId && studentStatsMap.has(entry.studentId)) {
        const ss = studentStatsMap.get(entry.studentId);
        const isEligibleStudentComp = champMeta.eligible;

        if (isEligibleStudentComp && isOfficiallyPublishedResult && ss.classCategory === champMeta.ageCategory) {
          // Official DALENZIA Individual Points System (1st: 5 pts, 2nd: 3 pts, 3rd: 1 pt)
          const officialPosPts = entry.totalScore > 0
            ? (entry.rank === 1 ? 5 : entry.rank === 2 ? 3 : entry.rank === 3 ? 1 : 0)
            : 0;

          ss.championPoints = Number((ss.championPoints + officialPosPts).toFixed(2));
          ss.championEventsCount += 1;
          if (entry.totalScore > 0) {
            if (entry.rank === 1) ss.championFirstCount += 1;
            else if (entry.rank === 2) ss.championSecondCount += 1;
            else if (entry.rank === 3) ss.championThirdCount += 1;
          }
          ss.championCompetitions.push({
            competitionId: calc.competitionId,
            title: calc.competitionTitle,
            code: calc.competitionCode,
            category: champMeta.ageCategory,
            classification: champMeta.classification,
            score: entry.totalScore,
            maxMarks: calc.maxMarks,
            rank: entry.rank,
            positionLabel: entry.positionLabel,
            grade: entry.grade,
            individualPoints: officialPosPts,
          });
        }

        if (calc.category !== 'General') {
          ss.points = Number((ss.points + entry.totalPoints).toFixed(2));
          ss.individualPoints = Number((ss.individualPoints + entry.totalPoints).toFixed(2));
          ss.positionPoints = Number((ss.positionPoints + entry.positionPoints).toFixed(2));
          ss.gradePoints = Number((ss.gradePoints + entry.gradePoints).toFixed(2));
          if (entry.totalScore > 0) {
            if (entry.rank === 1) ss.firstCount += 1;
            else if (entry.rank === 2) ss.secondCount += 1;
            else if (entry.rank === 3) ss.thirdCount += 1;
          }
          ss.competitions.push({
            competitionId: calc.competitionId,
            title: calc.competitionTitle,
            code: calc.competitionCode,
            category: calc.category,
            classification: calc.classification,
            score: entry.totalScore,
            maxMarks: calc.maxMarks,
            rank: entry.rank,
            positionLabel: entry.positionLabel,
            grade: entry.grade,
            positionPoints: entry.positionPoints,
            gradePoints: entry.gradePoints,
            totalPoints: entry.totalPoints,
          });
        } else {
          // General Individual participation never enters Students Champion or age-category totals
          ss.competitions.push({
            competitionId: calc.competitionId,
            title: calc.competitionTitle,
            code: calc.competitionCode,
            category: 'General',
            classification: calc.classification,
            isGeneralIndividual: true,
            score: entry.totalScore,
            maxMarks: calc.maxMarks,
            rank: entry.rank,
            positionLabel: entry.positionLabel,
            grade: entry.grade,
            teamPointsAwarded: entry.totalPoints,
          });
        }
      } else if (calc.isGroup && Array.isArray(entry.memberIds) && entry.memberIds.length > 0) {
        entry.memberIds.forEach((mId) => {
          const ss = studentStatsMap.get(mId);
          if (ss) {
            ss.groupParticipations += 1;
            ss.competitions.push({
              competitionId: calc.competitionId,
              title: calc.competitionTitle,
              code: calc.competitionCode,
              category: 'General',
              classification: 'General',
              isGroup: true,
              entryLabel: entry.entryLabel || entry.name,
              score: entry.totalScore,
              maxMarks: calc.maxMarks,
              rank: entry.rank,
              positionLabel: entry.positionLabel,
              grade: entry.grade,
              teamPointsAwarded: entry.totalPoints,
            });
          }
        });
      }
    });
  });

  const teamStandings = Array.from(teamStatsMap.values())
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goldCount !== a.goldCount) return b.goldCount - a.goldCount;
      return b.silverCount - a.silverCount;
    })
    .map((t, idx) => ({ ...t, rank: idx + 1 }));

  const studentLeaderboard = Array.from(studentStatsMap.values())
    .sort((a, b) => {
      if (b.championPoints !== a.championPoints) return b.championPoints - a.championPoints;
      if (b.points !== a.points) return b.points - a.points;
      if (b.championFirstCount !== a.championFirstCount) return b.championFirstCount - a.championFirstCount;
      return b.championSecondCount - a.championSecondCount;
    });

  const categoryLeaderboard = {
    'Sub Junior': studentLeaderboard.filter((s) => s.classCategory === 'Sub Junior'),
    Junior: studentLeaderboard.filter((s) => s.classCategory === 'Junior'),
    Senior: studentLeaderboard.filter((s) => s.classCategory === 'Senior'),
  };

  // Build Official Category Champions (exact 3 age categories; Individual Students On Stage + Off Stage 5/3/1 only)
  const championCategorySpecs = [
    { category: 'Sub Junior', title: 'SUB JUNIOR CHAMPION' },
    { category: 'Junior', title: 'JUNIOR CHAMPION' },
    { category: 'Senior', title: 'SENIOR CHAMPION' },
  ];

  const categoryChampions = championCategorySpecs.map(({ category, title }) => {
    const eligibleCompetitionsCount = eligibleChampionCompIdsByCategory[category]?.size || 0;
    const categoryCandidates = Array.from(studentStatsMap.values())
      .filter((s) => s.classCategory === category && s.championPoints > 0)
      .sort((a, b) => b.championPoints - a.championPoints || String(a.chestNo || '').localeCompare(String(b.chestNo || '')));

    const formatCandidate = (s) => {
      const teamInfo = formatOfficialChampionTeamDisplay(s.teamName, s.teamId);
      return {
        id: s.id,
        name: s.name,
        chestNo: s.chestNo || '-',
        teamId: teamInfo.teamId,
        teamName: teamInfo.teamName,
        teamDisplayName: teamInfo.teamDisplayName,
        arabicTeamName: teamInfo.arabicName,
        points: s.championPoints,
        eligibleCompetitionsCount: s.championEventsCount || 0,
        categoryEligibleCompetitionsCount: eligibleCompetitionsCount,
        firstPlaces: s.championFirstCount || 0,
        secondPlaces: s.championSecondCount || 0,
        thirdPlaces: s.championThirdCount || 0,
        competitions: s.championCompetitions || [],
      };
    };

    if (categoryCandidates.length === 0) {
      return {
        category,
        title,
        status: 'AWAITING_RESULTS',
        champion: null,
        isTied: false,
        needsReview: false,
        tiedCandidates: [],
        topCandidates: [],
        eligibleCompetitionsCount,
        pointsSystem: 'INDIVIDUAL_5_3_1',
        tieHandlingMode: scoringConfig?.tieHandlingMode || 'FLAG_FOR_ADMIN',
      };
    }

    const topPoints = categoryCandidates[0].championPoints;
    const tiedAtTop = categoryCandidates.filter((s) => s.championPoints === topPoints);

    if (tiedAtTop.length > 1) {
      // Per official DALENZIA policy (no auto champion tie-break rule invented; flagged for Admin/Convener review)
      return {
        category,
        title,
        status: 'TIED_REVIEW_REQUIRED',
        champion: null,
        isTied: true,
        needsReview: true,
        tiedPoints: topPoints,
        tieMessage: `${tiedAtTop.length} candidates tied at ${topPoints} pts — Admin/Convener review required`,
        tiedCandidates: tiedAtTop.map(formatCandidate),
        topCandidates: categoryCandidates.slice(0, 5).map(formatCandidate),
        eligibleCompetitionsCount,
        pointsSystem: 'INDIVIDUAL_5_3_1',
        tieHandlingMode: scoringConfig?.tieHandlingMode || 'FLAG_FOR_ADMIN',
      };
    }

    return {
      category,
      title,
      status: 'DECLARED',
      champion: formatCandidate(tiedAtTop[0]),
      isTied: false,
      needsReview: false,
      tiedCandidates: [],
      topCandidates: categoryCandidates.slice(0, 3).map(formatCandidate),
      eligibleCompetitionsCount,
      pointsSystem: 'INDIVIDUAL_5_3_1',
      tieHandlingMode: scoringConfig?.tieHandlingMode || 'FLAG_FOR_ADMIN',
    };
  });

  return {
    teamStandings,
    studentLeaderboard,
    categoryLeaderboard,
    categoryChampions,
    computedCompetitions,
    approvedCompetitionCount: computedCompetitions.length,
  };
}
