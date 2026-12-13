import {
  OFFICIAL_CHARTER_METADATA,
  OFFICIAL_PROGRAMME_CATEGORIES,
  OFFICIAL_TEAMS,
  OFFICIAL_STAGES,
  OFFICIAL_SCORING_CONFIG,
  OFFICIAL_CHARTER_PROGRAMMES,
  OFFICIAL_CHARTER_STUDENT_TARGETS,
  OFFICIAL_CONFIRMED_FESTIVAL_EVENTS,
  createDefaultProgrammeAssignments
} from './officialCharterData.js';
import {
  OFFICIAL_STUDENT_CATEGORIES,
  OFFICIAL_ALL_CATEGORIES,
  OFFICIAL_CLASSIFICATIONS,
  normalizeCategoryName,
  normalizeClassification,
  normalizeOfficialTeamId,
  normalizeOfficialTeamName,
  resolveCompetitionTaxonomy,
  isGroupOrGeneralProgramme,
  isTalkMasterArabicProgramme,
  resolveEligibleTeamIds,
  getPositionPointsTable,
  getStudentEntryLimits,
  calculateGradeForScore,
  validateMarkEntries,
  validateParticipantRegistration,
  calculateCompetitionResults,
  isOfficiallyApprovedStatus,
  calculateStandingsFromApprovedResults
} from './scoringEngine.js';
import {
  OFFICIAL_GENERAL_TEAMS,
  OFFICIAL_GENERAL_PROGRAMME_TYPES,
  flattenOfficialGeneralEnrollments
} from './officialGeneralTeamEnrollments.js';
import {
  syncTeamToFirebase,
  syncStudentTeamAssignmentToFirebase,
  syncTeamAuditLogToFirebase,
  syncStudentToFirebase,
  deleteStudentFromFirebase,
  fetchStudentsFromFirebase,
  subscribeToStudents,
  syncScheduleToFirebase,
  deleteScheduleFromFirebase,
  syncCompetitionToFirebase,
  deleteCompetitionFromFirebase,
  fetchCompetitionsFromFirebase,
  syncEvaluationToFirebase,
  fetchEvaluationsFromFirebase,
  deleteEvaluationFromFirebase,
  syncPublishedResultToFirebase,
  fetchPublishedResultsFromFirebase,
  deletePublishedResultFromFirebase,
  syncScoringConfigToFirebase,
  syncCharterMigrationBackupToFirebase,
  subscribeToCompetitions,
  subscribeToEvaluations,
  subscribeToPublishedResults,
  subscribeToScoringConfig,
  subscribeToSchedules,
  syncCentralProgrammeToFirebase,
  deleteCentralProgrammeFromFirebase,
  subscribeToCentralProgrammes,
  syncCentralProgrammeReviewToFirebase,
  subscribeToCentralProgrammeReviews,
  syncCentralProgrammeHistoryToFirebase,
  syncCentralProgrammeBackupToFirebase,
  buildAllocationDocId,
  fetchStudentProgrammeAllocationsFromFirebase,
  syncStudentProgrammeAllocationToFirebase,
  deleteStudentProgrammeAllocationFromFirebase,
  purgeLegacyStudentProgrammeAllocationsInFirebase,
  subscribeToStudentProgrammeAllocations,
  REGISTRATION_LOCK_MESSAGE,
  fetchStudentProgrammeRegistrationLockFromFirebase,
  syncStudentProgrammeRegistrationLockToFirebase,
  subscribeToStudentProgrammeRegistrationLock,
  syncStageToFirebase,
  fetchStagesFromFirebase,
  deleteStageFromFirebase,
  subscribeToStages,
  syncStageControllerToFirebase,
  deleteStageControllerFromFirebase,
  fetchStageControllersFromFirebase,
  subscribeToStageControllers,
  syncOffStageScheduleToFirebase,
  fetchOffStageSchedulesFromFirebase,
  deleteOffStageScheduleFromFirebase,
  subscribeToOffStageSchedules,
  syncOffStageAttendanceToFirebase,
  fetchOffStageAttendanceFromFirebase,
  subscribeToOffStageAttendance,
  fetchSchedulesFromFirebase,
  syncStagesAndOffStageRegistryToConfig,
  fetchStagesAndOffStageRegistryFromConfig
} from '../../firebase/firebaseService.js';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../firebase/config.js';

// DALENZIA FEST 2K26 - CENTRAL FESTIVAL DATA ENGINE & STORE
// Single source of truth for Admin Portal, Judge Management, Judge Portal & Public Website Data Synchronization.

const STORAGE_KEY = 'dalenzia_fest_2k26_master_store_clean_v8';

export const FESTIVAL_DATE_CONFIG = {
  officialDate: '21, 22, 23 DECEMBER 2026',
  officialDateFormatted: '21, 22, 23 DECEMBER 2026',
  year: '2026',
  month: 'DECEMBER',
  days: ['21', '22', '23'],
  daysFormatted: '21, 22, 23',
  startDate: '2026-12-21',
  endDate: '2026-12-23',
  day1: 'Dec 21, 2026',
  day2: 'Dec 22, 2026',
  day3: 'Dec 23, 2026'
};

const CALENDAR_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const FESTIVAL_PROGRAMME_TYPES = [
  'Inauguration',
  'Welcome Speech',
  'Presidential Address',
  'Guest Speeches',
  'Cultural Programmes',
  'Special Performances',
  'Award Ceremony',
  'Closing Ceremony',
  'Other Non-Competition Festival Programme'
];

export function parseOffStageCalendarDate(rawDate) {
  const s = String(rawDate || '').trim();
  if (!s) return null;

  // Match strict ISO YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const dt = new Date(year, month, day);
    if (dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === day) {
      return dt;
    }
    return null;
  }

  // Match Month DD, YYYY (e.g. "Dec 15, 2026" or "December 15, 2026")
  const namedMatch = s.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (namedMatch) {
    const mKey = namedMatch[1].slice(0, 3).toLowerCase();
    const month = CALENDAR_MONTH_NAMES.findIndex(m => m.toLowerCase() === mKey);
    const day = Number(namedMatch[2]);
    const year = Number(namedMatch[3]);
    if (month !== -1) {
      const dt = new Date(year, month, day);
      if (dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === day) {
        return dt;
      }
    }
    return null;
  }

  // Strict fallback only if standard Month/Year date pattern parses cleanly without invalid day/month overflow
  if (/^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(s) || /^[A-Za-z]+\s+\d{1,2}\s+\d{4}$/.test(s)) {
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }
  }
  return null;
}

export function normalizeOffStageScheduleDate(rawDate) {
  const dt = parseOffStageCalendarDate(rawDate);
  if (!dt) return '';
  const m = CALENDAR_MONTH_NAMES[dt.getMonth()];
  const d = String(dt.getDate()).padStart(2, '0');
  const y = dt.getFullYear();
  return `${m} ${d}, ${y}`;
}

export function toOffStageIsoDate(rawDate) {
  const dt = parseOffStageCalendarDate(rawDate);
  if (!dt) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseScheduleTimeToMinutes(timeStr) {
  if (!timeStr) return null;
  const str = String(timeStr).trim();
  if (!str) return null;

  // Accept 12-hour ("09:30 AM", "2:05 pm") or 24-hour ("09:30", "14:45", "14:45:00")
  const match = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const ampm = (match[3] || '').toUpperCase();

  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  if (ampm) {
    if (hours < 1 || hours > 12) return null;
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
  } else if (hours < 0 || hours > 23) {
    return null;
  }

  return hours * 60 + minutes;
}

export function formatTime24To12(timeStr) {
  if (!timeStr) return '';
  const totalMins = parseScheduleTimeToMinutes(timeStr);
  if (totalMins === null) return String(timeStr).trim();
  const hours24 = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

export function to24HourTimeInput(timeStr) {
  const totalMins = parseScheduleTimeToMinutes(timeStr);
  if (totalMins === null) return '';
  const hours24 = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${String(hours24).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatOffStageTimeWindow({ reportingTime, startingTime, endingTime, startTime, endTime, time } = {}) {
  const rep = String(reportingTime || '').trim();
  const start = String(startingTime || startTime || '').trim();
  const end = String(endingTime || endTime || '').trim();
  const range = start && end ? `${start} – ${end}` : (start || String(time || '').trim());
  if (rep && range) return `${rep} | ${range}`;
  return range || rep || '';
}

export const INITIAL_ADMIN_USERS = [
  {
    id: 'ADM-01',
    name: 'Basim Aslam',
    designation: 'Lead System Architect & Developer',
    username: 'basim',
    loginUsername: 'basim@admin',
    email: 'basim@dalenziafest.in',
    phone: '+91 6282925271',
    role: 'MAIN_ADMIN',
    roleLabel: 'Developer & Super Administrator',
    password: '+91 6282925271',
    initialPassword: '+91 6282925271',
    passwordChanged: false,
    status: 'Active'
  },
  {
    id: 'ADM-02',
    name: 'Super Administrator',
    designation: 'Chief Control Centre Administrator',
    username: 'admin',
    loginUsername: 'admin@admin',
    email: 'admin@dalenziafest.in',
    phone: '+91 98470 10000',
    role: 'MAIN_ADMIN',
    roleLabel: 'Super Administrator',
    password: '+91 98470 10000',
    initialPassword: '+91 98470 10000',
    passwordChanged: false,
    status: 'Active'
  }
];

export const INITIAL_CONVENER_USER = {
  id: 'CNV-01',
  name: 'Irfan Eramangalam',
  username: 'irfan',
  loginUsername: 'irfan@convener',
  email: 'convener@dalenziafest.in',
  password: '+91 90481 31562',
  initialPassword: '+91 90481 31562',
  passwordChanged: false,
  role: 'CONVENER',
  roleLabel: 'Festival Convener',
  designation: 'Festival Convener',
  institution: 'Dalailussunna Dars, Ayiroor',
  phone: '+91 90481 31562',
  avatar: '/assets/dalenzia_fest_logo.png',
  lastLogin: '2026-12-21 08:00 AM',
  status: 'Active'
};

export const INITIAL_TEAM_LEADERS = [
  {
    id: 'TL-1',
    teamId: 'team-1',
    teamName: 'NAJMOVA',
    arabicName: 'نجم',
    teamColor: '#E6A916',
    name: 'NOUFAL',
    studentId: 'STU-1001',
    asstLeader: 'Hafiz Hassan',
    asstLeaderStudentId: 'STU-1002',
    username: 'noufal',
    loginUsername: 'noufal@teamleader',
    email: 'leader1@dalenziafest.in',
    alternateEmail: 'noufal@dalanzia.org',
    password: '+91 98471 20001',
    initialPassword: '+91 98471 20001',
    passwordChanged: false,
    phone: '+91 98471 20001',
    role: 'team_leader',
    status: 'Active'
  },
  {
    id: 'TL-2',
    teamId: 'team-2',
    teamName: 'HIKMORA',
    arabicName: 'حكمة',
    teamColor: '#A91F35',
    name: 'IRFAN',
    studentId: 'STU-1008',
    asstLeader: 'Hashim',
    asstLeaderStudentId: 'STU-1005',
    username: 'hashim',
    loginUsername: 'hashim@teamleader',
    email: 'leader2@dalenziafest.in',
    alternateEmail: 'hashim@dalanzia.org',
    password: '+91 98471 20002',
    initialPassword: '+91 98471 20002',
    passwordChanged: false,
    phone: '+91 98471 20002',
    role: 'team_leader',
    status: 'Active'
  }
];

export const INITIAL_TEAMS = OFFICIAL_TEAMS;

export const INITIAL_REGISTERED_STUDENTS = [
  {"id":"STU-1001","chestNo":"C-101","name":"Noufal","classCategory":"Senior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"+91 98471 20001","email":"noufal@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10","isLeader":true,"role":"Leader"},
  {"id":"STU-1002","chestNo":"C-102","name":"Hafiz Hassan","classCategory":"Senior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"hafiz.hassan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10","isAsstLeader":true,"role":"Asst Leader"},
  {"id":"STU-1003","chestNo":"C-103","name":"Binyamin","classCategory":"Senior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"binyamin@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1004","chestNo":"C-104","name":"Hafiz Sinan","classCategory":"Senior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"hafiz.sinan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1005","chestNo":"C-105","name":"Hashim","classCategory":"Senior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"+91 98471 20002","email":"hashim@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10","isLeader":true,"role":"Leader"},
  {"id":"STU-1006","chestNo":"C-106","name":"Aslam Sha","classCategory":"Senior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"aslam.sha@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1007","chestNo":"C-107","name":"Hussan","classCategory":"Senior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"hafiz.hussan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1008","chestNo":"C-108","name":"Irfan Edayyur","classCategory":"Senior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"irfan.edayur@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10","isAsstLeader":true,"role":"Asst Leader"},
  {"id":"STU-1009","chestNo":"C-109","name":"Midlaj P (Midlaj Kadampuzha)","classCategory":"Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"midlaj.p@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1010","chestNo":"C-110","name":"Sahal (Sahl)","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"sahal@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1011","chestNo":"C-111","name":"Shammas","classCategory":"Senior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"shammas@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1012","chestNo":"C-112","name":"Razeen","classCategory":"Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"razeen@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1013","chestNo":"C-113","name":"Sulthan","classCategory":"Senior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"sulthan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1014","chestNo":"C-114","name":"Rizwan","classCategory":"Senior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"rizwan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1015","chestNo":"C-115","name":"Husain Shinaf","classCategory":"Senior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"husain.shinaf@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1016","chestNo":"C-116","name":"Rayyan Razi","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"rayyan.razi@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1017","chestNo":"C-117","name":"Anshid T","classCategory":"Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"anshid.t@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1018","chestNo":"C-118","name":"Aflah P (Aflah Tirur)","classCategory":"Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"aflah.p@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1019","chestNo":"C-119","name":"Aflah AK","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"aflah.ak@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1020","chestNo":"C-120","name":"Athif","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"athif@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1021","chestNo":"C-121","name":"Midlaj M (Midlaj Manoor)","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"midlaj.m@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1022","chestNo":"C-122","name":"Fakih","classCategory":"Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"fakih@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1023","chestNo":"C-123","name":"Uvais","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"uvais@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1024","chestNo":"C-124","name":"Nihal","classCategory":"Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"nihal@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1025","chestNo":"C-125","name":"Ahnaf","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"ahnaf@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1026","chestNo":"C-126","name":"Anshid","classCategory":"Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"anshid@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1027","chestNo":"C-127","name":"Zayan","classCategory":"Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"zayan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1028","chestNo":"C-128","name":"Rifaee","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"rifaee@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1029","chestNo":"C-129","name":"Rizwan","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"rizwan.2@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1030","chestNo":"C-130","name":"Abdul Nasar","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"abdul.nasar@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1031","chestNo":"C-131","name":"Shaheen","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"shaheen@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1032","chestNo":"C-132","name":"Sayyid Dilbar","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"seyyid.dilbar@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1033","chestNo":"C-133","name":"Nusaih","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"nusaih@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1034","chestNo":"C-134","name":"Ali Akbar","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"ali.akbar@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1035","chestNo":"C-135","name":"Toufeeq","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"toufeeq@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1036","chestNo":"C-136","name":"Touheed","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"touheed@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1037","chestNo":"C-137","name":"Subhan","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"subhan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1038","chestNo":"C-138","name":"Farhan","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"farhan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1039","chestNo":"C-139","name":"Thahir","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"thahir@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1040","chestNo":"C-140","name":"Faizan","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"faizan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1041","chestNo":"C-141","name":"Shidan","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"shidan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1042","chestNo":"C-142","name":"Yaseen","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"yaseen@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1043","chestNo":"C-143","name":"Sinan Edakkara","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"sinan@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1044","chestNo":"C-144","name":"Fasil","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"fasil@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1045","chestNo":"C-145","name":"Abdul Haq","classCategory":"Sub Junior","teamId":"team-2","teamName":"HIKMORA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"abdul.haq@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"},
  {"id":"STU-1046","chestNo":"C-146","name":"Ziyad","classCategory":"Sub Junior","teamId":"team-1","teamName":"NAJMOVA","institution":"Dalailussunna Dars, Ayiroor","phone":"","email":"ziyad@dalanzia.org","status":"Active","gender":"Male","registeredAt":"2026-11-10"}
];

export const INITIAL_STAGE_CONTROLLERS = [
  {
    id: 'SC-01',
    stageId: 'STG-01',
    stageNumber: '01',
    stageName: 'Giza (الجيزة)',
    name: 'Usthad Salman Farisi',
    email: 'controller1@dalenziafest.in',
    username: 'stage01',
    loginUsername: 'stage01@stagecontroller',
    password: '+91 98470 50001',
    initialPassword: '+91 98470 50001',
    passwordChanged: false,
    phone: '+91 98470 50001',
    role: 'STAGE_CONTROLLER',
    status: 'Active',
    assignedDate: 'Dec 15, 2026'
  },
  {
    id: 'SC-02',
    stageId: 'STG-02',
    stageNumber: '02',
    stageName: 'Saqqara (سقارة)',
    name: 'Prof. Zakariyya Hudawi',
    email: 'controller2@dalenziafest.in',
    username: 'stage02',
    loginUsername: 'stage02@stagecontroller',
    password: '+91 98470 50002',
    initialPassword: '+91 98470 50002',
    passwordChanged: false,
    phone: '+91 98470 50002',
    role: 'STAGE_CONTROLLER',
    status: 'Active',
    assignedDate: 'Dec 15, 2026'
  }
];

const DEMO_STAGE_CLEANUP_RE = /cordova grand stage|al-farabi heritage hall|ibn khaldun academic hall|media studio preview room|open amphitheatre/i;

function normalizeOfficialStageName(rawName, stageId = '') {
  const s = String(rawName || '').trim();
  const low = s.toLowerCase();
  const idUp = String(stageId || '').trim().toUpperCase();
  if (low === 'fajr' || low === 'fajr (فجر)' || low === 'فجر' || low === 'giza' || low === 'giza (الجيزة)') {
    return 'Giza';
  }
  if (low === 'ufuq' || low === 'ufuq (أفق)' || low === 'أفق' || low === 'saqqara' || low === 'saqqara (سقارة)') {
    return 'Saqqara';
  }
  if (!s && idUp === 'STG-01') return 'Giza';
  if (!s && idUp === 'STG-02') return 'Saqqara';
  return s;
}
const CONFIRMED_DEMO_CONTROLLER_USERNAMES = new Set(['stage03', 'stage04', 'stage05']);
const CONFIRMED_DEMO_CONTROLLER_LOGINS = new Set(['stage03@stagecontroller', 'stage04@stagecontroller', 'stage05@stagecontroller']);
const CONFIRMED_DEMO_CONTROLLER_EMAILS = new Set(['controller3@dalenziafest.in', 'controller4@dalenziafest.in', 'controller5@dalenziafest.in']);
const CONFIRMED_DEMO_CONTROLLER_NAMES = new Set(['usthad zainul abid', 'sayyid munir thangal', 'usthad basheer hudawi']);

function isConfirmedDemoStageController(sc) {
  if (!sc || typeof sc !== 'object') return false;
  const u = String(sc.username || '').trim().toLowerCase();
  const lu = String(sc.loginUsername || '').trim().toLowerCase();
  const em = String(sc.email || '').trim().toLowerCase();
  const nm = String(sc.name || '').trim().toLowerCase();
  const id = String(sc.id || '').trim().toUpperCase();
  if (CONFIRMED_DEMO_CONTROLLER_USERNAMES.has(u)) return true;
  if (CONFIRMED_DEMO_CONTROLLER_LOGINS.has(lu)) return true;
  if (CONFIRMED_DEMO_CONTROLLER_EMAILS.has(em)) return true;
  if (CONFIRMED_DEMO_CONTROLLER_NAMES.has(nm)) return true;
  if (['SC-03', 'SC-04', 'SC-05'].includes(id) && (DEMO_STAGE_CLEANUP_RE.test(String(sc.stageName || '')) || /^stage\s*0?[345]$/i.test(String(sc.stageName || '').trim()))) {
    return true;
  }
  return false;
}

const INITIAL_OPERATIONAL_ACTIVITIES = [];


export const INITIAL_EXTERNAL_PARTICIPANTS = [];
export const INITIAL_REGISTRATIONS = [];
export const INITIAL_REGISTRATION_AUDIT_LOGS = [];

// List of decommissioned test ticket, pass and registration identifiers from development/demo phase.
// Explicitly blocked by security verification to prevent unauthorized admission.
export const DECOMMISSIONED_TEST_TICKETS = new Set([
  'DLZ-2026-1001', 'DLZ-2026-1002', 'DLZ-2026-1003', 'DLZ-2026-1004',
  'DLZ-2026-1005', 'DLZ-2026-1006', 'DLZ-2026-1007', 'DLZ-2026-1008',
  'EXT-2026-5001', 'EXT-2026-5002', 'EXT-2026-5003', 'EXT-2026-5004',
  'VER-DLZ-1001-A9F2', 'VER-DLZ-1002-B8K3', 'VER-DLZ-1003-C7M4', 'VER-DLZ-1004-D6N5',
  'VER-DLZ-1005-E5P6', 'VER-DLZ-1006-F4Q7', 'VER-DLZ-1007-G3R8', 'VER-DLZ-1008-H2S9',
  'VER-EXT-5001-K9A1', 'VER-EXT-5002-L8B2', 'VER-EXT-5003-M7C3', 'VER-EXT-5004-N6D4',
  'REG-1001', 'REG-1002', 'REG-1003', 'REG-1004',
  'REG-1005', 'REG-1006', 'REG-1007', 'REG-1008',
  'REG-5001', 'REG-5002', 'REG-5003', 'REG-5004',
  'EXT-P-501', 'EXT-P-502', 'EXT-P-503', 'EXT-P-504'
]);

const INITIAL_DATA = {
  teams: INITIAL_TEAMS,
  registeredStudents: INITIAL_REGISTERED_STUDENTS,
  programmeCategories: OFFICIAL_PROGRAMME_CATEGORIES,
  scoringConfig: OFFICIAL_SCORING_CONFIG,
  charterProgrammes: OFFICIAL_CHARTER_PROGRAMMES,
  festivalProgrammes: [],
  programmes: [],
  programmeStages: [],
  programmeSchedules: OFFICIAL_CONFIRMED_FESTIVAL_EVENTS,
  guestCategories: [
    {
      "id": "GCAT-HON",
      "name": "Guest of Honour",
      "code": "HON",
      "color": "#A91F35"
    },
    {
      "id": "GCAT-CHF",
      "name": "Chief Guest",
      "code": "CHF",
      "color": "#E6A916"
    },
    {
      "id": "GCAT-SPK",
      "name": "Guest Speaker",
      "code": "SPK",
      "color": "#2563EB"
    },
    {
      "id": "GCAT-INA",
      "name": "Inauguration Guest",
      "code": "INA",
      "color": "#10B981"
    },
    {
      "id": "GCAT-VAL",
      "name": "Closing Ceremony Guest",
      "code": "VAL",
      "color": "#D97706"
    },
    {
      "id": "GCAT-SPC",
      "name": "Special Guest",
      "code": "SPC",
      "color": "#8B5CF6"
    },
    {
      "id": "GCAT-ACA",
      "name": "Academic Conclave Speaker",
      "code": "ACA",
      "color": "#059669"
    }
  ],
  programmeGuests: [],
  judges: [
    {
      id: 'JDG-1001',
      name: 'Chief Adjudicator (Festival Jury)',
      email: 'judge@dalenziafest.in',
      username: 'judge01',
      loginUsername: 'judge01@judge',
      password: '+91 98470 30001',
      initialPassword: '+91 98470 30001',
      passwordChanged: false,
      role: 'JUDGE',
      status: 'Active',
      evaluationStatus: 'Not Started',
      category: 'General Adjudication',
      designation: 'Festival Jury Head',
      institution: 'Dalailussunna Dars, Ayiroor',
      qualification: 'Scholastic Adjudicator',
      phone: '+91 98470 30001',
      avatarColor: '#A91F35',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256',
      assignedCompIds: [],
      submittedCompIds: [],
      assignedProgrammesCount: 0
    }
  ],
  programmeAssignments: [],
  submittedEvaluations: [],
  resultPosters: [],
  notifications: [],
  galleryCategories: [
    {
      "id": "GC-INA",
      "name": "Inauguration",
      "color": "#A91F35"
    },
    {
      "id": "GC-PRG",
      "name": "Programmes",
      "color": "#E6A916"
    },
    {
      "id": "GC-CMP",
      "name": "Competitions",
      "color": "#2563EB"
    },
    {
      "id": "GC-GST",
      "name": "Guests",
      "color": "#10B981"
    },
    {
      "id": "GC-STG",
      "name": "Stage Events",
      "color": "#8B5CF6"
    },
    {
      "id": "GC-PRZ",
      "name": "Prize Distribution",
      "color": "#D97706"
    },
    {
      "id": "GC-MOM",
      "name": "Festival Moments",
      "color": "#EC4899"
    },
    {
      "id": "GC-BTS",
      "name": "Behind the Scenes",
      "color": "#64748B"
    },
    {
      "id": "GC-OTH",
      "name": "Other",
      "color": "#78716C"
    }
  ],
  galleryAlbums: [],
  galleryMedia: [],
  posterCategories: [
    {
      "id": "CAT-MAIN",
      "name": "Festival Main Posters",
      "color": "#A91F35",
      "description": "Flagship theme releases, brand launches, and key festival identities"
    },
    {
      "id": "CAT-PRG",
      "name": "Programme Posters",
      "color": "#E6A916",
      "description": "Posters and flyers dedicated to major ceremonies, conclaves, and scholastic symposia"
    },
    {
      "id": "CAT-CMP",
      "name": "Competition Posters",
      "color": "#2563EB",
      "description": "Competition callouts, guidelines, and literary/art arena promo sheets"
    },
    {
      "id": "CAT-RES",
      "name": "Result Posters",
      "color": "#10B981",
      "description": "Official verified winner proclamations, score sheets, and podium declarations"
    },
    {
      "id": "CAT-GST",
      "name": "Guest Posters",
      "color": "#8B5CF6",
      "description": "Dignitary welcomes, scholar profile cards, and key speaker salutations"
    },
    {
      "id": "CAT-ANN",
      "name": "Announcement Posters",
      "color": "#D97706",
      "description": "Secretariat notices, schedule adjustments, and urgent circulars"
    },
    {
      "id": "CAT-SPE",
      "name": "Special Day Posters",
      "color": "#EC4899",
      "description": "Milad celebrations, historic memorial graphics, and festival day greetings"
    },
    {
      "id": "CAT-OTH",
      "name": "Other Posters",
      "color": "#64748B",
      "description": "Campus maps, signage, volunteer recognitions, and miscellaneous artwork"
    }
  ],
  posters: [],
  posterTemplates: [],
  announcementCategories: [
    {
      "id": "CAT-ANN-GEN",
      "name": "General Announcement",
      "color": "#64748B",
      "description": "General notices, campus directives, and routine festival information"
    },
    {
      "id": "CAT-ANN-IMP",
      "name": "Important Notice",
      "color": "#E6A916",
      "description": "Critical briefings, advisory bulletins, and regulatory instructions"
    },
    {
      "id": "CAT-ANN-CMP",
      "name": "Competition Update",
      "color": "#2563EB",
      "description": "Competition calls, venue shifts, rubric revisions, and participant notices"
    },
    {
      "id": "CAT-ANN-PRG",
      "name": "Programme Update",
      "color": "#8B5CF6",
      "description": "Ceremony schedules, session agendas, and guest arrival notifications"
    },
    {
      "id": "CAT-ANN-SCH",
      "name": "Schedule Change",
      "color": "#D97706",
      "description": "Timeline calibrations, slot extensions, and stage adjustments"
    },
    {
      "id": "CAT-ANN-REG",
      "name": "Registration Notice",
      "color": "#10B981",
      "description": "Chest number confirmations, badge check-ins, and squad rosters"
    },
    {
      "id": "CAT-ANN-RES",
      "name": "Result Announcement",
      "color": "#A91F35",
      "description": "Podium honors declarations, verified score sheets, and point standings"
    },
    {
      "id": "CAT-ANN-EMG",
      "name": "Emergency Notice",
      "color": "#DC2626",
      "description": "Urgent security, weather, logistics, or medical secretariat broadcasts"
    }
  ],
  announcements: [],
  auditLogs: [],
  operationalActivities: [],
  publishedResultsHistory: [],
  programmeTeamRegistrations: [],
  studentAccounts: [],
  studentCorrectionRequests: [],
  competitionCodeAssignments: [],
  stageDrawSessions: [],
  stageDrawResults: [],
  stageCallingRecords: [],
  offStageSchedules: [],
  onStageSchedules: [],
  offStageAttendance: [],
  teamLeaders: INITIAL_TEAM_LEADERS,
  stageControllers: INITIAL_STAGE_CONTROLLERS,
  convenerUser: INITIAL_CONVENER_USER,
  adminUsers: INITIAL_ADMIN_USERS,
  helpdeskTickets: [],
  registrations: INITIAL_REGISTRATIONS,
  externalParticipants: INITIAL_EXTERNAL_PARTICIPANTS,
  registrationAuditLogs: INITIAL_REGISTRATION_AUDIT_LOGS,
  centralProgrammes: [],
  studentProgrammeAllocations: [],
  centralProgrammeReviews: [],
  centralProgrammeHistory: [],
  centralProgrammeNameOverrides: {},
  centralProgrammeDefOverrides: {},
  centralProgrammeImportMeta: null,
  studentProgrammeRegistrationLock: {
    isLocked: false,
    status: 'OPEN',
    lockedBy: null,
    lockedById: null,
    lockedByRole: null,
    unlockedBy: null,
    lastUpdatedAt: null,
    lastAction: null,
    history: []
  }
};

class FestivalStore {
  constructor() {
    this.data = this.loadData();
    this._listeners = new Set();
    this._cloudUnsubs = [];
    this._stageCloudUnsub = null;
    this._lastCloudSyncError = '';

    // Cross-Tab Real-time Broadcast Listener (Admin <-> Convener <-> Judge <-> Team <-> Student)
    if (typeof window !== 'undefined') {
      if (typeof window.addEventListener === 'function') {
        window.addEventListener('storage', (e) => {
          if (e.key === STORAGE_KEY) {
            try {
              this.data = this.loadData();
              this._notify();
            } catch (err) {
              console.error('Error syncing storage event across tabs in FestivalStore', err);
            }
          }
        });
      }
      this.initCloudSyncListeners();
    }
  }

  _detectActiveSessionScope() {
    if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
      return { role: 'PUBLIC' };
    }
    const readKey = (k) => {
      try {
        const raw = sessionStorage.getItem(k);
        if (!raw || raw === 'logged_out') return null;
        return JSON.parse(raw);
      } catch {
        return null;
      }
    };
    const admin = readKey('dalenzia_admin_session');
    if (admin) return { role: 'MAIN_ADMIN' };
    const conv = readKey('dalenzia_convener_session');
    if (conv) return { role: 'CONVENER' };
    const tl = readKey('dalenzia_teamleader_session');
    if (tl?.teamId) return { role: 'TEAM_LEADER', teamId: tl.teamId };
    const jdg = readKey('dalenzia_judge_session');
    if (jdg?.id || jdg?.judgeId) return { role: 'JUDGE', judgeId: jdg.id || jdg.judgeId };
    const sc = readKey('dalanzia_stage_controller_session');
    if (sc?.stageId || sc?.id) return { role: 'STAGE_CONTROLLER', stageId: sc.stageId || '', controllerId: sc.id || '' };
    const stu = readKey('dalenzia_student_session');
    if (stu?.studentId || stu?.id) return { role: 'STUDENT', studentId: stu.studentId || stu.id };
    return { role: 'PUBLIC' };
  }

  _clearProtectedCloudListeners() {
    if (Array.isArray(this._protectedCloudUnsubs)) {
      this._protectedCloudUnsubs.forEach(fn => {
        try { if (typeof fn === 'function') fn(); } catch {}
      });
    }
    this._protectedCloudUnsubs = [];
  }

  _reconcileStagesAndOffStageSchedulesFromAssignments(targetData = this.data) {
    if (!targetData) return false;
    if (!Array.isArray(targetData.programmeStages)) targetData.programmeStages = [];
    if (!Array.isArray(targetData.offStageSchedules)) targetData.offStageSchedules = [];
    if (!Array.isArray(targetData.onStageSchedules)) targetData.onStageSchedules = [];
    if (!Array.isArray(targetData.stageControllers)) targetData.stageControllers = [];

    let changed = false;
    const assignments = Array.isArray(targetData.programmeAssignments) ? targetData.programmeAssignments : [];
    assignments.forEach(c => {
      if (!c) return;
      const taxCls = normalizeClassification(c.classification || c.format, c.category);
      const isOffStage = taxCls === 'Off Stage' || String(c.competitionCode || c.code || '').toUpperCase().includes('-OFF-');

      const cleanDate = String(c.date || '').trim();
      const cleanStart = String(c.startingTime || c.startTime || '').trim();
      const venueName = normalizeOfficialStageName(String(c.venue || c.stage || '').trim(), c.stageId);
      if (!c.scheduleManuallyConfigured || !cleanDate || !cleanStart || !venueName) return;
      if (DEMO_STAGE_CLEANUP_RE.test(venueName)) return;

      const stageId = String(c.stageId || 'STG-01').trim();
      let stageObj = targetData.programmeStages.find(
        s => s && (s.id === stageId || String(s.name || '').trim().toLowerCase() === venueName.toLowerCase())
      );
      if (!stageObj) {
        const ctrlMatch = targetData.stageControllers.find(sc => sc && sc.stageId === stageId) || targetData.stageControllers[0] || null;
        stageObj = {
          id: stageId,
          code: stageId,
          stageNumber: stageId.replace(/\D/g, '') || '01',
          name: venueName,
          shortName: venueName,
          venue: venueName,
          arabicName: stageId === 'STG-02' ? 'سقارة' : 'الجيزة',
          type: 'Main Stage',
          capacity: 300,
          color: stageId === 'STG-02' ? '#E6A916' : '#A91F35',
          badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
          status: 'Active',
          assignedControllerId: ctrlMatch?.id || '',
          createdBy: 'Firebase Recovery',
          createdAt: c.updatedAt || new Date().toISOString(),
          updatedAt: c.updatedAt || new Date().toISOString(),
          syncedToFirebase: true
        };
        targetData.programmeStages.push(stageObj);
        changed = true;
      }

      const compId = c.competitionId || c.id;
      const compCode = c.competitionCode || c.code;
      const targetArray = isOffStage ? targetData.offStageSchedules : targetData.onStageSchedules;
      const existingSch = targetArray.find(
        s => s && (s.programmeId === compId || s.assignmentId === c.id || (compCode && s.programmeCode === compCode))
      );
      if (!existingSch) {
        const ctrlObj = targetData.stageControllers.find(
          sc => sc && (sc.id === stageObj.assignedControllerId || sc.stageId === stageObj.id)
        ) || targetData.stageControllers[0] || null;
        const cleanRep = String(c.reportingTime || cleanStart).trim();
        const cleanEnd = String(c.endingTime || c.endTime || '').trim();
        const scheduleId = `${isOffStage ? 'OSSCH' : 'ONSCH'}-${String(compCode || compId).replace(/[^A-Za-z0-9_-]/g, '_')}`;
        targetArray.push({
          id: scheduleId,
          programmeId: compId,
          assignmentId: c.id,
          programmeName: c.competitionTitle || c.title || c.name,
          programmeCode: compCode,
          competitionCategory: c.competitionCategory || (normalizeCategoryName(c.category) === 'General' ? 'GENERAL' : 'STUDENTS'),
          ageCategory: c.studentAgeCategory || c.category || 'Students',
          competitionType: isOffStage ? 'OFF STAGE' : 'ON STAGE',
          participationType: c.type || 'Individual',
          date: normalizeOffStageScheduleDate(cleanDate) || cleanDate,
          reportingTime: cleanRep,
          startingTime: cleanStart,
          endingTime: cleanEnd,
          startTime: cleanStart,
          endTime: cleanEnd,
          timeRange: cleanEnd ? `${cleanStart} – ${cleanEnd}` : cleanStart,
          timeDisplay: formatOffStageTimeWindow({ reportingTime: cleanRep, startingTime: cleanStart, endingTime: cleanEnd }),
          stageId: stageObj.id,
          stageCode: stageObj.code || stageObj.id,
          stageNumber: stageObj.stageNumber || '01',
          stageName: stageObj.name,
          venue: stageObj.venue || stageObj.name,
          controllerId: ctrlObj?.id || '',
          controllerName: ctrlObj?.name || 'Stage Controller',
          controllerUsername: ctrlObj?.loginUsername || '',
          serialNumber: targetArray.length + 1,
          specialInstructions: c.instructions || '',
          status: c.status === 'Draft' ? 'Scheduled' : (c.status || 'Scheduled'),
          createdBy: 'Firebase Recovery',
          createdAt: c.updatedAt || new Date().toISOString(),
          updatedAt: c.updatedAt || new Date().toISOString(),
          syncedToFirebase: true
        });
        changed = true;
      }
    });

    return changed;
  }

  _mirrorOperationalStagesAndSchedulesToConfig() {
    if (typeof globalThis !== 'undefined' && globalThis.__DALENZIA_ISOLATED_TEST__) return;
    syncStagesAndOffStageRegistryToConfig({
      stages: this.data.programmeStages || [],
      stageControllers: this.data.stageControllers || [],
      offStageSchedules: this.data.offStageSchedules || [],
      onStageSchedules: this.data.onStageSchedules || [],
      offStageAttendance: this.data.offStageAttendance || []
    }).then((res) => {
      if (res?.success) {
        this._lastCloudSyncError = '';
      }
    }).catch(() => {});
  }

  _mergeCloudStages(cloudStages = []) {
    if (!Array.isArray(cloudStages) || cloudStages.length === 0) return false;
    const map = new Map((this.data.programmeStages || []).map(s => [s.id, s]));
    let changed = false;
    cloudStages.forEach(cs => {
      if (!cs?.id) return;
      const codeUp = String(cs.code || cs.id || '').trim().toUpperCase();
      const normName = normalizeOfficialStageName(cs.name, codeUp);
      const normalizedStage = {
        ...cs,
        name: normName,
        shortName: normalizeOfficialStageName(cs.shortName || normName, codeUp),
        venue: normalizeOfficialStageName(cs.venue || normName, codeUp),
        arabicName: codeUp === 'STG-01' ? 'الجيزة' : (codeUp === 'STG-02' ? 'سقارة' : cs.arabicName || '')
      };
      const prev = map.get(cs.id);
      const remoteTs = new Date(cs.updatedAt || cs.createdAt || 0).getTime();
      const localTs = prev ? new Date(prev.updatedAt || prev.createdAt || 0).getTime() : -1;
      if (!prev || remoteTs >= localTs || JSON.stringify(prev) !== JSON.stringify({ ...prev, ...normalizedStage, syncedToFirebase: true })) {
        map.set(cs.id, { ...(prev || {}), ...normalizedStage, syncedToFirebase: true });
        changed = true;
      }
    });
    if (changed) {
      this.data.programmeStages = Array.from(map.values());
      this.saveData();
      this._notify();
    }
    return changed;
  }

  _mergeCloudStageControllers(cloudCtrls = []) {
    if (!Array.isArray(cloudCtrls) || cloudCtrls.length === 0) return false;
    const map = new Map((this.data.stageControllers || []).map(c => [c.id, c]));
    let changed = false;
    cloudCtrls.forEach(cc => {
      const id = cc?.controllerId || cc?.id;
      if (!id) return;
      const prev = map.get(id);
      const normStageLabel = cc.stageId === 'STG-01'
        ? 'Giza (الجيزة)'
        : (cc.stageId === 'STG-02' ? 'Saqqara (سقارة)' : normalizeOfficialStageName(cc.stageName, cc.stageId));
      const remoteTs = new Date(cc.updatedAt || cc.createdAt || 0).getTime();
      const localTs = prev ? new Date(prev.updatedAt || prev.createdAt || 0).getTime() : -1;
      if (!prev || remoteTs >= localTs || prev.stageId !== cc.stageId || prev.name !== cc.name || prev.status !== cc.status || prev.stageName !== normStageLabel) {
        map.set(id, {
          ...(prev || {}),
          ...cc,
          id,
          stageName: normStageLabel,
          password: prev?.password || cc.phone || '',
          initialPassword: prev?.initialPassword || cc.phone || '',
          syncedToFirebase: true
        });
        changed = true;
      }
    });
    if (changed) {
      this.data.stageControllers = Array.from(map.values());
      this.saveData();
      this._notify();
    }
    return changed;
  }

  _mergeCloudScheduleArray(listKey, cloudSchedules = [], role = '', stageId = '') {
    if (!Array.isArray(cloudSchedules) || cloudSchedules.length === 0) return false;
    const current = Array.isArray(this.data[listKey]) ? this.data[listKey] : [];
    const map = new Map(current.map(s => [s.id, s]));
    let changed = false;
    cloudSchedules.forEach(cs => {
      if (!cs?.id) return;
      if (role === 'STAGE_CONTROLLER' && stageId && cs.stageId !== stageId) return;
      const prev = map.get(cs.id);
      const mappedStageName = normalizeOfficialStageName(cs.stageName, cs.stageId);
      const mappedVenue = normalizeOfficialStageName(cs.venue || mappedStageName, cs.stageId);
      const stageCtrl = (this.data.stageControllers || []).find(
        sc => sc && ((cs.stageId && sc.stageId === cs.stageId) || (cs.controllerId && sc.id === cs.controllerId))
      );
      const nextItem = {
        ...(prev || {}),
        ...cs,
        stageName: mappedStageName || cs.stageName,
        venue: mappedVenue || cs.venue,
        controllerId: stageCtrl?.id || cs.controllerId || '',
        controllerName: stageCtrl?.name || cs.controllerName || '',
        controllerUsername: stageCtrl?.loginUsername || cs.controllerUsername || '',
        syncedToFirebase: true
      };
      const remoteTs = new Date(cs.updatedAt || cs.createdAt || 0).getTime();
      const localTs = prev ? new Date(prev.updatedAt || prev.createdAt || 0).getTime() : -1;
      if (!prev || remoteTs >= localTs || JSON.stringify(prev) !== JSON.stringify(nextItem)) {
        map.set(cs.id, nextItem);
        changed = true;
      }
    });
    if (changed) {
      this.data[listKey] = Array.from(map.values());
      this.saveData();
      this._notify();
    }
    return changed;
  }

  _mergeCloudOffStageSchedules(cloudSchedules = [], role = '', stageId = '') {
    return this._mergeCloudScheduleArray('offStageSchedules', cloudSchedules, role, stageId);
  }

  _mergeCloudOnStageSchedules(cloudSchedules = [], role = '', stageId = '') {
    return this._mergeCloudScheduleArray('onStageSchedules', cloudSchedules, role, stageId);
  }

  _mergeCloudOffStageAttendance(cloudAtt = [], role = '', stageId = '') {
    if (!Array.isArray(cloudAtt) || cloudAtt.length === 0) return false;
    const map = new Map((this.data.offStageAttendance || []).map(a => [a.id, a]));
    let changed = false;
    cloudAtt.forEach(ca => {
      if (!ca?.id) return;
      if (role === 'STAGE_CONTROLLER' && stageId && ca.stageId !== stageId) return;
      const prev = map.get(ca.id);
      const remoteTs = new Date(ca.updatedAt || ca.submittedAt || ca.verifiedAt || ca.reopenedAt || 0).getTime();
      const localTs = prev ? new Date(prev.updatedAt || prev.submittedAt || prev.verifiedAt || prev.reopenedAt || 0).getTime() : -1;
      if (!prev || remoteTs >= localTs || prev.status !== ca.status) {
        const sanitizedRecords = Array.isArray(ca.records) ? ca.records.map(rec => rec ? { ...rec, teamId: normalizeOfficialTeamId(rec.teamId, rec.teamName) || rec.teamId, teamName: normalizeOfficialTeamName(rec.teamId, rec.teamName) } : rec) : ca.records;
        map.set(ca.id, { ...(prev || {}), ...ca, ...(Array.isArray(sanitizedRecords) ? { records: sanitizedRecords } : {}) });
        changed = true;
      }
    });
    if (changed) {
      this.data.offStageAttendance = Array.from(map.values());
      this.saveData();
      this._notify();
    }
    return changed;
  }

  _attachStageCloudListener() {
    if (typeof this._stageCloudUnsub === 'function') {
      try { this._stageCloudUnsub(); } catch {}
      this._stageCloudUnsub = null;
    }
    const noop = () => {};
    try {
      this._stageCloudUnsub = subscribeToStages((cloudStages) => {
        this._mergeCloudStages(cloudStages);
      }, noop);
    } catch {
      this._stageCloudUnsub = null;
    }
  }

  async _pushPendingLocalStageAndOffStageWrites(role = '') {
    const upper = String(role || '').toUpperCase();
    if (!['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER', 'CONVENER'].includes(upper)) return;
    if (!auth?.currentUser) return;

    const unsyncedStages = (this.data.programmeStages || []).filter(s => s && s.syncedToFirebase === false);
    for (const st of unsyncedStages) {
      const res = await syncStageToFirebase(st);
      if (res?.success) {
        st.syncedToFirebase = true;
      } else if (res?.error) {
        this._lastCloudSyncError = `Firebase Stage Sync Warning: ${res.error}`;
      }
    }

    const unsyncedSchedules = (this.data.offStageSchedules || []).filter(s => s && s.syncedToFirebase === false);
    for (const sch of unsyncedSchedules) {
      const res = await syncOffStageScheduleToFirebase(sch);
      if (res?.success) {
        sch.syncedToFirebase = true;
      } else if (res?.error) {
        this._lastCloudSyncError = `Firebase Off Stage Sync Warning: ${res.error}`;
      }
    }
  }

  async refreshOperationalCloudData(actorOrScope = null) {
    if (typeof globalThis !== 'undefined' && globalThis.__DALENZIA_ISOLATED_TEST__) {
      return { success: true, counts: {} };
    }
    const scope = actorOrScope && typeof actorOrScope === 'object'
      ? { ...this._detectActiveSessionScope(), ...actorOrScope }
      : this._detectActiveSessionScope();
    const role = String(scope.role || 'PUBLIC').toUpperCase();
    const stageId = scope.stageId || '';
    const isAdminOrConv = ['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER', 'CONVENER'].includes(role);
    const isStageCtrl = role === 'STAGE_CONTROLLER' && Boolean(stageId);

    const results = await Promise.allSettled([
      fetchCompetitionsFromFirebase(),
      fetchSchedulesFromFirebase(),
      fetchStagesFromFirebase(),
      (isAdminOrConv || isStageCtrl) ? fetchStageControllersFromFirebase() : Promise.resolve({ success: false, controllers: [] }),
      (isAdminOrConv || isStageCtrl || ['JUDGE', 'TEAM_LEADER', 'STUDENT'].includes(role))
        ? fetchOffStageSchedulesFromFirebase(scope)
        : Promise.resolve({ success: false, schedules: [] }),
      (isAdminOrConv || isStageCtrl)
        ? fetchOffStageAttendanceFromFirebase(scope)
        : Promise.resolve({ success: false, attendance: [] }),
      (isAdminOrConv)
        ? fetchStagesAndOffStageRegistryFromConfig()
        : Promise.resolve({ success: false, data: null })
    ]);

    const [compRes, mainSchRes, stageRes, ctrlRes, offSchRes, offAttRes, cfgMirrorRes] = results.map(r => r.status === 'fulfilled' ? r.value : null);

    if (Array.isArray(compRes) && compRes.length > 0) {
      this._mergeCloudCompetitionsIntoData(this.data, compRes, { allowRemoteDeletion: false });
    }
    const mainScheduleList = Array.isArray(mainSchRes)
      ? mainSchRes
      : (mainSchRes?.success && Array.isArray(mainSchRes.schedules) ? mainSchRes.schedules : []);
    if (mainScheduleList.length > 0) {
      const map = new Map((this.data.programmeSchedules || []).map(s => [s.id, s]));
      let changed = false;
      mainScheduleList.forEach(cs => {
        if (!cs?.id) return;
        const local = map.get(cs.id);
        if (!local || new Date(cs.updatedAt || 0).getTime() >= new Date(local.updatedAt || 0).getTime()) {
          map.set(cs.id, { ...(local || {}), ...cs });
          changed = true;
        }
      });
      if (changed) {
        this.data.programmeSchedules = Array.from(map.values());
        this.saveData();
      }
    }
    if (stageRes?.success && Array.isArray(stageRes.stages)) {
      this._mergeCloudStages(stageRes.stages);
    }
    if (ctrlRes?.success && Array.isArray(ctrlRes.controllers)) {
      this._mergeCloudStageControllers(ctrlRes.controllers);
    }
    if (offSchRes?.success && Array.isArray(offSchRes.schedules)) {
      this._mergeCloudOffStageSchedules(offSchRes.schedules, role, stageId);
    }
    if (offAttRes?.success && Array.isArray(offAttRes.attendance)) {
      this._mergeCloudOffStageAttendance(offAttRes.attendance, role, stageId);
    }
    if (cfgMirrorRes?.success && cfgMirrorRes.data) {
      const m = cfgMirrorRes.data;
      if (Array.isArray(m.stages)) this._mergeCloudStages(m.stages);
      if (Array.isArray(m.stageControllers)) this._mergeCloudStageControllers(m.stageControllers);
      if (Array.isArray(m.offStageSchedules)) this._mergeCloudOffStageSchedules(m.offStageSchedules, role, stageId);
      if (Array.isArray(m.onStageSchedules)) this._mergeCloudOnStageSchedules(m.onStageSchedules, role, stageId);
      if (Array.isArray(m.offStageAttendance)) this._mergeCloudOffStageAttendance(m.offStageAttendance, role, stageId);
    }

    if (this._reconcileStagesAndOffStageSchedulesFromAssignments(this.data)) {
      this.saveData();
    }

    if (isAdminOrConv) {
      await this._pushPendingLocalStageAndOffStageWrites(role);
    }
    this._notify();

    return {
      success: true,
      lastCloudSyncError: this._lastCloudSyncError,
      counts: {
        competitions: Array.isArray(compRes) ? compRes.length : 0,
        stages: (this.data.programmeStages || []).length,
        controllers: (this.data.stageControllers || []).length,
        offStageSchedules: (this.data.offStageSchedules || []).length,
        onStageSchedules: (this.data.onStageSchedules || []).length,
        offStageAttendance: (this.data.offStageAttendance || []).length
      }
    };
  }

  getLastCloudSyncError() {
    return this._lastCloudSyncError || '';
  }

  setCloudSyncScope(scope = null, { force = false } = {}) {
    if (typeof window === 'undefined') return;
    const resolvedScope = scope || this._detectActiveSessionScope();
    const fbUid = auth?.currentUser?.uid || 'anon';
    const scopeKey = `${resolvedScope.role || 'PUBLIC'}::${resolvedScope.teamId || resolvedScope.judgeId || resolvedScope.studentId || resolvedScope.stageId || ''}::${fbUid}`;
    if (!force && this._activeCloudScopeKey === scopeKey) return;
    this._activeCloudScopeKey = scopeKey;
    this._clearProtectedCloudListeners();

    const role = String(resolvedScope.role || 'PUBLIC').toUpperCase();
    const noop = () => {};

    try {
      if (role === 'MAIN_ADMIN' || role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'DEVELOPER' || role === 'CONVENER' || (role === 'JUDGE' && resolvedScope.judgeId)) {
        const unsubEvals = subscribeToEvaluations((cloudEvals) => {
          if (!Array.isArray(cloudEvals) || cloudEvals.length === 0) return;
          let changed = false;
          const touchedCompIds = new Set();
          const map = new Map((this.data.submittedEvaluations || []).map(e => [e.id, e]));
          cloudEvals.forEach(ce => {
            if (!ce?.id) return;
            if (role === 'JUDGE' && resolvedScope.judgeId && ce.judgeId !== resolvedScope.judgeId) return;
            const local = map.get(ce.id);
            const remoteTs = new Date(ce.correctedAt || ce.reopenedAt || ce.approvedAt || ce.submittedAt || ce.returnedAt || 0).getTime();
            const localTs = local ? new Date(local.correctedAt || local.reopenedAt || local.approvedAt || local.submittedAt || local.returnedAt || 0).getTime() : -1;
            if (!local || remoteTs > localTs || local.status !== ce.status) {
              const sanitizedScores = Array.isArray(ce.scores) ? ce.scores.map(sc => sc ? { ...sc, teamId: normalizeOfficialTeamId(sc.teamId, sc.teamName) || sc.teamId, teamName: normalizeOfficialTeamName(sc.teamId, sc.teamName) } : sc) : ce.scores;
              map.set(ce.id, { ...ce, ...(Array.isArray(sanitizedScores) ? { scores: sanitizedScores } : {}) });
              if (ce.competitionId) touchedCompIds.add(ce.competitionId);
              changed = true;
            }
          });
          if (changed) {
            this.data.submittedEvaluations = Array.from(map.values());
            if (role !== 'JUDGE') {
              touchedCompIds.forEach(cid => {
                try { this.recalculateCompetitionWorkflow(cid, { silent: true, skipFirebaseSync: true }); } catch {}
              });
            }
            this._recomputeStandingsIntoData(this.data);
            this.saveData();
            this._notify();
          }
        }, noop, resolvedScope);
        this._protectedCloudUnsubs.push(unsubEvals);
      }

      if (role === 'MAIN_ADMIN' || role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'DEVELOPER' || role === 'CONVENER' || role === 'STAGE_CONTROLLER' || (role === 'TEAM_LEADER' && resolvedScope.teamId) || (role === 'STUDENT' && resolvedScope.studentId)) {
        const unsubStudentAllocs = subscribeToStudentProgrammeAllocations((cloudAllocs) => {
          if (!Array.isArray(cloudAllocs)) return;
          const seenIds = new Set();
          const normalized = [];
          cloudAllocs.forEach(ca => {
            if (!ca?.studentId || !ca?.programmeId) return;
            if (role === 'TEAM_LEADER' && resolvedScope.teamId && ca.teamId !== resolvedScope.teamId) return;
            if (role === 'STUDENT' && resolvedScope.studentId && ca.studentId !== resolvedScope.studentId) return;
            const canonId = buildAllocationDocId(ca.studentId, ca.programmeId);
            if (seenIds.has(canonId)) return;
            seenIds.add(canonId);
            const canonTeamId = normalizeOfficialTeamId(ca.teamId, ca.teamName) || ca.teamId;
            const canonTeamName = normalizeOfficialTeamName(canonTeamId, ca.teamName);
            normalized.push({ ...ca, id: ca.id || canonId, teamId: canonTeamId, teamName: canonTeamName });
          });
          this.data.studentProgrammeAllocations = normalized;
          this.data._allocationsSyncedFromFirebase = true;
          this._rebuildProgrammeParticipantsFromAllocations(this.data);
          this.saveData();
        }, noop, resolvedScope);

        const unsubStudents = subscribeToStudents((cloudStudents) => {
          if (!Array.isArray(cloudStudents) || cloudStudents.length === 0) return;
          const scopedStudents = role === 'TEAM_LEADER' && resolvedScope.teamId
            ? cloudStudents.filter(s => s && s.teamId === resolvedScope.teamId)
            : cloudStudents;
          if (scopedStudents.length === 0) return;
          const merged = this._mergeCloudStudentsIntoData(this.data, scopedStudents);
          if (merged) {
            this.saveData();
          }
        }, noop, resolvedScope);

        this._protectedCloudUnsubs.push(unsubStudentAllocs, unsubStudents);
      }

      if (role === 'MAIN_ADMIN' || role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'DEVELOPER' || role === 'CONVENER' || (role === 'STAGE_CONTROLLER' && resolvedScope.stageId)) {
        this._attachStageCloudListener();

        const unsubCtrls = subscribeToStageControllers((cloudCtrls) => {
          this._mergeCloudStageControllers(cloudCtrls);
        }, noop);

        const unsubOffSchedules = subscribeToOffStageSchedules((cloudSchedules) => {
          this._mergeCloudOffStageSchedules(cloudSchedules, role, resolvedScope.stageId);
        }, noop, resolvedScope);

        const unsubOffAttendance = subscribeToOffStageAttendance((cloudAtt) => {
          this._mergeCloudOffStageAttendance(cloudAtt, role, resolvedScope.stageId);
        }, noop, resolvedScope);

        this._protectedCloudUnsubs.push(unsubCtrls, unsubOffSchedules, unsubOffAttendance);
      } else if (role === 'JUDGE' || role === 'TEAM_LEADER' || role === 'STUDENT') {
        this._attachStageCloudListener();
        const unsubOffSchedules = subscribeToOffStageSchedules((cloudSchedules) => {
          this._mergeCloudOffStageSchedules(cloudSchedules, role, '');
        }, noop, resolvedScope);
        this._protectedCloudUnsubs.push(unsubOffSchedules);
        if (role === 'JUDGE') {
          const unsubJudgeAtt = subscribeToOffStageAttendance((cloudAtt) => {
            this._mergeCloudOffStageAttendance(cloudAtt, role, '');
          }, noop, resolvedScope);
          this._protectedCloudUnsubs.push(unsubJudgeAtt);
        }
      }
    } catch {
      // Offline / non-browser fallback
    }
  }

  initCloudSyncListeners() {
    if (typeof window === 'undefined' || this._cloudInitialized) return;
    this._cloudInitialized = true;
    const noop = () => {};
    try {
      const unsubComps = subscribeToCompetitions((cloudComps) => {
        this._mergeCloudCompetitionsIntoData(this.data, cloudComps);
      }, noop);
      const unsubCfg = subscribeToScoringConfig((cloudCfg) => {
        if (!cloudCfg || !cloudCfg.positionPoints) return;
        const remoteAt = new Date(cloudCfg.audit?.lastUpdatedAt || 0).getTime();
        const localAt = new Date(this.data.scoringConfig?.audit?.lastUpdatedAt || 0).getTime();
        if (remoteAt > localAt) {
          this.data.scoringConfig = { ...this.data.scoringConfig, ...cloudCfg };
          this._recomputeStandingsIntoData(this.data);
          this.saveData();
        }
      }, noop);
      const unsubSchedules = subscribeToSchedules((cloudSchedules) => {
        if (!Array.isArray(cloudSchedules) || cloudSchedules.length === 0) return;
        const map = new Map((this.data.programmeSchedules || []).map(s => [s.id, s]));
        let changed = false;
        cloudSchedules.forEach(cs => {
          if (!cs?.id) return;
          const local = map.get(cs.id);
          const merged = { ...(local || {}), ...cs };
          if (!local || JSON.stringify(local) !== JSON.stringify(merged)) {
            map.set(cs.id, merged);
            changed = true;
          }
        });
        if (changed) {
          this.data.programmeSchedules = Array.from(map.values());
          this.saveData();
        }
      });
      const unsubPubResults = subscribeToPublishedResults((cloudResults) => {
        if (!Array.isArray(cloudResults) || cloudResults.length === 0) return;
        const map = new Map((this.data.resultPosters || []).map(p => [p.competitionId || p.id, p]));
        let changed = false;
        cloudResults.forEach(cr => {
          const key = cr?.competitionId || cr?.id;
          if (!key) return;
          const local = map.get(key);
          const statusLower = String(cr.status || '').toLowerCase();
          const normalizedPub = cr.isPublished === true && statusLower !== 'correction required' && statusLower !== 'cancelled';
          if (
            !local ||
            Boolean(normalizedPub) !== Boolean(local.isPublished) ||
            cr.publishedAt !== local.publishedAt ||
            cr.status !== local.status ||
            Number(cr.version || 0) !== Number(local.version || 0)
          ) {
            map.set(key, { ...(local || {}), ...cr, id: cr.id || key, isPublished: normalizedPub });
            const comp = (this.data.programmeAssignments || []).find(a => a && (a.competitionId === key || a.id === key));
            if (comp) {
              comp.isPublished = normalizedPub;
              if (statusLower === 'correction required') {
                comp.status = 'Correction Required';
                comp.resultStatus = 'Correction Required';
                comp.wasReverted = true;
              } else if (statusLower === 'cancelled') {
                comp.status = 'Cancelled';
                comp.resultStatus = 'Cancelled';
                comp.scoringSessionCancelled = true;
              } else if (normalizedPub) {
                comp.status = 'APPROVED';
                comp.resultStatus = 'Published';
              }
            }
            changed = true;
          }
        });
        if (changed) {
          this.data.resultPosters = Array.from(map.values());
          this._recomputeStandingsIntoData(this.data);
          this.saveData();
          this._notify();
        }
      }, noop);
      const unsubRegLock = subscribeToStudentProgrammeRegistrationLock((cloudLock) => {
        if (!cloudLock || typeof cloudLock !== 'object') return;
        const isLocked = Boolean(cloudLock.isLocked);
        const prev = this.data.studentProgrammeRegistrationLock || {};
        if (
          Boolean(prev.isLocked) !== isLocked ||
          prev.lastUpdatedAt !== (cloudLock.lastUpdatedAt || null) ||
          prev.lockedBy !== (cloudLock.lockedBy || null)
        ) {
          this.data.studentProgrammeRegistrationLock = {
            isLocked,
            status: isLocked ? 'LOCKED' : 'OPEN',
            lockedBy: cloudLock.lockedBy || null,
            lockedById: cloudLock.lockedById || null,
            lockedByRole: cloudLock.lockedByRole || null,
            unlockedBy: cloudLock.unlockedBy || null,
            lastUpdatedAt: cloudLock.lastUpdatedAt || null,
            lastAction: cloudLock.lastAction || (isLocked ? 'LOCKED' : 'UNLOCKED'),
            history: Array.isArray(cloudLock.history) ? cloudLock.history : (prev.history || [])
          };
          this.saveData();
        }
      }, noop);
      this._attachStageCloudListener();
      this._cloudUnsubs.push(unsubComps, unsubCfg, unsubSchedules, unsubPubResults, unsubRegLock);

      // Re-attach protected + stage listeners and hydrate cloud data automatically after Firebase Auth restores
      if (auth && typeof onAuthStateChanged === 'function' && !(typeof globalThis !== 'undefined' && globalThis.__DALENZIA_ISOLATED_TEST__)) {
        const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
          if (fbUser) {
            const activeScope = this._detectActiveSessionScope();
            this._attachStageCloudListener();
            this.setCloudSyncScope(activeScope, { force: true });
            this.refreshOperationalCloudData(activeScope).catch(() => {});
          }
        });
        this._cloudUnsubs.push(unsubAuth);
      }

      // Attach only role-scoped protected listeners for active authenticated portal
      this.setCloudSyncScope(this._detectActiveSessionScope(), { force: true });
    } catch (e) {
      // Offline / non-browser fallback
    }
  }

  subscribe(listener) {
    if (typeof listener === 'function') {
      if (!this._listeners) this._listeners = new Set();
      this._listeners.add(listener);
      return () => {
        if (this._listeners) this._listeners.delete(listener);
      };
    }
    return () => { };
  }

  _notify() {
    if (this._listeners && this._listeners.size > 0) {
      this._listeners.forEach(fn => {
        try { fn(); } catch (e) { console.error('FestivalStore listener error:', e); }
      });
    }
  }

  loadData() {
    let currentData = JSON.parse(JSON.stringify(INITIAL_DATA));
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          currentData = { ...currentData, ...parsed };
        }
        // Purge all legacy pre-v8 cached stores that carried old auto-seeded allocations
        [
          'dalenzia_fest_2k26_master_store_clean_v7',
          'dalenzia_fest_2k26_master_store_clean_v4',
          'dalenzia_fest_2k26_master_store_clean_v3',
          'dalenzia_fest_2k26_master_store_clean_v2',
          'dalenzia_fest_2k26_master_store_clean_v1',
          'dalenzia_pre_central_programme_import_backup'
        ].forEach((oldKey) => {
          try { localStorage.removeItem(oldKey); } catch {}
        });
      } catch (e) {
        console.error('Failed reading localStorage', e);
      }
    }

    // Ensure master categories and system configs exist
    // Ensure registration collections exist (Do NOT fall back to fake test records)
    if (!currentData.registrations || !Array.isArray(currentData.registrations)) {
      currentData.registrations = [];
    } else {
      // Purge any residual decommissioned test records if migrating from older local storage caches
      currentData.registrations = currentData.registrations.filter(r =>
        !DECOMMISSIONED_TEST_TICKETS.has(r.ticketId) &&
        !DECOMMISSIONED_TEST_TICKETS.has(r.id) &&
        !DECOMMISSIONED_TEST_TICKETS.has(r.verificationCode)
      );
    }

    if (!currentData.externalParticipants || !Array.isArray(currentData.externalParticipants)) {
      currentData.externalParticipants = [];
    } else {
      currentData.externalParticipants = currentData.externalParticipants.filter(p =>
        !DECOMMISSIONED_TEST_TICKETS.has(p.id)
      );
    }

    if (!currentData.registrationAuditLogs || !Array.isArray(currentData.registrationAuditLogs)) {
      currentData.registrationAuditLogs = [];
    } else {
      currentData.registrationAuditLogs = currentData.registrationAuditLogs.filter(a =>
        !DECOMMISSIONED_TEST_TICKETS.has(a.registrationId) &&
        !DECOMMISSIONED_TEST_TICKETS.has(a.ticketId) &&
        !['RAUD-101', 'RAUD-102', 'RAUD-103', 'RAUD-104'].includes(a.id)
      );
    }

    if (!currentData.programmeCategories || !Array.isArray(currentData.programmeCategories) || currentData.programmeCategories.length === 0) {
      currentData.programmeCategories = INITIAL_DATA.programmeCategories;
    }
    if (!currentData.guestCategories || !Array.isArray(currentData.guestCategories) || currentData.guestCategories.length === 0) {
      currentData.guestCategories = INITIAL_DATA.guestCategories;
    }
    // Preserve genuine configured stages; strip confirmed placeholder demo stage names & demo-only controllers
    const removedDemoControllerIds = new Set();
    if (!currentData.stageControllers || !Array.isArray(currentData.stageControllers) || currentData.stageControllers.length === 0) {
      currentData.stageControllers = JSON.parse(JSON.stringify(INITIAL_STAGE_CONTROLLERS));
    } else {
      currentData.stageControllers = currentData.stageControllers
        .filter(sc => {
          if (!sc) return false;
          if (isConfirmedDemoStageController(sc)) {
            if (sc.id) removedDemoControllerIds.add(String(sc.id));
            return false;
          }
          return true;
        })
        .map(sc => {
          const cleanStageName = DEMO_STAGE_CLEANUP_RE.test(String(sc.stageName || ''))
            ? (sc.stageId === 'STG-01' ? 'Giza (الجيزة)' : (sc.stageId === 'STG-02' ? 'Saqqara (سقارة)' : 'Unassigned Stage'))
            : sc.stageName;
          const stLow = String(cleanStageName || '').trim().toLowerCase();
          if (sc.stageId === 'STG-01' && (/^stage\s*0?1$/i.test(stLow) || stLow.includes('fajr') || stLow.includes('giza'))) {
            return { ...sc, stageName: 'Giza (الجيزة)' };
          }
          if (sc.stageId === 'STG-02' && (/^stage\s*0?2$/i.test(stLow) || stLow.includes('ufuq') || stLow.includes('saqqara'))) {
            return { ...sc, stageName: 'Saqqara (سقارة)' };
          }
          return cleanStageName !== sc.stageName ? { ...sc, stageName: cleanStageName } : sc;
        });
    }

    if (!Array.isArray(currentData.programmeStages)) {
      currentData.programmeStages = [];
    } else {
      currentData.programmeStages = currentData.programmeStages
        .filter(s => {
          if (!s) return false;
          if (DEMO_STAGE_CLEANUP_RE.test(String(s.name || '')) || DEMO_STAGE_CLEANUP_RE.test(String(s.venue || ''))) {
            return false;
          }
          if (['STG-03', 'STG-04', 'STG-05'].includes(String(s.id || '').toUpperCase()) && removedDemoControllerIds.has(String(s.assignedControllerId || ''))) {
            return false;
          }
          return true;
        })
        .map(s => {
          const codeUpper = String(s.code || s.id || '').trim().toUpperCase();
          const nameLower = String(s.name || '').trim().toLowerCase();
          const nextCtrlId = removedDemoControllerIds.has(String(s.assignedControllerId || '')) ? '' : s.assignedControllerId;
          let updated = nextCtrlId !== s.assignedControllerId ? { ...s, assignedControllerId: nextCtrlId } : s;
          if (codeUpper === 'STG-01' && (nameLower === 'stage 01' || nameLower === 'stage 1' || nameLower === 'fajr' || nameLower === 'fajr (فجر)' || nameLower === 'giza')) {
            updated = { ...updated, name: 'Giza', shortName: 'Giza', venue: 'Giza', arabicName: 'الجيزة', color: updated.color || '#A91F35' };
          }
          if (codeUpper === 'STG-02' && (nameLower === 'stage 02' || nameLower === 'stage 2' || nameLower === 'ufuq' || nameLower === 'ufuq (أفق)' || nameLower === 'saqqara')) {
            updated = { ...updated, name: 'Saqqara', shortName: 'Saqqara', venue: 'Saqqara', arabicName: 'سقارة', color: updated.color || '#E6A916' };
          }
          return updated;
        });
    }
    const remainingStageIds = new Set((currentData.programmeStages || []).map(s => s.id));
    const ctrlByStageId = new Map((currentData.stageControllers || []).filter(c => c?.stageId).map(c => [c.stageId, c]));
    const stageById = new Map((currentData.programmeStages || []).map(s => [s.id, s]));
    const scrubOrphanDemoStageLinks = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach(item => {
        if (!item || typeof item !== 'object') return;
        if (DEMO_STAGE_CLEANUP_RE.test(String(item.stage || ''))) item.stage = '';
        if (DEMO_STAGE_CLEANUP_RE.test(String(item.venue || ''))) item.venue = '';
        if (DEMO_STAGE_CLEANUP_RE.test(String(item.stageName || ''))) item.stageName = '';
        if (item.stage) item.stage = normalizeOfficialStageName(item.stage, item.stageId);
        if (item.venue) item.venue = normalizeOfficialStageName(item.venue, item.stageId);
        if (item.stageName) item.stageName = normalizeOfficialStageName(item.stageName, item.stageId);
        if (['STG-03', 'STG-04', 'STG-05'].includes(String(item.stageId || '').toUpperCase()) && !remainingStageIds.has(item.stageId)) {
          item.stageId = '';
        }
        if (removedDemoControllerIds.has(String(item.assignedControllerId || '')) || ['SC-03', 'SC-04', 'SC-05'].includes(String(item.assignedControllerId || '').toUpperCase()) && removedDemoControllerIds.size > 0) {
          item.assignedControllerId = '';
        }
        if (removedDemoControllerIds.has(String(item.controllerId || '')) || CONFIRMED_DEMO_CONTROLLER_NAMES.has(String(item.controllerName || '').trim().toLowerCase())) {
          item.controllerId = '';
          item.controllerName = '';
        }
        // Keep stage controller aligned to whoever actively controls that stage
        if (item.stageId && ('controllerId' in item || 'stageName' in item)) {
          const stRef = stageById.get(item.stageId);
          const ctrlRef = (stRef?.assignedControllerId ? currentData.stageControllers.find(c => c.id === stRef.assignedControllerId) : null) || ctrlByStageId.get(item.stageId);
          if (ctrlRef) {
            item.controllerId = ctrlRef.id;
            item.controllerName = ctrlRef.name;
            if ('controllerUsername' in item) item.controllerUsername = ctrlRef.loginUsername || item.controllerUsername;
          }
        }
      });
    };
    scrubOrphanDemoStageLinks(currentData.competitions);
    scrubOrphanDemoStageLinks(currentData.programmeAssignments);
    scrubOrphanDemoStageLinks(currentData.programmeSchedules);
    scrubOrphanDemoStageLinks(currentData.offStageSchedules);
    scrubOrphanDemoStageLinks(currentData.onStageSchedules);
    scrubOrphanDemoStageLinks(currentData.offStageAttendance);
    scrubOrphanDemoStageLinks(currentData.operationalActivities);

    if (!currentData.galleryCategories || !Array.isArray(currentData.galleryCategories) || currentData.galleryCategories.length === 0) {
      currentData.galleryCategories = INITIAL_DATA.galleryCategories;
    }
    if (!currentData.posterCategories || !Array.isArray(currentData.posterCategories) || currentData.posterCategories.length === 0) {
      currentData.posterCategories = INITIAL_DATA.posterCategories;
    }
    if (!currentData.announcementCategories || !Array.isArray(currentData.announcementCategories) || currentData.announcementCategories.length === 0) {
      currentData.announcementCategories = INITIAL_DATA.announcementCategories;
    }

    // Official Auth / System Roles & Convener Identity
    if (!currentData.convenerUser || currentData.convenerUser.name?.includes('Hashir') || currentData.convenerUser.phone?.includes('98471')) {
      currentData.convenerUser = { ...INITIAL_CONVENER_USER };
    }
    if (!currentData.helpdeskTickets || !Array.isArray(currentData.helpdeskTickets)) {
      currentData.helpdeskTickets = [];
    }
    if (!Array.isArray(currentData.offStageSchedules)) {
      currentData.offStageSchedules = [];
    }
    if (!Array.isArray(currentData.offStageAttendance)) {
      currentData.offStageAttendance = [];
    }
    if (!currentData.judges || !Array.isArray(currentData.judges) || currentData.judges.length === 0) {
      currentData.judges = INITIAL_DATA.judges;
    }

    // Ensure official teams exist and are named NAJMOVA (Golden Yellow, NOUFAL) & HIKMORA (Deep Crimson, IRFAN)
    const normalizeOfficialTeamName = (teamId, rawName = '') => {
      const s = String(rawName || '').trim().toLowerCase();
      if (teamId === 'team-1' || s.includes('dazzler') || s.includes('victoria') || s.includes('najmova') || s === 'team 1') return 'NAJMOVA';
      if (teamId === 'team-2' || s.includes('dynamo') || s.includes('phoenix') || s.includes('hikmora') || s === 'team 2') return 'HIKMORA';
      return rawName ? String(rawName).trim() : '';
    };
    const normalizeTeamEligibilityLabel = (rawElig = '') => {
      const s = String(rawElig || '').trim();
      if (!s) return 'NAJMOVA & HIKMORA';
      return s
        .replace(/dazzlers|victoria/gi, 'NAJMOVA')
        .replace(/dynamos|phoenix/gi, 'HIKMORA');
    };

    if (!currentData.teams || !Array.isArray(currentData.teams) || currentData.teams.length === 0) {
      currentData.teams = JSON.parse(JSON.stringify(OFFICIAL_TEAMS));
    } else {
      const teamMap = new Map();
      currentData.teams.forEach(t => {
        if (!t) return;
        const canonicalId = (t.id === 'team-1' || String(t.name || '').toLowerCase().includes('dazzler') || (String(t.name || '').toLowerCase().includes('victoria') || String(t.name || '').toLowerCase().includes('najmova')))
          ? 'team-1'
          : (t.id === 'team-2' || String(t.name || '').toLowerCase().includes('dynamo') || (String(t.name || '').toLowerCase().includes('phoenix') || String(t.name || '').toLowerCase().includes('hikmora')))
            ? 'team-2'
            : t.id;
        const prev = teamMap.get(canonicalId) || {};
        const merged = { ...prev, ...t, id: canonicalId };
        if (canonicalId === 'team-1') {
          merged.number = 2;
          merged.name = 'NAJMOVA';
          merged.displayName = 'NAJMOVA';
          merged.arabicName = 'نجم';
          merged.badge = '🏆';
          merged.leader = 'NOUFAL';
          merged.leaderStudentId = 'STU-1001';
          merged.asstLeader = merged.asstLeader || 'Hafiz Hassan';
          merged.asstLeaderStudentId = merged.asstLeaderStudentId || 'STU-1002';
          merged.code = 'NJM';
          merged.color = '#E6A916';
          merged.headerBg = 'bg-[#E6A916]';
          merged.headerColor = '#E6A916';
          merged.borderColor = 'border-[#E6A916]';
        } else if (canonicalId === 'team-2') {
          merged.number = 1;
          merged.name = 'HIKMORA';
          merged.displayName = 'HIKMORA';
          merged.arabicName = 'حكمة';
          merged.badge = '🔥';
          merged.leader = 'IRFAN';
          merged.leaderStudentId = 'STU-1008';
          merged.asstLeader = 'Hashim';
          merged.asstLeaderStudentId = 'STU-1005';
          merged.code = 'HKM';
          merged.color = '#A91F35';
          merged.headerBg = 'bg-[#A91F35]';
          merged.headerColor = '#A91F35';
          merged.borderColor = 'border-[#A91F35]';
        }
        teamMap.set(canonicalId, merged);
      });
      OFFICIAL_TEAMS.forEach(ot => {
        if (!teamMap.has(ot.id)) teamMap.set(ot.id, JSON.parse(JSON.stringify(ot)));
      });
      currentData.teams = Array.from(teamMap.values());
    }

    // Preserve Team Leader accounts, UIDs & credentials while ensuring official team name & spelling
    if (Array.isArray(currentData.teamLeaders) && currentData.teamLeaders.length > 0) {
      currentData.teamLeaders = currentData.teamLeaders.map(tl => {
        if (!tl) return tl;
        if (tl.teamId === 'team-1' || tl.id === 'TL-1') {
          return {
            ...tl,
            teamId: 'team-1',
            teamName: 'NAJMOVA',
            arabicName: 'نجم',
            teamColor: '#E6A916',
            name: 'NOUFAL',
            asstLeader: tl.asstLeader || 'Hafiz Hassan'
          };
        }
        if (tl.teamId === 'team-2' || tl.id === 'TL-2') {
          return {
            ...tl,
            teamId: 'team-2',
            teamName: 'HIKMORA',
            arabicName: 'حكمة',
            teamColor: '#A91F35',
            name: 'IRFAN',
            asstLeader: tl.asstLeader || 'Hashim'
          };
        }
        return tl;
      });
    }

    // In-place normalize team names and unedited seed spellings across existing students, allocations, registrations, competitions & results
    if (Array.isArray(currentData.registeredStudents)) {
      currentData.registeredStudents.forEach(s => {
        if (!s) return;
        if (s.id === 'STU-1007' && s.name === 'Hafiz Hussain' && !s.studentManuallyEdited) {
          s.name = 'Hussan';
        }
        const nextName = normalizeOfficialTeamName(s.teamId, s.teamName);
        if (nextName) s.teamName = nextName;
      });
    }
    if (Array.isArray(currentData.studentProgrammeAllocations)) {
      currentData.studentProgrammeAllocations.forEach(a => {
        if (!a) return;
        const nextName = normalizeOfficialTeamName(a.teamId, a.teamName);
        if (nextName) a.teamName = nextName;
      });
    }
    if (Array.isArray(currentData.registrations)) {
      currentData.registrations.forEach(r => {
        if (!r) return;
        const nextName = normalizeOfficialTeamName(r.teamId, r.teamName);
        if (nextName) r.teamName = nextName;
      });
    }
    if (Array.isArray(currentData.programmeAssignments)) {
      currentData.programmeAssignments.forEach(p => {
        if (!p) return;
        if (p.eligibility) p.eligibility = normalizeTeamEligibilityLabel(p.eligibility);
        if (Array.isArray(p.participants)) {
          p.participants.forEach(pt => {
            if (!pt) return;
            const nextName = normalizeOfficialTeamName(pt.teamId, pt.teamName);
            if (nextName) pt.teamName = nextName;
          });
        }
        if (Array.isArray(p.generalEntries)) {
          p.generalEntries.forEach(ge => {
            if (!ge) return;
            const nextName = normalizeOfficialTeamName(ge.teamId, ge.teamName);
            if (nextName) ge.teamName = nextName;
          });
        }
      });
    }

    // Backup pre-v2 store snapshot non-destructively before applying updated Charter v2 rules
    const isCharterV2 = currentData.charterVersion === OFFICIAL_CHARTER_METADATA.version;
    if (!isCharterV2 && typeof window !== 'undefined') {
      try {
        if (!localStorage.getItem('dalenzia_fest_2k26_pre_rulebook_v2_backup')) {
          localStorage.setItem('dalenzia_fest_2k26_pre_rulebook_v2_backup', JSON.stringify({
            backedUpAt: new Date().toISOString(),
            previousCharterVersion: currentData.charterVersion || 'v1-13page',
            snapshot: currentData
          }));
        }
        syncCharterMigrationBackupToFirebase({
          previousCharterVersion: currentData.charterVersion || 'v1-13page',
          totalPreviousStudents: (currentData.registeredStudents || []).length,
          totalPreviousAssignments: (currentData.programmeAssignments || []).length
        }).catch(() => {});
      } catch (e) {}
    }

    currentData.charterVersion = OFFICIAL_CHARTER_METADATA.version;

    // Always enforce the 4 official updated charter classifications (Sub Junior, Junior, Senior, General)
    currentData.programmeCategories = OFFICIAL_PROGRAMME_CATEGORIES;

    // Always enforce the 77 official updated charter programme definitions
    currentData.charterProgrammes = OFFICIAL_CHARTER_PROGRAMMES;

    // Migrate & enforce updated scoring configuration (5-3-1 Ind, 15-10-5 Grp, 4+5 / 5+6 limits)
    const charterLookupByCode = new Map(OFFICIAL_CHARTER_PROGRAMMES.map(p => [p.code, p]));
    const charterLookupById = new Map(OFFICIAL_CHARTER_PROGRAMMES.map(p => [p.id, p]));
    if (!currentData.scoringConfig || !currentData.scoringConfig.positionPoints || currentData.scoringConfig.charterVersion !== OFFICIAL_CHARTER_METADATA.version) {
      const prevCfg = currentData.scoringConfig || {};
      const wasAdminConfirmed = Boolean(prevCfg.audit?.confirmedByAdmin && prevCfg.charterVersion === OFFICIAL_CHARTER_METADATA.version);
      currentData.scoringConfig = {
        ...JSON.parse(JSON.stringify(OFFICIAL_SCORING_CONFIG)),
        ...(wasAdminConfirmed ? prevCfg : {}),
        charterVersion: OFFICIAL_CHARTER_METADATA.version,
        positionPoints: JSON.parse(JSON.stringify(OFFICIAL_SCORING_CONFIG.positionPoints)),
        entryLimits: JSON.parse(JSON.stringify(OFFICIAL_SCORING_CONFIG.entryLimits)),
        gradeRules: JSON.parse(JSON.stringify(OFFICIAL_SCORING_CONFIG.gradeRules)),
        pendingAdminConfirmations: JSON.parse(JSON.stringify(OFFICIAL_SCORING_CONFIG.pendingAdminConfirmations))
      };
    }

    // Reconcile active competitions safely: preserve all 77 Charter items; never preserve legacy seeded/cached participants directly
    if (Array.isArray(currentData.programmeAssignments)) {
      const seenCompIds = new Set();
      currentData.programmeAssignments = currentData.programmeAssignments
        .filter(p => {
          if (!p || !p.id) return false;
          const isLegacyMinOnly = p.id.startsWith('PRG-MIN') && !charterLookupById.has(p.id);
          const hasEvaluations = (currentData.submittedEvaluations || []).some(e => e.assignmentId === p.id || e.competitionId === p.competitionId);
          if (isLegacyMinOnly && !hasEvaluations && !p.manuallyActivated) return false;
          if (seenCompIds.has(p.id)) return false;
          seenCompIds.add(p.id);
          return true;
        })
        .map(p => {
          const masterMatch = charterLookupById.get(p.id) || charterLookupByCode.get(p.code || p.competitionCode);
          const isExplicit = Boolean(p.manuallyConfigured);
          const rawNormCat = normalizeCategoryName(p.category, { migrateLegacy: true });
          const normCat = isExplicit && OFFICIAL_ALL_CATEGORIES.includes(rawNormCat)
            ? rawNormCat
            : (masterMatch ? masterMatch.category : rawNormCat);
          const rawNormCls = normalizeClassification(p.classification || p.format, normCat);
          const normCls = masterMatch && (rawNormCls === 'General' || !isExplicit)
            ? masterMatch.classification
            : (rawNormCls === 'General' ? 'Stage' : rawNormCls);
          const resolvedType = isExplicit && p.type
            ? p.type
            : (masterMatch ? masterMatch.type : (normCat === 'General' ? 'Group' : (p.type || 'Individual')));
          const resolvedReqMembers = isExplicit && p.requiredMembers !== undefined
            ? (p.requiredMembers ? Number(p.requiredMembers) : null)
            : (masterMatch ? (masterMatch.requiredMembers ?? null) : (p.requiredMembers ?? null));
          const resolvedTitle = masterMatch
            ? masterMatch.name
            : (p.competitionTitle || p.title || p.name);
          const resolvedElig = p.eligibility || masterMatch?.eligibility || 'NAJMOVA & HIKMORA';
          const resolvedEligibleTeamIds = resolveEligibleTeamIds({
            eligibility: resolvedElig,
            eligibleTeamIds: p.eligibleTeamIds || masterMatch?.eligibleTeamIds
          });
          const hasExplicitSchedule = Boolean(p.scheduleManuallyConfigured);
          const cleanVenue = hasExplicitSchedule ? (p.venue || null) : null;
          const cleanDate = hasExplicitSchedule ? (p.date || null) : null;
          const cleanTime = hasExplicitSchedule ? (p.time || null) : null;
          const tax = resolveCompetitionTaxonomy({
            category: normCat,
            competitionCategory: p.competitionCategory,
            studentAgeCategory: p.studentAgeCategory,
            classification: normCls,
            format: normCls === 'Off Stage' ? 'Off Stage' : 'On Stage'
          });
          return {
            ...p,
            competitionId: p.competitionId || p.id,
            competitionCode: p.competitionCode || p.code || masterMatch?.code,
            code: p.code || p.competitionCode || masterMatch?.code,
            competitionTitle: resolvedTitle,
            title: resolvedTitle,
            name: resolvedTitle,
            category: tax.category,
            competitionCategory: tax.competitionCategory,
            studentAgeCategory: tax.studentAgeCategory,
            classification: normCls,
            format: normCls === 'Off Stage' ? 'Off Stage' : 'On Stage',
            type: resolvedType,
            requiredMembers: resolvedReqMembers,
            eligibility: resolvedElig,
            eligibleTeamIds: resolvedEligibleTeamIds,
            order: masterMatch ? masterMatch.order : (p.order || 999),
            source: masterMatch ? masterMatch.source : p.source,
            venue: cleanVenue,
            stage: cleanVenue,
            date: cleanDate,
            time: cleanTime,
            maxParticipants: p.capacityManuallyConfigured ? p.maxParticipants : null,
            maxEntriesPerTeam: Number(p.maxEntriesPerTeam) > 0
              ? Number(p.maxEntriesPerTeam)
              : ((resolvedType === 'Group' || resolvedType === 'Team' || normCat === 'General') ? 2 : 3),
            participants: [],
            generalEntries: [],
            totalParticipants: 0,
            registeredCount: 0
          };
        });
    } else {
      currentData.programmeAssignments = [];
    }

    // Ensure all 77 official Charter competitions exist inside programmeAssignments without duplicating existing records
    const existingById = new Map(currentData.programmeAssignments.map(c => [c.id, c]));
    const existingByCode = new Map(currentData.programmeAssignments.map(c => [String(c.competitionCode || c.code || '').toUpperCase(), c]));
    OFFICIAL_CHARTER_PROGRAMMES.forEach(cp => {
      if (!existingById.has(cp.id) && !existingByCode.has(String(cp.code).toUpperCase())) {
        const record = {
          id: cp.id,
          competitionId: cp.id,
          competitionCode: cp.code,
          code: cp.code,
          itemNo: cp.itemNo,
          title: cp.name,
          competitionTitle: cp.name,
          name: cp.name,
          category: cp.category,
          competitionCategory: cp.category === 'General' ? 'GENERAL' : 'STUDENTS',
          studentAgeCategory: cp.category === 'General' ? null : cp.category,
          categoryCode: cp.category === 'Sub Junior' ? 'SUB' : cp.category === 'Junior' ? 'JUN' : cp.category === 'Senior' ? 'SEN' : 'GEN',
          classification: cp.classification,
          format: cp.classification === 'Off Stage' ? 'Off Stage' : 'On Stage',
          type: cp.type,
          requiredMembers: cp.requiredMembers ?? null,
          source: cp.source,
          order: cp.order,
          isOfficialCharter: true,
          eligibility: cp.eligibility || 'NAJMOVA & HIKMORA',
          eligibleTeamIds: cp.eligibleTeamIds || ['team-1', 'team-2'],
          venue: null,
          stage: null,
          stageId: null,
          date: null,
          time: null,
          scheduleManuallyConfigured: false,
          maxParticipants: null,
          capacityManuallyConfigured: false,
          maxEntriesPerTeam: cp.type === 'Group' || cp.type === 'Team' || cp.category === 'General' ? 2 : 3,
          assignedJudgeIds: [],
          participants: [],
          generalEntries: [],
          totalParticipants: 0,
          registeredCount: 0,
          evaluationCriteria: Array.isArray(cp.evaluationCriteria) && cp.evaluationCriteria.length > 0
            ? cp.evaluationCriteria
            : [
                { id: 'c1', name: 'Content & Expression / തനിമ & പ്രമേയം', maxMarks: 40 },
                { id: 'c2', name: 'Presentation & Pronunciation / ശൈലി & ഉച്ചാരണം', maxMarks: 30 },
                { id: 'c3', name: 'Accuracy & Grammar / കൃത്യത & വ്യാകരണം', maxMarks: 20 },
                { id: 'c4', name: 'Overall Impression / സവിശേഷ പ്രകടനം', maxMarks: 10 }
              ],
          totalMaxMarks: cp.maxMarks || 100,
          maxMarks: cp.maxMarks || 100,
          judgingGuideline: cp.judgingGuideline || '',
          description: `Official DALENZIA FEST 2K26 ${cp.category} ${cp.classification} competition: ${cp.name}.`,
          rules: cp.judgingGuideline || 'Adjudication follows official Dalenzia Fest 2K26 Charter guidelines.',
          status: 'Upcoming',
          isPublished: false,
          publishedAt: null
        };
        currentData.programmeAssignments.push(record);
        existingById.set(record.id, record);
        existingByCode.set(String(record.code).toUpperCase(), record);
      }
    });
    currentData.programmeAssignments.sort((a, b) => (a.order || 999) - (b.order || 999) || String(a.code || '').localeCompare(String(b.code || '')));
    currentData.programmes = [...currentData.programmeAssignments];

    // Defensive safeguard: ensure every assignment has valid arrays without fabricating fake judge assignments
    (currentData.programmeAssignments || []).forEach(a => {
      if (!Array.isArray(a.assignedJudgeIds)) {
        a.assignedJudgeIds = [];
      } else {
        a.assignedJudgeIds = Array.from(new Set(a.assignedJudgeIds.filter(Boolean)));
      }
      if (!Array.isArray(a.evaluationCriteria) || a.evaluationCriteria.length === 0) {
        a.evaluationCriteria = Array.isArray(a.criteria) && a.criteria.length > 0 ? a.criteria : [
          { id: 'c1', name: 'Content & Expression / തനിമ & പ്രമേയം', maxMarks: 40 },
          { id: 'c2', name: 'Presentation & Pronunciation / ശൈലി & ഉച്ചാരണം', maxMarks: 30 },
          { id: 'c3', name: 'Accuracy & Grammar / കൃത്യത & വ്യാകരണം', maxMarks: 20 },
          { id: 'c4', name: 'Overall Impression / സവിശേഷ പ്രകടനം', maxMarks: 10 }
        ];
      }
      if (!Array.isArray(a.criteria) || a.criteria.length === 0) {
        a.criteria = a.evaluationCriteria;
      }
      if (!a.totalMaxMarks) a.totalMaxMarks = a.maxMarks || 100;
      if (!Array.isArray(a.participants)) a.participants = [];
      a.totalParticipants = a.participants.length;
    });
    this._syncJudgeAssignedCompIdsFromAssignments(currentData);
    // Canonical student & team mapping respecting manual edits and deleted records
    if (!Array.isArray(currentData.deletedStudentIds)) {
      currentData.deletedStudentIds = [];
    }
    const deletedStudentSet = new Set(currentData.deletedStudentIds);
    const CANONICAL_STUDENT_MAP = {};
    INITIAL_REGISTERED_STUDENTS.forEach(s => {
      CANONICAL_STUDENT_MAP[s.id] = s;
    });

    if (!currentData.registeredStudents || !Array.isArray(currentData.registeredStudents) || currentData.registeredStudents.length === 0) {
      currentData.registeredStudents = JSON.parse(JSON.stringify(INITIAL_REGISTERED_STUDENTS))
        .filter(s => !deletedStudentSet.has(s.id));
    } else {
      const uniqueStudentMap = new Map();
      currentData.registeredStudents.forEach(s => {
        if (s && s.id && !deletedStudentSet.has(s.id) && !uniqueStudentMap.has(s.id)) {
          uniqueStudentMap.set(s.id, s);
        }
      });
      INITIAL_REGISTERED_STUDENTS.forEach(initS => {
        if (!deletedStudentSet.has(initS.id) && !uniqueStudentMap.has(initS.id)) {
          uniqueStudentMap.set(initS.id, { ...initS });
        }
      });
      currentData.registeredStudents = Array.from(uniqueStudentMap.values());

      // Reconcile official baseline fields ONLY for entries not manually edited by Admin/Convener
      currentData.registeredStudents.forEach(s => {
        const canonical = CANONICAL_STUDENT_MAP[s.id];
        if (canonical && !s.studentManuallyEdited) {
          s.teamId = canonical.teamId;
          s.teamName = canonical.teamName;
          s.classCategory = canonical.classCategory;
          s.name = canonical.name;
          s.status = s.status && s.status.includes('Audit Flagged') ? 'Active' : (s.status || 'Active');
          delete s.auditNote;
          if (canonical.isLeader !== undefined) s.isLeader = canonical.isLeader;
          if (canonical.isAsstLeader !== undefined) s.isAsstLeader = canonical.isAsstLeader;
          if (canonical.role !== undefined) s.role = canonical.role;
        } else {
          s.classCategory = normalizeCategoryName(s.classCategory, { migrateLegacy: true });
        }
      });
    }

    // Reset & remove all obsolete legacy/automatic allocation buckets.
    // Start clean: participants on all 77 programmes are rebuilt strictly from manual Firebase studentProgrammeAllocations.
    currentData.centralProgrammes = [];
    currentData.centralProgrammeReviews = [];
    currentData.programmeTeamRegistrations = [];
    delete currentData.programmeAssignmentsBookSeededV1;
    if (!Array.isArray(currentData.studentProgrammeAllocations)) {
      currentData.studentProgrammeAllocations = [];
    } else {
      // Drop any legacy book-seeded entries so old automatic assignments never return
      currentData.studentProgrammeAllocations = currentData.studentProgrammeAllocations.filter(
        a => a && a.id && a.studentId && a.programmeId && (!a.sourceTag || a.sourceTag === 'Manual Allocation')
      );
    }
    this._rebuildProgrammeParticipantsFromAllocations(currentData);

    // Sync team student rosters and members strictly using unique student IDs
    currentData.teams.forEach(team => {
      const assigned = (currentData.registeredStudents || []).filter(s => s.teamId === team.id);
      const seenIds = new Set();
      const uniqueStudents = [];
      for (const s of assigned) {
        if (!seenIds.has(s.id)) {
          seenIds.add(s.id);
          uniqueStudents.push({
            id: s.id,
            chestNo: s.chestNo,
            name: s.name,
            category: s.classCategory,
            classCategory: s.classCategory,
            isLeader: s.isLeader || false,
            isAsstLeader: s.isAsstLeader || false,
            role: s.role || null,
            compCategory: 'General',
            events: s.events || []
          });
        }
      }
      team.students = uniqueStudents;
      team.members = uniqueStudents.length;
    });

    // Ensure official Team Leaders are reconciled and synced
    if (!currentData.teamLeaders || !Array.isArray(currentData.teamLeaders) || currentData.teamLeaders.length === 0) {
      currentData.teamLeaders = JSON.parse(JSON.stringify(INITIAL_TEAM_LEADERS));
    } else {
      currentData.teamLeaders.forEach(l => {
        if (l.teamId === 'team-1') {
          l.teamName = 'NAJMOVA';
          l.name = 'Noufal';
          l.asstLeader = 'Hafiz Hassan';
          l.asstLeaderStudentId = 'STU-1002';
          l.loginUsername = 'noufal@teamleader';
          if (!l.phone) l.phone = '+91 98471 20001';
        } else if (l.teamId === 'team-2') {
          l.teamName = 'HIKMORA';
          l.name = 'Irfan';
          l.studentId = 'STU-1008';
          l.asstLeader = 'Hashim';
          l.asstLeaderStudentId = 'STU-1005';
          l.loginUsername = 'hashim@teamleader';
          if (!l.phone) l.phone = '+91 98471 20002';
        }
      });
    }

    // Ensure official Admin Users exist and are reconciled
    if (!currentData.adminUsers || !Array.isArray(currentData.adminUsers) || currentData.adminUsers.length === 0) {
      currentData.adminUsers = JSON.parse(JSON.stringify(INITIAL_ADMIN_USERS));
    } else {
      currentData.adminUsers.forEach(a => {
        if (a.username === 'basim') {
          a.loginUsername = 'basim@admin';
          a.role = 'MAIN_ADMIN';
          a.status = 'Active';
          a.phone = '+91 6282925271';
          a.password = '+91 6282925271';
          a.initialPassword = '+91 6282925271';
        } else if (a.username === 'admin') {
          a.loginUsername = 'admin@admin';
          a.role = 'MAIN_ADMIN';
          a.status = 'Active';
          if (!a.phone) a.phone = '+91 98470 10000';
        }
      });
    }

    // Reconcile Convener User
    if (currentData.convenerUser) {
      currentData.convenerUser.loginUsername = 'irfan@convener';
      currentData.convenerUser.role = 'CONVENER';
      if (!currentData.convenerUser.phone) currentData.convenerUser.phone = '+91 90481 31562';
    }

    // Reconcile Judges safely (always initialize optional fields & assignedCompIds)
    if (!Array.isArray(currentData.judges)) {
      currentData.judges = [];
    }
    currentData.judges.forEach((j, idx) => {
      if (!j) return;
      if (!j.loginUsername) {
        j.loginUsername = (j.username ? `${j.username}@judge` : `judge0${idx + 1}@judge`);
      }
      if (!j.phone) j.phone = '+91 98470 30001';
      if (!j.name) j.name = `Judge ${j.id || idx + 1}`;
      if (!j.email) j.email = '';
      if (!j.designation) j.designation = 'Adjudicator';
      if (!j.institution) j.institution = 'Dalailussunna Academic Council';
      if (!j.status) j.status = 'Active';
      if (!j.evaluationStatus) j.evaluationStatus = 'Not Started';
      if (!Array.isArray(j.assignedCompIds)) j.assignedCompIds = [];
      if (!Array.isArray(j.submittedCompIds)) j.submittedCompIds = [];
      j.role = 'JUDGE';
    });
    this._syncJudgeAssignedCompIdsFromAssignments(currentData);

    // Reconcile Stage Controllers (strip confirmed demo controllers while preserving genuine UIDs & logins)
    if (!currentData.stageControllers || !Array.isArray(currentData.stageControllers) || currentData.stageControllers.length === 0) {
      currentData.stageControllers = JSON.parse(JSON.stringify(INITIAL_STAGE_CONTROLLERS));
    } else {
      currentData.stageControllers = currentData.stageControllers
        .filter(sc => sc && !isConfirmedDemoStageController(sc))
        .map((sc, idx) => {
          const fallbackUser = sc.username || `stage0${idx + 1}`;
          sc.loginUsername = sc.loginUsername || `${fallbackUser}@stagecontroller`;
          sc.role = 'STAGE_CONTROLLER';
          if (!sc.phone) sc.phone = `+91 98470 5000${idx + 1}`;
          return sc;
        });
    }

    // Reconcile Student Accounts with official Student ID as Initial Password
    if (!currentData.studentAccounts || !Array.isArray(currentData.studentAccounts)) {
      currentData.studentAccounts = [];
    }
    (currentData.registeredStudents || []).forEach(s => {
      let acc = currentData.studentAccounts.find(a => a.studentId === s.id);
      const cleanChest = (s.chestNo || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanId = (s.id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!acc) {
        acc = {
          studentId: s.id,
          loginUsername: `${cleanId}@student`,
          aliasUsername: `${cleanChest}@student`,
          name: s.name,
          chestNo: s.chestNo,
          password: s.id,
          initialPassword: s.id,
          passwordChanged: false,
          status: s.status || 'Active'
        };
        currentData.studentAccounts.push(acc);
      } else {
        if (!acc.loginUsername) {
          acc.loginUsername = `${cleanId}@student`;
        }
        if (!acc.initialPassword) acc.initialPassword = s.id;
      }
    });

    this._reconcileStagesAndOffStageSchedulesFromAssignments(currentData);

    // Immediately persist reconciled store to localStorage to eliminate stale client state
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(currentData));
        localStorage.removeItem('dalenzia_fest_2k26_master_store_clean_v1');
        localStorage.removeItem('dalenzia_fest_2k26_master_store_clean_v2');
        localStorage.removeItem('dalenzia_fest_2k26_master_store_clean_v3');
        localStorage.removeItem('dalenzia_fest_2k26_master_store_clean_v4');
      } catch (e) {
        // storage quota fallback
      }
    }

    // Ensure all operational arrays are defined
    const arrayKeys = [
      'teams', 'registeredStudents', 'festivalProgrammes', 'programmes', 'programmeAssignments',
      'programmeSchedules', 'programmeGuests', 'submittedEvaluations',
      'resultPosters', 'publishedResultsHistory', 'notifications',
      'operationalActivities', 'auditLogs', 'galleryAlbums', 'galleryMedia',
      'posters', 'posterTemplates', 'announcements', 'programmeTeamRegistrations',
      'studentAccounts', 'studentCorrectionRequests', 'competitionCodeAssignments',
      'stageDrawSessions', 'stageDrawResults', 'stageCallingRecords', 'teamLeaders',
      'adminUsers', 'centralProgrammes', 'studentProgrammeAllocations', 'centralProgrammeReviews', 'centralProgrammeHistory', 'deletedCompetitionIds'
    ];
    for (const key of arrayKeys) {
      if (!Array.isArray(currentData[key])) {
        currentData[key] = [];
      }
    }

    if (!currentData.studentProgrammeRegistrationLock || typeof currentData.studentProgrammeRegistrationLock !== 'object') {
      currentData.studentProgrammeRegistrationLock = {
        isLocked: false,
        status: 'OPEN',
        lockedBy: null,
        lockedById: null,
        lockedByRole: null,
        unlockedBy: null,
        lastUpdatedAt: null,
        lastAction: null,
        history: []
      };
    } else {
      const rl = currentData.studentProgrammeRegistrationLock;
      const locked = Boolean(rl.isLocked);
      currentData.studentProgrammeRegistrationLock = {
        isLocked: locked,
        status: locked ? 'LOCKED' : 'OPEN',
        lockedBy: rl.lockedBy || null,
        lockedById: rl.lockedById || null,
        lockedByRole: rl.lockedByRole || null,
        unlockedBy: rl.unlockedBy || null,
        lastUpdatedAt: rl.lastUpdatedAt || null,
        lastAction: rl.lastAction || (locked ? 'LOCKED' : 'OPEN'),
        history: Array.isArray(rl.history) ? rl.history : []
      };
    }

    // Retain official audit log of Charter v2 Migration (46 active scholars: 23 Dazzlers + 23 Dynamos, 77 Official Programmes)
    const auditLogId = 'AUD-CHARTER-V2-77-46';
    if (!currentData.auditLogs.some(l => l.id === auditLogId)) {
      currentData.auditLogs.unshift({
        id: auditLogId,
        action: 'CHARTER_V2_RULEBOOK_MIGRATION',
        details: 'Migrated to updated 12-page Festival Charter & Team Charts: 77 programmes (32 Stage, 31 Off Stage, 14 General), 46 active scholars (Team 1 Dazzlers: 23, Team 2 Dynamos: 23), Senior (12) / Junior (15) / Sub Junior (19), Position Points 5-3-1 (Individual) & 15-10-5 (General/Group).',
        performedBy: 'Charter v2 System Auditor',
        timestamp: new Date().toISOString()
      });
    }

    // Always normalize evaluations/posters categories & recompute standings consistently
    if (Array.isArray(currentData.submittedEvaluations)) {
      currentData.submittedEvaluations.forEach(ev => {
        if (ev.category) ev.category = normalizeCategoryName(ev.category, { migrateLegacy: true });
      });
    }
    if (Array.isArray(currentData.resultPosters)) {
      currentData.resultPosters.forEach(p => {
        if (p.category) p.category = normalizeCategoryName(p.category, { migrateLegacy: true });
      });
    }
    this._recomputeStandingsIntoData(currentData);

    // Ensure official 7 festival schedule events exist without fabricated endTime/stage/venue when unconfigured
    if (!currentData.programmeSchedules || !Array.isArray(currentData.programmeSchedules) || currentData.programmeSchedules.length === 0) {
      currentData.programmeSchedules = JSON.parse(JSON.stringify(OFFICIAL_CONFIRMED_FESTIVAL_EVENTS));
    } else {
      OFFICIAL_CONFIRMED_FESTIVAL_EVENTS.forEach(evt => {
        const idx = currentData.programmeSchedules.findIndex(s => s.id === evt.id || (s.date === evt.date && s.title === evt.title));
        if (idx === -1) {
          currentData.programmeSchedules.push({ ...evt });
        } else if (!currentData.programmeSchedules[idx].scheduleManuallyEdited) {
          currentData.programmeSchedules[idx] = {
            ...currentData.programmeSchedules[idx],
            ...evt
          };
        }
      });
    }

    return currentData;
  }

  saveData() {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (e) {
        console.error('Failed saving localStorage', e);
      }
    }
    this._notify();
  }

  // =========================================================================
  // CENTRAL DASHBOARD STATS & REAL-TIME AGGREGATIONS (Step 01 - Dashboard Repair)
  // =========================================================================
  getProgrammeGuests() {
    return this.data.programmeGuests || [];
  }

  getDashboardStats() {
    const teams = this.getTeams();
    const students = this.getRegisteredStudents();
    const judges = this.data.judges || [];
    const assignments = this.data.programmeAssignments || [];
    const evaluations = this.data.submittedEvaluations || [];
    const posters = this.data.resultPosters || [];
    const programmes = this.data.programmes || [];
    const guests = this.data.programmeGuests || [];

    const totalStudents = students.length;
    const totalTeams = teams.length;
    const totalCompetitions = assignments.length;
    const totalJudges = judges.length;
    const totalProgrammes = programmes.length;
    const totalProgrammeGuests = guests.filter(g => !g.isArchived).length;

    const pendingEvaluations = assignments.filter(a => !a.isPublished && a.status !== 'Approved').length;
    const submittedResults = evaluations.length;
    const publishedResults = assignments.filter(a => a.isPublished).length;
    const overallTeamPoints = teams.reduce((acc, t) => acc + (t.points || 0), 0);

    // Official Charter Master Programme Stats (77 Definitions: 43 Stage [32 age + 11 General], 34 Off Stage [31 age + 3 General], 14 General)
    const charterList = this.getCharterProgrammes();
    const charterStats = this.getCharterStats();
    const totalCharterProgrammes = charterStats.total;
    const stageProgrammesCount = charterStats.stage;
    const offStageProgrammesCount = charterStats.offStage;
    const generalProgrammesCount = charterStats.general;

    // Active Competitions Breakdown
    const stageCompetitionsCount = assignments.filter(a =>
      normalizeClassification(a.classification || a.format, a.category) === 'Stage'
    ).length;

    const offStageCompetitionsCount = assignments.filter(a =>
      normalizeClassification(a.classification || a.format, a.category) === 'Off Stage'
    ).length;

    const generalCompetitionsCount = assignments.filter(a =>
      normalizeCategoryName(a.category) === 'General' || a.classification === 'General'
    ).length;

    return {
      totalStudents,
      totalTeams,
      totalCompetitions,
      stageCompetitionsCount,
      offStageCompetitionsCount,
      generalCompetitionsCount,
      totalCharterProgrammes,
      stageProgrammesCount,
      offStageProgrammesCount,
      generalProgrammesCount,
      charterStats: this.getCharterStats(),
      totalJudges,
      totalProgrammes,
      totalProgrammeGuests,
      pendingEvaluations,
      submittedResults,
      publishedResults,
      overallTeamPoints,
      activeJudgesCount: judges.filter(j => j.status === 'Active').length,
      recentActivities: (this.data.auditLogs || []).slice(0, 6),
      upcomingProgrammes: programmes.slice(0, 5),
      topTeams: teams.slice(0, 5),
      recentPublishedPosters: posters.slice(0, 3),
      studentOverview: this.getStudentRegistrationOverview()
    };
  }

  // =========================================================================
  // OFFICIAL STUDENT REGISTRATION OVERVIEW & CHARTER TARGETS
  // =========================================================================
  getStudentRegistrationOverview() {
    const students = this.getRegisteredStudents();

    // Official Charter Reference Targets (Updated 12-Page Charter: Sub Junior 19, Junior 15, Senior 12 = 46)
    const targets = OFFICIAL_CHARTER_STUDENT_TARGETS || {
      SubJunior: 19,
      Junior: 15,
      Senior: 12,
      total: 46
    };

    const actualCounts = {
      SubJunior: students.filter(s => normalizeCategoryName(s.classCategory) === 'Sub Junior').length,
      Junior: students.filter(s => normalizeCategoryName(s.classCategory) === 'Junior').length,
      Senior: students.filter(s => normalizeCategoryName(s.classCategory) === 'Senior').length
    };

    const categories = [
      {
        id: 'CAT-SUB',
        key: 'SubJunior',
        label: 'Sub Junior Category (Class 5–9)',
        actual: actualCounts.SubJunior,
        target: targets.SubJunior,
        pct: targets.SubJunior > 0 ? Math.min(100, Math.round((actualCounts.SubJunior / targets.SubJunior) * 100)) : 0,
        color: '#2563EB',
        textColor: 'text-blue-700',
        badgeBg: 'bg-blue-50 text-blue-800 border-blue-200'
      },
      {
        id: 'CAT-JUN',
        key: 'Junior',
        label: 'Junior Category (Class 10, +1)',
        actual: actualCounts.Junior,
        target: targets.Junior,
        pct: targets.Junior > 0 ? Math.min(100, Math.round((actualCounts.Junior / targets.Junior) * 100)) : 0,
        color: '#8B5CF6',
        textColor: 'text-purple-700',
        badgeBg: 'bg-purple-50 text-purple-800 border-purple-200'
      },
      {
        id: 'CAT-SEN',
        key: 'Senior',
        label: 'Senior Category (+2, Degree)',
        actual: actualCounts.Senior,
        target: targets.Senior,
        pct: targets.Senior > 0 ? Math.min(100, Math.round((actualCounts.Senior / targets.Senior) * 100)) : 0,
        color: '#A91F35',
        textColor: 'text-[#A91F35]',
        badgeBg: 'bg-rose-50 text-rose-800 border-rose-200'
      }
    ];

    // Real ID verification and Chest Number Allocation records
    const totalActual = students.length;
    const allocatedChestNos = students.filter(s => s.chestNo && s.chestNo.trim() !== '').length;
    const assignedToTeams = students.filter(s => s.teamId && s.teamId !== 'Unassigned').length;
    const auditHeld = students.filter(s => s.status && s.status.includes('Audit')).length;
    const verifiedRecords = students.filter(s => s.isVerified === true || s.idVerified === true || (s.status === 'Active' && s.teamId)).length;

    return {
      categories,
      totalActual,
      totalTarget: targets.total,
      allocatedChestNos,
      assignedToTeams,
      auditHeld,
      verifiedRecords
    };
  }

  mergeStudentsFromCloud(cloudStudents) {
    if (!Array.isArray(cloudStudents) || cloudStudents.length === 0) return;
    const hasChanges = this._mergeCloudStudentsIntoData(this.data, cloudStudents);
    if (hasChanges) {
      this.saveData();
      this._notify();
    }
  }

  // =========================================================================
  // FESTIVAL HIGHLIGHTS METRICS (PUBLIC PORTAL - VERIFIED DATA ONLY)
  // =========================================================================
  getFestivalHighlights() {
    // 1. Competitions: actual configured competitions from database (not the 83 charter definitions)
    const configuredCompetitions = Array.isArray(this.data.programmeAssignments)
      ? this.data.programmeAssignments
      : [];
    const competitionsCount = configuredCompetitions.length;

    // 2. Guests of Honour: officially confirmed guests (exclude unconfirmed/archived)
    const confirmedGuests = (this.data.programmeGuests || []).filter(g =>
      !g.isArchived && (g.status === 'Confirmed' || g.isConfirmed)
    );
    const guestsCount = confirmedGuests.length;

    // 3. Sessions: actual confirmed sessions from official schedule
    const confirmedSessions = (this.data.programmeSchedules || []).filter(s =>
      s.status !== 'Cancelled' && (s.status === 'Confirmed' || s.isConfirmed)
    );
    const sessionsCount = confirmedSessions.length;

    // 4. Vibrant Days: strictly 3 days (Dec 21, 22, 23, 2026)
    const vibrantDays = 3;
    const officialDates = 'December 21, 22, 23, 2026';

    return {
      competitionsCount,
      competitionsDisplay: competitionsCount > 0 ? String(competitionsCount) : '0',
      isCompetitionsConfigured: competitionsCount > 0,

      guestsCount,
      guestsDisplay: guestsCount > 0 ? String(guestsCount) : 'To Be Announced',
      isGuestsConfirmed: guestsCount > 0,

      sessionsCount,
      sessionsDisplay: sessionsCount > 0 ? String(sessionsCount) : 'Coming Soon',
      isSessionsConfigured: sessionsCount > 0,

      vibrantDays,
      vibrantDaysDisplay: '3',
      officialDates
    };
  }

  // =========================================================================
  // CHARTER PROGRAMMES MASTER DEFINITION METHODS (Charter Pages 5-9: 83 items)
  // =========================================================================
  getCharterProgrammes({ query = '', classification = 'all', category = 'all', type = 'all' } = {}) {
    let list = Array.isArray(this.data.charterProgrammes) && this.data.charterProgrammes.length > 0
      ? this.data.charterProgrammes
      : OFFICIAL_CHARTER_PROGRAMMES;

    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(p =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.code && p.code.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.classification && p.classification.toLowerCase().includes(q))
      );
    }

    if (classification && classification !== 'all') {
      list = list.filter(p => (p.classification || '').toLowerCase() === classification.toLowerCase());
    }

    if (category && category !== 'all') {
      list = list.filter(p => {
        const cat = (p.category || '').toLowerCase().replace(/[\s-_]/g, '');
        const target = category.toLowerCase().replace(/[\s-_]/g, '');
        return cat === target;
      });
    }

    if (type && type !== 'all') {
      list = list.filter(p => (p.type || '').toLowerCase() === type.toLowerCase());
    }

    return list;
  }

  getCharterStats() {
    const charterList = this.getCharterProgrammes();
    const liveAssignments = Array.isArray(this.data.programmeAssignments) ? this.data.programmeAssignments : [];
    const deletedIds = new Set(this.data.deletedCompetitionIds || []);

    // Merge official Charter base with any custom competitions synced from Firebase (e.g., 78th programme)
    const seenKeys = new Set();
    const list = [];
    charterList.forEach(p => {
      if (!p || deletedIds.has(p.id)) return;
      const codeKey = String(p.code || p.competitionCode || p.id).trim().toUpperCase();
      seenKeys.add(p.id);
      seenKeys.add(codeKey);
      list.push(p);
    });
    liveAssignments.forEach(c => {
      if (!c) return;
      const cId = c.competitionId || c.id;
      const cCode = String(c.competitionCode || c.code || cId).trim().toUpperCase();
      if (!seenKeys.has(cId) && !seenKeys.has(cCode)) {
        seenKeys.add(cId);
        seenKeys.add(cCode);
        list.push(c);
      }
    });

    const stage = list.filter(p => normalizeClassification(p.classification, p.category) === 'Stage');
    const offStage = list.filter(p => normalizeClassification(p.classification, p.category) === 'Off Stage');
    const general = list.filter(p => normalizeCategoryName(p.category) === 'General' || p.classification === 'General');

    return {
      total: list.length,
      stage: stage.length,
      offStage: offStage.length,
      general: general.length,
      byCategory: {
        'Sub Junior': list.filter(p => normalizeCategoryName(p.category) === 'Sub Junior').length,
        Junior: list.filter(p => normalizeCategoryName(p.category) === 'Junior').length,
        Senior: list.filter(p => normalizeCategoryName(p.category) === 'Senior').length,
        General: list.filter(p => normalizeCategoryName(p.category) === 'General').length
      }
    };
  }

  activateCharterProgramme(charterProgId, options = {}) {
    const prog = (this.data.charterProgrammes || OFFICIAL_CHARTER_PROGRAMMES).find(p => p.id === charterProgId || p.code === charterProgId);
    if (!prog) {
      return { success: false, error: 'Charter programme definition not found' };
    }

    if (!Array.isArray(this.data.programmeAssignments)) {
      this.data.programmeAssignments = [];
    }

    const existing = this.data.programmeAssignments.find(a => a.id === prog.id || a.competitionCode === prog.code);
    if (existing) {
      return { success: false, error: 'Competition already configured for this programme', competition: existing };
    }

    const defaultCriteria = (Array.isArray(options.criteria) && options.criteria.length > 0)
      ? options.criteria
      : (Array.isArray(prog.evaluationCriteria) && prog.evaluationCriteria.length > 0 ? prog.evaluationCriteria : [
          { id: 'c1', name: 'Content & Expression / തനിമ & പ്രമേയം', maxMarks: 40 },
          { id: 'c2', name: 'Presentation & Pronunciation / ശൈലി & ഉച്ചാരണം', maxMarks: 30 },
          { id: 'c3', name: 'Accuracy & Grammar / കൃത്യത & വ്യാകരണം', maxMarks: 20 },
          { id: 'c4', name: 'Overall Impression / സവിശേഷ പ്രകടനം', maxMarks: 10 }
        ]);

    const isGroup = isGroupOrGeneralProgramme(prog);
    const newComp = {
      id: prog.id,
      competitionId: prog.id,
      competitionCode: prog.code,
      code: prog.code,
      itemNo: prog.itemNo,
      title: prog.name,
      competitionTitle: prog.name,
      name: prog.name,
      category: normalizeCategoryName(prog.category),
      categoryCode: prog.category.toUpperCase().slice(0, 3),
      classification: prog.classification,
      format: prog.classification,
      type: prog.type,
      requiredMembers: prog.requiredMembers ?? null,
      source: prog.source,
      order: prog.order,
      manuallyActivated: true,
      stageId: options.stageId || (prog.classification === 'Off Stage' ? '' : 'STG-01'),
      stage: options.stage || '',
      venue: options.venue || '',
      date: options.date || '2026-12-21',
      time: options.time || (isGroup ? '02:00 PM' : '10:00 AM'),
      startTime: options.startTime || (isGroup ? '02:00 PM' : '10:00 AM'),
      endTime: options.endTime || (isGroup ? '04:30 PM' : '12:00 PM'),
      duration: options.duration || '45 mins',
      status: options.status || 'Scheduled',
      isOfficialCharter: true,
      maxParticipants: isGroup ? ((prog.requiredMembers || 4) * 4) : 24,
      maxEntriesPerTeam: isGroup ? 2 : 3,
      groupSize: prog.requiredMembers ? `${prog.requiredMembers} Members` : (prog.type === 'Individual' ? '1 Student' : 'Team'),
      assignedJudgeIds: options.assignedJudgeIds || ['JDG-1001', 'JDG-001'],
      participants: [],
      maxMarks: prog.maxMarks || 100,
      totalMaxMarks: prog.maxMarks || 100,
      criteria: defaultCriteria,
      evaluationCriteria: defaultCriteria,
      judgingGuideline: prog.judgingGuideline || '',
      desc: `Official DALENZIA FEST 2K26 ${prog.category} ${prog.classification} event: ${prog.name}.`,
      isPublished: false,
      publishedAt: null
    };

    this.data.programmeAssignments.push(newComp);
    this.data.programmes = [...this.data.programmeAssignments];
    syncCompetitionToFirebase(newComp).catch(() => {});
    this.addAuditLog('COMPETITION_ACTIVATED', `Activated competition ${newComp.title} (${newComp.code}) from official Charter master list`);
    this.saveData();
    return { success: true, competition: newComp };
  }

  _syncJudgeAssignedCompIdsFromAssignments(targetData = this.data) {
    if (!targetData) return;
    if (!Array.isArray(targetData.judges)) targetData.judges = [];
    const assignments = Array.isArray(targetData.programmeAssignments) ? targetData.programmeAssignments : [];

    targetData.judges.forEach((judge, idx) => {
      if (!judge) return;
      if (!Array.isArray(judge.submittedCompIds)) judge.submittedCompIds = [];
      if (!Array.isArray(judge.assignedCompIds)) judge.assignedCompIds = [];
      if (!judge.status) judge.status = 'Active';
      if (!judge.name) judge.name = `Judge ${judge.id || idx + 1}`;
      if (!judge.email) judge.email = '';
      if (!judge.designation) judge.designation = 'Adjudicator';

      const derivedCompIds = [];
      const seen = new Set();
      assignments.forEach((a) => {
        if (!a) return;
        const jIds = Array.isArray(a.assignedJudgeIds) ? a.assignedJudgeIds : [];
        if (jIds.includes(judge.id)) {
          const cid = a.competitionId || a.id;
          if (cid && !seen.has(cid)) {
            seen.add(cid);
            derivedCompIds.push(cid);
          }
        }
      });

      judge.assignedCompIds = derivedCompIds;
      judge.assignedProgrammesCount = derivedCompIds.length;
    });
  }

  // =========================================================================
  // ROLE-BASED AUTHORIZATION & METRICS (Judge Management Dashboard)
  // =========================================================================
  _resolveJudgeControlActor(actorSession) {
    if (actorSession !== undefined && actorSession !== null) {
      const roleUpper = String(actorSession.role || actorSession.portalRole || '').toUpperCase();
      const allowed = ['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER', 'CONVENER'];
      if (!allowed.includes(roleUpper)) {
        throw new Error(`Unauthorized: Role "${roleUpper || 'UNKNOWN'}" does not have Judge Management or result control permissions.`);
      }
      return {
        role: roleUpper === 'CONVENER' ? 'CONVENER' : 'ADMIN',
        name: actorSession.user || actorSession.name || actorSession.displayName || (roleUpper === 'CONVENER' ? 'Festival Convener' : 'Main Admin'),
        id: actorSession.id || actorSession.uid || ''
      };
    }
    if (typeof window !== 'undefined') {
      const detected = this._detectActiveSessionScope();
      const roleUpper = String(detected?.role || '').toUpperCase();
      if (!['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER', 'CONVENER'].includes(roleUpper)) {
        throw new Error('Unauthorized: Main Admin or Festival Convener authorization is required.');
      }
      const rawKey = roleUpper === 'CONVENER' ? 'dalenzia_convener_session' : 'dalenzia_admin_session';
      let parsed = null;
      try { parsed = JSON.parse(sessionStorage.getItem(rawKey) || 'null'); } catch {}
      return {
        role: roleUpper === 'CONVENER' ? 'CONVENER' : 'ADMIN',
        name: parsed?.user || parsed?.name || (roleUpper === 'CONVENER' ? 'Festival Convener' : 'Main Admin'),
        id: parsed?.id || ''
      };
    }
    return { role: 'ADMIN', name: 'Fest Administrator', id: 'ADMIN' };
  }

  getCompetitionWorkflowStatus(comp = {}) {
    if (!comp) return 'Pending Judge Marks';
    if (comp.scoringSessionCancelled === true || String(comp.status || '').toLowerCase() === 'cancelled' || String(comp.resultStatus || '').toLowerCase() === 'cancelled') {
      return 'Cancelled';
    }
    const activeEvals = (this.data.submittedEvaluations || []).filter(e =>
      e &&
      (e.competitionId === comp.competitionId || e.assignmentId === comp.id) &&
      e.sessionCancelled !== true &&
      String(e.status || '').toLowerCase() !== 'cancelled'
    );
    const hasReopened = activeEvals.some(e =>
      ['reopened', 'returned', 'correction requested', 'correction required'].includes(String(e.status || '').toLowerCase())
    );
    if (hasReopened || comp.needsCorrectionRecalc === true || String(comp.resultStatus || '').toLowerCase() === 'correction required' || String(comp.status || '').toLowerCase() === 'correction required') {
      return 'Correction Required';
    }
    if (comp.isPublished === true) {
      return 'Published';
    }
    if (comp.resultStatus && ['Calculating', 'Calculated', 'Validation Required', 'Ready for Approval', 'Pending Judge Marks'].includes(comp.resultStatus)) {
      return comp.resultStatus;
    }
    const assignedCount = Array.isArray(comp.assignedJudgeIds) ? comp.assignedJudgeIds.filter(Boolean).length : 0;
    if (activeEvals.length === 0) return 'Pending Judge Marks';
    if (assignedCount > 0 && activeEvals.length < assignedCount) return 'Validation Required';
    return 'Ready for Approval';
  }

  getJudgeStats() {
    const judges = Array.isArray(this.data.judges) ? this.data.judges : [];
    const assignments = Array.isArray(this.data.programmeAssignments) ? this.data.programmeAssignments : [];
    const evaluations = (Array.isArray(this.data.submittedEvaluations) ? this.data.submittedEvaluations : [])
      .filter(e => e && e.sessionCancelled !== true && String(e.status || '').toLowerCase() !== 'cancelled');

    const activeAssignments = assignments.filter(a => a && a.scoringSessionCancelled !== true && String(a.status || '').toLowerCase() !== 'cancelled');
    const totalJudges = judges.length;
    const activeJudges = judges.filter(j => (j?.status || 'Active') === 'Active').length;

    const assignedJudgeSet = new Set();
    let expectedSheets = 0;
    let submittedSheetsCount = 0;
    let pendingJudgeAssignments = 0;
    let assignedProgrammes = 0;
    let competitionsAwaitingResults = 0;
    let resultsReadyForApproval = 0;
    let publishedResults = 0;
    let resultsRequiringCorrection = 0;
    let pendingEvaluations = 0;

    activeAssignments.forEach((a) => {
      const judgeIds = Array.isArray(a.assignedJudgeIds) ? Array.from(new Set(a.assignedJudgeIds.filter(Boolean))) : [];
      if (judgeIds.length > 0) {
        assignedProgrammes += 1;
        judgeIds.forEach(jId => assignedJudgeSet.add(jId));
      } else {
        pendingJudgeAssignments += 1;
      }

      const compEvals = evaluations.filter(e =>
        (e.competitionId === a.competitionId || e.assignmentId === a.id) &&
        !['reopened', 'returned', 'correction requested', 'correction required'].includes(String(e.status || '').toLowerCase())
      );
      expectedSheets += judgeIds.length;
      submittedSheetsCount += compEvals.length;

      const wfStatus = this.getCompetitionWorkflowStatus(a);
      if (wfStatus === 'Published') {
        publishedResults += 1;
      } else if (wfStatus === 'Ready for Approval') {
        resultsReadyForApproval += 1;
        competitionsAwaitingResults += 1;
        pendingEvaluations += 1;
      } else if (wfStatus === 'Correction Required') {
        resultsRequiringCorrection += 1;
        competitionsAwaitingResults += 1;
        pendingEvaluations += 1;
      } else {
        competitionsAwaitingResults += 1;
        if (judgeIds.length > 0) pendingEvaluations += 1;
      }
    });

    const cancelledSessions = assignments.filter(a =>
      a && (a.scoringSessionCancelled === true || String(a.status || '').toLowerCase() === 'cancelled')
    ).length;

    return {
      totalJudges,
      activeJudges,
      assignedJudges: assignedJudgeSet.size,
      pendingJudgeAssignments,
      assignedProgrammes,
      expectedSheets,
      submittedSheets: submittedSheetsCount,
      marksSubmissionRate: expectedSheets > 0 ? Math.min(100, Math.round((submittedSheetsCount / expectedSheets) * 100)) : 0,
      competitionsAwaitingResults,
      resultsReadyForApproval,
      publishedResults,
      resultsRequiringCorrection,
      cancelledSessions,
      pendingEvaluations,
      submittedResults: evaluations.length,
      completedEvaluations: publishedResults
    };
  }

  // =========================================================================
  // JUDGE ACCOUNTS (Section 3: Judge Account Management)
  // =========================================================================
  getJudges(searchQuery = '', statusFilter = 'All') {
    const q = String(searchQuery || '').toLowerCase().trim();
    return (this.data.judges || []).filter(j => {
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
  }

  getJudgeById(id) {
    return this.data.judges.find(j => j.id === id);
  }

  addJudge(judgeData) {
    const nextNum = 1000 + this.data.judges.length + 1;
    const newJudge = {
      id: `JDG-${nextNum}`,
      name: judgeData.name.trim(),
      designation: judgeData.designation.trim(),
      institution: judgeData.institution.trim() || 'Dalailussunna Academic Council',
      phone: judgeData.phone.trim(),
      email: judgeData.email.trim().toLowerCase(),
      qualification: judgeData.qualification.trim() || 'Scholastic Adjudicator',
      status: 'Active',
      evaluationStatus: 'Not Started',
      assignedCompIds: [],
      submittedCompIds: [],
      avatarColor: '#A91F35',
      accountCreated: new Date().toISOString().split('T')[0]
    };

    this.data.judges.unshift(newJudge);
    this.addAuditLog('JUDGE_CREATED', `Created judge account for ${newJudge.name} (${newJudge.id})`);
    this.saveData();
    return { success: true, judge: newJudge };
  }

  updateJudge(id, updateFields) {
    const judge = this.data.judges.find(j => j.id === id);
    if (!judge) throw new Error('Judge not found');

    Object.assign(judge, updateFields);
    this.addAuditLog('JUDGE_UPDATED', `Updated details for ${judge.name} (${judge.id})`);
    this.saveData();
    return { success: true, judge };
  }

  toggleJudgeStatus(id) {
    const judge = this.data.judges.find(j => j.id === id);
    if (!judge) throw new Error('Judge not found');

    judge.status = judge.status === 'Active' ? 'Inactive' : 'Active';
    this.addAuditLog('JUDGE_STATUS_TOGGLED', `Changed status of ${judge.name} (${judge.id}) to ${judge.status}`);
    this.saveData();
    return { success: true, judge };
  }

  resetJudgeCredentials(id) {
    const judge = this.data.judges.find(j => j.id === id);
    if (!judge) throw new Error('Judge not found');

    // Generate mock new invitation token
    const token = `dalenzia_token_${Math.random().toString(36).substring(2, 9)}`;
    this.addNotification({
      judgeId: id,
      recipientName: judge.name,
      type: 'Account',
      title: 'Credentials Reset by Administrator',
      message: `Your login password has been reset. Temporary token: ${token}. Please change password upon sign-in.`
    });
    this.addAuditLog('CREDENTIALS_RESET', `Reset login credentials for ${judge.name} (${judge.id})`);
    this.saveData();
    return { success: true, token };
  }

  // =========================================================================
  // PROGRAMME ASSIGNMENTS (Section 4: Programme Assignment System)
  // =========================================================================
  getAssignments() {
    return this.data.programmeAssignments;
  }

  getAssignmentById(id) {
    return this.data.programmeAssignments.find(a => a.id === id);
  }

  _dispatchCompetitionScheduleNotifications(comp, scheduleInfo = {}, actionLabel = 'updated') {
    if (!comp) return;
    const compTitle = comp.competitionTitle || comp.title || comp.name || scheduleInfo.programmeName || 'Competition';
    const compCode = comp.competitionCode || comp.code || scheduleInfo.programmeCode || '';
    const dateStr = scheduleInfo.date || '';
    const venueStr = scheduleInfo.venue || scheduleInfo.stageName || scheduleInfo.stage || '';
    const winStr = formatOffStageTimeWindow({
      reportingTime: scheduleInfo.reportingTime,
      startingTime: scheduleInfo.startingTime || scheduleInfo.startTime,
      endingTime: scheduleInfo.endingTime || scheduleInfo.endTime,
      time: scheduleInfo.timeRange
    });
    const detailText = `${compTitle}${compCode ? ` (${compCode})` : ''} schedule ${actionLabel}: ${dateStr || 'Date updated'}${winStr ? ` • ${winStr}` : ''}${venueStr ? ` @ ${venueStr}` : ''}.`;

    const assignedJudges = Array.isArray(comp.assignedJudgeIds) ? comp.assignedJudgeIds.filter(Boolean) : [];
    assignedJudges.forEach(jId => {
      const judge = (this.data.judges || []).find(j => j && j.id === jId);
      this.addNotification({
        judgeId: jId,
        targetRole: 'judge',
        targetUserId: jId,
        recipientName: judge ? judge.name : jId,
        type: 'Schedule',
        title: `Schedule ${actionLabel === 'created' ? 'Confirmed' : 'Updated'}: ${compCode || compTitle}`,
        message: detailText
      });
    });

    const teamIds = new Set();
    const studentIds = new Set();
    (comp.participants || []).forEach(p => {
      if (p?.teamId) teamIds.add(p.teamId);
      if (p?.studentId) studentIds.add(p.studentId);
    });

    teamIds.forEach(tId => {
      this.addNotification({
        teamId: tId,
        targetRole: 'team_leader',
        targetUserId: tId,
        type: 'Schedule',
        title: `Team Schedule ${actionLabel === 'created' ? 'Published' : 'Updated'}: ${compCode || compTitle}`,
        message: detailText
      });
    });

    studentIds.forEach(sId => {
      this.addNotification({
        studentId: sId,
        targetRole: 'student',
        targetUserId: sId,
        type: 'Schedule',
        title: `Competition Schedule ${actionLabel === 'created' ? 'Confirmed' : 'Updated'}`,
        message: detailText
      });
    });
  }

  async assignJudgesToProgramme({ competitionId, judgeIds, criteria, instructions, mode = 'replace', allowOverlap = false, actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const targetCompId = String(competitionId || '').trim();
    if (!targetCompId) {
      throw new Error('Please select a competition / programme to assign.');
    }

    const cleanJudgeIds = Array.isArray(judgeIds)
      ? Array.from(new Set(judgeIds.map(id => String(id || '').trim()).filter(Boolean)))
      : [];
    if (cleanJudgeIds.length === 0) {
      throw new Error('Please select at least one judge for the adjudication panel.');
    }

    const assignments = Array.isArray(this.data.programmeAssignments) ? this.data.programmeAssignments : [];
    const targetCodeUpper = targetCompId.toUpperCase();
    const assignment = assignments.find(a =>
      a && (
        a.id === targetCompId ||
        a.competitionId === targetCompId ||
        String(a.competitionCode || a.code || '').toUpperCase() === targetCodeUpper
      )
    );
    if (!assignment) {
      throw new Error(`Competition "${targetCompId}" was not found in the active registry.`);
    }

    const judges = Array.isArray(this.data.judges) ? this.data.judges : [];
    const validJudgeIds = cleanJudgeIds.filter(jId => judges.some(j => j && j.id === jId));
    if (validJudgeIds.length === 0) {
      throw new Error('Selected judge record(s) could not be found.');
    }

    const previousJudgeIds = Array.isArray(assignment.assignedJudgeIds)
      ? assignment.assignedJudgeIds.filter(Boolean)
      : [];
    const previousInstructions = assignment.instructions;
    const previousCriteria = assignment.evaluationCriteria;
    const previousStatus = assignment.status;
    const previousUpdatedAt = assignment.updatedAt;

    const nextJudgeIds = mode === 'append'
      ? Array.from(new Set([...previousJudgeIds, ...validJudgeIds]))
      : validJudgeIds;

    const availabilityCheck = this.getJudgeAssignmentConflicts(assignment.competitionId || assignment.id, nextJudgeIds);
    if (!availabilityCheck.available && !allowOverlap) {
      const msg = availabilityCheck.conflicts
        .map(c => `${c.judgeName} already assigned to "${c.competitionTitle}" (${c.date} • ${c.timeWindow || 'Scheduled'})`)
        .join('; ');
      throw new Error(`Judge Schedule Conflict Detected: ${msg}`);
    }

    assignment.assignedJudgeIds = nextJudgeIds;
    if (Array.isArray(criteria) && criteria.length > 0) {
      assignment.evaluationCriteria = criteria;
      assignment.criteria = criteria;
    }
    if (instructions !== undefined) {
      assignment.instructions = instructions || 'Adjudicate with objectivity and integrity.';
    }
    if (!assignment.status || assignment.status === 'Upcoming' || assignment.status === 'Draft' || assignment.status === 'Registration Open') {
      assignment.status = 'Assigned';
    }
    assignment.updatedAt = new Date().toISOString();
    assignment.syncedToFirebase = true;

    const syncRes = await syncCompetitionToFirebase(assignment);
    if (!syncRes?.success) {
      assignment.assignedJudgeIds = previousJudgeIds;
      assignment.instructions = previousInstructions;
      assignment.evaluationCriteria = previousCriteria;
      assignment.status = previousStatus;
      assignment.updatedAt = previousUpdatedAt;
      throw new Error(syncRes?.error || 'Failed to save judge assignment to Firebase.');
    }

    // Update each judge's assignedCompIds safely & notify newly added judges
    this._syncJudgeAssignedCompIdsFromAssignments(this.data);
    this.recalculateCompetitionWorkflow(assignment.competitionId || assignment.id, { silent: true, skipFirebaseSync: true });
    const newlyAddedIds = nextJudgeIds.filter(jId => !previousJudgeIds.includes(jId));
    newlyAddedIds.forEach(jId => {
      const judge = judges.find(j => j && j.id === jId);
      if (judge) {
        if (judge.evaluationStatus === 'Not Started' || !judge.evaluationStatus) {
          judge.evaluationStatus = 'In Progress';
        }
        this.addNotification({
          judgeId: jId,
          recipientName: judge.name,
          type: 'Assignment',
          title: 'New Competition Assignment',
          message: `You have been assigned to evaluate: ${assignment.competitionTitle || assignment.title}. Check your Judge Portal.`
        });
      }
    });

    this.addAuditLog(
      'PROGRAMME_ASSIGNED',
      `Assigned ${nextJudgeIds.length} judge(s) to ${assignment.competitionTitle || assignment.title} (${assignment.competitionCode || assignment.code})`,
      actor.name
    );
    this.saveData();
    this._notify();
    return { success: true, assignment };
  }

  removeJudgeFromProgramme(assignmentId, judgeId, actorSession) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.id === assignmentId || a.competitionId === assignmentId)
    );
    if (!assignment) throw new Error('Assignment not found');

    const prevJudgeIds = Array.isArray(assignment.assignedJudgeIds) ? assignment.assignedJudgeIds : [];
    assignment.assignedJudgeIds = prevJudgeIds.filter(id => id !== judgeId);
    assignment.updatedAt = new Date().toISOString();
    this._syncJudgeAssignedCompIdsFromAssignments(this.data);
    this.recalculateCompetitionWorkflow(assignment.competitionId || assignment.id, { silent: true, skipFirebaseSync: true });
    syncCompetitionToFirebase(assignment).catch(() => {});

    this.addAuditLog('JUDGE_REMOVED', `Removed judge ${judgeId} from competition ${assignment.competitionTitle || assignmentId}`, actor.name);
    this.saveData();
    this._notify();
    return { success: true, assignment };
  }

  // =========================================================================
  // SUBMITTED MARKS & EVALUATION FLOW (Sections 5, 6, 7 & 12)
  // =========================================================================
  getSubmittedEvaluations() {
    return this.data.submittedEvaluations;
  }

  getEvaluationsForCompetition(competitionId) {
    return this.data.submittedEvaluations.filter(e => e.competitionId === competitionId);
  }

  // DYNAMIC JUDGE COMPETITION CREATION
  // =========================================================================
  createJudgeCompetition({
    name,
    classification = 'Stage', // 'Stage' | 'Off Stage' | 'General'
    type = 'Individual', // 'Individual' | 'Group' | 'General'
    category = 'Senior', // 'Sub Junior' | 'Junior' | 'Senior' | 'General'
    judgeId = 'JDG-1001',
    judgeName = 'Chief Adjudicator (Festival Jury)',
    criteria,
    maxMarks = 100
  }) {
    if (!name || !name.trim()) {
      throw new Error('Competition name is required.');
    }

    const isGeneral = classification === 'General' || type === 'General' || category === 'General';
    const compClassification = isGeneral ? 'General' : (classification === 'Off Stage' ? 'Off Stage' : 'Stage');
    const compCategory = isGeneral ? 'General' : normalizeCategoryName(category || 'Senior', { migrateLegacy: true });
    const compType = isGeneral ? 'General' : (type === 'Group' ? 'Group' : 'Individual');
    const compFormat = compClassification === 'Stage' ? 'On Stage' : (compClassification === 'Off Stage' ? 'Off Stage' : 'General');

    const compId = `COMP-${Date.now().toString().slice(-5)}${Math.floor(100 + Math.random() * 900)}`;
    const compCode = `${compClassification === 'Stage' ? 'STG' : (compClassification === 'Off Stage' ? 'OFF' : 'GEN')}-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 90)}`;
    const now = new Date().toISOString();

    const evalCriteria = Array.isArray(criteria) && criteria.length > 0 ? criteria : [
      { id: 'c1', name: 'Content & Theme / ഉള്ളടക്കം & പ്രമേയം', maxMarks: 40 },
      { id: 'c2', name: 'Presentation & Delivery / അവതരണ ശൈലി', maxMarks: 30 },
      { id: 'c3', name: 'Accuracy & Language / കൃത്യത & ഭാഷാശുദ്ധി', maxMarks: 20 },
      { id: 'c4', name: 'Overall Impression / സവിശേഷ പ്രകടനം', maxMarks: 10 }
    ];

    const newComp = {
      id: compId,
      competitionId: compId,
      code: compCode,
      competitionCode: compCode,
      title: name.trim(),
      competitionTitle: name.trim(),
      classification: compClassification,
      format: compFormat,
      type: compType,
      category: compCategory,
      assignedJudgeIds: [judgeId],
      assignedJudgeName: judgeName,
      status: 'Pending Evaluation',
      evaluationCriteria: evalCriteria,
      criteria: evalCriteria,
      totalMaxMarks: maxMarks || 100,
      maxMarks: maxMarks || 100,
      participants: [],
      createdAt: now,
      isDynamicallyCreated: true
    };

    if (!Array.isArray(this.data.programmeAssignments)) {
      this.data.programmeAssignments = [];
    }
    if (!Array.isArray(this.data.programmes)) {
      this.data.programmes = [];
    }

    this.data.programmeAssignments.unshift(newComp);
    this.data.programmes.unshift(newComp);

    // Update judge record
    const judge = (this.data.judges || []).find(j => j.id === judgeId);
    if (judge) {
      judge.assignedProgrammesCount = (judge.assignedProgrammesCount || 0) + 1;
    }

    this.addAuditLog(
      'COMPETITION_CREATED_BY_JUDGE',
      `Judge ${judgeName} created competition "${name.trim()}" (${type}, ${category})`,
      judgeName
    );

    this.saveData();
    this._notify();
    return newComp;
  }

  // =========================================================================
  // DYNAMIC MARKS ENTRY & SUBMISSION ENGINE (INDIVIDUAL & GENERAL)
  // =========================================================================
  submitJudgeEvaluation({
    assignmentId,
    competitionId,
    judgeId,
    judgeName,
    type = 'Individual',
    category = 'General',
    scores = [],
    remarks = '',
    actorSession = null
  }) {
    const compId = competitionId || assignmentId;
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a.competitionId === compId || a.id === compId || a.competitionCode === compId
    );
    if (!assignment) throw new Error('Target competition not found.');
    if (assignment.scoringSessionCancelled === true || String(assignment.status || '').toLowerCase() === 'cancelled') {
      throw new Error('This scoring session has been cancelled. Marks cannot be submitted unless Admin/Convener starts a replacement scoring session.');
    }

    const assignedJudgeIds = Array.isArray(assignment.assignedJudgeIds) ? assignment.assignedJudgeIds.filter(Boolean) : [];
    const callerRole = String(actorSession?.role || (typeof window !== 'undefined' ? this._detectActiveSessionScope()?.role : '') || '').toUpperCase();
    const isAdminOrConvener = ['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER', 'CONVENER'].includes(callerRole);
    if (!isAdminOrConvener && assignedJudgeIds.length > 0 && !assignedJudgeIds.includes(judgeId)) {
      throw new Error(`Unauthorized: Judge ${judgeId} is not assigned to evaluate ${assignment.competitionTitle || assignment.title}.`);
    }

    let existing = (this.data.submittedEvaluations || []).find(
      e => (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) &&
        e.judgeId === judgeId &&
        e.sessionCancelled !== true &&
        String(e.status || '').toLowerCase() !== 'cancelled'
    );

    const isExistingReopened = existing && ['returned', 'correction requested', 'correction required', 'reopened', 'draft'].includes(String(existing.status || '').toLowerCase());
    if (existing && !isExistingReopened && !isAdminOrConvener) {
      throw new Error('Submission Locked: Marks have already been submitted and cannot be edited or deleted by a judge. Only Admin or Convener can reopen for correction.');
    }

    const now = new Date().toISOString();
    const isGroup = isGroupOrGeneralProgramme({
      ...assignment,
      type: type || assignment.type,
      category: category || assignment.category
    });
    const maxMarks = Number(assignment.maxMarks || assignment.totalMaxMarks || 100);

    // Validate scores payload through centralized validation helper
    const entryValidation = validateMarkEntries(scores, { maxMarks, isGroup });
    if (!entryValidation.isValid) {
      throw new Error(entryValidation.errors[0] || 'Invalid evaluation scores payload.');
    }

    const validatedScores = [];
    const seenKeys = new Set();

    if (isGroup) {
      // Group / General Team evaluation (supports up to 2 entries per team)
      scores.forEach((sc, idx) => {
        if (!sc.teamId) throw new Error('Invalid score entry: teamId is required.');
        const entryIndex = Number(sc.entryIndex || 1);
        const dedupeKey = `${sc.teamId}::${entryIndex}`;
        if (seenKeys.has(dedupeKey)) {
          throw new Error(`Duplicate evaluation detected for team ${sc.teamName || sc.teamId} Entry #${entryIndex}.`);
        }
        seenKeys.add(dedupeKey);

        const team = (this.data.teams || []).find(t => t.id === sc.teamId);
        if (!team) {
          throw new Error(`Team ID "${sc.teamId}" does not exist in official team records.`);
        }

        const total = Number(sc.total ?? sc.score ?? sc.marks ?? 0);
        validatedScores.push({
          teamId: team.id,
          teamName: team.displayName || team.name,
          entryIndex,
          entryLabel: sc.entryLabel || `${team.displayName || team.name}${entryIndex > 1 ? ' (Entry #2)' : ' (Entry #1)'}`,
          name: sc.entryLabel || team.displayName || team.name,
          memberIds: Array.isArray(sc.memberIds) ? sc.memberIds : [],
          memberNames: Array.isArray(sc.memberNames) ? sc.memberNames : [],
          codeLetter: sc.codeLetter || '',
          criteriaMarks: sc.criteriaMarks || {},
          total,
          remarks: sc.remarks || 'Group / General Evaluation'
        });
      });
    } else {
      // Individual Student validation: must be existing registered students
      scores.forEach(sc => {
        if (!sc.studentId) throw new Error('Invalid score entry: studentId is required.');
        if (seenKeys.has(sc.studentId)) {
          throw new Error(`Duplicate evaluation detected for student ID ${sc.studentId}.`);
        }
        seenKeys.add(sc.studentId);

        const student = (this.data.registeredStudents || []).find(s => s.id === sc.studentId);
        if (!student) {
          throw new Error(`Student ID "${sc.studentId}" not found in registered students.`);
        }

        const team = (this.data.teams || []).find(t => t.id === student.teamId);
        const teamName = team ? (team.displayName || team.name) : (student.teamName || 'Unassigned');

        const total = Number(sc.total ?? sc.score ?? sc.marks ?? 0);
        validatedScores.push({
          studentId: student.id,
          chestNo: student.chestNo || '',
          codeLetter: sc.codeLetter || '',
          name: student.name,
          category: normalizeCategoryName(student.classCategory || student.category, { migrateLegacy: true }),
          teamId: student.teamId,
          teamName,
          criteriaMarks: sc.criteriaMarks || {},
          total,
          remarks: sc.remarks || 'Individual Evaluation'
        });
      });
    }

    validatedScores.sort((a, b) => b.total - a.total);

    // Preserve participant links while attaching scored totals
    if (!Array.isArray(assignment.participants) || assignment.participants.length === 0) {
      assignment.participants = validatedScores;
    }

    const previewCalc = calculateCompetitionResults({
      competition: assignment,
      scores: validatedScores,
      scoringConfig: this.getScoringConfig(),
      teams: this.data.teams || [],
      registeredStudents: this.data.registeredStudents || []
    });

    if (existing) {
      existing.revisionHistory = existing.revisionHistory || [];
      existing.correctionHistory = existing.correctionHistory || [];
      if (existing.scores && existing.scores.length > 0) {
        const snapshot = {
          id: `REV-${Date.now().toString().slice(-5)}`,
          scores: JSON.parse(JSON.stringify(existing.scores)),
          submittedAt: existing.submittedAt,
          previousStatus: existing.status,
          returnReason: existing.returnReason || existing.reopenReason || null,
          returnedByName: existing.returnedByName || existing.reopenedBy || null,
          resubmittedAt: now
        };
        existing.revisionHistory.push(snapshot);
      }
      existing.scores = validatedScores;
      existing.calculatedResults = previewCalc;
      existing.submittedAt = now;
      existing.status = 'Calculated';
      existing.isLocked = true;
      existing.statusNote = 'Submitted & Automatically Calculated (Locked against Judge edits)';
      existing.remarks = remarks;
      existing.type = isGroup ? 'Group' : 'Individual';
      existing.category = normalizeCategoryName(assignment.category, { migrateLegacy: true });
      existing.returnedAt = null;
      existing.returnReason = null;
      existing.returnedByRole = null;
      existing.returnedByName = null;
      existing.reopenReason = null;
      existing.reopenedAt = null;
      existing.reopenedBy = null;
    } else {
      existing = {
        id: `EVAL-${assignment.competitionId}-${judgeId}-${Date.now().toString().slice(-5)}`,
        assignmentId: assignment.id,
        competitionId: assignment.competitionId,
        competitionCode: assignment.competitionCode,
        competitionTitle: assignment.competitionTitle || assignment.title,
        type: isGroup ? 'Group' : 'Individual',
        category: normalizeCategoryName(assignment.category, { migrateLegacy: true }),
        classification: assignment.classification,
        sessionNumber: assignment.scoringSessionNumber || 1,
        sessionCancelled: false,
        judgeId,
        judgeName,
        submittedAt: now,
        status: 'Calculated',
        isLocked: true,
        statusNote: 'Submitted & Automatically Calculated (Locked against Judge edits)',
        scores: validatedScores,
        calculatedResults: previewCalc,
        remarks,
        revisionHistory: [],
        correctionHistory: []
      };
      if (!Array.isArray(this.data.submittedEvaluations)) {
        this.data.submittedEvaluations = [];
      }
      this.data.submittedEvaluations.push(existing);
    }

    assignment.needsCorrectionRecalc = false;
    assignment.convenerApproved = false;
    assignment.adminApproved = false;
    assignment.approvedByRole = null;
    assignment.approvedByName = null;
    assignment.approvedAt = null;

    const judge = (this.data.judges || []).find(j => j.id === judgeId);
    if (judge) {
      if (!Array.isArray(judge.submittedCompIds)) judge.submittedCompIds = [];
      if (!judge.submittedCompIds.includes(assignment.competitionId)) {
        judge.submittedCompIds.push(assignment.competitionId);
      }
      judge.evaluationStatus = 'Submitted';
    }

    // Routine automatic calculation & validation immediately upon submission
    const workflow = this.recalculateCompetitionWorkflow(assignment.competitionId, { skipFirebaseSync: true });
    this.recalculateApprovedTeamPoints();

    syncEvaluationToFirebase(existing).catch(() => {});
    syncCompetitionToFirebase(assignment).catch(() => {});

    this.addNotification({
      judgeId,
      recipientName: judgeName,
      type: 'Submission',
      title: 'Marks Submitted & Automatically Calculated',
      message: `Your evaluation sheet for ${assignment.competitionTitle} is locked and queued (${workflow.resultStatus}).`
    });

    this.addAuditLog(
      'MARKS_SUBMITTED',
      `${judgeName} (${judgeId}) submitted marks for ${assignment.competitionTitle} (${validatedScores.length} entries, Auto-Status: ${workflow.resultStatus})`,
      judgeName
    );

    this.saveData();
    this._notify();
    return {
      success: true,
      evaluation: existing,
      assignment,
      workflow,
      calculatedPreview: workflow.calculatedResults || previewCalc,
      tieWarnings: entryValidation.warnings
    };
  }

  // =========================================================================
  // AUTOMATIC CALCULATION & WORKFLOW STATUS ENGINE (ZERO MANUAL VERIFY NEEDED)
  // =========================================================================
  recalculateCompetitionWorkflow(competitionId, { aggregationMode, tieBreakerRule, silent = false, skipFirebaseSync = false } = {}) {
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) return null;

    const resolvedMode = aggregationMode || assignment.aggregationMode || 'average';
    assignment.aggregationMode = resolvedMode;

    if (assignment.scoringSessionCancelled === true || String(assignment.status || '').toLowerCase() === 'cancelled') {
      assignment.calculationStatus = 'Cancelled';
      assignment.resultStatus = 'Cancelled';
      assignment.isPublished = false;
      if (!skipFirebaseSync) syncCompetitionToFirebase(assignment).catch(() => {});
      return {
        competitionId: assignment.competitionId,
        calculationStatus: 'Cancelled',
        resultStatus: 'Cancelled',
        calculatedResults: null,
        validationSummary: { errors: [], warnings: ['Scoring session cancelled.'] }
      };
    }

    const sessionEvals = (this.data.submittedEvaluations || []).filter(e =>
      e &&
      (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) &&
      e.sessionCancelled !== true &&
      String(e.status || '').toLowerCase() !== 'cancelled'
    );

    const assignedJudgeIds = Array.isArray(assignment.assignedJudgeIds)
      ? Array.from(new Set(assignment.assignedJudgeIds.filter(Boolean)))
      : [];

    const reopenedEvals = sessionEvals.filter(e =>
      ['reopened', 'returned', 'correction requested', 'correction required'].includes(String(e.status || '').toLowerCase())
    );
    const activeEvals = sessionEvals.filter(e => !reopenedEvals.includes(e));

    const submittedJudgeIds = activeEvals.map(e => e.judgeId).filter(Boolean);
    const missingJudgeIds = assignedJudgeIds.filter(jId => !submittedJudgeIds.includes(jId));

    const agg = this.calculateAggregatedResults(assignment.competitionId, {
      aggregationMode: resolvedMode,
      tieBreakerRule: tieBreakerRule || 'criteria_weight'
    });

    const validationErrors = [];
    const validationWarnings = [];

    if (activeEvals.length === 0 && reopenedEvals.length === 0) {
      assignment.calculationStatus = 'Pending Judge Marks';
      assignment.resultStatus = assignment.wasReverted ? 'Correction Required' : 'Pending Judge Marks';
      if (!assignment.isPublished && !assignment.wasReverted) {
        assignment.status = assignedJudgeIds.length > 0 ? 'Assigned' : 'Pending Judge Marks';
      }
      assignment.calculatedResults = null;
      assignment.validationSummary = {
        expectedJudgesCount: assignedJudgeIds.length,
        submittedJudgesCount: 0,
        missingJudgeIds,
        reopenedCount: 0,
        errors: [],
        warnings: assignedJudgeIds.length === 0 ? ['No judges assigned yet.'] : ['Awaiting judge mark submissions.'],
        hasTie: false,
        tieDetails: []
      };
      if (!skipFirebaseSync) syncCompetitionToFirebase(assignment).catch(() => {});
      if (!silent) this._notify();
      return {
        competitionId: assignment.competitionId,
        calculationStatus: assignment.calculationStatus,
        resultStatus: assignment.resultStatus,
        calculatedResults: null,
        validationSummary: assignment.validationSummary
      };
    }

    // Check participant score consistency & missing judge coverage
    if (missingJudgeIds.length > 0) {
      validationWarnings.push(`Missing marks from ${missingJudgeIds.length} assigned judge(s): ${missingJudgeIds.join(', ')}.`);
    }

    const expectedEntryCount = agg?.rankedParticipants?.length || 0;
    activeEvals.forEach(ev => {
      const sheetCount = Array.isArray(ev.scores) ? ev.scores.length : 0;
      if (sheetCount === 0) {
        validationErrors.push(`Empty score sheet submitted by ${ev.judgeName || ev.judgeId}.`);
      } else if (expectedEntryCount > 0 && sheetCount < expectedEntryCount) {
        validationWarnings.push(`Partial participant coverage in ${ev.judgeName || ev.judgeId}'s sheet (${sheetCount}/${expectedEntryCount}).`);
      }
    });

    const tieMode = this.getScoringConfig()?.tieHandlingMode || 'FLAG_FOR_ADMIN';
    if (agg?.hasTie) {
      validationWarnings.push(`Tie detected across ${agg.tieDetails.length} podium rank(s) (Mode: ${tieMode}).`);
    }

    const calculatedPayload = agg
      ? {
          competitionId: assignment.competitionId,
          competitionCode: assignment.competitionCode,
          competitionTitle: assignment.competitionTitle || assignment.title,
          category: assignment.category,
          classification: assignment.classification,
          isGroup: isGroupOrGeneralProgramme(assignment),
          maxMarks: Number(assignment.maxMarks || assignment.totalMaxMarks || 100),
          aggregationMode: resolvedMode,
          positionPointRule: agg.positionPointRule,
          hasTie: agg.hasTie,
          tieDetails: agg.tieDetails,
          isGradePointsActive: agg.isGradePointsActive,
          hasConfiguredGradeThresholds: agg.hasConfiguredGradeThresholds,
          entries: agg.rankedParticipants,
          winners: {
            first: agg.rankedParticipants[0] || null,
            second: agg.rankedParticipants[1] || null,
            third: agg.rankedParticipants[2] || null
          },
          calculatedAt: new Date().toISOString()
        }
      : null;

    assignment.calculatedResults = calculatedPayload;
    assignment.calculationStatus = validationErrors.length > 0 ? 'Validation Required' : 'Calculated';

    if (reopenedEvals.length > 0 || assignment.needsCorrectionRecalc === true) {
      assignment.resultStatus = 'Correction Required';
      if (!assignment.isPublished) assignment.status = 'Correction Required';
    } else if (assignment.isPublished === true) {
      assignment.resultStatus = 'Published';
      assignment.status = 'APPROVED';
    } else if (validationErrors.length > 0 || missingJudgeIds.length > 0 || (agg?.hasTie && tieMode === 'FLAG_FOR_ADMIN')) {
      assignment.resultStatus = 'Validation Required';
      assignment.status = 'Validation Required';
    } else {
      assignment.resultStatus = 'Ready for Approval';
      assignment.status = 'Ready for Approval';
    }

    assignment.validationSummary = {
      expectedJudgesCount: assignedJudgeIds.length,
      submittedJudgesCount: activeEvals.length,
      missingJudgeIds,
      reopenedCount: reopenedEvals.length,
      errors: validationErrors,
      warnings: validationWarnings,
      hasTie: Boolean(agg?.hasTie),
      tieDetails: agg?.tieDetails || []
    };

    if (!skipFirebaseSync) {
      syncCompetitionToFirebase(assignment).catch(() => {});
    }
    if (!silent) {
      this.saveData();
      this._notify();
    }

    return {
      competitionId: assignment.competitionId,
      calculationStatus: assignment.calculationStatus,
      resultStatus: assignment.resultStatus,
      calculatedResults: assignment.calculatedResults,
      validationSummary: assignment.validationSummary,
      agg
    };
  }

  reopenJudgeEvaluation(competitionId, evalIdOrJudgeId, { reason = '', actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const trimmedReason = String(reason || '').trim();
    if (!trimmedReason) {
      throw new Error('A mandatory correction reason is required to reopen judge marks.');
    }

    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) throw new Error('Target competition not found.');

    const evalItem = (this.data.submittedEvaluations || []).find(e =>
      e &&
      (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) &&
      (e.id === evalIdOrJudgeId || e.judgeId === evalIdOrJudgeId) &&
      e.sessionCancelled !== true &&
      String(e.status || '').toLowerCase() !== 'cancelled'
    );
    if (!evalItem) throw new Error('Target submitted judge sheet not found.');

    const now = new Date().toISOString();
    const prevSnapshot = {
      id: `REOPEN-${Date.now().toString().slice(-5)}`,
      action: 'REOPENED_FOR_CORRECTION',
      judgeId: evalItem.judgeId,
      judgeName: evalItem.judgeName,
      previousScores: JSON.parse(JSON.stringify(evalItem.scores || [])),
      previousStatus: evalItem.status,
      reason: trimmedReason,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now
    };

    evalItem.revisionHistory = evalItem.revisionHistory || [];
    evalItem.revisionHistory.push(prevSnapshot);
    evalItem.correctionHistory = evalItem.correctionHistory || [];
    evalItem.correctionHistory.unshift(prevSnapshot);

    evalItem.status = 'Reopened';
    evalItem.isLocked = false;
    evalItem.reopenReason = trimmedReason;
    evalItem.returnReason = trimmedReason;
    evalItem.reopenedBy = actor.name;
    evalItem.reopenedByRole = actor.role;
    evalItem.returnedByName = actor.name;
    evalItem.returnedByRole = actor.role;
    evalItem.reopenedAt = now;
    evalItem.returnedAt = now;

    assignment.correctionHistory = assignment.correctionHistory || [];
    assignment.correctionHistory.unshift({
      ...prevSnapshot,
      evalId: evalItem.id,
      competitionId: assignment.competitionId,
      competitionTitle: assignment.competitionTitle || assignment.title
    });

    this.data.resultCorrectionHistory = this.data.resultCorrectionHistory || [];
    this.data.resultCorrectionHistory.unshift({
      ...prevSnapshot,
      evalId: evalItem.id,
      competitionId: assignment.competitionId,
      competitionTitle: assignment.competitionTitle || assignment.title
    });

    assignment.resultStatus = 'Correction Required';
    if (!assignment.isPublished) {
      assignment.status = 'Correction Required';
    }

    this.recalculateCompetitionWorkflow(assignment.competitionId, { silent: true, skipFirebaseSync: true });
    syncEvaluationToFirebase(evalItem).catch(() => {});
    syncCompetitionToFirebase(assignment).catch(() => {});

    this.addNotification({
      judgeId: evalItem.judgeId,
      recipientName: evalItem.judgeName,
      type: 'Correction',
      title: 'Mark Sheet Reopened for Correction',
      message: `${actor.name} (${actor.role}) reopened your evaluation for ${assignment.competitionTitle || assignment.title}. Reason: "${trimmedReason}"`
    });
    this.addAuditLog(
      'EVALUATION_REOPENED',
      `Reopened marksheet ${evalItem.id} (${evalItem.judgeName}) for ${assignment.competitionTitle || assignment.title}. Reason: ${trimmedReason}`,
      actor.name
    );

    this.saveData();
    this._notify();
    return { success: true, evaluation: evalItem, assignment };
  }

  adminCorrectJudgeEvaluation({ competitionId, evalId, judgeId, updatedScores = [], reason = '', actorSession, aggregationMode } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const trimmedReason = String(reason || '').trim();
    if (!trimmedReason) {
      throw new Error('A mandatory correction reason is required before saving corrected marks.');
    }

    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) throw new Error('Target competition not found.');
    if (assignment.scoringSessionCancelled === true || String(assignment.status || '').toLowerCase() === 'cancelled') {
      throw new Error('Cannot correct marks on a cancelled scoring session.');
    }

    const evalItem = (this.data.submittedEvaluations || []).find(e =>
      e &&
      (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) &&
      (evalId ? e.id === evalId : e.judgeId === judgeId) &&
      e.sessionCancelled !== true &&
      String(e.status || '').toLowerCase() !== 'cancelled'
    );
    if (!evalItem) throw new Error('Target judge evaluation sheet not found.');

    const isGroup = isGroupOrGeneralProgramme(assignment);
    const maxMarks = Number(assignment.maxMarks || assignment.totalMaxMarks || 100);
    const validation = validateMarkEntries(updatedScores, { maxMarks, isGroup });
    if (!validation.isValid) {
      throw new Error(validation.errors[0] || 'Corrected marks payload failed validation.');
    }

    const sanitizedScores = updatedScores.map(sc => {
      const total = Number(sc.total ?? sc.score ?? sc.marks ?? 0);
      return {
        ...sc,
        total,
        criteriaMarks: sc.criteriaMarks || {},
        remarks: sc.remarks || 'Admin/Convener Verified Correction'
      };
    }).sort((a, b) => b.total - a.total);

    const now = new Date().toISOString();
    const historyRecord = {
      id: `MCOR-${Date.now().toString().slice(-6)}`,
      action: 'MARKS_CORRECTED',
      competitionId: assignment.competitionId,
      competitionTitle: assignment.competitionTitle || assignment.title,
      evalId: evalItem.id,
      judgeId: evalItem.judgeId,
      judgeName: evalItem.judgeName,
      previousScores: JSON.parse(JSON.stringify(evalItem.scores || [])),
      correctedScores: JSON.parse(JSON.stringify(sanitizedScores)),
      reason: trimmedReason,
      actorName: actor.name,
      actorRole: actor.role,
      correctedBy: `${actor.name} (${actor.role})`,
      timestamp: now
    };

    evalItem.correctionHistory = evalItem.correctionHistory || [];
    evalItem.correctionHistory.unshift(historyRecord);
    evalItem.revisionHistory = evalItem.revisionHistory || [];
    evalItem.revisionHistory.push(historyRecord);

    evalItem.scores = sanitizedScores;
    evalItem.status = 'Calculated';
    evalItem.isLocked = true;
    evalItem.correctedAt = now;
    evalItem.correctedBy = actor.name;
    evalItem.correctedByRole = actor.role;
    evalItem.correctionReason = trimmedReason;
    evalItem.reopenReason = null;
    evalItem.returnReason = null;

    assignment.correctionHistory = assignment.correctionHistory || [];
    assignment.correctionHistory.unshift(historyRecord);
    assignment.needsCorrectionRecalc = false;
    assignment.wasCorrectedAfterRevert = Boolean(assignment.wasReverted);

    this.data.resultCorrectionHistory = this.data.resultCorrectionHistory || [];
    this.data.resultCorrectionHistory.unshift(historyRecord);

    // Recalculate competition averages, grades, ties, and ranks automatically (Ready for Approval)
    const wf = this.recalculateCompetitionWorkflow(assignment.competitionId, {
      aggregationMode: aggregationMode || assignment.aggregationMode,
      silent: true,
      skipFirebaseSync: true
    });

    // If not published right now, ensure status transitions to Ready for Approval when complete
    if (!assignment.isPublished) {
      const activeMissing = wf?.validationSummary?.missingJudgeIds?.length || 0;
      const errLen = wf?.validationSummary?.errors?.length || 0;
      assignment.resultStatus = (errLen === 0 && activeMissing === 0) ? 'Ready for Approval' : 'Validation Required';
      assignment.status = assignment.resultStatus;
    }

    this.recalculateApprovedTeamPoints();
    syncEvaluationToFirebase(evalItem).catch(() => {});
    syncCompetitionToFirebase(assignment).catch(() => {});

    this.addAuditLog(
      'JUDGE_MARKS_CORRECTED',
      `Corrected marks for ${assignment.competitionTitle || assignment.title} (${evalItem.judgeName}) by ${actor.name} (${actor.role}). Reason: ${trimmedReason}`,
      actor.name
    );

    this.saveData();
    this._notify();
    return { success: true, evaluation: evalItem, assignment, workflow: wf, historyRecord };
  }

  // =========================================================================
  // ALTERNATIVE APPROVAL WORKFLOW (CONVENER OR ADMIN)
  // Approval by EITHER Convener OR Admin is sufficient.
  // =========================================================================
  approveEvaluation(competitionId, { approvedByRole = 'CONVENER', approvedByName = '', notes = '' } = {}) {
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId
    );
    if (!assignment) throw new Error('Target competition not found.');

    const now = new Date().toISOString();
    const roleUpper = approvedByRole.toUpperCase(); // 'CONVENER' or 'ADMIN'
    const roleDisplay = roleUpper === 'ADMIN' ? 'Admin' : 'Convener';
    const finalApproverName = approvedByName || (roleUpper === 'ADMIN' ? 'Main Admin' : 'Usthad Hashir Ali (Convener)');

    // Update assignment
    assignment.status = 'APPROVED';
    assignment.approvedByRole = roleUpper;
    assignment.approvedByName = finalApproverName;
    assignment.approvedAt = now;
    assignment.approvalNotes = notes || '';
    if (roleUpper === 'CONVENER') {
      assignment.convenerApproved = true;
      assignment.convenerApproval = {
        approvedBy: finalApproverName,
        approvedAt: now,
        notes: notes || ''
      };
    } else {
      assignment.adminApproved = true;
      assignment.adminApproval = {
        approvedBy: finalApproverName,
        approvedAt: now,
        notes: notes || ''
      };
    }

    // Compute centralized result calculation at approval time
    const evalList = (this.data.submittedEvaluations || []).filter(e =>
      e.competitionId === assignment.competitionId || e.assignmentId === assignment.id
    );
    const mergedScores = [];
    if (evalList.length === 1) {
      (evalList[0].scores || []).forEach(s => mergedScores.push(s));
    } else if (evalList.length > 1) {
      const byKey = new Map();
      evalList.forEach(ev => {
        (ev.scores || []).forEach((s, i) => {
          const k = s.studentId || (s.teamId ? `${s.teamId}::${s.entryIndex || 1}` : `${i}`);
          if (!byKey.has(k)) byKey.set(k, { base: { ...s }, sum: 0, count: 0 });
          const rec = byKey.get(k);
          rec.sum += Number(s.total ?? s.score ?? 0);
          rec.count += 1;
        });
      });
      byKey.forEach(v => mergedScores.push({ ...v.base, total: Number((v.sum / v.count).toFixed(2)) }));
    }

    const calculatedResults = calculateCompetitionResults({
      competition: assignment,
      scores: mergedScores,
      scoringConfig: this.getScoringConfig(),
      teams: this.data.teams || [],
      registeredStudents: this.data.registeredStudents || []
    });

    assignment.calculatedResults = calculatedResults;

    // Update all submitted evaluations for this competition
    evalList.forEach(e => {
      e.status = 'APPROVED';
      e.approvedByRole = roleUpper;
      e.approvedByName = finalApproverName;
      e.approvedAt = now;
      e.approvalNotes = notes || '';
      e.calculatedResults = calculatedResults;
      syncEvaluationToFirebase(e).catch(() => {});
    });

    syncCompetitionToFirebase(assignment).catch(() => {});
    this.recalculateApprovedTeamPoints();

    this.addAuditLog(
      'RESULT_APPROVED',
      `Approved evaluation for ${assignment.competitionTitle || assignment.title} by ${roleDisplay} (${finalApproverName})`,
      finalApproverName
    );

    this.addNotification({
      title: `Result Approved by ${roleDisplay}`,
      message: `${assignment.competitionTitle || assignment.title} results approved by ${finalApproverName}. Points credited to leaderboard.`,
      type: 'success',
      targetRole: 'all'
    });

    this.saveData();
    this._notify();
    return { success: true, assignment };
  }

  // =========================================================================
  // CORRECTIONS & AUDIT HISTORY WORKFLOW
  // Return evaluation with mandatory reason and preserve history.
  // =========================================================================
  returnEvaluationForCorrection(competitionId, { returnedByRole = 'CONVENER', returnedByName = '', reason = '' } = {}) {
    if (!reason || !reason.trim()) {
      throw new Error('A formal correction reason is strictly required.');
    }

    const assignment = (this.data.programmeAssignments || []).find(a =>
      a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId
    );
    if (!assignment) throw new Error('Target competition not found.');

    const now = new Date().toISOString();
    const roleUpper = returnedByRole.toUpperCase();
    const roleDisplay = roleUpper === 'ADMIN' ? 'Admin' : 'Convener';
    const finalReturnerName = returnedByName || (roleUpper === 'ADMIN' ? 'Main Admin' : 'Usthad Hashir Ali (Convener)');

    // Preserve previous evaluation state in revision history
    (this.data.submittedEvaluations || []).forEach(e => {
      if (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) {
        e.revisionHistory = e.revisionHistory || [];
        e.revisionHistory.push({
          scores: JSON.parse(JSON.stringify(e.scores || [])),
          returnedByRole: roleUpper,
          returnedByName: finalReturnerName,
          reason: reason.trim(),
          returnedAt: now,
          previousStatus: e.status
        });
        e.status = 'RETURNED';
        e.returnedByRole = roleUpper;
        e.returnedByName = finalReturnerName;
        e.returnReason = reason.trim();
        e.returnedAt = now;
        e.approvedByRole = null;
        e.approvedByName = null;
        e.approvedAt = null;
      }
    });

    assignment.status = 'RETURNED';
    assignment.returnReason = reason.trim();
    assignment.returnedByRole = roleUpper;
    assignment.returnedByName = finalReturnerName;
    assignment.returnedAt = now;
    assignment.convenerApproved = false;
    assignment.adminApproved = false;
    assignment.approvedByRole = null;
    assignment.approvedByName = null;
    assignment.approvedAt = null;

    syncCompetitionToFirebase(assignment).catch(() => {});
    (this.data.submittedEvaluations || []).forEach(e => {
      if (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) {
        syncEvaluationToFirebase(e).catch(() => {});
      }
    });

    this.recalculateApprovedTeamPoints();

    this.addAuditLog(
      'RESULT_RETURNED_FOR_CORRECTION',
      `Returned evaluation for ${assignment.competitionTitle || assignment.title} by ${roleDisplay} (${finalReturnerName}). Reason: ${reason.trim()}`,
      finalReturnerName
    );

    this.addNotification({
      title: `Evaluation Returned by ${roleDisplay}`,
      message: `Evaluation for ${assignment.competitionTitle || assignment.title} returned for correction: "${reason.trim()}"`,
      type: 'warning',
      targetRole: 'judge'
    });

    this.saveData();
    this._notify();
    return { success: true, assignment };
  }

  // =========================================================================
  // CENTRALIZED AUTOMATIC SCORING ENGINE (SINGLE SOURCE OF TRUTH)
  // Updated Charter 2K26:
  //   Individual: 1st=5, 2nd=3, 3rd=1 (+ active grade points if Admin confirmed)
  //   Group / General: 1st=15, 2nd=10, 3rd=5 directly to team
  // ONLY APPROVED / PUBLISHED results contribute to team & student standings!
  // =========================================================================
  _recomputeStandingsIntoData(targetData) {
    const standings = calculateStandingsFromApprovedResults({
      teams: targetData.teams || [],
      registeredStudents: targetData.registeredStudents || [],
      submittedEvaluations: targetData.submittedEvaluations || [],
      resultPosters: targetData.resultPosters || [],
      programmeAssignments: targetData.programmeAssignments || [],
      scoringConfig: targetData.scoringConfig || OFFICIAL_SCORING_CONFIG
    });

    const teamMap = new Map(standings.teamStandings.map(t => [t.id, t]));
    (targetData.teams || []).forEach(team => {
      const calc = teamMap.get(team.id);
      if (calc) {
        team.points = calc.points;
        team.individualPoints = calc.individualPoints;
        team.generalPoints = calc.groupGeneralPoints;
        team.positionPoints = calc.positionPoints;
        team.gradePoints = calc.gradePoints;
        team.firstPlaces = calc.goldCount;
        team.secondPlaces = calc.silverCount;
        team.thirdPlaces = calc.bronzeCount;
        team.rank = calc.rank;
        team.categoryBreakdown = calc.categoryPoints;
      } else {
        team.points = 0;
        team.individualPoints = 0;
        team.generalPoints = 0;
        team.firstPlaces = 0;
        team.secondPlaces = 0;
        team.thirdPlaces = 0;
      }
    });

    const stuMap = new Map(standings.studentLeaderboard.map(s => [s.id, s]));
    (targetData.registeredStudents || []).forEach(stu => {
      const calc = stuMap.get(stu.id);
      stu.totalPoints = calc ? calc.points : 0;
      stu.individualPoints = calc ? calc.individualPoints : 0;
      stu.firstPlaces = calc ? calc.firstCount : 0;
      stu.secondPlaces = calc ? calc.secondCount : 0;
      stu.thirdPlaces = calc ? calc.thirdCount : 0;
    });

    return standings;
  }

  getCentralizedStandings() {
    return calculateStandingsFromApprovedResults({
      teams: this.data.teams || [],
      registeredStudents: this.data.registeredStudents || [],
      submittedEvaluations: this.data.submittedEvaluations || [],
      resultPosters: this.data.resultPosters || [],
      programmeAssignments: this.data.programmeAssignments || [],
      scoringConfig: this.getScoringConfig()
    });
  }

  recalculateApprovedTeamPoints() {
    const standings = this._recomputeStandingsIntoData(this.data);
    (this.data.teams || []).forEach(t => {
      syncTeamToFirebase(t).catch(() => {});
    });
    this.saveData();
    this._notify();
    return standings;
  }

  getTeamLeaderboard() {
    const standings = this.getCentralizedStandings();
    return standings.teamStandings.map((ts, idx) => {
      const teamObj = (this.data.teams || []).find(t => t.id === ts.id) || {};
      return {
        ...teamObj,
        ...ts,
        rank: idx + 1,
        totalPoints: ts.points || 0,
        individualPoints: ts.individualPoints || 0,
        generalPoints: ts.groupGeneralPoints || 0
      };
    });
  }

  requestCorrection(evalId, reason) {
    const evalItem = this.data.submittedEvaluations.find(e => e.id === evalId);
    if (!evalItem) throw new Error('Evaluation not found');

    evalItem.status = 'Correction Requested';
    evalItem.statusNote = reason;

    // Send notification to judge
    this.addNotification({
      judgeId: evalItem.judgeId,
      recipientName: evalItem.judgeName,
      type: 'Correction',
      title: 'Admin Correction Requested',
      message: `Correction requested for ${evalItem.competitionId}: "${reason}". Please review and resubmit your marks.`
    });

    this.addAuditLog('CORRECTION_REQUESTED', `Requested correction on ${evalId} (${evalItem.judgeName}): ${reason}`);
    this.saveData();
    return { success: true, evaluation: evalItem };
  }

  // [Delegated to authoritative calculateAggregatedResults below]

  // =========================================================================
  // RESULT PUBLICATION, REVERT, REPUBLISH & SESSION CANCELLATION
  // =========================================================================
  _publishCompetitionResultInternal(competitionId, { actorSession, aggregationMode, tieBreakerRule, notes = '', isRepublish = false } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) throw new Error('Assignment / competition not found.');
    if (assignment.scoringSessionCancelled === true || String(assignment.status || '').toLowerCase() === 'cancelled') {
      throw new Error('Cannot publish a cancelled scoring session. Start a replacement scoring session first.');
    }

    const wf = this.recalculateCompetitionWorkflow(assignment.competitionId, {
      aggregationMode: aggregationMode || assignment.aggregationMode,
      tieBreakerRule: tieBreakerRule || 'criteria_weight',
      silent: true,
      skipFirebaseSync: true
    });
    const agg = wf?.agg;
    if (!agg || !Array.isArray(agg.rankedParticipants) || agg.rankedParticipants.length === 0) {
      throw new Error('No evaluation sheets available to calculate or publish results.');
    }
    if ((wf.validationSummary?.reopenedCount || 0) > 0) {
      throw new Error('One or more judge evaluation sheets are currently reopened for correction. Complete or save the correction before publishing.');
    }
    if ((wf.validationSummary?.errors?.length || 0) > 0) {
      throw new Error(wf.validationSummary.errors[0]);
    }

    const nowIso = new Date().toISOString();
    const nowDisplay = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }) + ', ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const maxMarks = Number(assignment.maxMarks || assignment.totalMaxMarks || 100);
    const p1 = agg.rankedParticipants[0];
    const p2 = agg.rankedParticipants[1];
    const p3 = agg.rankedParticipants[2];

    const formatPrize = (p) => p ? {
      studentId: p.studentId || null,
      name: p.entryLabel || p.name,
      chestNo: p.chestNo || '',
      teamId: p.teamId || null,
      teamName: p.teamName || 'Unassigned',
      grade: p.grade && p.grade !== 'Pending Admin' ? p.grade : null,
      memberIds: p.memberIds || [],
      memberNames: p.memberNames || [],
      numericScore: p.averageScore,
      score: `${p.averageScore} / ${maxMarks}`,
      points: p.pointsAwarded,
      positionPoints: p.positionPoints,
      gradePoints: p.gradePoints || 0
    } : null;

    let poster = (this.data.resultPosters || []).find(p =>
      p && (p.competitionId === assignment.competitionId || p.competitionCode === assignment.competitionCode)
    );

    const prevVersion = Number(poster?.version || assignment.publishVersion || 0);
    const nextVersion = prevVersion + 1;
    const prevVersionHistory = Array.isArray(poster?.versionHistory) ? [...poster.versionHistory] : [];
    if (poster && (poster.isPublished || poster.firstPrize)) {
      prevVersionHistory.unshift({
        version: prevVersion || 1,
        status: poster.status,
        publishedAt: poster.publishedAt,
        publishedBy: poster.publishedBy || assignment.approvedByName || 'Secretariat',
        revertedAt: poster.revertedAt || null,
        revertReason: poster.revertReason || null,
        firstPrize: poster.firstPrize ? JSON.parse(JSON.stringify(poster.firstPrize)) : null,
        secondPrize: poster.secondPrize ? JSON.parse(JSON.stringify(poster.secondPrize)) : null,
        thirdPrize: poster.thirdPrize ? JSON.parse(JSON.stringify(poster.thirdPrize)) : null,
        snapshotAt: nowIso
      });
    }

    const posterData = {
      id: poster ? poster.id : `POS-${((this.data.resultPosters || []).length + 1).toString().padStart(2, '0')}`,
      competitionId: assignment.competitionId,
      competitionCode: assignment.competitionCode || assignment.code,
      competitionTitle: assignment.competitionTitle || assignment.title,
      category: assignment.category,
      classification: assignment.classification,
      type: assignment.type,
      venue: assignment.venue,
      date: assignment.date,
      maxMarks,
      assignedJudgeIds: Array.isArray(assignment.assignedJudgeIds) ? assignment.assignedJudgeIds : [],
      publishedAt: nowDisplay,
      publishedAtIso: nowIso,
      publishedBy: actor.name,
      publishedByRole: actor.role,
      templateStyle: 'editorial_crimson',
      status: 'Published',
      isPublished: true,
      version: nextVersion,
      aggregationMode: wf.calculatedResults?.aggregationMode || 'average',
      calculatedResults: wf.calculatedResults,
      versionHistory: prevVersionHistory,
      revertedAt: null,
      revertReason: null,
      firstPrize: formatPrize(p1),
      secondPrize: formatPrize(p2),
      thirdPrize: formatPrize(p3)
    };

    posterData.podium = {
      first: posterData.firstPrize,
      second: posterData.secondPrize,
      third: posterData.thirdPrize
    };

    if (poster) {
      Object.assign(poster, posterData);
    } else {
      this.data.resultPosters = this.data.resultPosters || [];
      this.data.resultPosters.unshift(posterData);
    }

    assignment.status = 'APPROVED';
    assignment.resultStatus = 'Published';
    assignment.calculationStatus = 'Calculated';
    assignment.isPublished = true;
    assignment.wasReverted = false;
    assignment.needsCorrectionRecalc = false;
    assignment.publishedAt = nowDisplay;
    assignment.approvedAt = nowIso;
    assignment.approvedByRole = actor.role;
    assignment.approvedByName = actor.name;
    assignment.approvalNotes = notes || '';
    assignment.publishVersion = nextVersion;
    if (actor.role === 'CONVENER') assignment.convenerApproved = true;
    else assignment.adminApproved = true;

    assignment.publicationHistory = assignment.publicationHistory || [];
    assignment.publicationHistory.unshift({
      id: `PUB-V${nextVersion}-${Date.now().toString().slice(-4)}`,
      version: nextVersion,
      action: isRepublish || prevVersion > 0 ? 'REPUBLISHED' : 'PUBLISHED',
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: nowIso,
      notes: notes || '',
      posterSnapshot: {
        firstPrize: posterData.firstPrize,
        secondPrize: posterData.secondPrize,
        thirdPrize: posterData.thirdPrize
      }
    });

    // Sync active evaluations for this competition to Published/APPROVED
    const updatedEvals = [];
    (this.data.submittedEvaluations || []).forEach(e => {
      if (
        e &&
        (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) &&
        e.sessionCancelled !== true &&
        String(e.status || '').toLowerCase() !== 'cancelled'
      ) {
        e.status = 'APPROVED';
        e.isPublished = true;
        e.isLocked = true;
        e.approvedByRole = actor.role;
        e.approvedByName = actor.name;
        e.approvedAt = nowIso;
        e.calculatedResults = wf.calculatedResults;
        updatedEvals.push(e);
      }
    });

    this.recalculateApprovedTeamPoints();
    syncPublishedResultToFirebase(posterData).catch(() => {});
    syncCompetitionToFirebase(assignment).catch(() => {});
    updatedEvals.forEach(e => syncEvaluationToFirebase(e).catch(() => {}));

    (assignment.assignedJudgeIds || []).forEach(jId => {
      const judge = (this.data.judges || []).find(j => j && j.id === jId);
      if (judge) {
        this.addNotification({
          judgeId: jId,
          recipientName: judge.name,
          type: 'Publication',
          title: isRepublish ? 'Corrected Result Republished' : 'Official Result Published',
          message: `Official v${nextVersion} results for ${assignment.competitionTitle || assignment.title} are now live.`
        });
      }
    });

    this.addAuditLog(
      isRepublish || prevVersion > 0 ? 'RESULT_REPUBLISHED' : 'RESULT_PUBLISHED',
      `${isRepublish || prevVersion > 0 ? 'Republished (v' + nextVersion + ')' : 'Published'} official results for ${assignment.competitionTitle || assignment.title} by ${actor.name} (${actor.role})`,
      actor.name
    );
    this.saveData();
    this._notify();
    return { success: true, poster: posterData, assignment, calculatedResults: wf.calculatedResults, version: nextVersion };
  }

  verifyAndPublishResult(competitionId, options = {}) {
    return this._publishCompetitionResultInternal(competitionId, { ...options, isRepublish: false });
  }

  republishCompetitionResult(competitionId, options = {}) {
    return this._publishCompetitionResultInternal(competitionId, { ...options, isRepublish: true });
  }

  revertPublishedResult(competitionId, { reason = '', actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const trimmedReason = String(reason || '').trim();
    if (!trimmedReason) {
      throw new Error('A mandatory correction reason is required to revert a published result.');
    }

    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) throw new Error('Target competition not found.');

    const poster = (this.data.resultPosters || []).find(p =>
      p && (p.competitionId === assignment.competitionId || p.competitionCode === assignment.competitionCode)
    );
    if (!assignment.isPublished && !poster?.isPublished) {
      throw new Error('This competition does not currently have an active published result to revert.');
    }

    const nowIso = new Date().toISOString();
    const revertEntry = {
      id: `REV-${Date.now().toString().slice(-6)}`,
      action: 'PUBLISHED_RESULT_REVERTED',
      competitionId: assignment.competitionId,
      competitionTitle: assignment.competitionTitle || assignment.title,
      previousVersion: Number(poster?.version || assignment.publishVersion || 1),
      reason: trimmedReason,
      actorName: actor.name,
      actorRole: actor.role,
      revertedBy: `${actor.name} (${actor.role})`,
      timestamp: nowIso,
      previousPoster: poster ? JSON.parse(JSON.stringify(poster)) : null,
      previousCalculatedResults: assignment.calculatedResults ? JSON.parse(JSON.stringify(assignment.calculatedResults)) : null
    };

    assignment.publicationHistory = assignment.publicationHistory || [];
    assignment.publicationHistory.unshift(revertEntry);
    assignment.correctionHistory = assignment.correctionHistory || [];
    assignment.correctionHistory.unshift(revertEntry);

    this.data.resultCorrectionHistory = this.data.resultCorrectionHistory || [];
    this.data.resultCorrectionHistory.unshift(revertEntry);

    if (poster) {
      poster.versionHistory = poster.versionHistory || [];
      poster.versionHistory.unshift({
        version: Number(poster.version || 1),
        status: poster.status,
        publishedAt: poster.publishedAt,
        publishedBy: poster.publishedBy || 'Secretariat',
        revertedAt: nowIso,
        revertedBy: actor.name,
        revertReason: trimmedReason,
        firstPrize: poster.firstPrize ? JSON.parse(JSON.stringify(poster.firstPrize)) : null,
        secondPrize: poster.secondPrize ? JSON.parse(JSON.stringify(poster.secondPrize)) : null,
        thirdPrize: poster.thirdPrize ? JSON.parse(JSON.stringify(poster.thirdPrize)) : null
      });
      poster.isPublished = false;
      poster.status = 'Correction Required';
      poster.revertedAt = nowIso;
      poster.revertedBy = actor.name;
      poster.revertedByRole = actor.role;
      poster.revertReason = trimmedReason;
      syncPublishedResultToFirebase(poster).catch(() => {});
    }

    assignment.isPublished = false;
    assignment.wasReverted = true;
    assignment.needsCorrectionRecalc = true;
    assignment.status = 'Correction Required';
    assignment.resultStatus = 'Correction Required';
    assignment.revertReason = trimmedReason;
    assignment.revertedAt = nowIso;
    assignment.revertedBy = actor.name;
    assignment.convenerApproved = false;
    assignment.adminApproved = false;
    assignment.approvedByRole = null;
    assignment.approvedByName = null;
    assignment.approvedAt = null;

    (this.data.submittedEvaluations || []).forEach(e => {
      if (e && (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) && e.sessionCancelled !== true) {
        e.isPublished = false;
        e.isLocked = true;
        e.status = 'Calculated';
        e.approvedByRole = null;
        e.approvedByName = null;
        e.approvedAt = null;
        syncEvaluationToFirebase(e).catch(() => {});
      }
    });

    this.recalculateApprovedTeamPoints();
    syncCompetitionToFirebase(assignment).catch(() => {});

    this.addAuditLog(
      'RESULT_REVERTED',
      `Reverted published result for ${assignment.competitionTitle || assignment.title} by ${actor.name} (${actor.role}). Reason: ${trimmedReason}`,
      actor.name
    );

    this.saveData();
    this._notify();
    return { success: true, assignment, poster, revertEntry };
  }

  async inspectDemoResultCleanup({ targetCodes = ['SUB-STG-01', 'SUB-STG-02'], actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    if (actor.role !== 'ADMIN') {
      throw new Error('Unauthorized: Only Main Admin may inspect or restore demo result testing data.');
    }

    // Refresh live Firebase state safely where reachable so cloud test records are included
    try {
      const [evRes, pubRes, compRes] = await Promise.all([
        fetchEvaluationsFromFirebase().catch(() => ({ success: false })),
        fetchPublishedResultsFromFirebase().catch(() => ({ success: false })),
        fetchCompetitionsFromFirebase().catch(() => ({ success: false }))
      ]);

      if (evRes?.success && Array.isArray(evRes.evaluations)) {
        const evMap = new Map((this.data.submittedEvaluations || []).map(e => [e.id, e]));
        evRes.evaluations.forEach(ev => {
          if (ev && ev.id) evMap.set(ev.id, ev);
        });
        this.data.submittedEvaluations = Array.from(evMap.values());
      }
      if (pubRes?.success && Array.isArray(pubRes.results)) {
        const pubMap = new Map((this.data.resultPosters || []).map(p => [p.competitionId || p.id, p]));
        pubRes.results.forEach(pr => {
          const key = pr?.competitionId || pr?.id;
          if (key) pubMap.set(key, pr);
        });
        this.data.resultPosters = Array.from(pubMap.values());
      }
      if (compRes?.success && Array.isArray(compRes.competitions) && compRes.competitions.length > 0) {
        const compMap = new Map((this.data.programmeAssignments || []).map(a => [a.id, a]));
        compRes.competitions.forEach(c => {
          if (c && c.id && compMap.has(c.id)) {
            compMap.set(c.id, { ...compMap.get(c.id), ...c });
          }
        });
        this.data.programmeAssignments = Array.from(compMap.values());
      }
    } catch {
      // Non-fatal offline fallback
    }

    const codeSet = new Set((targetCodes || []).map(c => String(c || '').trim().toUpperCase()).filter(Boolean));
    const items = [];
    const affectedSnapshot = {
      generatedAt: new Date().toISOString(),
      evaluations: [],
      posters: [],
      competitions: [],
      teams: JSON.parse(JSON.stringify(this.data.teams || []))
    };

    (this.data.programmeAssignments || []).forEach(a => {
      if (!a) return;
      const cid = String(a.competitionId || a.id);
      const code = String(a.competitionCode || a.code || '').toUpperCase();
      const title = a.competitionTitle || a.title || a.name || code;

      const linkedEvals = (this.data.submittedEvaluations || []).filter(
        e => e && (e.competitionId === cid || e.assignmentId === a.id || String(e.competitionCode || '').toUpperCase() === code)
      );
      const linkedPosters = (this.data.resultPosters || []).filter(
        p => p && (p.competitionId === cid || p.id === cid || String(p.competitionCode || '').toUpperCase() === code)
      );

      const workflowState = this.getCompetitionWorkflowStatus(a);
      const hasWorkflowState =
        linkedEvals.length > 0 ||
        linkedPosters.length > 0 ||
        Boolean(a.isPublished) ||
        Boolean(a.wasReverted) ||
        Boolean(a.needsCorrectionRecalc) ||
        Boolean(a.calculatedResults) ||
        Boolean(a.scoringSessionCancelled) ||
        !['Pending Judge Marks', 'Assigned', 'Upcoming', 'Available'].includes(String(a.resultStatus || a.status || 'Pending Judge Marks'));

      if (!hasWorkflowState) return;

      const candidateNames = new Set();
      linkedEvals.forEach(ev => {
        (ev.scores || ev.entries || ev.marks || []).forEach(sc => {
          if (sc?.studentName || sc?.name) candidateNames.add(sc.studentName || sc.name);
        });
      });
      linkedPosters.forEach(pos => {
        [pos.firstPrize, pos.secondPrize, pos.thirdPrize].forEach(prz => {
          if (prz?.studentName || prz?.name) candidateNames.add(prz.studentName || prz.name);
        });
      });

      const evidence = [];
      if (codeSet.has(code)) evidence.push(`Matches reported test session code (${code})`);
      if (a.wasReverted || String(a.resultStatus || '').toLowerCase().includes('correction') || linkedEvals.some(e => /return|correction|reopen/i.test(String(e.status || '')))) {
        evidence.push('Contains returned / reverted / correction test state');
      }
      if (/test|demo|sample|dummy/i.test(JSON.stringify([a.revertReason, ...linkedEvals.map(e => `${e.remarks || ''} ${e.statusNote || ''}`)]))) {
        evidence.push('Contains explicit test/demo verification notes');
      }
      if (linkedEvals.length > 0) evidence.push(`${linkedEvals.length} evaluation sheet(s)`);
      if (linkedPosters.length > 0) evidence.push(`${linkedPosters.length} result/poster doc(s)`);

      affectedSnapshot.evaluations.push(...JSON.parse(JSON.stringify(linkedEvals)));
      affectedSnapshot.posters.push(...JSON.parse(JSON.stringify(linkedPosters)));
      affectedSnapshot.competitions.push(JSON.parse(JSON.stringify(a)));

      items.push({
        competitionId: cid,
        assignmentId: a.id,
        code,
        title,
        category: a.category || '',
        classification: a.classification || '',
        workflowStatus: workflowState,
        rawStatus: a.resultStatus || a.status || '',
        isPublished: Boolean(a.isPublished),
        wasReverted: Boolean(a.wasReverted),
        evaluationIds: linkedEvals.map(e => e.id),
        posterIds: linkedPosters.map(p => p.competitionId || p.id),
        candidateNames: Array.from(candidateNames),
        participantCount: Array.isArray(a.participants) ? a.participants.length : 0,
        assignedJudgesCount: Array.isArray(a.assignedJudgeIds) ? a.assignedJudgeIds.length : 0,
        isRecommendedDefault: codeSet.has(code),
        evidence
      });
    });

    items.sort((x, y) => Number(y.isRecommendedDefault) - Number(x.isRecommendedDefault));

    return {
      success: true,
      totalActiveCompetitions: (this.data.programmeAssignments || []).length,
      items,
      backupSnapshot: affectedSnapshot
    };
  }

  async restoreCompetitionsFromDemoResults({ competitionIds = [], clearMatchingAuditLogs = false, actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    if (actor.role !== 'ADMIN') {
      throw new Error('Unauthorized: Only Main Admin may clean demo results and restore competition status.');
    }

    const targetIds = new Set((competitionIds || []).map(String).filter(Boolean));
    if (targetIds.size === 0) {
      throw new Error('Select at least one competition whose test results should be cleared.');
    }

    const restoredCompetitions = [];
    const evalsToDelete = [];
    const postersToDelete = [];

    const matchedAssignments = (this.data.programmeAssignments || []).filter(
      a => a && (targetIds.has(String(a.competitionId)) || targetIds.has(String(a.id)) || targetIds.has(String(a.competitionCode || a.code || '')))
    );

    if (matchedAssignments.length === 0) {
      throw new Error('No matching competition records found to restore.');
    }

    const matchedKeys = new Set();
    matchedAssignments.forEach(a => {
      if (a.id) matchedKeys.add(String(a.id));
      if (a.competitionId) matchedKeys.add(String(a.competitionId));
      if (a.competitionCode) matchedKeys.add(String(a.competitionCode));
      if (a.code) matchedKeys.add(String(a.code));
    });

    // 1. Identify ONLY evaluations belonging to the selected test competitions (never touch unrelated competitions)
    this.data.submittedEvaluations = (this.data.submittedEvaluations || []).filter(ev => {
      if (!ev) return false;
      const belongs =
        matchedKeys.has(String(ev.competitionId || '')) ||
        matchedKeys.has(String(ev.assignmentId || '')) ||
        matchedKeys.has(String(ev.competitionCode || ''));
      if (belongs) {
        evalsToDelete.push(ev.id);
        return false;
      }
      return true;
    });

    // 2. Identify ONLY result posters / published results belonging to the selected test competitions
    this.data.resultPosters = (this.data.resultPosters || []).filter(pos => {
      if (!pos) return false;
      const belongs =
        matchedKeys.has(String(pos.competitionId || '')) ||
        matchedKeys.has(String(pos.id || '')) ||
        matchedKeys.has(String(pos.competitionCode || ''));
      if (belongs) {
        postersToDelete.push(pos.competitionId || pos.id);
        return false;
      }
      return true;
    });

    // 3. Remove linked correction history & published version history for those competitions only
    this.data.resultCorrectionHistory = (this.data.resultCorrectionHistory || []).filter(
      h => h && !matchedKeys.has(String(h.competitionId || ''))
    );
    this.data.publishedResultsHistory = (this.data.publishedResultsHistory || []).filter(
      h => h && !matchedKeys.has(String(h.competitionId || ''))
    );

    if (clearMatchingAuditLogs) {
      this.data.auditLogs = (this.data.auditLogs || []).filter(log => {
        if (!log) return false;
        const action = String(log.action || '');
        const details = String(log.details || log.message || '');
        const isResultAction = /EVALUATION|MARK|RESULT|PUBLISH|REVERT|VERIFY|APPROV|CORRECTION|SESSION/i.test(action);
        const mentionsTarget = Array.from(matchedKeys).some(k => k && details.includes(k));
        return !(isResultAction && mentionsTarget);
      });
    }

    // 4. Restore competition workflow/result fields ONLY while preserving programme master, judges & participants
    matchedAssignments.forEach(a => {
      const hasJudges = Array.isArray(a.assignedJudgeIds) && a.assignedJudgeIds.length > 0;
      a.isPublished = false;
      a.publishedAt = null;
      a.publishedBy = null;
      a.publishVersion = 0;
      a.wasReverted = false;
      a.needsCorrectionRecalc = false;
      a.revertReason = '';
      a.revertedAt = null;
      a.revertedBy = null;
      a.convenerApproved = false;
      a.adminApproved = false;
      a.approvedByRole = null;
      a.approvedByName = null;
      a.approvedAt = null;
      a.scoringSessionCancelled = false;
      a.cancelledAt = null;
      a.cancelledBy = null;
      a.cancelReason = '';
      a.calculatedResults = null;
      a.publicationHistory = [];
      a.correctionHistory = [];
      a.calculationStatus = 'Pending Judge Marks';
      a.resultStatus = 'Pending Judge Marks';
      a.verificationStatus = 'Not Submitted';
      a.status = hasJudges ? 'Assigned' : 'Pending Judge Marks';

      this.recalculateCompetitionWorkflow(a.competitionId || a.id, { silent: true, skipFirebaseSync: true });
      restoredCompetitions.push({
        id: a.id,
        competitionId: a.competitionId,
        code: a.competitionCode || a.code,
        title: a.competitionTitle || a.title,
        resultStatus: a.resultStatus,
        calculationStatus: a.calculationStatus,
        participantCount: Array.isArray(a.participants) ? a.participants.length : 0,
        assignedJudgesCount: Array.isArray(a.assignedJudgeIds) ? a.assignedJudgeIds.length : 0
      });
    });

    // 5. Reconcile judge submittedCompIds cleanly while keeping assignedCompIds untouched
    (this.data.judges || []).forEach(j => {
      if (!j) return;
      if (Array.isArray(j.submittedCompIds)) {
        j.submittedCompIds = j.submittedCompIds.filter(cid => !matchedKeys.has(String(cid)));
      }
      j.evaluationStatus = (j.submittedCompIds && j.submittedCompIds.length > 0) ? 'In Progress' : 'Not Started';
    });

    // 6. Execute Firebase deletes & competition master state updates in parallel
    await Promise.all([
      ...evalsToDelete.map(eid => deleteEvaluationFromFirebase(eid).catch(() => {})),
      ...postersToDelete.map(pid => deletePublishedResultFromFirebase(pid).catch(() => {})),
      ...matchedAssignments.map(a => syncCompetitionToFirebase(a).catch(() => {}))
    ]);

    // 7. Recalculate team points & rankings ONLY from remaining genuine published results
    this.recalculateApprovedTeamPoints();
    this.recalculateTeamRankings();

    this.addAuditLog(
      'DEMO_RESULTS_RESTORED',
      `Cleared ${evalsToDelete.length} demo evaluation(s) & ${postersToDelete.length} poster(s); restored ${restoredCompetitions.map(c => c.code || c.competitionId).join(', ')} to Pending Judge Marks`,
      actor.name
    );

    this.saveData();
    this._notify();

    return {
      success: true,
      removedEvaluationsCount: evalsToDelete.length,
      removedPostersCount: postersToDelete.length,
      restoredCompetitions
    };
  }

  cancelCompetitionScoringSession(competitionId, { reason = '', actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const trimmedReason = String(reason || '').trim();
    if (!trimmedReason) {
      throw new Error('A mandatory cancellation reason is required to cancel a scoring session.');
    }

    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) throw new Error('Target competition not found.');

    const nowIso = new Date().toISOString();
    const sessionNum = Number(assignment.scoringSessionNumber || 1);
    const sessionEvals = (this.data.submittedEvaluations || []).filter(e =>
      e && (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) && e.sessionCancelled !== true
    );
    const poster = (this.data.resultPosters || []).find(p =>
      p && (p.competitionId === assignment.competitionId || p.competitionCode === assignment.competitionCode)
    );

    const cancelRecord = {
      id: `CANC-${Date.now().toString().slice(-6)}`,
      action: 'SCORING_SESSION_CANCELLED',
      sessionNumber: sessionNum,
      competitionId: assignment.competitionId,
      competitionTitle: assignment.competitionTitle || assignment.title,
      reason: trimmedReason,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: nowIso,
      archivedEvaluations: JSON.parse(JSON.stringify(sessionEvals)),
      archivedPoster: poster ? JSON.parse(JSON.stringify(poster)) : null
    };

    assignment.cancelledSessionsHistory = assignment.cancelledSessionsHistory || [];
    assignment.cancelledSessionsHistory.unshift(cancelRecord);
    assignment.correctionHistory = assignment.correctionHistory || [];
    assignment.correctionHistory.unshift(cancelRecord);

    this.data.resultCorrectionHistory = this.data.resultCorrectionHistory || [];
    this.data.resultCorrectionHistory.unshift(cancelRecord);

    sessionEvals.forEach(e => {
      e.previousStatusBeforeCancel = e.status;
      e.sessionCancelled = true;
      e.isPublished = false;
      e.status = 'Cancelled';
      e.cancelledAt = nowIso;
      e.cancelReason = trimmedReason;
      e.cancelledBy = actor.name;
      syncEvaluationToFirebase(e).catch(() => {});
    });

    if (poster) {
      poster.isPublished = false;
      poster.status = 'Cancelled';
      poster.cancelledAt = nowIso;
      poster.cancelReason = trimmedReason;
      syncPublishedResultToFirebase(poster).catch(() => {});
    }

    assignment.scoringSessionCancelled = true;
    assignment.isPublished = false;
    assignment.status = 'Cancelled';
    assignment.resultStatus = 'Cancelled';
    assignment.calculationStatus = 'Cancelled';
    assignment.cancelReason = trimmedReason;
    assignment.cancelledAt = nowIso;
    assignment.cancelledBy = actor.name;
    assignment.convenerApproved = false;
    assignment.adminApproved = false;

    this.recalculateApprovedTeamPoints();
    syncCompetitionToFirebase(assignment).catch(() => {});

    this.addAuditLog(
      'SCORING_SESSION_CANCELLED',
      `Cancelled scoring session #${sessionNum} for ${assignment.competitionTitle || assignment.title} by ${actor.name} (${actor.role}). Reason: ${trimmedReason}`,
      actor.name
    );

    this.saveData();
    this._notify();
    return { success: true, assignment, cancelRecord };
  }

  startReplacementScoringSession(competitionId, { reason = '', actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) throw new Error('Target competition not found.');

    const nowIso = new Date().toISOString();
    const nextSession = Number(assignment.scoringSessionNumber || 1) + 1;
    assignment.scoringSessionCancelled = false;
    assignment.scoringSessionNumber = nextSession;
    assignment.isPublished = false;
    assignment.wasReverted = false;
    assignment.needsCorrectionRecalc = false;
    assignment.calculatedResults = null;
    assignment.status = (assignment.assignedJudgeIds?.length > 0) ? 'Assigned' : 'Pending Judge Marks';
    assignment.resultStatus = 'Pending Judge Marks';
    assignment.calculationStatus = 'Pending Judge Marks';
    assignment.replacementSessionReason = String(reason || 'Replacement scoring session initiated').trim();
    assignment.updatedAt = nowIso;

    assignment.correctionHistory = assignment.correctionHistory || [];
    assignment.correctionHistory.unshift({
      id: `REPL-${Date.now().toString().slice(-6)}`,
      action: 'REPLACEMENT_SESSION_STARTED',
      sessionNumber: nextSession,
      competitionId: assignment.competitionId,
      competitionTitle: assignment.competitionTitle || assignment.title,
      reason: assignment.replacementSessionReason,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: nowIso
    });

    this.recalculateCompetitionWorkflow(assignment.competitionId, { silent: true, skipFirebaseSync: true });
    this.recalculateApprovedTeamPoints();
    syncCompetitionToFirebase(assignment).catch(() => {});

    this.addAuditLog(
      'REPLACEMENT_SCORING_SESSION_STARTED',
      `Started replacement scoring session #${nextSession} for ${assignment.competitionTitle || assignment.title} by ${actor.name} (${actor.role})`,
      actor.name
    );
    this.saveData();
    this._notify();
    return { success: true, assignment, sessionNumber: nextSession };
  }

  // =========================================================================
  // POSTERS (Section 9: Result Poster Management)
  // =========================================================================
  getPosters(judgeId = null, { includeUnpublished = false } = {}) {
    const list = (this.data.resultPosters || []).filter(p => {
      if (!p) return false;
      if (includeUnpublished) return true;
      const st = String(p.status || '').toLowerCase();
      return p.isPublished !== false && st !== 'correction required' && st !== 'cancelled';
    });
    if (judgeId) {
      // Judge Portal constraint: Judges only see published posters for their assigned programmes!
      return list.filter(p => Array.isArray(p.assignedJudgeIds) && p.assignedJudgeIds.includes(judgeId));
    }
    return list;
  }

  getPublishedResultPosters({ includeUnpublished = false } = {}) {
    const assignments = this.data.programmeAssignments || [];
    return (this.data.resultPosters || []).filter(p => {
      if (!p) return false;
      if (includeUnpublished) return true;
      const st = String(p.status || '').toLowerCase();
      if (p.isPublished === false || st === 'correction required' || st === 'cancelled') return false;
      const comp = assignments.find(a => a && (a.competitionId === p.competitionId || a.id === p.competitionId));
      if (comp && (comp.scoringSessionCancelled === true || comp.wasReverted === true && comp.isPublished !== true || String(comp.status || '').toLowerCase() === 'cancelled' || String(comp.status || '').toLowerCase() === 'correction required')) {
        return false;
      }
      return true;
    });
  }

  // =========================================================================
  // NOTIFICATIONS (Section 10: Notifications)
  // =========================================================================
  getNotifications(judgeId = null) {
    if (judgeId) {
      return this.data.notifications.filter(n => n.judgeId === judgeId);
    }
    return this.data.notifications;
  }

  addNotification(notifData) {
    const notif = {
      id: `NOTIF-${Date.now().toString().slice(-4)}`,
      date: 'Just now',
      read: false,
      ...notifData
    };
    this.data.notifications.unshift(notif);
    this.saveData();
  }

  markNotificationAsRead(id) {
    const n = this.data.notifications.find(item => item.id === id);
    if (n) {
      n.read = true;
      this.saveData();
    }
  }

  // =========================================================================
  // AUDIT LOGS (Section 13: Security & Access Control)
  // =========================================================================
  getAuditLogs() {
    return this.data.auditLogs;
  }

  addAuditLog(action, details, performedBy = 'Fest Administrator') {
    const log = {
      id: `LOG-${Date.now().toString().slice(-5)}`,
      action,
      performedBy,
      details,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    this.data.auditLogs.unshift(log);
    this.saveData();
  }

  // =========================================================================
  // TEAM MANAGEMENT METHODS & REAL-TIME CRUD (Step 02 - Complete Team Management)
  // =========================================================================
  getTeamStats() {
    const teams = this.getTeams();
    const totalTeams = teams.length;
    const activeTeams = teams.filter(t => t.status === 'Active').length;
    const inactiveTeams = teams.filter(t => t.status === 'Inactive').length;
    const totalMembers = teams.reduce((acc, t) => acc + (t.members || (t.students ? t.students.length : 0)), 0);
    const teamsWithoutLeaders = teams.filter(t => !t.leader || t.leader.trim() === '').length;
    const totalPoints = teams.reduce((acc, t) => acc + (t.points || 0), 0);

    return {
      totalTeams,
      activeTeams,
      inactiveTeams,
      totalMembers,
      teamsWithoutLeaders,
      totalPoints,
      overallRankings: teams
    };
  }

  addTeam(teamData) {
    const nextNum = (this.data.teams.length + 1).toString().padStart(2, '0');
    const autoCode = teamData.code ? teamData.code.trim().toUpperCase() : `TM0${nextNum}`;

    // Prevent duplicate team codes
    if (this.data.teams.some(t => t.code.toUpperCase() === autoCode)) {
      throw new Error(`Team Code "${autoCode}" already exists. Please choose a unique code.`);
    }

    const newTeam = {
      id: `team-${nextNum}`,
      code: autoCode,
      name: teamData.name.trim(),
      subname: teamData.subname ? teamData.subname.trim() : 'Central Region',
      leader: teamData.leader ? teamData.leader.trim() : 'Unassigned',
      leaderContact: teamData.leaderContact ? teamData.leaderContact.trim() : '+91 98471 00000',
      leaderStatus: teamData.leader && teamData.leader !== 'Unassigned' ? 'Active' : 'Pending',
      members: 0,
      points: 0,
      rank: this.data.teams.length + 1,
      badge: teamData.badge || '⭐',
      status: teamData.status || 'Active',
      students: []
    };

    this.data.teams.push(newTeam);
    this.recalculateTeamRankings();
    this.addAuditLog('TEAM_CREATED', `Created new team "${newTeam.name}" (${newTeam.code})`);
    this.saveData();
    return { success: true, team: newTeam };
  }

  updateTeam(id, updateFields) {
    const team = this.data.teams.find(t => t.id === id);
    if (!team) throw new Error('Selected team was not found.');

    if (updateFields.code && updateFields.code.toUpperCase() !== team.code.toUpperCase()) {
      if (this.data.teams.some(t => t.id !== id && t.code.toUpperCase() === updateFields.code.toUpperCase())) {
        throw new Error(`Team code "${updateFields.code}" is already in use by another team.`);
      }
    }

    Object.assign(team, updateFields);
    if (updateFields.points !== undefined) {
      this.recalculateTeamRankings();
    }
    this.addAuditLog('TEAM_UPDATED', `Updated details for team "${team.name}" (${team.code})`);
    this.saveData();
    return { success: true, team };
  }

  deleteTeam(id, force = false) {
    const teamIndex = this.data.teams.findIndex(t => t.id === id);
    if (teamIndex === -1) throw new Error('Selected team was not found.');

    const team = this.data.teams[teamIndex];

    // Check if team has registered students or published results
    const hasStudents = team.students && team.students.length > 0;
    const hasResults = (this.data.resultPosters || []).some(
      p => (p.firstPrize && p.firstPrize.teamId === id) ||
        (p.secondPrize && p.secondPrize.teamId === id) ||
        (p.thirdPrize && p.thirdPrize.teamId === id)
    );

    if (!force && (hasStudents || hasResults)) {
      throw new Error(
        `Cannot delete team "${team.name}" because it has ${team.students.length} assigned students and/or recorded competition results. Please reassign students or confirm forced deletion.`
      );
    }

    // Unassign students from this team in registry
    this.data.registeredStudents.forEach(s => {
      if (s.teamId === id) {
        s.teamId = null;
        s.teamName = 'Unassigned';
      }
    });

    this.data.teams.splice(teamIndex, 1);
    this.recalculateTeamRankings();
    this.addAuditLog('TEAM_DELETED', `Deleted team "${team.name}" (${team.code})`);
    this.saveData();
    return { success: true };
  }

  removeStudentFromTeam(teamId, studentId) {
    const team = this.data.teams.find(t => t.id === teamId);
    if (!team) throw new Error('Selected team was not found.');

    const stuIdx = team.students.findIndex(s => s.id === studentId);
    if (stuIdx === -1) throw new Error('Student was not found in this team.');

    const removed = team.students.splice(stuIdx, 1)[0];
    team.members = team.students.length;

    const regStudent = this.data.registeredStudents.find(s => s.id === studentId);
    if (regStudent) {
      regStudent.teamId = null;
      regStudent.teamName = 'Unassigned';
    }

    this.addAuditLog('STUDENT_REMOVED_FROM_TEAM', `Removed student ${removed.name} (${removed.chestNo}) from ${team.name}`);
    this.saveData();
    return { success: true, team, removedStudent: removed };
  }

  updateTeamLeader(teamId, { leader, leaderContact, leaderStatus }) {
    const team = this.data.teams.find(t => t.id === teamId);
    if (!team) throw new Error('Selected team was not found.');

    team.leader = leader ? leader.trim() : team.leader;
    team.leaderContact = leaderContact ? leaderContact.trim() : team.leaderContact;
    team.leaderStatus = leaderStatus || 'Active';

    this.addAuditLog('TEAM_LEADER_UPDATED', `Updated team leader for ${team.name} to ${team.leader}`);
    this.saveData();
    return { success: true, team };
  }

  getTeamCompetitions(teamId) {
    const team = this.data.teams.find(t => t.id === teamId);
    if (!team) return [];

    const studentIds = (team.students || []).map(s => s.id);
    const competitions = [];

    (this.data.programmeAssignments || []).forEach(asg => {
      const matchedParticipants = (asg.participants || []).filter(
        p => p.teamId === teamId || studentIds.includes(p.studentId)
      );

      if (matchedParticipants.length > 0) {
        competitions.push({
          id: asg.id,
          competitionId: asg.competitionId,
          code: asg.competitionCode,
          title: asg.competitionTitle,
          category: asg.category,
          type: asg.type,
          venue: asg.venue,
          date: asg.date,
          time: asg.time,
          status: asg.isPublished ? 'Published' : asg.status,
          participants: matchedParticipants
        });
      }
    });

    return competitions;
  }

  getTeamResults(teamId) {
    const results = [];

    // From official published posters
    (this.data.resultPosters || []).forEach(p => {
      if (p.firstPrize && p.firstPrize.teamId === teamId) {
        results.push({
          id: `${p.id}-1`,
          competitionTitle: p.competitionTitle,
          category: p.category,
          studentName: p.firstPrize.name,
          chestNo: p.firstPrize.chestNo,
          position: '1st Prize (Gold)',
          rank: 1,
          score: p.firstPrize.score,
          points: p.firstPrize.points || 30,
          date: p.date,
          venue: p.venue
        });
      }
      if (p.secondPrize && p.secondPrize.teamId === teamId) {
        results.push({
          id: `${p.id}-2`,
          competitionTitle: p.competitionTitle,
          category: p.category,
          studentName: p.secondPrize.name,
          chestNo: p.secondPrize.chestNo,
          position: '2nd Prize (Silver)',
          rank: 2,
          score: p.secondPrize.score,
          points: p.secondPrize.points || 20,
          date: p.date,
          venue: p.venue
        });
      }
      if (p.thirdPrize && p.thirdPrize.teamId === teamId) {
        results.push({
          id: `${p.id}-3`,
          competitionTitle: p.competitionTitle,
          category: p.category,
          studentName: p.thirdPrize.name,
          chestNo: p.thirdPrize.chestNo,
          position: '3rd Prize (Bronze)',
          rank: 3,
          score: p.thirdPrize.score,
          points: p.thirdPrize.points || 10,
          date: p.date,
          venue: p.venue
        });
      }
    });

    return results;
  }

  recalculateTeamRankings() {
    this.data.teams.sort((a, b) => (b.points || 0) - (a.points || 0));
    this.data.teams.forEach((t, idx) => {
      t.rank = idx + 1;
    });
  }

  // =========================================================================
  // TEAM ALLOCATION & DYNAMIC MEMBERSHIP METHODS
  // =========================================================================
  getTeams() {
    return (this.data.teams || []).map(t => {
      // Dynamically link students belonging to this team from registeredStudents using unique IDs
      const rawTeamStudents = (this.data.registeredStudents || []).filter(s => s.teamId === t.id);
      const seenIds = new Set();
      const teamStudents = [];
      for (const s of rawTeamStudents) {
        if (!seenIds.has(s.id)) {
          seenIds.add(s.id);
          teamStudents.push(s);
        }
      }

      const countsByCategory = {
        Senior: teamStudents.filter(s => normalizeCategoryName(s.classCategory) === 'Senior').length,
        Junior: teamStudents.filter(s => normalizeCategoryName(s.classCategory) === 'Junior').length,
        'Sub Junior': teamStudents.filter(s => normalizeCategoryName(s.classCategory) === 'Sub Junior').length
      };

      return {
        ...t,
        students: teamStudents,
        members: teamStudents.length,
        countsByCategory
      };
    }).sort((a, b) => (b.points || 0) - (a.points || 0));
  }

  getTeamById(id) {
    const teams = this.getTeams();
    return teams.find(t => t.id === id);
  }

  getRegisteredStudents() {
    return this.data.registeredStudents || [];
  }

  getTeamAllocationStats() {
    const teams = this.getTeams();
    const allStudents = this.data.registeredStudents || [];
    const unassigned = allStudents.filter(s => !s.teamId || s.teamId === 'Unassigned');
    const team1 = teams.find(t => t.id === 'team-1') || {};
    const team2 = teams.find(t => t.id === 'team-2') || {};

    const categoryDistribution = {
      Senior: {
        total: allStudents.filter(s => s.classCategory === 'Senior').length,
        team1: team1.countsByCategory?.Senior || 0,
        team2: team2.countsByCategory?.Senior || 0,
        unassigned: unassigned.filter(s => s.classCategory === 'Senior').length
      },
      Junior: {
        total: allStudents.filter(s => s.classCategory === 'Junior').length,
        team1: team1.countsByCategory?.Junior || 0,
        team2: team2.countsByCategory?.Junior || 0,
        unassigned: unassigned.filter(s => s.classCategory === 'Junior').length
      },
      'Sub Junior': {
        total: allStudents.filter(s => normalizeCategoryName(s.classCategory) === 'Sub Junior').length,
        team1: team1.countsByCategory?.['Sub Junior'] || 0,
        team2: team2.countsByCategory?.['Sub Junior'] || 0,
        unassigned: unassigned.filter(s => normalizeCategoryName(s.classCategory) === 'Sub Junior').length
      }
    };

    return {
      totalStudents: allStudents.length,
      totalRegistered: allStudents.length,
      assignedStudents: allStudents.length - unassigned.length,
      totalAllocated: allStudents.length - unassigned.length,
      unassignedStudentsCount: unassigned.length,
      totalUnassigned: unassigned.length,
      team1Count: team1.members || 0,
      team2Count: team2.members || 0,
      teams,
      categoryDistribution
    };
  }

  getUnassignedStudents(categoryFilter = 'all', searchQuery = '') {
    const allStudents = this.data.registeredStudents || [];
    const q = (searchQuery || '').toLowerCase().trim();
    return allStudents.filter(s => {
      const isUnassigned = !s.teamId || s.teamId === 'Unassigned';
      if (!isUnassigned) return false;

      const matchCategory =
        categoryFilter === 'all' ||
        (s.classCategory || '').toLowerCase() === categoryFilter.toLowerCase();

      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.chestNo.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.institution || '').toLowerCase().includes(q);

      return matchCategory && matchQuery;
    });
  }

  allocateStudentToTeam(teamId, studentId, actor = 'Team Leader') {
    const team = (this.data.teams || []).find(t => t.id === teamId);
    if (!team) throw new Error('Target team not found.');

    const student = (this.data.registeredStudents || []).find(s => s.id === studentId);
    if (!student) throw new Error('Student record not found in central registry.');

    // Duplicate check
    if (student.teamId === teamId) {
      throw new Error(`Student ${student.name} (${student.chestNo}) is already allocated to ${team.name}.`);
    }

    const previousTeam = student.teamName || student.teamId || 'Unassigned';
    const isTransfer = Boolean(student.teamId && student.teamId !== 'Unassigned');

    if (isTransfer && actor.toLowerCase().includes('leader')) {
      throw new Error(`Student ${student.name} is currently assigned to ${previousTeam}. Inter-team transfers require Convener or Admin authorization.`);
    }

    // Preserve original classCategory strictly - never change it during team allocation!
    student.teamId = team.id;
    student.teamName = team.name;

    const action = isTransfer ? 'STUDENT_REASSIGNED_TEAM' : 'STUDENT_ALLOCATED_TO_TEAM';
    const details = isTransfer
      ? `${actor} transferred ${student.name} (${student.chestNo}, ${student.classCategory}) from ${previousTeam} to ${team.name}`
      : `${actor} allocated ${student.name} (${student.chestNo}, ${student.classCategory}) to ${team.name}`;

    this.addAuditLog(action, details, actor);

    this.saveData();
    this._notify();
    return { success: true, student, team };
  }

  removeStudentFromTeam(teamId, studentId, actor = 'Team Leader', reason = '') {
    const team = (this.data.teams || []).find(t => t.id === teamId);
    if (!team) throw new Error('Target team not found.');

    const student = (this.data.registeredStudents || []).find(s => s.id === studentId);
    if (!student) throw new Error('Student record not found in central registry.');

    if (student.teamId !== teamId) {
      throw new Error(`Student ${student.name} is not a member of ${team.name}.`);
    }

    const oldTeamName = team.name;
    student.teamId = null;
    student.teamName = 'Unassigned';

    this.addAuditLog(
      'STUDENT_REMOVED_FROM_TEAM',
      `${actor} removed ${student.name} (${student.chestNo}, ${student.classCategory}) from ${oldTeamName}. Reason: ${reason || 'Squad restructuring'}`,
      actor
    );

    this.saveData();
    this._notify();
    return { success: true, student, team };
  }

  reassignStudentTeam(studentId, fromTeamId, toTeamId, actor = 'Convener', reason = '') {
    return this.allocateStudentToTeam(toTeamId, studentId, actor);
  }

  updateTeamLeaders(teamId, { leader, asstLeader, leaderStudentId, asstLeaderStudentId }, actor = 'Admin') {
    const team = (this.data.teams || []).find(t => t.id === teamId);
    if (!team) throw new Error('Team not found.');

    const prevLeader = team.leader;
    const prevAsst = team.asstLeader;

    if (leader) team.leader = leader;
    if (asstLeader) team.asstLeader = asstLeader;
    if (leaderStudentId) team.leaderStudentId = leaderStudentId;
    if (asstLeaderStudentId) team.asstLeaderStudentId = asstLeaderStudentId;

    this.addAuditLog(
      'TEAM_LEADERSHIP_UPDATED',
      `${actor} updated leadership for ${team.name}: Leader ${leader || prevLeader}, Asst Leader ${asstLeader || prevAsst}`,
      actor
    );

    this.saveData();
    this._notify();
    return { success: true, team };
  }

  getTeamAllocationAuditLogs() {
    const logs = this.data.auditLogs || [];
    return logs.filter(l =>
      l.action && (
        l.action.startsWith('STUDENT_') ||
        l.action.startsWith('TEAM_') ||
        l.action.includes('LEADER')
      )
    );
  }

  // =========================================================================
  // PROGRAMME MANAGEMENT SYSTEM (Step 06 - Complete Functional Development)
  // =========================================================================

  getProgrammeCategories() {
    const categories = this.data.programmeCategories || [];
    const progs = this.data.programmes || [];
    return categories.map(cat => ({
      ...cat,
      programmeCount: progs.filter(p => p.category === cat.name || p.categoryCode === cat.code).length
    }));
  }

  addProgrammeCategory(categoryData) {
    if (!categoryData.name || !categoryData.name.trim()) {
      throw new Error('Category name is required.');
    }
    const name = categoryData.name.trim();
    const existing = (this.data.programmeCategories || []).find(
      c => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      throw new Error(`Category "${name}" already exists.`);
    }

    const nextId = `CAT-${(categoryData.code || name.substring(0, 3)).toUpperCase()}`;
    const newCategory = {
      id: nextId,
      name,
      code: (categoryData.code || name.substring(0, 3)).toUpperCase(),
      description: (categoryData.description || '').trim(),
      color: categoryData.color || '#A91F35',
      isActive: categoryData.isActive !== undefined ? categoryData.isActive : true
    };

    if (!this.data.programmeCategories) this.data.programmeCategories = [];
    this.data.programmeCategories.push(newCategory);
    this.addAuditLog('PROGRAMME_CATEGORY_CREATED', `Created programme category: ${newCategory.name} (${newCategory.code})`);
    this.saveData();
    return { success: true, category: newCategory };
  }

  updateProgrammeCategory(id, updateData) {
    const cat = (this.data.programmeCategories || []).find(c => c.id === id);
    if (!cat) throw new Error('Category not found.');

    if (updateData.name && updateData.name.trim() !== cat.name) {
      const duplicate = this.data.programmeCategories.find(
        c => c.id !== id && c.name.toLowerCase() === updateData.name.trim().toLowerCase()
      );
      if (duplicate) throw new Error(`Category name "${updateData.name}" already in use.`);
      cat.name = updateData.name.trim();
    }

    if (updateData.code) cat.code = updateData.code.trim().toUpperCase();
    if (updateData.description !== undefined) cat.description = updateData.description.trim();
    if (updateData.color) cat.color = updateData.color;
    if (updateData.isActive !== undefined) cat.isActive = Boolean(updateData.isActive);

    this.addAuditLog('PROGRAMME_CATEGORY_UPDATED', `Updated programme category: ${cat.name}`);
    this.saveData();
    return { success: true, category: cat };
  }

  toggleProgrammeCategoryStatus(id) {
    const cat = (this.data.programmeCategories || []).find(c => c.id === id);
    if (!cat) throw new Error('Category not found.');

    cat.isActive = !cat.isActive;
    this.addAuditLog('PROGRAMME_CATEGORY_TOGGLED', `Toggled category ${cat.name} status to ${cat.isActive ? 'Active' : 'Inactive'}`);
    this.saveData();
    return { success: true, category: cat };
  }

  deleteProgrammeCategory(id) {
    const cat = (this.data.programmeCategories || []).find(c => c.id === id);
    if (!cat) throw new Error('Category not found.');

    const linkedProgs = (this.data.programmes || []).filter(
      p => p.category === cat.name || p.categoryCode === cat.code
    );
    if (linkedProgs.length > 0) {
      throw new Error(`Cannot delete category "${cat.name}" because it is currently assigned to ${linkedProgs.length} active programme(s). Please reassign them first.`);
    }

    this.data.programmeCategories = this.data.programmeCategories.filter(c => c.id !== id);
    this.addAuditLog('PROGRAMME_CATEGORY_DELETED', `Deleted programme category: ${cat.name}`);
    this.saveData();
    return { success: true };
  }

  isCompetitionRecord(item) {
    if (!item || typeof item !== 'object') return false;
    if (item.isOfficialFestivalEvent || item.isNonCompetitionProgramme) return false;
    if (item.isCompetition === true || item.isOfficialCharter === true || item.entrySource === 'competition') return true;
    if (item.relatedCompId || item.competitionCategory || item.competitionCode || item.studentAgeCategory) return true;
    if (Array.isArray(item.assignedJudgeIds) && item.assignedJudgeIds.length > 0) return true;
    if (Array.isArray(item.assignedJudgeIds) && item.maxMarks !== undefined) return true;

    const code = String(item.code || item.programmeCode || '').trim();
    if (/^(SUB|JUN|SEN|GEN)[-_]/i.test(code)) return true;

    const cat = String(item.category || '').trim().toLowerCase();
    const cls = String(item.classification || item.format || '').trim().toLowerCase();
    if (['sub junior', 'junior', 'senior', 'general'].includes(cat)) return true;
    if (['stage', 'off stage', 'off-stage', 'offstage', 'on stage', 'on-stage'].includes(cls)) return true;

    const id = String(item.id || item.programmeId || '').trim();
    if (/^(EVT-|FPRG-)/i.test(id)) return false;

    const assignments = Array.isArray(this.data.programmeAssignments) ? this.data.programmeAssignments : [];
    const charter = Array.isArray(this.data.charterProgrammes) ? this.data.charterProgrammes : [];
    if (id && (assignments.some(c => c && (c.id === id || c.competitionId === id)) || charter.some(c => c && c.id === id))) {
      return true;
    }

    if (code && (
      assignments.some(c => c && String(c.competitionCode || c.code || '').toUpperCase() === code.toUpperCase()) ||
      charter.some(c => c && String(c.code || '').toUpperCase() === code.toUpperCase())
    )) {
      return true;
    }

    return false;
  }

  getNonCompetitionProgrammes({ query = '', category = 'all', date = 'all', status = 'all' } = {}) {
    const byKey = new Map();
    const registerItem = (raw) => {
      if (!raw || this.isCompetitionRecord(raw)) return;
      const title = String(raw.title || raw.programmeTitle || raw.name || '').trim();
      if (!title) return;
      const id = String(raw.id || raw.programmeId || `FPRG-${title.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`).trim();
      const cat = String(raw.category || raw.programmeType || 'Cultural Programmes').trim();
      if (!byKey.has(id)) {
        byKey.set(id, {
          ...raw,
          id,
          code: String(raw.code || raw.programmeCode || id).trim(),
          title,
          programmeTitle: title,
          malayalamTitle: raw.malayalamTitle || '',
          category: cat,
          categoryCode: raw.categoryCode || cat.slice(0, 3).toUpperCase(),
          isOfficialFestivalEvent: Boolean(raw.isOfficialFestivalEvent),
          isNonCompetitionProgramme: true
        });
      }
    };

    (this.data.festivalProgrammes || []).forEach(registerItem);
    (this.data.programmes || []).forEach(registerItem);
    (this.data.programmeSchedules || []).forEach(s => {
      if (s && !s.isArchived && !this.isCompetitionRecord(s)) {
        registerItem({
          id: s.programmeId || s.id,
          code: s.programmeCode || s.code || s.id,
          title: s.programmeTitle || s.title,
          malayalamTitle: s.malayalamTitle || '',
          category: s.category || 'Ceremony',
          categoryCode: s.categoryCode || 'EVT',
          date: s.date || '',
          coordinatorName: s.coordinatorName || '',
          coordinatorPhone: s.coordinatorPhone || '',
          assignedGuestIds: s.assignedGuestIds || [],
          status: s.status || 'Confirmed',
          isOfficialFestivalEvent: true
        });
      }
    });
    (OFFICIAL_CONFIRMED_FESTIVAL_EVENTS || []).forEach(evt => {
      registerItem({
        ...evt,
        id: evt.programmeId || evt.id,
        isOfficialFestivalEvent: true
      });
    });

    let list = Array.from(byKey.values());
    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(p =>
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.code && p.code.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    }
    if (category && category !== 'all') {
      list = list.filter(p => (p.category || '').toLowerCase() === category.toLowerCase());
    }
    if (date && date !== 'all') {
      list = list.filter(p => p.date === date || (p.date && p.date.includes(date)));
    }
    if (status && status !== 'all') {
      list = list.filter(p => (p.status || '').toLowerCase() === status.toLowerCase());
    }
    return list;
  }

  getProgrammes({ query = '', category = 'all', date = 'all', status = 'all', sortBy = 'date' } = {}) {
    let list = (this.data.programmes || []).map(p => {
      // Enrich with guest if available
      let guestObj = null;
      if (p.guestId && Array.isArray(this.data.programmeGuests)) {
        guestObj = this.data.programmeGuests.find(g => g.id === p.guestId);
      }
      // Enrich with competition if available
      let compObj = null;
      if (p.relatedCompId && Array.isArray(this.data.programmeAssignments)) {
        compObj = this.data.programmeAssignments.find(c => c.competitionId === p.relatedCompId || c.id === p.relatedCompId);
      }
      return {
        ...p,
        guest: guestObj,
        relatedCompetition: compObj
      };
    });

    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(p =>
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.code && p.code.toLowerCase().includes(q)) ||
        (p.venue && p.venue.toLowerCase().includes(q)) ||
        (p.coordinatorName && p.coordinatorName.toLowerCase().includes(q)) ||
        (p.guestName && p.guestName.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.desc && p.desc.toLowerCase().includes(q))
      );
    }

    if (category && category !== 'all') {
      list = list.filter(p => p.category === category || p.categoryCode === category);
    }

    if (date && date !== 'all') {
      list = list.filter(p => p.date === date || (p.date && p.date.includes(date)));
    }

    if (status && status !== 'all') {
      list = list.filter(p => p.status && p.status.toLowerCase() === status.toLowerCase());
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      if (sortBy === 'id') return (a.id || '').localeCompare(b.id || '');
      if (sortBy === 'venue') return (a.venue || '').localeCompare(b.venue || '');
      // Default: sort by date then time
      const dateCompare = (a.date || '').localeCompare(b.date || '');
      if (dateCompare !== 0) return dateCompare;
      return (a.startTime || a.time || '').localeCompare(b.startTime || b.time || '');
    });

    return list;
  }

  getProgrammeById(id) {
    const list = this.getProgrammes();
    return list.find(p => p.id === id || p.code === id);
  }

  getProgrammeDashboardStats() {
    const programmes = this.data.programmes || [];
    const totalProgrammes = programmes.length;
    const upcomingProgrammes = programmes.filter(p => p.status === 'Upcoming' || p.status === 'Scheduled').length;
    const ongoingProgrammes = programmes.filter(p => p.status === 'Ongoing').length;
    const completedProgrammes = programmes.filter(p => p.status === 'Completed').length;
    const cancelledProgrammes = programmes.filter(p => p.status === 'Cancelled').length;
    const draftProgrammes = programmes.filter(p => p.status === 'Draft').length;

    // Scheduled Today (Dec 21, 2026 or Dec 22, 2026)
    const scheduledToday = programmes.filter(p => p.date === 'Dec 21, 2026' && p.status !== 'Cancelled').length;

    // Category breakdown
    const categories = this.getProgrammeCategories();
    const categoryBreakdown = categories.map(cat => ({
      ...cat,
      count: programmes.filter(p => p.category === cat.name || p.categoryCode === cat.code).length
    }));

    // Venue breakdown across actual configured festival stages
    const venues = (this.data.programmeStages || []).map(s => s.name).filter(Boolean);
    const venueDistribution = venues.map(venue => ({
      venue,
      count: programmes.filter(p => p.venue && p.venue.includes(venue.split(' ')[0])).length
    }));

    // Upcoming Queue
    const upcomingList = programmes
      .filter(p => p.status !== 'Completed' && p.status !== 'Cancelled')
      .slice(0, 6);

    // Recent Updates
    const recentUpdates = programmes.slice(0, 5);

    return {
      totalProgrammes,
      upcomingProgrammes,
      ongoingProgrammes,
      completedProgrammes,
      cancelledProgrammes,
      draftProgrammes,
      scheduledToday,
      categoryBreakdown,
      venueDistribution,
      upcomingList,
      recentUpdates
    };
  }

  addProgramme(progData) {
    if (!progData.title || !progData.title.trim()) {
      throw new Error('Programme title is mandatory.');
    }
    if (!progData.category || !progData.category.trim()) {
      throw new Error('Programme category is required.');
    }
    if (!progData.date) {
      throw new Error('Programme date is required.');
    }
    if (!progData.venue) {
      throw new Error('Programme venue is required.');
    }

    const title = progData.title.trim();
    // Prevent duplicate programme titles on the same date and venue
    const duplicate = (this.data.programmes || []).find(
      p => p.title.toLowerCase() === title.toLowerCase() && p.date === progData.date && p.venue === progData.venue
    );
    if (duplicate) {
      throw new Error(`A programme titled "${title}" is already scheduled at ${progData.venue} on ${progData.date}.`);
    }

    const nextNum = (this.data.programmes ? this.data.programmes.length : 0) + 1;
    const newId = `PRG-${nextNum.toString().padStart(3, '0')}`;
    const code = progData.code && progData.code.trim()
      ? progData.code.trim().toUpperCase()
      : `PRG-${progData.category.substring(0, 3).toUpperCase()}-${nextNum.toString().padStart(2, '0')}`;

    // Duplicate code check
    if ((this.data.programmes || []).some(p => p.code === code)) {
      throw new Error(`Programme code "${code}" already exists.`);
    }

    const newProg = {
      id: newId,
      code,
      title,
      malayalamTitle: progData.malayalamTitle ? progData.malayalamTitle.trim() : '',
      category: progData.category,
      categoryCode: progData.categoryCode || progData.category.substring(0, 3).toUpperCase(),
      desc: progData.description ? progData.description.trim() : (progData.desc || ''),
      date: progData.date,
      time: progData.time || `${progData.startTime || '09:00 AM'} – ${progData.endTime || '10:30 AM'}`,
      startTime: progData.startTime || '09:00 AM',
      endTime: progData.endTime || '10:30 AM',
      venue: progData.venue,
      coordinatorName: progData.coordinatorName ? progData.coordinatorName.trim() : 'Festival Secretariat',
      coordinatorPhone: progData.coordinatorPhone ? progData.coordinatorPhone.trim() : '+91 98470 11223',
      guestId: progData.guestId || null,
      guestName: progData.guestName || (progData.guestId ? (this.data.programmeGuests?.find(g => g.id === progData.guestId)?.name || 'Distinguished Guest') : null),
      relatedCompId: progData.relatedCompId || null,
      relatedComp: progData.relatedComp || (progData.relatedCompId ? (this.data.programmeAssignments?.find(c => c.competitionId === progData.relatedCompId || c.id === progData.relatedCompId)?.competitionTitle || 'Festival Arena') : null),
      posterUrl: progData.posterUrl || '/assets/dalenzia_fest_logo.png',
      status: progData.status || 'Scheduled',
      isPublished: progData.isPublished !== undefined ? Boolean(progData.isPublished) : true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      icon: progData.icon || 'calendar'
    };

    if (!this.data.programmes) this.data.programmes = [];
    this.data.programmes.unshift(newProg);
    this.addAuditLog('PROGRAMME_CREATED', `Created new festival programme: ${newProg.title} (${newProg.code}) at ${newProg.venue}`);
    this.saveData();
    return { success: true, programme: newProg };
  }

  updateProgramme(id, updateData) {
    const prog = (this.data.programmes || []).find(p => p.id === id || p.code === id);
    if (!prog) throw new Error('Target festival programme not found.');

    if (updateData.title && updateData.title.trim()) {
      prog.title = updateData.title.trim();
    }
    if (updateData.malayalamTitle !== undefined) {
      prog.malayalamTitle = updateData.malayalamTitle.trim();
    }
    if (updateData.category) {
      prog.category = updateData.category;
      prog.categoryCode = updateData.categoryCode || updateData.category.substring(0, 3).toUpperCase();
    }
    if (updateData.description !== undefined) {
      prog.desc = updateData.description.trim();
    } else if (updateData.desc !== undefined) {
      prog.desc = updateData.desc.trim();
    }
    if (updateData.date) prog.date = updateData.date;
    if (updateData.startTime) prog.startTime = updateData.startTime;
    if (updateData.endTime) prog.endTime = updateData.endTime;
    if (updateData.startTime || updateData.endTime) {
      prog.time = `${prog.startTime || '09:00 AM'} – ${prog.endTime || '10:30 AM'}`;
    }
    if (updateData.venue) prog.venue = updateData.venue;
    if (updateData.coordinatorName !== undefined) prog.coordinatorName = updateData.coordinatorName.trim();
    if (updateData.coordinatorPhone !== undefined) prog.coordinatorPhone = updateData.coordinatorPhone.trim();
    if (updateData.guestId !== undefined) {
      prog.guestId = updateData.guestId;
      prog.guestName = updateData.guestName || (updateData.guestId ? (this.data.programmeGuests?.find(g => g.id === updateData.guestId)?.name || 'Distinguished Guest') : null);
    }
    if (updateData.relatedCompId !== undefined) {
      prog.relatedCompId = updateData.relatedCompId;
      prog.relatedComp = updateData.relatedComp || (updateData.relatedCompId ? (this.data.programmeAssignments?.find(c => c.competitionId === updateData.relatedCompId || c.id === updateData.relatedCompId)?.competitionTitle || 'Festival Arena') : null);
    }
    if (updateData.posterUrl) prog.posterUrl = updateData.posterUrl;
    if (updateData.status) prog.status = updateData.status;
    if (updateData.isPublished !== undefined) prog.isPublished = Boolean(updateData.isPublished);

    prog.updatedAt = new Date().toISOString();
    this.addAuditLog('PROGRAMME_UPDATED', `Updated programme details for: ${prog.title} (${prog.code})`);
    this.saveData();
    return { success: true, programme: prog };
  }

  deleteProgramme(id, { force = false } = {}) {
    const prog = (this.data.programmes || []).find(p => p.id === id || p.code === id);
    if (!prog) throw new Error('Target festival programme not found.');

    // Protection check: if linked to completed result or award, prevent accidental deletion
    if (prog.status === 'Completed' && !force) {
      throw new Error(`Cannot delete "${prog.title}" because it is marked as Completed with archival records. Use status change or safe cancellation instead.`);
    }

    this.data.programmes = this.data.programmes.filter(p => p.id !== prog.id);
    this.addAuditLog('PROGRAMME_DELETED', `Deleted programme record: ${prog.title} (${prog.code})`);
    this.saveData();
    return { success: true };
  }

  updateProgrammeStatus(id, newStatus, adminUser = 'Super Admin') {
    const validStatuses = ['Draft', 'Upcoming', 'Scheduled', 'Ongoing', 'Completed', 'Cancelled'];
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Invalid status "${newStatus}". Must be one of: ${validStatuses.join(', ')}`);
    }

    const prog = (this.data.programmes || []).find(p => p.id === id || p.code === id);
    if (!prog) throw new Error('Target festival programme not found.');

    const oldStatus = prog.status;
    prog.status = newStatus;
    prog.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'PROGRAMME_STATUS_CHANGED',
      `Changed status of ${prog.title} (${prog.code}) from ${oldStatus} to ${newStatus} by ${adminUser}`
    );
    this.saveData();
    return { success: true, programme: prog };
  }

  toggleProgrammePublish(id) {
    const prog = (this.data.programmes || []).find(p => p.id === id || p.code === id);
    if (!prog) throw new Error('Target festival programme not found.');

    prog.isPublished = !prog.isPublished;
    prog.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'PROGRAMME_PUBLISH_TOGGLED',
      `Toggled public publication of ${prog.title} to ${prog.isPublished ? 'Published' : 'Hidden'}`
    );
    this.saveData();
    return { success: true, programme: prog };
  }

  // =========================================================================
  // PROGRAMME GUEST MANAGEMENT SYSTEM (Step 07 - Complete Functional Development)
  // =========================================================================

  getGuestCategories() {
    const categories = this.data.guestCategories || [];
    const guests = (this.data.programmeGuests || []).filter(g => !g.isArchived);
    return categories.map(cat => ({
      ...cat,
      guestCount: guests.filter(g => g.category === cat.name || g.categoryCode === cat.code).length
    }));
  }

  addGuestCategory(categoryData) {
    if (!categoryData.name || !categoryData.name.trim()) {
      throw new Error('Category name is required.');
    }
    const name = categoryData.name.trim();
    const existing = (this.data.guestCategories || []).find(
      c => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      throw new Error(`Guest category "${name}" already exists.`);
    }

    const code = (categoryData.code || name.substring(0, 3)).toUpperCase();
    const newCat = {
      id: `GCAT-${code}`,
      name,
      code,
      color: categoryData.color || '#A91F35'
    };

    if (!this.data.guestCategories) this.data.guestCategories = [];
    this.data.guestCategories.push(newCat);
    this.addAuditLog('GUEST_CATEGORY_CREATED', `Created guest category: ${newCat.name} (${newCat.code})`);
    this.saveData();
    return { success: true, category: newCat };
  }

  getGuestDashboardStats() {
    const allGuests = (this.data.programmeGuests || []).filter(g => !g.isArchived);
    const totalGuests = allGuests.length;
    const confirmedGuests = allGuests.filter(g => g.invitationStatus === 'Confirmed').length;
    const pendingInvitations = allGuests.filter(
      g => g.invitationStatus === 'Invitation Pending' || g.invitationStatus === 'Invitation Sent'
    ).length;
    const declinedInvitations = allGuests.filter(g => g.invitationStatus === 'Declined').length;

    const assignedGuests = allGuests.filter(
      g => Array.isArray(g.assignedProgrammeIds) && g.assignedProgrammeIds.length > 0
    ).length;
    const unassignedGuests = totalGuests - assignedGuests;

    const arrivedGuests = allGuests.filter(
      g => g.participationStatus === 'Arrived on Campus' || g.participationStatus === 'Session Completed'
    ).length;

    const categories = this.getGuestCategories();
    const categoryBreakdown = categories.map(cat => ({
      ...cat,
      count: allGuests.filter(g => g.category === cat.name || g.categoryCode === cat.code).length
    }));

    const invitationBreakdown = {
      Confirmed: confirmedGuests,
      Pending: pendingInvitations,
      Declined: declinedInvitations
    };

    const recentGuests = allGuests.slice(0, 5);

    return {
      totalGuests,
      confirmedGuests,
      pendingGuests: pendingInvitations,
      pendingInvitations,
      declinedInvitations,
      assignedGuests,
      unassignedGuests,
      arrivedGuests,
      categoryBreakdown,
      invitationBreakdown,
      recentGuests
    };
  }

  getProgrammeGuests({
    query = '',
    category = 'all',
    invitationStatus = 'all',
    assignmentStatus = 'all',
    sortBy = 'name',
    includeArchived = false,
    includePrivate = true
  } = {}) {
    let list = (this.data.programmeGuests || []).filter(g => includeArchived ? true : !g.isArchived);

    // Enrich with full programme objects
    list = list.map(g => {
      const assignedIds = Array.isArray(g.assignedProgrammeIds) ? g.assignedProgrammeIds : [];
      const assignedProgs = assignedIds.map(pid =>
        (this.data.programmes || []).find(p => p.id === pid || p.code === pid)
      ).filter(Boolean);

      const guestCopy = {
        ...g,
        assignedProgrammes: assignedProgs,
        assignedProgrammeCount: assignedProgs.length
      };

      if (!includePrivate) {
        delete guestCopy.contactPhone;
        delete guestCopy.contactEmail;
        delete guestCopy.specialNotes;
      }

      return guestCopy;
    });

    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(g =>
        (g.name && g.name.toLowerCase().includes(q)) ||
        (g.designation && g.designation.toLowerCase().includes(q)) ||
        (g.organization && g.organization.toLowerCase().includes(q)) ||
        (g.category && g.category.toLowerCase().includes(q)) ||
        (g.sessionTitle && g.sessionTitle.toLowerCase().includes(q)) ||
        (g.contactPhone && g.contactPhone.toLowerCase().includes(q)) ||
        (g.contactEmail && g.contactEmail.toLowerCase().includes(q))
      );
    }

    if (category && category !== 'all') {
      const catNorm = category.toLowerCase();
      const codeOnly = category.replace('GCAT-', '').toUpperCase();
      list = list.filter(g =>
        (g.category && g.category.toLowerCase() === catNorm) ||
        (g.categoryCode && g.categoryCode.toUpperCase() === codeOnly) ||
        g.category === category ||
        g.categoryCode === category
      );
    }

    if (invitationStatus && invitationStatus !== 'all') {
      list = list.filter(g => g.invitationStatus === invitationStatus);
    }

    if (assignmentStatus && assignmentStatus !== 'all') {
      if (assignmentStatus === 'assigned') {
        list = list.filter(g => g.assignedProgrammeCount > 0);
      } else if (assignmentStatus === 'unassigned') {
        list = list.filter(g => g.assignedProgrammeCount === 0);
      }
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'designation') return (a.designation || '').localeCompare(b.designation || '');
      if (sortBy === 'organization') return (a.organization || '').localeCompare(b.organization || '');
      if (sortBy === 'status') return (a.invitationStatus || '').localeCompare(b.invitationStatus || '');
      return (a.id || '').localeCompare(b.id || '');
    });

    return list;
  }

  getProgrammeGuestById(id, { includePrivate = true } = {}) {
    const list = this.getProgrammeGuests({ includeArchived: true, includePrivate });
    return list.find(g => g.id === id);
  }

  addProgrammeGuest(guestData) {
    if (!guestData.name || !guestData.name.trim()) {
      throw new Error('Guest full name is mandatory.');
    }
    if (!guestData.designation || !guestData.designation.trim()) {
      throw new Error('Guest designation/position is required.');
    }

    const name = guestData.name.trim();
    const existing = (this.data.programmeGuests || []).find(
      g => g.name.toLowerCase() === name.toLowerCase() && !g.isArchived
    );
    if (existing) {
      throw new Error(`A guest profile for "${name}" already exists (${existing.id}).`);
    }

    const nextNum = (this.data.programmeGuests ? this.data.programmeGuests.length : 0) + 1;
    const newId = `GST-${nextNum.toString().padStart(2, '0')}`;
    const assignedProgrammeIds = Array.isArray(guestData.assignedProgrammeIds)
      ? Array.from(new Set(guestData.assignedProgrammeIds))
      : [];

    const newGuest = {
      id: newId,
      name,
      malayalamName: guestData.malayalamName ? guestData.malayalamName.trim() : '',
      designation: guestData.designation.trim(),
      organization: guestData.organization ? guestData.organization.trim() : 'Dars Academic Council',
      category: guestData.category || 'Special Guest',
      categoryCode: guestData.categoryCode || 'SPC',
      shortBio: guestData.shortBio ? guestData.shortBio.trim() : '',
      bio: guestData.bio ? guestData.bio.trim() : (guestData.shortBio || ''),
      photoUrl: guestData.photoUrl || '/assets/guests/portrait_muhammed_rashid.png',
      assignedProgrammeIds,
      sessionTitle: guestData.sessionTitle ? guestData.sessionTitle.trim() : '',
      invitationStatus: guestData.invitationStatus || 'Invitation Pending',
      participationStatus: guestData.participationStatus || 'Arrival Pending',
      arrivalDate: guestData.arrivalDate || 'Dec 21, 2026',
      arrivalTime: guestData.arrivalTime || '10:00 AM',
      contactPhone: guestData.contactPhone ? guestData.contactPhone.trim() : '',
      contactEmail: guestData.contactEmail ? guestData.contactEmail.trim().toLowerCase() : '',
      specialNotes: guestData.specialNotes ? guestData.specialNotes.trim() : '',
      credentials: Array.isArray(guestData.credentials) ? guestData.credentials : [],
      isPublished: guestData.isPublished !== undefined ? Boolean(guestData.isPublished) : true,
      isArchived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (!this.data.programmeGuests) this.data.programmeGuests = [];
    this.data.programmeGuests.unshift(newGuest);

    // Bi-directionally synchronize with assigned programmes
    assignedProgrammeIds.forEach(pid => {
      const prog = (this.data.programmes || []).find(p => p.id === pid || p.code === pid);
      if (prog) {
        if (!Array.isArray(prog.assignedGuestIds)) {
          prog.assignedGuestIds = prog.guestId ? [prog.guestId] : [];
        }
        if (!prog.assignedGuestIds.includes(newGuest.id)) {
          prog.assignedGuestIds.push(newGuest.id);
        }
        if (!prog.guestId) {
          prog.guestId = newGuest.id;
          prog.guestName = newGuest.name;
        }
      }
    });

    this.addAuditLog('GUEST_CREATED', `Created guest profile for ${newGuest.name} (${newGuest.id}) - ${newGuest.designation}`);
    this.saveData();
    return { success: true, guest: newGuest };
  }

  updateProgrammeGuest(id, updateData) {
    const guest = (this.data.programmeGuests || []).find(g => g.id === id);
    if (!guest) throw new Error('Guest profile not found.');

    if (updateData.name && updateData.name.trim()) guest.name = updateData.name.trim();
    if (updateData.malayalamName !== undefined) guest.malayalamName = updateData.malayalamName.trim();
    if (updateData.designation && updateData.designation.trim()) guest.designation = updateData.designation.trim();
    if (updateData.organization !== undefined) guest.organization = updateData.organization.trim();
    if (updateData.category) {
      guest.category = updateData.category;
      guest.categoryCode = updateData.categoryCode || updateData.category.substring(0, 3).toUpperCase();
    }
    if (updateData.shortBio !== undefined) guest.shortBio = updateData.shortBio.trim();
    if (updateData.bio !== undefined) guest.bio = updateData.bio.trim();
    if (updateData.photoUrl) guest.photoUrl = updateData.photoUrl;
    if (updateData.sessionTitle !== undefined) guest.sessionTitle = updateData.sessionTitle.trim();
    if (updateData.invitationStatus) guest.invitationStatus = updateData.invitationStatus;
    if (updateData.participationStatus) guest.participationStatus = updateData.participationStatus;
    if (updateData.arrivalDate) guest.arrivalDate = updateData.arrivalDate;
    if (updateData.arrivalTime) guest.arrivalTime = updateData.arrivalTime;
    if (updateData.contactPhone !== undefined) guest.contactPhone = updateData.contactPhone.trim();
    if (updateData.contactEmail !== undefined) guest.contactEmail = updateData.contactEmail.trim().toLowerCase();
    if (updateData.specialNotes !== undefined) guest.specialNotes = updateData.specialNotes.trim();
    if (updateData.credentials) guest.credentials = updateData.credentials;
    if (updateData.isPublished !== undefined) guest.isPublished = Boolean(updateData.isPublished);

    // Multi-programme assignment synchronization
    if (Array.isArray(updateData.assignedProgrammeIds)) {
      const oldAssigned = Array.isArray(guest.assignedProgrammeIds) ? guest.assignedProgrammeIds : [];
      const newAssigned = Array.from(new Set(updateData.assignedProgrammeIds));

      // Removed programmes
      const removedPids = oldAssigned.filter(pid => !newAssigned.includes(pid));
      removedPids.forEach(pid => {
        const prog = (this.data.programmes || []).find(p => p.id === pid || p.code === pid);
        if (prog) {
          if (Array.isArray(prog.assignedGuestIds)) {
            prog.assignedGuestIds = prog.assignedGuestIds.filter(gid => gid !== guest.id);
          }
          if (prog.guestId === guest.id) {
            const nextGuestId = (prog.assignedGuestIds && prog.assignedGuestIds.length > 0) ? prog.assignedGuestIds[0] : null;
            prog.guestId = nextGuestId;
            prog.guestName = nextGuestId ? (this.data.programmeGuests?.find(g => g.id === nextGuestId)?.name || null) : null;
          }
        }
      });

      // Added programmes
      const addedPids = newAssigned.filter(pid => !oldAssigned.includes(pid));
      addedPids.forEach(pid => {
        const prog = (this.data.programmes || []).find(p => p.id === pid || p.code === pid);
        if (prog) {
          if (!Array.isArray(prog.assignedGuestIds)) {
            prog.assignedGuestIds = prog.guestId ? [prog.guestId] : [];
          }
          if (!prog.assignedGuestIds.includes(guest.id)) {
            prog.assignedGuestIds.push(guest.id);
          }
          if (!prog.guestId) {
            prog.guestId = guest.id;
            prog.guestName = guest.name;
          }
        }
      });

      guest.assignedProgrammeIds = newAssigned;
    }

    guest.updatedAt = new Date().toISOString();
    this.addAuditLog('GUEST_UPDATED', `Updated guest details for ${guest.name} (${guest.id})`);
    this.saveData();
    return { success: true, guest };
  }

  assignGuestToProgrammes(guestId, programmeIds) {
    return this.updateProgrammeGuest(guestId, { assignedProgrammeIds: programmeIds });
  }

  removeGuestFromProgramme(guestId, programmeId) {
    const guest = (this.data.programmeGuests || []).find(g => g.id === guestId);
    if (!guest) throw new Error('Guest not found.');

    const newIds = (guest.assignedProgrammeIds || []).filter(pid => pid !== programmeId);
    return this.updateProgrammeGuest(guestId, { assignedProgrammeIds: newIds });
  }

  updateGuestInvitationStatus(guestId, newStatus, adminUser = 'Super Admin') {
    const valid = ['Invitation Pending', 'Invitation Sent', 'Confirmed', 'Declined'];
    if (!valid.includes(newStatus)) {
      throw new Error(`Invalid invitation status "${newStatus}". Must be one of: ${valid.join(', ')}`);
    }
    const guest = (this.data.programmeGuests || []).find(g => g.id === guestId);
    if (!guest) throw new Error('Guest not found.');

    const oldStatus = guest.invitationStatus;
    guest.invitationStatus = newStatus;
    guest.updatedAt = new Date().toISOString();

    this.addAuditLog('GUEST_INVITATION_STATUS_CHANGED', `Changed invitation status of ${guest.name} from ${oldStatus} to ${newStatus} by ${adminUser}`);
    this.saveData();
    return { success: true, guest };
  }

  updateGuestParticipationStatus(guestId, newStatus, adminUser = 'Super Admin') {
    const valid = ['Arrival Pending', 'Arrived on Campus', 'Session Completed', 'Did Not Attend'];
    if (!valid.includes(newStatus)) {
      throw new Error(`Invalid participation status "${newStatus}". Must be one of: ${valid.join(', ')}`);
    }
    const guest = (this.data.programmeGuests || []).find(g => g.id === guestId);
    if (!guest) throw new Error('Guest not found.');

    guest.participationStatus = newStatus;
    guest.updatedAt = new Date().toISOString();

    this.addAuditLog('GUEST_PARTICIPATION_STATUS_CHANGED', `Updated participation status of ${guest.name} to ${newStatus} by ${adminUser}`);
    this.saveData();
    return { success: true, guest };
  }

  toggleGuestPublish(guestId) {
    const guest = (this.data.programmeGuests || []).find(g => g.id === guestId);
    if (!guest) throw new Error('Guest not found.');

    guest.isPublished = !guest.isPublished;
    guest.updatedAt = new Date().toISOString();

    this.addAuditLog('GUEST_PUBLISH_TOGGLED', `Toggled public visibility for ${guest.name} to ${guest.isPublished ? 'Published' : 'Hidden'}`);
    this.saveData();
    return { success: true, guest };
  }

  archiveGuest(guestId) {
    const guest = (this.data.programmeGuests || []).find(g => g.id === guestId);
    if (!guest) throw new Error('Guest not found.');

    guest.isArchived = true;
    guest.updatedAt = new Date().toISOString();

    this.addAuditLog('GUEST_ARCHIVED', `Archived guest profile for ${guest.name} (${guest.id})`);
    this.saveData();
    return { success: true };
  }

  deleteProgrammeGuest(guestId, { force = false } = {}) {
    const guest = (this.data.programmeGuests || []).find(g => g.id === guestId);
    if (!guest) throw new Error('Guest not found.');

    // Remove guest associations from programmes
    (this.data.programmes || []).forEach(prog => {
      if (Array.isArray(prog.assignedGuestIds)) {
        prog.assignedGuestIds = prog.assignedGuestIds.filter(gid => gid !== guestId);
      }
      if (prog.guestId === guestId) {
        prog.guestId = null;
        prog.guestName = null;
      }
    });

    this.data.programmeGuests = this.data.programmeGuests.filter(g => g.id !== guestId);
    this.addAuditLog('GUEST_DELETED', `Deleted guest profile for ${guest.name} (${guest.id})`);
    this.saveData();
    return { success: true };
  }

  getPublicGuests() {
    return this.getProgrammeGuests({ includeArchived: false, includePrivate: false }).filter(g => g.isPublished);
  }

  getProgrammeGuestsList() {
    return (this.data.programmeGuests || []).filter(g => !g.isArchived);
  }

  getAvailableCompetitionsForProgramme() {
    return this.data.programmeAssignments || [];
  }

  // =========================================================================
  // PROGRAMME SCHEDULE MANAGEMENT (STEP 08 - PROGRAMME SCHEDULE)
  // =========================================================================

  _parseTimeToMinutes(timeStr) {
    return parseScheduleTimeToMinutes(timeStr);
  }

  _intervalsOverlap(startA, endA, startB, endB) {
    if (startA === null || startB === null) return false;
    const effEndA = endA !== null && endA > startA ? endA : startA + 1;
    const effEndB = endB !== null && endB > startB ? endB : startB + 1;
    return Math.max(startA, startB) < Math.min(effEndA, effEndB);
  }

  _resolveCompetitionScheduleWindow(comp) {
    if (!comp) {
      return {
        hasSchedule: false,
        source: null,
        date: '',
        isoDate: '',
        reportingTime: '',
        startingTime: '',
        endingTime: '',
        stageId: '',
        stage: '',
        venue: '',
        controllerId: '',
        controllerName: '',
        specialInstructions: comp?.instructions || '',
        status: comp?.status || 'Upcoming',
        timeRange: '',
        timeDisplay: ''
      };
    }

    const compIds = [comp.id, comp.competitionId, comp.programmeId].filter(Boolean);
    const compCodes = [comp.code, comp.competitionCode, comp.programmeCode]
      .filter(Boolean)
      .map(v => String(v).trim().toUpperCase());

    const offSch = (this.data.offStageSchedules || []).find(s =>
      (s.programmeId && compIds.includes(s.programmeId)) ||
      (s.assignmentId && compIds.includes(s.assignmentId)) ||
      (s.programmeCode && compCodes.includes(String(s.programmeCode).trim().toUpperCase()))
    ) || null;

    const mainSch = (this.data.programmeSchedules || []).find(s =>
      !s.isArchived && s.status !== 'Cancelled' && (
        (s.programmeId && compIds.includes(s.programmeId)) ||
        (s.programmeCode && compCodes.includes(String(s.programmeCode).trim().toUpperCase()))
      )
    ) || null;

    if (offSch) {
      const reportingTime = String(offSch.reportingTime || '').trim();
      const startingTime = String(offSch.startingTime || offSch.startTime || '').trim();
      const endingTime = String(offSch.endingTime || offSch.endTime || '').trim();
      const timeRange = startingTime && endingTime ? `${startingTime} – ${endingTime}` : (startingTime || '');
      const timeDisplay = formatOffStageTimeWindow({ reportingTime, startingTime, endingTime });
      const dateStr = String(offSch.date || '').trim();
      return {
        hasSchedule: Boolean(dateStr && startingTime),
        source: 'off_stage',
        scheduleId: offSch.id,
        date: dateStr,
        isoDate: toOffStageIsoDate(dateStr),
        reportingTime,
        startingTime,
        endingTime,
        stageId: offSch.stageId || comp.stageId || '',
        stage: offSch.stageName || offSch.venue || comp.stage || comp.venue || '',
        venue: offSch.venue || offSch.stageName || comp.venue || comp.stage || '',
        controllerId: offSch.controllerId || '',
        controllerName: offSch.controllerName || '',
        specialInstructions: offSch.specialInstructions || comp.instructions || '',
        status: offSch.status || comp.status || 'Scheduled',
        timeRange,
        timeDisplay
      };
    }

    if (mainSch) {
      const startingTime = String(mainSch.startTime || '').trim();
      const endingTime = String(mainSch.endTime || '').trim();
      const timeRange = mainSch.timeRange || (startingTime && endingTime ? `${startingTime} – ${endingTime}` : startingTime);
      const timeDisplay = formatOffStageTimeWindow({ reportingTime: '', startingTime, endingTime, time: timeRange });
      const dateStr = String(mainSch.date || '').trim();
      return {
        hasSchedule: Boolean(dateStr && startingTime),
        source: 'main',
        scheduleId: mainSch.id,
        date: dateStr,
        isoDate: toOffStageIsoDate(dateStr),
        reportingTime: '',
        startingTime,
        endingTime,
        stageId: mainSch.stageId || comp.stageId || '',
        stage: mainSch.stage || mainSch.venue || '',
        venue: mainSch.venue || mainSch.stage || '',
        controllerId: '',
        controllerName: mainSch.coordinatorName || '',
        specialInstructions: mainSch.notes || comp.instructions || '',
        status: mainSch.status || comp.status || 'Scheduled',
        timeRange,
        timeDisplay
      };
    }

    const fallbackDate = comp.scheduleManuallyConfigured ? String(comp.date || '').trim() : '';
    const fallbackStart = comp.scheduleManuallyConfigured ? String(comp.startingTime || comp.startTime || comp.time || '').trim() : '';
    const fallbackEnd = comp.scheduleManuallyConfigured ? String(comp.endingTime || comp.endTime || '').trim() : '';
    const fallbackReporting = comp.scheduleManuallyConfigured ? String(comp.reportingTime || '').trim() : '';
    const fallbackStage = String(comp.venue || comp.stage || '').trim();
    const timeRange = fallbackStart && fallbackEnd ? `${fallbackStart} – ${fallbackEnd}` : fallbackStart;
    return {
      hasSchedule: Boolean(fallbackDate && fallbackStart),
      source: comp.scheduleManuallyConfigured ? 'competition' : null,
      scheduleId: null,
      date: fallbackDate,
      isoDate: toOffStageIsoDate(fallbackDate),
      reportingTime: fallbackReporting,
      startingTime: fallbackStart,
      endingTime: fallbackEnd,
      stageId: comp.stageId || '',
      stage: fallbackStage,
      venue: fallbackStage,
      controllerId: '',
      controllerName: '',
      specialInstructions: comp.instructions || '',
      status: comp.status || 'Upcoming',
      timeRange,
      timeDisplay: formatOffStageTimeWindow({
        reportingTime: fallbackReporting,
        startingTime: fallbackStart,
        endingTime: fallbackEnd
      })
    };
  }

  checkJudgeAvailability(judgeId, {
    date = '',
    startTime = '',
    startingTime = '',
    endTime = '',
    endingTime = '',
    excludeCompetitionId = null
  } = {}) {
    if (!judgeId) return { available: true, conflicts: [] };
    const cleanDateIso = toOffStageIsoDate(date);
    const startMin = parseScheduleTimeToMinutes(startingTime || startTime);
    const endMin = parseScheduleTimeToMinutes(endingTime || endTime);
    if (!cleanDateIso || startMin === null) {
      return { available: true, conflicts: [] };
    }

    const judgeObj = (this.data.judges || []).find(j => j && j.id === judgeId);
    const judgeName = judgeObj ? judgeObj.name : judgeId;
    const conflicts = [];

    (this.data.programmeAssignments || []).forEach(comp => {
      if (!comp) return;
      if (excludeCompetitionId && (
        comp.id === excludeCompetitionId ||
        comp.competitionId === excludeCompetitionId ||
        comp.competitionCode === excludeCompetitionId ||
        comp.code === excludeCompetitionId
      )) {
        return;
      }
      const assigned = Array.isArray(comp.assignedJudgeIds) ? comp.assignedJudgeIds : [];
      if (!assigned.includes(judgeId)) return;

      const win = this._resolveCompetitionScheduleWindow(comp);
      if (!win.hasSchedule || !win.isoDate || win.isoDate !== cleanDateIso) return;
      const otherStart = parseScheduleTimeToMinutes(win.startingTime);
      const otherEnd = parseScheduleTimeToMinutes(win.endingTime);
      if (!this._intervalsOverlap(startMin, endMin, otherStart, otherEnd)) return;

      conflicts.push({
        type: 'JUDGE_OVERLAP',
        severity: 'error',
        judgeId,
        judgeName,
        competitionId: comp.competitionId || comp.id,
        competitionCode: comp.competitionCode || comp.code || '-',
        competitionTitle: comp.competitionTitle || comp.title || comp.name || 'Competition',
        date: win.date,
        timeWindow: win.timeDisplay || win.timeRange || win.startingTime,
        stage: win.venue || win.stage || 'Pending Stage'
      });
    });

    return {
      available: conflicts.length === 0,
      conflicts
    };
  }

  getJudgeAssignmentConflicts(competitionId, judgeIds = []) {
    const cleanIds = Array.isArray(judgeIds) ? Array.from(new Set(judgeIds.filter(Boolean))) : [];
    const targetComp = (this.data.programmeAssignments || []).find(c =>
      c && (
        c.id === competitionId ||
        c.competitionId === competitionId ||
        c.competitionCode === competitionId ||
        c.code === competitionId
      )
    );
    if (!targetComp || cleanIds.length === 0) {
      return { available: true, conflicts: [], scheduledWindow: null };
    }

    const win = this._resolveCompetitionScheduleWindow(targetComp);
    if (!win.hasSchedule) {
      return { available: true, conflicts: [], scheduledWindow: null };
    }

    const allConflicts = [];
    cleanIds.forEach(jId => {
      const res = this.checkJudgeAvailability(jId, {
        date: win.date,
        startingTime: win.startingTime,
        endingTime: win.endingTime,
        excludeCompetitionId: targetComp.competitionId || targetComp.id
      });
      if (res.conflicts.length > 0) {
        allConflicts.push(...res.conflicts);
      }
    });

    return {
      available: allConflicts.length === 0,
      conflicts: allConflicts,
      scheduledWindow: win
    };
  }

  detectOffStageScheduleConflicts(candidate, excludeScheduleId = null) {
    const conflicts = [];
    const {
      programmeId,
      date,
      reportingTime,
      startingTime,
      endingTime,
      startTime,
      endTime,
      stageId,
      stageName,
      controllerId
    } = candidate || {};

    const startRaw = startingTime || startTime || '';
    const endRaw = endingTime || endTime || '';
    const repRaw = reportingTime || '';
    const startMin = parseScheduleTimeToMinutes(startRaw);
    const endMin = parseScheduleTimeToMinutes(endRaw);
    const repMin = repRaw ? parseScheduleTimeToMinutes(repRaw) : null;

    if (startMin === null) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: 'Starting Time is required and must be a valid time.'
      });
    }
    if (!endRaw) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: 'Ending Time is required.'
      });
    } else if (endMin === null) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: 'Ending Time must be a valid time.'
      });
    } else if (startMin !== null && endMin <= startMin) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: `Ending Time (${formatTime24To12(endRaw)}) must be strictly later than Starting Time (${formatTime24To12(startRaw)}).`
      });
    }

    if (repMin !== null && startMin !== null && repMin > startMin) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'warning',
        message: `Reporting Time (${formatTime24To12(repRaw)}) is later than Starting Time (${formatTime24To12(startRaw)}).`
      });
    }

    const candIso = toOffStageIsoDate(date);
    if (!candIso || startMin === null || endMin === null || endMin <= startMin) {
      return {
        hasConflicts: conflicts.length > 0,
        hasErrors: conflicts.some(c => c.severity === 'error'),
        hasOverlapWarnings: conflicts.some(c => c.severity === 'warning'),
        conflicts
      };
    }

    const normStage = (s) => String(s || '').toLowerCase().replace(/\s*\(stage\s*\d+\)/i, '').trim();
    const targetComp = (this.data.programmeAssignments || []).find(c =>
      c && (c.competitionId === programmeId || c.id === programmeId || c.competitionCode === programmeId || c.code === programmeId)
    );
    const targetCompId = targetComp ? (targetComp.competitionId || targetComp.id) : programmeId;

    const existingStageEvents = [
      ...(this.data.offStageSchedules || []),
      ...(this.data.onStageSchedules || [])
    ].filter(s =>
      s &&
      s.status !== 'Cancelled' &&
      s.id !== excludeScheduleId &&
      s.programmeId !== targetCompId
    );

    existingStageEvents.forEach(existing => {
      if (toOffStageIsoDate(existing.date) !== candIso) return;
      const exStart = parseScheduleTimeToMinutes(existing.startingTime || existing.startTime);
      const exEnd = parseScheduleTimeToMinutes(existing.endingTime || existing.endTime);
      if (!this._intervalsOverlap(startMin, endMin, exStart, exEnd)) return;

      const exWindow = formatOffStageTimeWindow(existing);

      // 1. Stage Overlap
      if ((stageId && existing.stageId === stageId) || (stageName && existing.stageName && normStage(stageName) === normStage(existing.stageName))) {
        conflicts.push({
          type: 'STAGE_OVERLAP',
          severity: 'warning',
          message: `Stage overlap: "${existing.stageName}" already hosts "${existing.programmeName}" (${existing.programmeCode}) at ${exWindow}.`,
          conflictingEntryId: existing.id
        });
      }

      // 2. Stage Controller Overlap
      if (controllerId && existing.controllerId === controllerId) {
        conflicts.push({
          type: 'CONTROLLER_OVERLAP',
          severity: 'warning',
          message: `Stage Controller overlap: "${existing.controllerName || controllerId}" is already scheduled for "${existing.programmeName}" at ${exWindow}.`,
          conflictingEntryId: existing.id
        });
      }
    });

    // Cross-check against Main Festival Programme Schedules on same date
    (this.data.programmeSchedules || []).filter(s => !s.isArchived && s.status !== 'Cancelled').forEach(mainSch => {
      if (toOffStageIsoDate(mainSch.date) !== candIso) return;
      const exStart = parseScheduleTimeToMinutes(mainSch.startTime);
      const exEnd = parseScheduleTimeToMinutes(mainSch.endTime);
      if (!this._intervalsOverlap(startMin, endMin, exStart, exEnd)) return;

      if ((stageId && mainSch.stageId === stageId) || (stageName && mainSch.stage && normStage(stageName) === normStage(mainSch.stage))) {
        conflicts.push({
          type: 'STAGE_OVERLAP',
          severity: 'warning',
          message: `Main Stage overlap: "${mainSch.stage}" has "${mainSch.programmeTitle}" during ${mainSch.timeRange || mainSch.startTime}.`,
          conflictingEntryId: mainSch.id
        });
      }
    });

    // 3. Judge Overlap & 4. Participant Overlap against all scheduled competitions
    if (targetComp) {
      const targetJudges = Array.isArray(targetComp.assignedJudgeIds) ? targetComp.assignedJudgeIds.filter(Boolean) : [];
      targetJudges.forEach(jId => {
        const res = this.checkJudgeAvailability(jId, {
          date,
          startingTime: startRaw,
          endingTime: endRaw,
          excludeCompetitionId: targetCompId
        });
        res.conflicts.forEach(jc => {
          conflicts.push({
            ...jc,
            severity: 'warning',
            message: `Judge overlap: ${jc.judgeName} is already assigned to "${jc.competitionTitle}" (${jc.competitionCode}) during ${jc.timeWindow} on ${jc.date}.`
          });
        });
      });

      const targetParticipantIds = new Set(
        (targetComp.participants || [])
          .flatMap(p => [p.studentId, p.chestNo].filter(Boolean).map(v => String(v).trim().toUpperCase()))
      );
      if (targetParticipantIds.size > 0) {
        (this.data.programmeAssignments || []).forEach(otherComp => {
          if (!otherComp) return;
          const otherId = otherComp.competitionId || otherComp.id;
          if (otherId === targetCompId) return;
          const otherWin = this._resolveCompetitionScheduleWindow(otherComp);
          if (!otherWin.hasSchedule || otherWin.isoDate !== candIso) return;
          const oStart = parseScheduleTimeToMinutes(otherWin.startingTime);
          const oEnd = parseScheduleTimeToMinutes(otherWin.endingTime);
          if (!this._intervalsOverlap(startMin, endMin, oStart, oEnd)) return;

          const overlappingStudents = (otherComp.participants || []).filter(p => {
            const keys = [p.studentId, p.chestNo].filter(Boolean).map(v => String(v).trim().toUpperCase());
            return keys.some(k => targetParticipantIds.has(k));
          });
          if (overlappingStudents.length > 0) {
            const names = overlappingStudents.slice(0, 3).map(s => s.name || s.chestNo).join(', ');
            const suffix = overlappingStudents.length > 3 ? ` (+${overlappingStudents.length - 3} more)` : '';
            conflicts.push({
              type: 'PARTICIPANT_OVERLAP',
              severity: 'warning',
              message: `Participant overlap (${overlappingStudents.length}): ${names}${suffix} also scheduled in "${otherComp.competitionTitle || otherComp.title}" during ${otherWin.timeDisplay || otherWin.timeRange}.`,
              conflictingCompetitionId: otherId,
              overlappingCount: overlappingStudents.length
            });
          }
        });
      }
    }

    return {
      hasConflicts: conflicts.length > 0,
      hasErrors: conflicts.some(c => c.severity === 'error'),
      hasOverlapWarnings: conflicts.some(c => c.severity === 'warning'),
      conflicts
    };
  }

  getProgrammeStages() {
    return this.data.programmeStages || [];
  }

  detectScheduleConflicts(candidate, excludeScheduleId = null) {
    const conflicts = [];
    const {
      programmeId,
      date,
      startTime,
      endTime,
      stage,
      assignedGuestIds = []
    } = candidate;

    // 1. Time Range Validation (End Time is optional when not yet officially configured)
    const startMin = this._parseTimeToMinutes(startTime);
    const hasEndTime = endTime !== null && endTime !== undefined && String(endTime).trim() !== '';
    const endMin = hasEndTime ? this._parseTimeToMinutes(endTime) : null;

    if (startMin === null) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: 'Start Time must be valid (e.g., "09:00 AM").'
      });
    } else if (hasEndTime && endMin === null) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: 'End Time must be valid when provided (e.g., "11:00 AM").'
      });
    } else if (hasEndTime && endMin <= startMin) {
      conflicts.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: `Session end time (${endTime}) must be strictly later than start time (${startTime}).`
      });
    }

    // 2. Festival Date Restriction (21, 22, 23 DECEMBER 2026)
    const validDates = ['Dec 21, 2026', 'Dec 22, 2026', 'Dec 23, 2026', 'December 21, 2026', 'December 22, 2026', 'December 23, 2026', '2026-12-21', '2026-12-22', '2026-12-23', '21, 22, 23 DECEMBER 2026'];
    if (!date || !validDates.includes(String(date).trim())) {
      conflicts.push({
        type: 'OUTSIDE_FESTIVAL_DATES',
        severity: 'error',
        message: `Selected date "${date}" is outside official festival dates (21, 22, 23 DECEMBER 2026).`
      });
    }

    if (startMin === null || endMin === null || endMin <= startMin) {
      return {
        hasConflicts: conflicts.length > 0,
        hasErrors: conflicts.some(c => c.severity === 'error'),
        conflicts
      };
    }

    const activeSchedules = (this.data.programmeSchedules || []).filter(s =>
      !s.isArchived && s.status !== 'Cancelled' && s.id !== excludeScheduleId
    );

    const candidateDateNorm = String(date).includes('21') ? 'Dec 21, 2026' : String(date).includes('22') ? 'Dec 22, 2026' : 'Dec 23, 2026';

    const normStage = (s) => String(s || '').toLowerCase().replace(/\s*\(stage\s*\d+\)/i, '').trim();

    activeSchedules.forEach(existing => {
      const existingDateNorm = String(existing.date || '').includes('21') ? 'Dec 21, 2026' : String(existing.date || '').includes('22') ? 'Dec 22, 2026' : 'Dec 23, 2026';
      if (existingDateNorm !== candidateDateNorm) return;

      const existStart = this._parseTimeToMinutes(existing.startTime);
      const existEnd = this._parseTimeToMinutes(existing.endTime);
      if (existStart === null || existEnd === null) return;

      // Interval overlap check: Math.max(start1, start2) < Math.min(end1, end2)
      const isOverlapping = Math.max(startMin, existStart) < Math.min(endMin, existEnd);
      if (!isOverlapping) return;

      // 3. Stage / Venue Overlap Conflict
      if (stage && existing.stage && normStage(stage) === normStage(existing.stage)) {
        conflicts.push({
          type: 'STAGE_OVERLAP',
          severity: 'error',
          message: `Stage conflict: "${existing.stage}" is already booked by "${existing.programmeTitle}" (${existing.timeRange || existing.startTime + ' – ' + existing.endTime}).`,
          conflictingEntryId: existing.id,
          conflictingTitle: existing.programmeTitle,
          stage: existing.stage
        });
      }

      // 4. Guest Double-Booking Overlap Conflict
      const existingGuests = Array.isArray(existing.assignedGuestIds) ? existing.assignedGuestIds : [];
      const candidateGuests = Array.isArray(assignedGuestIds) ? assignedGuestIds : [];

      candidateGuests.forEach(gid => {
        if (existingGuests.includes(gid)) {
          const guestObj = (this.data.programmeGuests || []).find(g => g.id === gid);
          const guestName = guestObj ? guestObj.name : gid;
          conflicts.push({
            type: 'GUEST_OVERLAP',
            severity: 'error',
            message: `Guest clash: ${guestName} is simultaneously committed to "${existing.programmeTitle}" at ${existing.stage} during ${existing.timeRange || existing.startTime}.`,
            conflictingEntryId: existing.id,
            guestId: gid,
            guestName
          });
        }
      });

      // 5. Duplicate Programme Session Conflict
      if (programmeId && existing.programmeId === programmeId) {
        conflicts.push({
          type: 'DUPLICATE_SESSION',
          severity: 'warning',
          message: `Duplicate session: Programme "${existing.programmeTitle}" already has an active schedule slot (${existing.id}) in this time window.`,
          conflictingEntryId: existing.id
        });
      }
    });

    // 6. Cross-check Stage & Judge overlaps against Off Stage Schedules on same ISO date
    const candIso = toOffStageIsoDate(candidateDateNorm);
    (this.data.offStageSchedules || []).filter(s => s && s.status !== 'Cancelled').forEach(off => {
      if (!candIso || toOffStageIsoDate(off.date) !== candIso) return;
      const offStart = this._parseTimeToMinutes(off.startingTime || off.startTime);
      const offEnd = this._parseTimeToMinutes(off.endingTime || off.endTime);
      if (!this._intervalsOverlap(startMin, endMin, offStart, offEnd)) return;

      if (stage && off.stageName && normStage(stage) === normStage(off.stageName)) {
        conflicts.push({
          type: 'STAGE_OVERLAP',
          severity: 'error',
          message: `Off Stage arena overlap: "${off.stageName}" already hosts "${off.programmeName}" (${formatOffStageTimeWindow(off)}).`,
          conflictingEntryId: off.id,
          conflictingTitle: off.programmeName,
          stage: off.stageName
        });
      }
    });

    // 7. Judge availability conflict for linked competition (if programmeId maps to competition)
    if (programmeId) {
      const linkedComp = (this.data.programmeAssignments || []).find(c =>
        c && (c.id === programmeId || c.competitionId === programmeId || c.competitionCode === programmeId)
      );
      if (linkedComp && Array.isArray(linkedComp.assignedJudgeIds)) {
        linkedComp.assignedJudgeIds.filter(Boolean).forEach(jId => {
          const jRes = this.checkJudgeAvailability(jId, {
            date: candidateDateNorm,
            startingTime: startTime,
            endingTime: endTime,
            excludeCompetitionId: linkedComp.competitionId || linkedComp.id
          });
          jRes.conflicts.forEach(jc => {
            conflicts.push({
              type: 'JUDGE_OVERLAP',
              severity: 'error',
              message: `Judge overlap: ${jc.judgeName} is simultaneously assigned to "${jc.competitionTitle}" (${jc.timeWindow}).`,
              conflictingEntryId: jc.competitionId,
              judgeId: jc.judgeId,
              judgeName: jc.judgeName
            });
          });
        });
      }
    }

    return {
      hasConflicts: conflicts.length > 0,
      hasErrors: conflicts.some(c => c.severity === 'error'),
      conflicts
    };
  }

  getProgrammeSchedules({
    date = 'all',
    stage = 'all',
    category = 'all',
    guestId = 'all',
    status = 'all',
    query = '',
    sortBy = 'time',
    includeArchived = false,
    includePrivate = true
  } = {}) {
    let list = (this.data.programmeSchedules || []).filter(s =>
      (includeArchived ? true : !s.isArchived) && !this.isCompetitionRecord(s)
    );

    // Enrich each schedule entry
    list = list.map(s => {
      const prog = (this.data.programmes || []).find(p => p.id === s.programmeId || p.code === s.programmeCode);
      const assignedIds = Array.isArray(s.assignedGuestIds) ? s.assignedGuestIds : [];
      const guests = assignedIds.map(gid =>
        (this.data.programmeGuests || []).find(g => g.id === gid)
      ).filter(Boolean);

      const stageInfo = (this.data.programmeStages || []).find(st =>
        st.name === s.stage || st.id === s.stageId || st.code === s.stageId
      );

      const enriched = {
        ...s,
        programmeTitle: s.programmeTitle || s.title || (prog ? prog.title : 'Festival Session'),
        title: s.title || s.programmeTitle || (prog ? prog.title : 'Festival Session'),
        malayalamTitle: (prog && prog.malayalamTitle) || s.malayalamTitle || '',
        category: s.category || (prog ? prog.category : 'General'),
        categoryCode: s.categoryCode || (prog ? prog.categoryCode : 'GEN'),
        desc: s.desc || (prog ? prog.desc : '') || '',
        icon: (prog && prog.icon) || s.icon || 'calendar',
        posterUrl: (prog && prog.posterUrl) || '/assets/dalenzia_fest_logo.png',
        stage: s.stage || null,
        venue: s.venue || s.stage || null,
        timeRange: s.endTime ? `${s.startTime} – ${s.endTime}` : (s.startTime || s.time || null),
        guests,
        guestCount: guests.length,
        stageInfo: s.stage ? (stageInfo || { name: s.stage, color: '#A91F35' }) : null
      };

      if (!includePrivate) {
        delete enriched.notes;
      }

      return enriched;
    });

    // Query filter
    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(s =>
        (s.programmeTitle && s.programmeTitle.toLowerCase().includes(q)) ||
        (s.programmeCode && s.programmeCode.toLowerCase().includes(q)) ||
        (s.stage && s.stage.toLowerCase().includes(q)) ||
        (s.coordinatorName && s.coordinatorName.toLowerCase().includes(q)) ||
        (s.notes && s.notes.toLowerCase().includes(q)) ||
        (s.guests && s.guests.some(g => g.name && g.name.toLowerCase().includes(q)))
      );
    }

    // Date filter
    if (date && date !== 'all') {
      if (date === 'day1' || date.includes('21')) {
        list = list.filter(s => String(s.date).includes('21'));
      } else if (date === 'day2' || date.includes('22')) {
        list = list.filter(s => String(s.date).includes('22'));
      } else {
        list = list.filter(s => s.date === date);
      }
    }

    // Stage filter
    if (stage && stage !== 'all') {
      const norm = (str) => String(str || '').toLowerCase().replace(/\s*\(stage\s*\d+\)/i, '').trim();
      const targetNorm = norm(stage);
      list = list.filter(s => norm(s.stage) === targetNorm || s.stageId === stage);
    }

    // Category filter
    if (category && category !== 'all') {
      list = list.filter(s =>
        s.category === category ||
        s.categoryCode === category ||
        (s.category && s.category.toLowerCase() === category.toLowerCase())
      );
    }

    // Guest filter
    if (guestId && guestId !== 'all') {
      list = list.filter(s => Array.isArray(s.assignedGuestIds) && s.assignedGuestIds.includes(guestId));
    }

    // Status filter
    if (status && status !== 'all') {
      list = list.filter(s => s.status === status);
    }

    // Sort cleanly across Day 01 (Dec 21), Day 02 (Dec 22), Day 03 (Dec 23) and chronological startTime
    list.sort((a, b) => {
      if (sortBy === 'time') {
        const dayOrder = (d) => (String(d).includes('21') ? 1 : String(d).includes('22') ? 2 : 3);
        const dateOrder = dayOrder(a.date) - dayOrder(b.date);
        if (dateOrder !== 0) return dateOrder;
        const startA = this._parseTimeToMinutes(a.startTime || a.time) ?? 9999;
        const startB = this._parseTimeToMinutes(b.startTime || b.time) ?? 9999;
        return startA - startB;
      }
      if (sortBy === 'name') {
        return (a.programmeTitle || '').localeCompare(b.programmeTitle || '');
      }
      if (sortBy === 'stage') {
        return (a.stage || '').localeCompare(b.stage || '');
      }
      return (a.id || '').localeCompare(b.id || '');
    });

    return list;
  }

  getProgrammeScheduleById(id, { includePrivate = true } = {}) {
    const list = this.getProgrammeSchedules({ includeArchived: true, includePrivate });
    return list.find(s => s.id === id) || null;
  }

  getScheduleDashboardStats() {
    const all = (this.data.programmeSchedules || []).filter(s => !s.isArchived && !this.isCompetitionRecord(s));
    const totalScheduledSessions = all.length;
    const todayProgrammes = all.filter(s => String(s.date).includes('21') && s.status !== 'Cancelled').length;
    const day2Programmes = all.filter(s => String(s.date).includes('22') && s.status !== 'Cancelled').length;
    const upcomingProgrammes = all.filter(s => s.status === 'Scheduled' || s.status === 'Upcoming').length;
    const ongoingProgrammes = all.filter(s => s.status === 'Ongoing').length;
    const completedProgrammes = all.filter(s => s.status === 'Completed').length;
    const cancelledProgrammes = all.filter(s => s.status === 'Cancelled').length;

    // Unscheduled non-competition festival programmes in registry (exclude competitions)
    const scheduledProgIds = new Set(all.filter(s => s.status !== 'Cancelled').map(s => s.programmeId));
    const allProgrammes = this.getNonCompetitionProgrammes().filter(p => !p.isArchived);
    const unscheduledProgrammes = allProgrammes.filter(p => !scheduledProgIds.has(p.id)).length;

    // Conflicting entries
    let conflictingCount = 0;
    all.forEach(s => {
      const check = this.detectScheduleConflicts(s, s.id);
      if (check.hasErrors) conflictingCount++;
    });

    // Stage distribution
    const stages = this.getProgrammeStages();
    const norm = (str) => String(str || '').toLowerCase().replace(/\s*\(stage\s*\d+\)/i, '').trim();
    const stageDistribution = stages.map(st => ({
      ...st,
      sessionCount: all.filter(s => norm(s.stage) === norm(st.name) && s.status !== 'Cancelled').length
    }));

    return {
      totalScheduledSessions,
      todayProgrammes,
      day2Programmes,
      upcomingProgrammes,
      ongoingProgrammes,
      completedProgrammes,
      cancelledProgrammes,
      unscheduledProgrammes,
      conflictingScheduleEntries: conflictingCount,
      stageDistribution,
      totalFestivalDays: 2
    };
  }

  addProgrammeSchedule(scheduleData, { overrideConflicts = false, adminUser = 'Super Admin' } = {}) {
    const customTitle = String(scheduleData.customProgrammeTitle || scheduleData.programmeTitle || '').trim();
    const requestedType = String(scheduleData.programmeCategory || scheduleData.category || 'Cultural Programmes').trim();
    const isCreatingCustom = scheduleData.programmeId === '__CUSTOM__' || (!scheduleData.programmeId && Boolean(customTitle));

    // Strictly forbid scheduling competitions in Programme Schedule
    if (scheduleData.programmeId && scheduleData.programmeId !== '__CUSTOM__') {
      const compMatch = (this.data.programmeAssignments || []).find(
        c => c && (c.id === scheduleData.programmeId || c.competitionId === scheduleData.programmeId || c.competitionCode === scheduleData.programmeId || c.code === scheduleData.programmeId)
      );
      if (compMatch || this.isCompetitionRecord({ id: scheduleData.programmeId, code: scheduleData.programmeCode })) {
        throw new Error('Competitions cannot be scheduled inside Programme Schedule. Use Competition Management or Stage Management instead.');
      }
    }

    let prog = null;
    if (isCreatingCustom) {
      if (!customTitle) {
        throw new Error('Please enter a Programme Name.');
      }
      if (!Array.isArray(this.data.festivalProgrammes)) this.data.festivalProgrammes = [];
      const nextNum = this.data.festivalProgrammes.length + 1;
      const newProgId = `FPRG-${String(nextNum).padStart(2, '0')}`;
      prog = {
        id: newProgId,
        programmeId: newProgId,
        code: `FEST-${String(nextNum).padStart(2, '0')}`,
        title: customTitle,
        malayalamTitle: String(scheduleData.malayalamTitle || '').trim(),
        category: requestedType,
        categoryCode: requestedType.slice(0, 3).toUpperCase(),
        isNonCompetitionProgramme: true,
        isOfficialFestivalEvent: true,
        coordinatorName: scheduleData.coordinatorName ? scheduleData.coordinatorName.trim() : '',
        coordinatorPhone: scheduleData.coordinatorPhone ? scheduleData.coordinatorPhone.trim() : '',
        assignedGuestIds: Array.isArray(scheduleData.assignedGuestIds) ? scheduleData.assignedGuestIds : [],
        status: scheduleData.status || 'Scheduled',
        createdAt: new Date().toISOString()
      };
      this.data.festivalProgrammes.push(prog);
    } else {
      if (!scheduleData.programmeId) {
        throw new Error('Please select a Festival Programme or enter a custom Programme Name.');
      }
      prog = this.getNonCompetitionProgrammes().find(
        p => p.id === scheduleData.programmeId || p.code === scheduleData.programmeId
      );
      if (!prog) {
        throw new Error(`Selected programme "${scheduleData.programmeId}" is invalid or belongs to Competition Management.`);
      }
    }

    if (!scheduleData.date) throw new Error('Programme Date is required.');
    if (!scheduleData.startTime) throw new Error('Start Time is required.');
    if (!scheduleData.endTime) throw new Error('End Time is required.');
    if (!scheduleData.stage) throw new Error('Stage / Venue selection is required.');

    // Conflict detection (Stage / Guest / Session overlap checks)
    const conflictCheck = this.detectScheduleConflicts({ ...scheduleData, programmeId: prog.id });
    if (conflictCheck.hasErrors && !overrideConflicts) {
      const errorMsgs = conflictCheck.conflicts.filter(c => c.severity === 'error').map(c => c.message).join(' | ');
      throw new Error(`Schedule Conflict Detected: ${errorMsgs}`);
    }

    const nextNum = (this.data.programmeSchedules ? this.data.programmeSchedules.length : 0) + 1;
    const newId = `SCH-${nextNum.toString().padStart(2, '0')}`;

    const assignedGuestIds = Array.isArray(scheduleData.assignedGuestIds)
      ? Array.from(new Set(scheduleData.assignedGuestIds))
      : (prog.assignedGuestIds || (prog.guestId ? [prog.guestId] : []));

    const startTime = formatTime24To12(scheduleData.startTime.trim());
    const endTime = formatTime24To12(scheduleData.endTime.trim());
    const timeRange = scheduleData.timeRange || `${startTime} – ${endTime}`;

    const newSchedule = {
      id: newId,
      programmeId: prog.id,
      programmeCode: prog.code,
      programmeTitle: customTitle || prog.title,
      title: customTitle || prog.title,
      category: requestedType || prog.category || 'Ceremony',
      categoryCode: (requestedType || prog.category || 'CER').slice(0, 3).toUpperCase(),
      isOfficialFestivalEvent: true,
      isNonCompetitionProgramme: true,
      date: scheduleData.date.trim(),
      startTime,
      endTime,
      timeRange,
      stage: scheduleData.stage.trim(),
      stageId: scheduleData.stageId || 'STG-01',
      coordinatorName: scheduleData.coordinatorName ? scheduleData.coordinatorName.trim() : (prog.coordinatorName || ''),
      coordinatorPhone: scheduleData.coordinatorPhone ? scheduleData.coordinatorPhone.trim() : (prog.coordinatorPhone || ''),
      assignedGuestIds,
      notes: scheduleData.notes ? scheduleData.notes.trim() : '',
      status: scheduleData.status || 'Scheduled',
      isPublished: scheduleData.isPublished !== undefined ? Boolean(scheduleData.isPublished) : true,
      isArchived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (!this.data.programmeSchedules) this.data.programmeSchedules = [];
    this.data.programmeSchedules.push(newSchedule);

    // Sync schedule details to parent non-competition festival programme
    prog.date = newSchedule.date;
    prog.time = newSchedule.timeRange;
    prog.startTime = newSchedule.startTime;
    prog.endTime = newSchedule.endTime;
    prog.venue = newSchedule.stage;
    prog.assignedGuestIds = assignedGuestIds;
    prog.status = newSchedule.status;
    prog.updatedAt = new Date().toISOString();

    // Sync with guests
    assignedGuestIds.forEach(gid => {
      const guest = (this.data.programmeGuests || []).find(g => g.id === gid);
      if (guest) {
        if (!Array.isArray(guest.assignedProgrammeIds)) guest.assignedProgrammeIds = [];
        if (!guest.assignedProgrammeIds.includes(prog.id)) {
          guest.assignedProgrammeIds.push(prog.id);
        }
      }
    });

    this.addAuditLog('SCHEDULE_ENTRY_CREATED', `Scheduled festival programme ${newSchedule.programmeTitle} at ${newSchedule.stage} on ${newSchedule.date} by ${adminUser}`);
    this.saveData();
    this._notify();
    syncScheduleToFirebase(newSchedule).catch(e => console.warn('Firebase sync warning:', e));
    return { success: true, schedule: newSchedule, conflicts: conflictCheck.conflicts };
  }

  updateProgrammeSchedule(id, updateData, { overrideConflicts = false, adminUser = 'Super Admin' } = {}) {
    const schedule = (this.data.programmeSchedules || []).find(s => s.id === id);
    if (!schedule) throw new Error('Schedule entry not found.');

    const candidate = { ...schedule, ...updateData };

    const conflictCheck = this.detectScheduleConflicts(candidate, id);
    if (conflictCheck.hasErrors && !overrideConflicts) {
      const errorMsgs = conflictCheck.conflicts.filter(c => c.severity === 'error').map(c => c.message).join(' | ');
      throw new Error(`Schedule Conflict Detected: ${errorMsgs}`);
    }

    if (updateData.date) schedule.date = updateData.date.trim();
    if (updateData.startTime !== undefined) schedule.startTime = updateData.startTime ? formatTime24To12(updateData.startTime.trim()) : null;
    if (updateData.endTime !== undefined) schedule.endTime = updateData.endTime ? formatTime24To12(updateData.endTime.trim()) : null;
    if (updateData.startTime !== undefined || updateData.endTime !== undefined) {
      schedule.timeRange = schedule.endTime ? `${schedule.startTime} – ${schedule.endTime}` : (schedule.startTime || schedule.time || null);
    }
    if (updateData.stage !== undefined || updateData.venue !== undefined) {
      const nextStage = updateData.stage !== undefined ? updateData.stage : updateData.venue;
      const cleanStage = nextStage ? String(nextStage).trim() : null;
      schedule.stage = cleanStage;
      schedule.venue = cleanStage;
    }
    if (updateData.stageId !== undefined) schedule.stageId = updateData.stageId ? String(updateData.stageId).trim() : null;
    if (updateData.coordinatorName !== undefined) schedule.coordinatorName = updateData.coordinatorName.trim();
    if (updateData.coordinatorPhone !== undefined) schedule.coordinatorPhone = updateData.coordinatorPhone.trim();
    if (updateData.notes !== undefined) schedule.notes = updateData.notes.trim();
    if (updateData.status) schedule.status = updateData.status;
    if (updateData.isPublished !== undefined) schedule.isPublished = Boolean(updateData.isPublished);

    if (Array.isArray(updateData.assignedGuestIds)) {
      schedule.assignedGuestIds = Array.from(new Set(updateData.assignedGuestIds));
    }

    if (updateData.customProgrammeTitle && String(updateData.customProgrammeTitle).trim()) {
      const nextTitle = String(updateData.customProgrammeTitle).trim();
      schedule.programmeTitle = nextTitle;
      schedule.title = nextTitle;
    }
    if (updateData.programmeCategory && String(updateData.programmeCategory).trim()) {
      schedule.category = String(updateData.programmeCategory).trim();
      schedule.categoryCode = schedule.category.slice(0, 3).toUpperCase();
    }

    schedule.isOfficialFestivalEvent = true;
    schedule.isNonCompetitionProgramme = true;
    schedule.scheduleManuallyEdited = true;
    schedule.updatedAt = new Date().toISOString();

    // Sync to parent non-competition programme without touching Competition Management
    const prog = (this.data.festivalProgrammes || []).find(p => p.id === schedule.programmeId);
    if (prog) {
      prog.title = schedule.programmeTitle;
      prog.category = schedule.category;
      prog.date = schedule.date;
      prog.time = schedule.timeRange;
      prog.startTime = schedule.startTime;
      prog.endTime = schedule.endTime;
      prog.venue = schedule.stage;
      prog.status = schedule.status;
      if (schedule.assignedGuestIds) prog.assignedGuestIds = schedule.assignedGuestIds;
      prog.updatedAt = new Date().toISOString();
    }

    this.addAuditLog('SCHEDULE_ENTRY_UPDATED', `Updated festival programme schedule for ${schedule.programmeTitle} (${schedule.id}) by ${adminUser}`);
    this.saveData();
    this._notify();
    syncScheduleToFirebase(schedule).catch(e => console.warn('Firebase sync warning:', e));
    return { success: true, schedule, conflicts: conflictCheck.conflicts };
  }

  completeProgrammeSchedule(id, adminUser = 'Super Admin') {
    return this.updateProgrammeSchedule(id, { status: 'Completed' }, { overrideConflicts: true, adminUser });
  }

  cancelProgrammeSchedule(id, reason = '', adminUser = 'Super Admin') {
    const schedule = (this.data.programmeSchedules || []).find(s => s.id === id);
    if (!schedule) throw new Error('Schedule entry not found.');

    schedule.status = 'Cancelled';
    schedule.cancellationReason = reason || 'Session cancelled by festival secretariat.';
    schedule.scheduleManuallyEdited = true;
    schedule.updatedAt = new Date().toISOString();

    const prog = (this.data.programmes || []).find(p => p.id === schedule.programmeId);
    if (prog) {
      prog.status = 'Cancelled';
      prog.updatedAt = new Date().toISOString();
    }

    this.addAuditLog('SCHEDULE_ENTRY_CANCELLED', `Cancelled schedule for ${schedule.programmeTitle} (${schedule.id}): ${reason} by ${adminUser}`);
    this.saveData();
    syncScheduleToFirebase(schedule).catch(e => console.warn('Firebase sync warning:', e));
    return { success: true, schedule };
  }

  rescheduleProgramme(id, { newDate, newStartTime, newEndTime, newVenue, reason }, { overrideConflicts = false, adminUser = 'Super Admin' } = {}) {
    const updatePayload = {
      date: newDate,
      startTime: newStartTime,
      endTime: newEndTime,
      stage: newVenue,
      status: 'Rescheduled',
      notes: reason ? `Rescheduled: ${reason}` : 'Rescheduled session.'
    };
    return this.updateProgrammeSchedule(id, updatePayload, { overrideConflicts, adminUser });
  }

  archiveProgrammeSchedule(id, adminUser = 'Super Admin') {
    const schedule = (this.data.programmeSchedules || []).find(s => s.id === id);
    if (!schedule) throw new Error('Schedule entry not found.');

    schedule.isArchived = true;
    schedule.scheduleManuallyEdited = true;
    schedule.updatedAt = new Date().toISOString();

    this.addAuditLog('SCHEDULE_ENTRY_ARCHIVED', `Archived schedule entry for ${schedule.programmeTitle} (${schedule.id}) by ${adminUser}`);
    this.saveData();
    syncScheduleToFirebase(schedule).catch(e => console.warn('Firebase sync warning:', e));
    return { success: true };
  }

  deleteProgrammeSchedule(id, { force = false, adminUser = 'Super Admin' } = {}) {
    const schedule = (this.data.programmeSchedules || []).find(s => s.id === id);
    if (!schedule) throw new Error('Schedule entry not found.');

    this.data.programmeSchedules = (this.data.programmeSchedules || []).filter(s => s.id !== id);
    this.addAuditLog('SCHEDULE_ENTRY_DELETED', `Deleted schedule entry ${id} by ${adminUser}`);
    this.saveData();
    deleteScheduleFromFirebase(id).catch(e => console.warn('Firebase sync warning:', e));
    return { success: true };
  }

  getPublicProgrammeSchedule({ date = null, includeScheduledCompetitions = false } = {}) {
    const festivalEvents = this.getProgrammeSchedules({
      includeArchived: false,
      includePrivate: false
    })
      .filter(s => s.isPublished !== false && s.status !== 'Cancelled' && !this.isCompetitionRecord(s))
      .map(s => ({
        ...s,
        entrySource: 'festival_event',
        day: s.day || (String(s.date).includes('21') ? 'Day 01' : String(s.date).includes('22') ? 'Day 02' : 'Day 03'),
        startTime: s.startTime || s.time || null,
        endTime: s.endTime || null,
        timeRange: s.endTime ? `${s.startTime} – ${s.endTime}` : (s.startTime || s.time || null),
        venue: s.venue || s.stage || null
      }));

    // Merge only officially scheduled competitions (never invent dates/times/venues)
    const scheduledCompetitions = includeScheduledCompetitions
      ? (this.data.programmeAssignments || [])
          .filter(c => c.scheduleManuallyConfigured && c.date && c.time && c.status !== 'Draft' && c.status !== 'Cancelled')
          .map(c => ({
            id: c.id,
            programmeId: c.competitionId || c.id,
            code: c.competitionCode || c.code,
            programmeCode: c.competitionCode || c.code,
            title: c.competitionTitle || c.title || c.name,
            programmeTitle: c.competitionTitle || c.title || c.name,
            malayalamTitle: c.malayalamTitle || '',
            category: c.category || 'Competition',
            classification: c.classification || 'Stage',
            type: c.type || 'Individual',
            day: String(c.date).includes('21') ? 'Day 01' : String(c.date).includes('22') ? 'Day 02' : 'Day 03',
            date: c.date,
            startTime: c.startTime || c.time,
            endTime: c.endTime || null,
            timeRange: c.endTime ? `${c.startTime || c.time} – ${c.endTime}` : (c.startTime || c.time),
            stage: c.venue || c.stage || null,
            venue: c.venue || c.stage || null,
            status: c.status || 'Scheduled',
            desc: c.description || '',
            entrySource: 'competition',
            isPublished: true
          }))
      : [];

    let list = [...festivalEvents, ...scheduledCompetitions];

    if (date) {
      if (date === 'day1' || String(date).includes('21')) {
        list = list.filter(s => String(s.date).includes('21'));
      } else if (date === 'day2' || String(date).includes('22')) {
        list = list.filter(s => String(s.date).includes('22'));
      } else if (date === 'day3' || String(date).includes('23')) {
        list = list.filter(s => String(s.date).includes('23'));
      } else {
        list = list.filter(s => s.date === date);
      }
    }

    const dayOrder = (d) => (String(d).includes('21') ? 1 : String(d).includes('22') ? 2 : 3);
    list.sort((a, b) => {
      const doDiff = dayOrder(a.date) - dayOrder(b.date);
      if (doDiff !== 0) return doDiff;
      return (this._parseTimeToMinutes(a.startTime || a.time) ?? 9999) - (this._parseTimeToMinutes(b.startTime || b.time) ?? 9999);
    });

    return list;
  }

  addStudentToTeam({ teamId, studentId, competitionCategory }) {
    const team = this.data.teams.find(t => t.id === teamId);
    if (!team) throw new Error('Selected team was not found.');

    const student = this.data.registeredStudents.find(s => s.id === studentId);
    if (!student) throw new Error('Selected student was not found in registry.');

    if (team.students.some(s => s.id === studentId)) {
      throw new Error(`Student ${student.name} (${student.chestNo}) is already a registered member of ${team.name}.`);
    }

    const newAssignment = {
      id: student.id,
      chestNo: student.chestNo,
      name: student.name,
      category: student.classCategory,
      compCategory: competitionCategory || 'General',
      events: []
    };

    team.students.push(newAssignment);
    team.members = team.students.length;
    student.teamId = team.id;
    student.teamName = team.name;

    this.saveData();
    return { success: true, team, student: newAssignment };
  }

  // =========================================================================
  // STUDENT MANAGEMENT METHODS & REAL-TIME CRUD (Step 03 - Complete Functional Development)
  // =========================================================================

  getStudentStats() {
    const students = this.data.registeredStudents || [];
    const totalStudents = students.length;
    const activeStudents = students.filter(s => s.status !== 'Inactive').length;
    const inactiveStudents = students.filter(s => s.status === 'Inactive').length;
    const assignedStudents = students.filter(s => s.teamId && s.teamId !== 'Unassigned').length;
    const unassignedStudents = students.filter(s => !s.teamId || s.teamId === 'Unassigned').length;

    // Count competition registrations across all programmes
    let competitionRegistrations = 0;
    (this.data.programmeAssignments || []).forEach(prog => {
      if (Array.isArray(prog.participants)) {
        competitionRegistrations += prog.participants.length;
      }
    });

    // Count pending participants or registrations
    const pendingRegistrations = unassignedStudents;

    // Official 3 Student Categories: Senior, Junior, Sub Junior
    const categoryBreakdown = {
      Senior: students.filter(s => normalizeCategoryName(s.classCategory) === 'Senior').length,
      Junior: students.filter(s => normalizeCategoryName(s.classCategory) === 'Junior').length,
      SubJunior: students.filter(s => normalizeCategoryName(s.classCategory) === 'Sub Junior').length
    };

    // Team-wise distribution
    const teams = this.getTeams();
    const teamDistribution = teams.map(t => {
      return {
        teamId: t.id,
        teamName: t.name,
        color: t.color,
        code: t.code,
        count: t.members || (Array.isArray(t.students) ? t.students.length : 0),
        leader: t.leader
      };
    });

    return {
      totalStudents,
      seniorCount: categoryBreakdown.Senior,
      juniorCount: categoryBreakdown.Junior,
      subJuniorCount: categoryBreakdown.SubJunior,
      activeStudents,
      inactiveStudents,
      assignedStudents,
      unassignedStudents,
      competitionRegistrations,
      pendingRegistrations,
      categoryBreakdown,
      teamDistribution
    };
  }

  getStudents({
    query = '',
    team = 'all',
    category = 'all',
    status = 'all',
    sortBy = 'name',
    sortOrder = 'asc'
  } = {}) {
    let list = (this.data.registeredStudents || []).map(s => {
      // Normalize defaults
      const normalized = {
        id: s.id,
        chestNo: s.chestNo,
        name: s.name,
        classCategory: s.classCategory || 'General',
        teamId: s.teamId || null,
        teamName: s.teamName || (s.teamId ? (this.data.teams.find(t => t.id === s.teamId)?.name || 'Team') : 'Unassigned'),
        dob: s.dob || '2007-01-01',
        institution: s.institution || 'Dalailussunna Dars, Ayiroor',
        phone: s.phone || '+91 98471 00000',
        email: s.email || `${(s.name || 'student').toLowerCase().replace(/[^a-z0-9]/g, '')}@dalanzia.org`,
        status: s.status || 'Active',
        gender: s.gender || 'Male',
        registeredAt: s.registeredAt || '2026-11-01'
      };

      // Calculate registered events and prizes
      const events = (this.data.programmeAssignments || []).filter(p =>
        Array.isArray(p.participants) && p.participants.some(pt => pt.studentId === s.id || pt.chestNo === s.chestNo)
      );

      const prizes = (this.data.resultPosters || []).filter(pos =>
        (pos.firstPrize && (pos.firstPrize.chestNo === s.chestNo || pos.firstPrize.studentId === s.id)) ||
        (pos.secondPrize && (pos.secondPrize.chestNo === s.chestNo || pos.secondPrize.studentId === s.id)) ||
        (pos.thirdPrize && (pos.thirdPrize.chestNo === s.chestNo || pos.thirdPrize.studentId === s.id))
      );

      let totalPoints = 0;
      prizes.forEach(pos => {
        if (pos.firstPrize && (pos.firstPrize.chestNo === s.chestNo || pos.firstPrize.studentId === s.id)) totalPoints += (pos.firstPrize.points || 0);
        if (pos.secondPrize && (pos.secondPrize.chestNo === s.chestNo || pos.secondPrize.studentId === s.id)) totalPoints += (pos.secondPrize.points || 0);
        if (pos.thirdPrize && (pos.thirdPrize.chestNo === s.chestNo || pos.thirdPrize.studentId === s.id)) totalPoints += (pos.thirdPrize.points || 0);
      });

      return {
        ...normalized,
        registeredEventsCount: events.length,
        prizesCount: prizes.length,
        totalPoints
      };
    });

    // Apply search filter
    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.chestNo.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.teamName.toLowerCase().includes(q)
      );
    }

    // Apply team filter
    if (team && team !== 'all') {
      if (team === 'unassigned') {
        list = list.filter(s => !s.teamId || s.teamId === 'Unassigned');
      } else {
        list = list.filter(s => s.teamId === team);
      }
    }

    // Apply category filter
    if (category && category !== 'all') {
      const targetCat = category.toLowerCase().replace(/[\s-_]/g, '');
      list = list.filter(s => (s.classCategory || '').toLowerCase().replace(/[\s-_]/g, '') === targetCat);
    }

    // Apply status filter
    if (status && status !== 'all') {
      list = list.filter(s => s.status.toLowerCase() === status.toLowerCase());
    }

    // Sort
    list.sort((a, b) => {
      let valA = a[sortBy] ?? '';
      let valB = b[sortBy] ?? '';
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return sortOrder === 'desc' ? 1 : -1;
      if (valA > valB) return sortOrder === 'desc' ? -1 : 1;
      return 0;
    });

    return list;
  }

  getStudentById(id) {
    const student = this.data.registeredStudents.find(s => s.id === id || s.chestNo === id);
    if (!student) return null;

    const team = student.teamId ? this.data.teams.find(t => t.id === student.teamId) : null;

    // Get all competitions this student is enrolled in
    const competitions = (this.data.programmeAssignments || []).filter(p =>
      Array.isArray(p.participants) && p.participants.some(pt => pt.studentId === student.id || pt.chestNo === student.chestNo)
    ).map(p => {
      const ptInfo = p.participants.find(pt => pt.studentId === student.id || pt.chestNo === student.chestNo);
      return {
        id: p.id,
        competitionId: p.competitionId,
        competitionCode: p.competitionCode,
        competitionTitle: p.competitionTitle,
        category: p.category,
        venue: p.venue,
        date: p.date,
        time: p.time,
        status: p.status,
        isPublished: p.isPublished,
        registeredChestNo: ptInfo?.chestNo || student.chestNo
      };
    });

    // Get all results / awards
    const results = [];
    (this.data.resultPosters || []).forEach(pos => {
      const checkPrize = (prize, rankLabel) => {
        if (!prize) return;
        if (prize.studentId === student.id || prize.chestNo === student.chestNo || prize.name === student.name) {
          results.push({
            posterId: pos.id,
            competitionCode: pos.competitionCode,
            competitionTitle: pos.competitionTitle,
            category: pos.category,
            rank: rankLabel,
            score: prize.score,
            points: prize.points,
            publishedAt: pos.publishedAt
          });
        }
      };
      checkPrize(pos.firstPrize, '1st Place (Gold)');
      checkPrize(pos.secondPrize, '2nd Place (Silver)');
      checkPrize(pos.thirdPrize, '3rd Place (Bronze)');
    });

    const totalPointsWon = results.reduce((acc, r) => acc + (r.points || 0), 0);

    return {
      ...student,
      team,
      competitions,
      results,
      totalPointsWon
    };
  }

  normalizeClassCategory(category) {
    if (!category) return 'Senior';
    const c = category.toString().trim().toLowerCase().replace(/[\s-_]/g, '');
    if (c === 'senior') return 'Senior';
    if (c === 'junior') return 'Junior';
    if (c === 'subjunior' || c === 'minor') return 'Sub Junior';
    return 'Senior';
  }

  generateStudentEmail(name, excludeStudentId = null) {
    if (!name || !name.trim()) return '';
    let clean = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '.');
    if (!clean) clean = 'student';

    let candidate = `${clean}@dalanzia.org`;
    const existingEmails = new Set(
      (this.data.registeredStudents || [])
        .filter(s => s.id !== excludeStudentId && s.email)
        .map(s => s.email.toLowerCase())
    );

    if (!existingEmails.has(candidate.toLowerCase())) {
      return candidate;
    }

    let suffix = 2;
    while (existingEmails.has(`${clean}.${suffix}@dalanzia.org`)) {
      suffix++;
    }
    return `${clean}.${suffix}@dalanzia.org`;
  }

  generateChestNumber() {
    let maxChestNum = 100;
    (this.data.registeredStudents || []).forEach(s => {
      const match = (s.chestNo || '').match(/C-(\d+)/i);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n >= maxChestNum) maxChestNum = n;
      }
    });
    let nextCandidate = maxChestNum + 1;
    let autoChest = `C-${nextCandidate}`;
    const existing = new Set((this.data.registeredStudents || []).map(s => (s.chestNo || '').toUpperCase()));
    while (existing.has(autoChest.toUpperCase())) {
      nextCandidate++;
      autoChest = `C-${nextCandidate}`;
    }
    return autoChest;
  }

  _assertStudentWriteAuthority(actorInfo = {}) {
    const role = String(actorInfo?.role || actorInfo?.portalRole || '').toUpperCase();
    const allowed = ['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER', 'CONVENER'];
    if (!allowed.includes(role)) {
      throw new Error('Unauthorized: Only Main Admin or Convener can add, edit, or delete master student records.');
    }
    return actorInfo?.name || actorInfo?.user || (role === 'CONVENER' ? 'Festival Convener' : 'Main Admin');
  }

  _syncTeamsRosterFromStudents(targetData = this.data) {
    (targetData.teams || []).forEach(team => {
      const assigned = (targetData.registeredStudents || []).filter(s => s.teamId === team.id);
      const seenIds = new Set();
      const uniqueStudents = [];
      for (const s of assigned) {
        if (!seenIds.has(s.id)) {
          seenIds.add(s.id);
          uniqueStudents.push({
            id: s.id,
            chestNo: s.chestNo,
            name: s.name,
            category: s.classCategory,
            classCategory: s.classCategory,
            isLeader: s.isLeader || false,
            isAsstLeader: s.isAsstLeader || false,
            role: s.role || null,
            compCategory: 'General',
            events: s.events || []
          });
        }
      }
      team.students = uniqueStudents;
      team.members = uniqueStudents.length;
    });
  }

  _mergeCloudStudentsIntoData(targetData = this.data, cloudStudents = []) {
    if (!targetData || !Array.isArray(cloudStudents) || cloudStudents.length === 0) return false;
    // Any active student document returned by Firestore overrides stale local deletedStudentIds caches
    const cloudIdsSet = new Set(cloudStudents.map(cs => cs?.id).filter(Boolean));
    if (Array.isArray(targetData.deletedStudentIds) && targetData.deletedStudentIds.length > 0) {
      targetData.deletedStudentIds = targetData.deletedStudentIds.filter(id => !cloudIdsSet.has(id));
    }
    const deletedSet = new Set(targetData.deletedStudentIds || []);
    const mergedMap = new Map();

    // Seed baseline + existing local students first so partial cloud snapshots never erase unseeded records
    INITIAL_REGISTERED_STUDENTS.forEach(initS => {
      if (initS && initS.id && !deletedSet.has(initS.id)) {
        mergedMap.set(initS.id, { ...initS });
      }
    });
    (targetData.registeredStudents || []).forEach(localS => {
      if (localS && localS.id && !deletedSet.has(localS.id)) {
        mergedMap.set(localS.id, { ...(mergedMap.get(localS.id) || {}), ...localS });
      }
    });

    const normCloudTeamName = (teamId, rawName = '') => {
      const s = String(rawName || '').trim().toLowerCase();
      if (teamId === 'team-1' || s.includes('dazzler') || (s.includes('victoria') || s.includes('najmova'))) return 'NAJMOVA';
      if (teamId === 'team-2' || s.includes('dynamo') || (s.includes('phoenix') || s.includes('hikmora'))) return 'HIKMORA';
      return rawName ? String(rawName).trim() : '';
    };

    let changed = false;
    cloudStudents.forEach(cs => {
      if (!cs || !cs.id || deletedSet.has(cs.id)) return;
      const prev = mergedMap.get(cs.id);
      const resolvedTeamId = cs.teamId || prev?.teamId || 'team-1';
      const resolvedTeamName = normCloudTeamName(resolvedTeamId, cs.teamName || prev?.teamName) || (resolvedTeamId === 'team-1' ? 'NAJMOVA' : 'HIKMORA');
      if (!prev) {
        mergedMap.set(cs.id, { ...cs, teamId: resolvedTeamId, teamName: resolvedTeamName });
        changed = true;
      } else {
        const next = {
          ...prev,
          ...cs,
          id: prev.id,
          teamId: resolvedTeamId,
          teamName: resolvedTeamName,
          classCategory: normalizeCategoryName(cs.classCategory || prev.classCategory, { migrateLegacy: true })
        };
        if (
          prev.name !== next.name ||
          prev.chestNo !== next.chestNo ||
          prev.teamId !== next.teamId ||
          prev.teamName !== next.teamName ||
          prev.classCategory !== next.classCategory ||
          prev.status !== next.status ||
          prev.phone !== next.phone ||
          prev.email !== next.email
        ) {
          changed = true;
        }
        mergedMap.set(cs.id, next);
      }
    });

    const nextList = Array.from(mergedMap.values());
    if (changed || nextList.length !== (targetData.registeredStudents || []).length) {
      targetData.registeredStudents = nextList;
      targetData._studentsSyncedFromFirebase = true;
      this._syncTeamsRosterFromStudents(targetData);
      // Propagate any cloud-synced student metadata changes to in-memory allocations & rosters
      const byId = new Map(nextList.map(s => [s.id, s]));
      let allocChanged = false;
      (targetData.studentProgrammeAllocations || []).forEach(a => {
        const stu = byId.get(a.studentId);
        if (stu && (a.studentName !== stu.name || a.chestNo !== stu.chestNo || a.teamId !== stu.teamId || a.teamName !== stu.teamName || a.category !== stu.classCategory)) {
          a.studentName = stu.name;
          a.chestNo = stu.chestNo;
          a.teamId = stu.teamId;
          a.teamName = stu.teamName;
          a.category = stu.classCategory;
          allocChanged = true;
        }
      });
      if (allocChanged) {
        this._rebuildProgrammeParticipantsFromAllocations(targetData);
      }
      return true;
    }
    return false;
  }

  async refreshStudentsFromFirebase(scope = {}) {
    const res = await fetchStudentsFromFirebase(scope);
    if (!res.success) {
      throw new Error(res.error || 'Failed to load students from Firebase.');
    }
    if (Array.isArray(res.students) && res.students.length > 0) {
      this._mergeCloudStudentsIntoData(this.data, res.students);
      this.saveData();
    }
    return { success: true, count: (this.data.registeredStudents || []).length, students: this.data.registeredStudents };
  }

  async updateStudentPhone(studentId, phone, actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    return this.updateStudent(studentId, { phone: (phone || '').trim() }, actorInfo);
  }

  async addStudent(studentData, actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    const actorName = this._assertStudentWriteAuthority(actorInfo);
    if (!studentData.name || studentData.name.trim() === '') {
      throw new Error('Student Full Name is required.');
    }

    let nextNum = 1001;
    (this.data.registeredStudents || []).forEach(s => {
      const match = (s.id || '').match(/STU-(\d+)/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n >= nextNum) nextNum = n + 1;
      }
    });
    const autoId = `STU-${nextNum}`;

    let autoChest = studentData.chestNo ? studentData.chestNo.trim().toUpperCase() : '';
    if (!autoChest) {
      autoChest = this.generateChestNumber();
    } else if ((this.data.registeredStudents || []).some(s => (s.chestNo || '').toUpperCase() === autoChest)) {
      throw new Error(`Chest Number ${autoChest} is already allocated to another registered student.`);
    }

    let email = (studentData.email || '').trim();
    if (!email) {
      email = this.generateStudentEmail(studentData.name);
    }

    const normalizedCategory = this.normalizeClassCategory(studentData.classCategory);
    const assignedTeam = studentData.teamId && studentData.teamId !== 'Unassigned'
      ? this.data.teams.find(t => t.id === studentData.teamId)
      : null;

    const newStudent = {
      id: autoId,
      chestNo: autoChest,
      name: studentData.name.trim(),
      classCategory: normalizedCategory,
      teamId: assignedTeam ? assignedTeam.id : null,
      teamName: assignedTeam ? assignedTeam.name : 'Unassigned',
      dob: studentData.dob || '2008-05-15',
      institution: (studentData.institution || '').trim() || 'Dalailussunna Dars, Ayiroor',
      phone: (studentData.phone || '').trim(),
      email,
      status: studentData.status || 'Active',
      gender: studentData.gender || 'Male',
      registeredAt: new Date().toISOString().split('T')[0],
      studentManuallyEdited: true,
      updatedBy: actorName
    };

    // Wait for confirmed Firebase save BEFORE mutating local state
    const fbRes = await syncStudentToFirebase(newStudent);
    if (!fbRes || !fbRes.success) {
      throw new Error(fbRes?.error || 'Failed to save new student to Firebase. Please check network/permissions.');
    }

    if (!Array.isArray(this.data.registeredStudents)) this.data.registeredStudents = [];
    this.data.registeredStudents.push(newStudent);
    if (Array.isArray(this.data.deletedStudentIds)) {
      this.data.deletedStudentIds = this.data.deletedStudentIds.filter(id => id !== newStudent.id);
    }
    this._syncTeamsRosterFromStudents(this.data);
    this.addAuditLog(
      'STUDENT_REGISTERED',
      `Registered student ${newStudent.name} (${newStudent.chestNo}) in category ${newStudent.classCategory}${assignedTeam ? ` assigned to ${assignedTeam.name}` : ''}`,
      actorName
    );
    this.saveData();
    return { success: true, student: newStudent };
  }

  async updateStudent(studentId, updateFields, actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    const actorName = this._assertStudentWriteAuthority(actorInfo);
    if (!studentId || !String(studentId).trim()) {
      throw new Error('Missing permanent student ID.');
    }
    const list = Array.isArray(this.data.registeredStudents) ? this.data.registeredStudents : [];
    let idx = list.findIndex(s => s.id === studentId);
    if (idx === -1) {
      idx = list.findIndex(s => s.chestNo === studentId);
    }
    if (idx === -1) throw new Error('Student record not found.');

    const original = list[idx];
    const candidate = JSON.parse(JSON.stringify(original));
    const { id: _immutableId, uid: _immutableUid, staffUid: _immutableStaffUid, ...safeFields } = updateFields || {};

    if (safeFields.name !== undefined) {
      const trimmedName = String(safeFields.name || '').trim();
      if (!trimmedName) {
        throw new Error('Student Full Name cannot be empty.');
      }
      candidate.name = trimmedName;
    }

    if (safeFields.chestNo !== undefined) {
      const newChest = String(safeFields.chestNo || '').trim().toUpperCase();
      if (!newChest) {
        throw new Error('Chest Number cannot be empty.');
      }
      if (newChest !== (candidate.chestNo || '').toUpperCase()) {
        if (list.some(s => s.id !== candidate.id && (s.chestNo || '').toUpperCase() === newChest)) {
          throw new Error(`Chest Number ${newChest} is already assigned to another student.`);
        }
        candidate.chestNo = newChest;
      }
    }

    if (safeFields.teamId !== undefined && safeFields.teamId !== candidate.teamId) {
      if (safeFields.teamId && safeFields.teamId !== 'Unassigned') {
        const newTeam = this.data.teams.find(t => t.id === safeFields.teamId);
        candidate.teamId = newTeam ? newTeam.id : null;
        candidate.teamName = newTeam ? newTeam.name : 'Unassigned';
      } else {
        candidate.teamId = null;
        candidate.teamName = 'Unassigned';
      }
    }

    if (safeFields.classCategory !== undefined && String(safeFields.classCategory).trim() !== '') {
      candidate.classCategory = this.normalizeClassCategory(safeFields.classCategory);
    }
    if (safeFields.dob) candidate.dob = safeFields.dob;
    if (safeFields.institution !== undefined && String(safeFields.institution).trim() !== '') {
      candidate.institution = String(safeFields.institution).trim();
    }
    if (safeFields.phone !== undefined) candidate.phone = String(safeFields.phone || '').trim();
    if (safeFields.email !== undefined) candidate.email = String(safeFields.email || '').trim();
    if (safeFields.status) candidate.status = safeFields.status;
    if (safeFields.gender) candidate.gender = safeFields.gender;

    // Strictly lock permanent identifiers so edits can never delete/recreate/duplicate a student
    candidate.id = original.id;
    if (original.uid) candidate.uid = original.uid;
    if (original.staffUid) candidate.staffUid = original.staffUid;
    candidate.registeredAt = original.registeredAt;
    candidate.studentManuallyEdited = true;
    candidate.updatedBy = actorName;

    // Non-destructive update against existing permanent Firestore document ID
    const fbRes = await syncStudentToFirebase(candidate);
    if (!fbRes || !fbRes.success) {
      throw new Error(fbRes?.error || 'Failed to save student update to Firebase. Please check network/permissions.');
    }

    this.data.registeredStudents[idx] = candidate;
    if (Array.isArray(this.data.deletedStudentIds)) {
      this.data.deletedStudentIds = this.data.deletedStudentIds.filter(id => id !== candidate.id);
    }
    this._syncTeamsRosterFromStudents(this.data);

    // Sync updated student metadata inside active allocations & Firebase allocation docs
    const updatedAllocsToSync = [];
    (this.data.studentProgrammeAllocations || []).forEach(a => {
      if (a.studentId === candidate.id) {
        const allocMetaChanged =
          a.studentName !== candidate.name ||
          a.chestNo !== candidate.chestNo ||
          a.teamId !== candidate.teamId ||
          a.teamName !== candidate.teamName ||
          a.category !== candidate.classCategory;
        a.studentName = candidate.name;
        a.chestNo = candidate.chestNo;
        a.teamId = candidate.teamId;
        a.teamName = candidate.teamName;
        a.category = candidate.classCategory;
        if (allocMetaChanged) {
          a.updatedBy = actorName;
          a.updatedAt = new Date().toISOString();
          updatedAllocsToSync.push(a);
        }
      }
    });
    this._rebuildProgrammeParticipantsFromAllocations(this.data);

    if (updatedAllocsToSync.length > 0) {
      await Promise.allSettled(updatedAllocsToSync.map(a => syncStudentProgrammeAllocationToFirebase(a)));
    }

    const logDetails = original.name !== candidate.name
      ? `Updated student spelling/profile for ${original.name} -> ${candidate.name} (${candidate.id}, ${candidate.chestNo})`
      : `Updated student profile for ${candidate.name} (${candidate.id}, ${candidate.chestNo})`;
    this.addAuditLog('STUDENT_UPDATED', logDetails, actorName);
    syncTeamAuditLogToFirebase({
      id: `LOG-STU-UPD-${candidate.id}-${Date.now()}`,
      action: 'STUDENT_UPDATED',
      studentId: candidate.id,
      previousName: original.name,
      newName: candidate.name,
      performedBy: actorName,
      details: logDetails,
      timestamp: new Date().toISOString()
    }).catch(() => {});

    this.saveData();
    return { success: true, student: candidate };
  }

  async deleteStudent(studentId, force = false, actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    const actorName = this._assertStudentWriteAuthority(actorInfo);
    const student = (this.data.registeredStudents || []).find(s => s.id === studentId);
    if (!student) throw new Error('Student record not found.');

    const hasPrizes = (this.data.resultPosters || []).some(pos =>
      (pos.firstPrize && (pos.firstPrize.chestNo === student.chestNo || pos.firstPrize.studentId === student.id)) ||
      (pos.secondPrize && (pos.secondPrize.chestNo === student.chestNo || pos.secondPrize.studentId === student.id)) ||
      (pos.thirdPrize && (pos.thirdPrize.chestNo === student.chestNo || pos.thirdPrize.studentId === student.id))
    );

    if (hasPrizes && !force) {
      throw new Error(`Cannot delete student ${student.name} (${student.chestNo}) because they hold official published results. Confirm force deletion to proceed.`);
    }

    // Wait for confirmed Firebase delete BEFORE removing locally
    const delRes = await deleteStudentFromFirebase(student.id);
    if (!delRes || !delRes.success) {
      throw new Error(delRes?.error || 'Failed to delete student from Firebase. Please check network/permissions.');
    }

    // Delete only this student's linked programme allocations cleanly
    const ownAllocs = (this.data.studentProgrammeAllocations || []).filter(a => a.studentId === student.id);
    for (const alloc of ownAllocs) {
      await deleteStudentProgrammeAllocationFromFirebase(alloc.id);
    }
    this.data.studentProgrammeAllocations = (this.data.studentProgrammeAllocations || []).filter(a => a.studentId !== student.id);

    if (!Array.isArray(this.data.deletedStudentIds)) this.data.deletedStudentIds = [];
    if (!this.data.deletedStudentIds.includes(student.id)) {
      this.data.deletedStudentIds.push(student.id);
    }

    this.data.registeredStudents = this.data.registeredStudents.filter(s => s.id !== student.id);
    this._syncTeamsRosterFromStudents(this.data);
    this._rebuildProgrammeParticipantsFromAllocations(this.data);

    this.addAuditLog(
      'STUDENT_DELETED',
      `Permanently deleted student ${student.name} (${student.chestNo}) from Firebase registry and associated teams`,
      actorName
    );
    this.saveData();
    return { success: true };
  }

  bulkAssignStudents(studentIds, teamId) {
    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      throw new Error('Please select at least one student.');
    }
    const team = teamId && teamId !== 'Unassigned' ? this.data.teams.find(t => t.id === teamId) : null;

    let updatedCount = 0;
    studentIds.forEach(id => {
      try {
        this.updateStudent(id, { teamId: team ? team.id : null });
        updatedCount++;
      } catch (e) {
        console.error(`Failed to assign student ${id}:`, e);
      }
    });

    this.addAuditLog(
      'BULK_STUDENT_ASSIGNMENT',
      `Assigned ${updatedCount} students to ${team ? team.name : 'Unassigned pool'}`
    );
    this.saveData();
    return { success: true, count: updatedCount };
  }

  // =========================================================================
  // COMPETITION MANAGEMENT METHODS & REAL-TIME CRUD (Step 04 - Complete Functional Development)
  // =========================================================================

  getCompetitionStats() {
    const competitions = this.data.programmeAssignments || [];
    const totalCompetitions = competitions.length;

    const stageCount = competitions.filter(c =>
      normalizeClassification(c.classification || c.format, c.category) === 'Stage'
    ).length;

    const offStageCount = competitions.filter(c =>
      normalizeClassification(c.classification || c.format, c.category) === 'Off Stage'
    ).length;

    const generalCount = competitions.filter(c =>
      normalizeCategoryName(c.category) === 'General' || c.classification === 'General'
    ).length;

    const individualCount = competitions.filter(c => (c.type || 'Individual').toLowerCase() === 'individual').length;
    const groupCount = competitions.filter(c => ['group', 'team', 'general'].includes(String(c.type || '').toLowerCase())).length;

    const activeCount = competitions.filter(c => c.status === 'Ongoing' || c.status === 'In Progress').length;
    const upcomingCount = competitions.filter(c =>
      c.status === 'Upcoming' || c.status === 'Registration Open' || c.status === 'Draft' || c.status === 'Assigned' || c.status === 'Pending Evaluation'
    ).length;
    const completedCount = competitions.filter(c =>
      c.isPublished || c.status === 'Approved' || c.status === 'Verified' || c.status === 'Published'
    ).length;

    let totalParticipants = 0;
    competitions.forEach(c => {
      if (Array.isArray(c.participants)) {
        totalParticipants += c.participants.length;
      }
    });

    const pendingRegistrations = competitions.filter(c =>
      !c.participants || c.participants.length === 0
    ).length;

    // Category breakdown (Sub Junior, Junior, Senior, General)
    const categoryBreakdown = {
      SubJunior: 0,
      Junior: 0,
      Senior: 0,
      General: 0
    };
    competitions.forEach(c => {
      const norm = normalizeCategoryName(c.category, { migrateLegacy: true });
      if (norm === 'Sub Junior') categoryBreakdown.SubJunior++;
      else if (norm === 'Junior') categoryBreakdown.Junior++;
      else if (norm === 'Senior') categoryBreakdown.Senior++;
      else categoryBreakdown.General++;
    });

    // Venue breakdown (only when configured)
    const venueBreakdown = {};
    competitions.forEach(c => {
      const v = c.venue || 'Not Configured';
      venueBreakdown[v] = (venueBreakdown[v] || 0) + 1;
    });

    // Status breakdown
    const statusBreakdown = {};
    competitions.forEach(c => {
      const st = c.status || 'Upcoming';
      statusBreakdown[st] = (statusBreakdown[st] || 0) + 1;
    });

    return {
      totalCompetitions,
      stageCount,
      offStageCount,
      generalCount,
      individualCount,
      groupCount,
      activeCount,
      upcomingCount,
      completedCount,
      totalParticipants,
      pendingRegistrations,
      categoryBreakdown,
      venueBreakdown,
      statusBreakdown,
      charterStats: this.getCharterStats()
    };
  }

  getCompetitions({
    query = '',
    classification = 'all',
    type = 'all',
    category = 'all',
    status = 'all',
    teamId = 'all',
    sortBy = 'order',
    sortOrder = 'asc'
  } = {}) {
    let list = (this.data.programmeAssignments || []).map(c => {
      const assignedJudges = (c.assignedJudgeIds || []).map(jid =>
        (this.data.judges || []).find(j => j.id === jid)
      ).filter(Boolean);

      const participants = Array.isArray(c.participants) ? c.participants : [];
      const registeredCount = participants.length;
      const maxParticipants = c.capacityManuallyConfigured && Number(c.maxParticipants) > 0
        ? Number(c.maxParticipants)
        : (typeof c.maxParticipants === 'number' && c.maxParticipants > 0 && c.scheduleManuallyConfigured ? c.maxParticipants : null);

      const dazzlersParticipants = participants.filter(p => p.teamId === 'team-1');
      const dynamosParticipants = participants.filter(p => p.teamId === 'team-2');

      const submittedEvaluationsCount = (this.data.submittedEvaluations || []).filter(se =>
        se.assignmentId === c.id || se.competitionId === c.competitionId
      ).length;

      const resultPoster = (this.data.resultPosters || []).find(rp =>
        rp.competitionId === c.competitionId || rp.competitionCode === c.competitionCode
      ) || null;

      const tax = resolveCompetitionTaxonomy(c);
      const compCategory = tax.category;
      const compClassification = tax.classification;
      const compType = c.type || (tax.competitionCategory === 'GENERAL' ? 'Group' : 'Individual');
      const isGeneralGroupComp = tax.competitionCategory === 'GENERAL' && (compType === 'Group' || compType === 'Team');
      const hasSchedule = Boolean(c.scheduleManuallyConfigured && (c.venue || c.date || c.time));

      return {
        id: c.id,
        competitionId: c.competitionId || c.id,
        code: c.competitionCode || c.code,
        competitionCode: c.competitionCode || c.code,
        title: c.competitionTitle || c.title || c.name,
        competitionTitle: c.competitionTitle || c.title || c.name,
        order: c.order || 999,
        itemNo: c.itemNo || null,
        classification: compClassification,
        format: compClassification === 'Off Stage' ? 'Off Stage' : 'On Stage',
        category: compCategory,
        competitionCategory: tax.competitionCategory,
        studentAgeCategory: tax.studentAgeCategory,
        type: compType,
        requiredMembers: c.requiredMembers ?? null,
        maxEntriesPerTeam: isGeneralGroupComp
          ? 1
          : (Number(c.maxEntriesPerTeam) > 0
              ? Number(c.maxEntriesPerTeam)
              : ((compType === 'Group' || compType === 'Team') ? 2 : 3)),
        eligibleTeamIds: resolveEligibleTeamIds(c),
        venue: hasSchedule ? (c.venue || null) : null,
        date: hasSchedule ? (c.date || null) : null,
        time: hasSchedule ? (c.time || null) : null,
        scheduleConfigured: hasSchedule,
        totalParticipants: registeredCount,
        registeredCount,
        maxParticipants,
        dazzlersCount: dazzlersParticipants.length,
        dynamosCount: dynamosParticipants.length,
        assignedJudgeIds: c.assignedJudgeIds || [],
        assignedJudgesCount: assignedJudges.length,
        assignedJudges,
        evaluationCriteria: c.evaluationCriteria || [
          { id: 'c1', name: 'Presentation & Fluency', maxMarks: 40 },
          { id: 'c2', name: 'Thematic Rigour', maxMarks: 35 },
          { id: 'c3', name: 'Artistic Execution', maxMarks: 25 }
        ],
        totalMaxMarks: c.totalMaxMarks || 100,
        status: c.status || 'Upcoming',
        isPublished: Boolean(c.isPublished),
        publishedAt: c.publishedAt || null,
        participants,
        rules: c.rules || 'Official Dalenzia Fest 2K26 Charter judging guidelines apply.',
        description: c.description || `Official Dalenzia Fest 2K26 ${compCategory} ${compClassification} competition.`,
        eligibility: c.eligibility || 'NAJMOVA & HIKMORA',
        submittedEvaluationsCount,
        resultPoster
      };
    });

    // Apply Search (Competition name/code, Classification, Category, Venue, OR Participant name/chestNo)
    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(c =>
        (c.title || '').toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.classification || '').toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q) ||
        (c.venue || '').toLowerCase().includes(q) ||
        (c.participants || []).some(p =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.chestNo || '').toLowerCase().includes(q) ||
          (p.studentId || '').toLowerCase().includes(q)
        )
      );
    }

    // Apply Classification Filter (handles 'ON STAGE', 'ON_STAGE', 'On Stage', 'Stage', 'OFF STAGE', 'OFF_STAGE', 'Off Stage', 'General')
    if (classification && classification !== 'all') {
      const clsNorm = String(classification).trim().toLowerCase().replace(/[\s_-]/g, '');
      list = list.filter(c => {
        const val = String(c.classification || c.format || '').trim().toLowerCase().replace(/[\s_-]/g, '');
        const catNorm = normalizeCategoryName(c.category, { migrateLegacy: true }).toLowerCase();
        if (clsNorm === 'onstage' || clsNorm === 'stage') return val === 'stage' || val === 'onstage';
        if (clsNorm === 'offstage') return val === 'offstage';
        if (clsNorm === 'general') return catNorm === 'general' || val === 'general';
        return val === clsNorm;
      });
    }

    // Apply Type Filter
    if (type && type !== 'all') {
      list = list.filter(c => (c.type || '').toLowerCase() === type.toLowerCase());
    }

    // Apply Category Filter
    if (category && category !== 'all') {
      const targetCat = normalizeCategoryName(category, { migrateLegacy: true }).toLowerCase();
      list = list.filter(c => {
        const itemCat = normalizeCategoryName(c.category, { migrateLegacy: true }).toLowerCase();
        if (targetCat === 'students') {
          return itemCat !== 'general';
        }
        return itemCat === targetCat;
      });
    }

    // Apply Team Filter
    if (teamId && teamId !== 'all') {
      list = list.map(c => ({
        ...c,
        participants: (c.participants || []).filter(p => p.teamId === teamId)
      })).filter(c => c.participants.length > 0);
    }

    // Apply Status Filter
    if (status && status !== 'all') {
      if (status === 'Published') {
        list = list.filter(c => c.isPublished || c.status === 'Published' || c.status === 'Approved');
      } else if (status === 'Upcoming') {
        list = list.filter(c => c.status === 'Upcoming' || c.status === 'Registration Open' || c.status === 'Draft' || c.status === 'Assigned' || c.status === 'Scheduled');
      } else if (status === 'Ongoing') {
        list = list.filter(c => c.status === 'Ongoing' || c.status === 'In Progress');
      } else {
        list = list.filter(c => (c.status || '').toLowerCase() === status.toLowerCase());
      }
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === 'order') {
        const diff = (a.order || 999) - (b.order || 999);
        if (diff !== 0) return sortOrder === 'desc' ? -diff : diff;
        return String(a.code || '').localeCompare(String(b.code || ''));
      }
      let valA = a[sortBy] ?? '';
      let valB = b[sortBy] ?? '';
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return sortOrder === 'desc' ? 1 : -1;
      if (valA > valB) return sortOrder === 'desc' ? -1 : 1;
      return (a.order || 999) - (b.order || 999);
    });

    return list;
  }

  getCompetitionById(id) {
    const c = (this.data.programmeAssignments || []).find(item =>
      item.id === id || item.competitionId === id || item.competitionCode === id
    );
    if (!c) return null;

    const assignedJudges = (c.assignedJudgeIds || []).map(jid =>
      (this.data.judges || []).find(j => j.id === jid)
    ).filter(Boolean);

    const submittedEvaluations = (this.data.submittedEvaluations || []).filter(se =>
      se.assignmentId === c.id || se.competitionId === c.competitionId
    );

    const resultPoster = (this.data.resultPosters || []).find(rp =>
      rp.competitionId === c.competitionId || rp.competitionCode === c.competitionCode
    ) || null;

    const hasSchedule = Boolean(c.scheduleManuallyConfigured && (c.venue || c.date || c.time));

    return {
      id: c.id,
      competitionId: c.competitionId || c.id,
      code: c.competitionCode || c.code,
      competitionCode: c.competitionCode || c.code,
      title: c.competitionTitle || c.title || c.name,
      competitionTitle: c.competitionTitle || c.title || c.name,
      classification: resolveCompetitionTaxonomy(c).classification,
      format: resolveCompetitionTaxonomy(c).classification === 'Off Stage' ? 'Off Stage' : 'On Stage',
      category: resolveCompetitionTaxonomy(c).category,
      competitionCategory: resolveCompetitionTaxonomy(c).competitionCategory,
      studentAgeCategory: resolveCompetitionTaxonomy(c).studentAgeCategory,
      type: c.type || 'Individual',
      requiredMembers: c.requiredMembers ?? null,
      maxEntriesPerTeam: Number(c.maxEntriesPerTeam) > 0
        ? Number(c.maxEntriesPerTeam)
        : ((String(c.type || '').toLowerCase() === 'group' || String(c.type || '').toLowerCase() === 'team') ? 2 : 3),
      eligibleTeamIds: resolveEligibleTeamIds(c),
      venue: hasSchedule ? (c.venue || null) : null,
      date: hasSchedule ? (c.date || null) : null,
      time: hasSchedule ? (c.time || null) : null,
      scheduleConfigured: hasSchedule,
      totalParticipants: Array.isArray(c.participants) ? c.participants.length : (c.totalParticipants || 0),
      registeredCount: Array.isArray(c.participants) ? c.participants.length : 0,
      maxParticipants: c.capacityManuallyConfigured && Number(c.maxParticipants) > 0 ? Number(c.maxParticipants) : null,
      assignedJudgeIds: c.assignedJudgeIds || [],
      assignedJudges,
      evaluationCriteria: c.evaluationCriteria || [],
      totalMaxMarks: c.totalMaxMarks || 100,
      instructions: c.instructions || '',
      rules: c.rules || 'Official Dalenzia Fest 2K26 Charter judging rubric applies.',
      description: c.description || 'Official Dalenzia Fest 2K26 competition.',
      eligibility: c.eligibility || 'NAJMOVA & HIKMORA',
      status: c.status || 'Upcoming',
      isPublished: Boolean(c.isPublished),
      publishedAt: c.publishedAt || null,
      participants: c.participants || [],
      generalEntries: Array.isArray(c.generalEntries) ? c.generalEntries : [],
      submittedEvaluations,
      resultPoster
    };
  }

  _assertCompetitionWriteAuthority(actorInfo = null) {
    const role = String(actorInfo?.role || actorInfo?.portalRole || 'MAIN_ADMIN').toUpperCase();
    const ALLOWED = ['MAIN_ADMIN', 'SUPER_ADMIN', 'ADMIN', 'DEVELOPER', 'CONVENER'];
    if (!ALLOWED.includes(role)) {
      throw new Error('Unauthorized: Only Main Admin or Festival Convener can create or modify competitions.');
    }
    return actorInfo?.name || (role === 'CONVENER' ? 'Festival Convener' : 'Main Admin');
  }

  _mergeCloudCompetitionsIntoData(targetData, cloudComps, { allowRemoteDeletion = true } = {}) {
    if (!targetData || !Array.isArray(cloudComps)) return false;
    const deletedIds = new Set(targetData.deletedCompetitionIds || []);
    const charterIds = new Set(OFFICIAL_CHARTER_PROGRAMMES.map(p => p.id));
    const map = new Map((targetData.programmeAssignments || []).map(c => [c.id, c]));
    let changed = false;

    const remoteIds = new Set();
    cloudComps.forEach(cc => {
      if (!cc?.id) return;
      remoteIds.add(cc.id);
      if (deletedIds.has(cc.id) && !charterIds.has(cc.id)) return;

      const existing = map.get(cc.id);
      const {
        participants: _legacyPts,
        generalEntries: _legacyGen,
        totalParticipants: _tp,
        registeredCount: _rc,
        categoryArena: _legacyArena,
        arena: _legacyArena2,
        ...cleanMeta
      } = cc;

      const charterLookupById = new Map(OFFICIAL_CHARTER_PROGRAMMES.map(p => [p.id, p]));
      const charterLookupByCode = new Map(OFFICIAL_CHARTER_PROGRAMMES.map(p => [p.code, p]));
      const masterMatch = charterLookupById.get(cc.id) || charterLookupByCode.get(cc.competitionCode || cc.code);

      const remoteTax = resolveCompetitionTaxonomy({
        category: cleanMeta.category || existing?.category || masterMatch?.category,
        competitionCategory: cleanMeta.competitionCategory ?? existing?.competitionCategory,
        studentAgeCategory: cleanMeta.studentAgeCategory !== undefined ? cleanMeta.studentAgeCategory : existing?.studentAgeCategory,
        classification: cleanMeta.classification || cleanMeta.format || existing?.classification || masterMatch?.classification,
        format: cleanMeta.format || existing?.format
      });
      const normCat = remoteTax.category;
      const normCls = masterMatch && remoteTax.classification === 'General'
        ? masterMatch.classification
        : remoteTax.classification;
      const remoteTs = new Date(cleanMeta.updatedAt?.seconds ? cleanMeta.updatedAt.seconds * 1000 : (cleanMeta.updatedAt || 0)).getTime();
      const localTs = new Date(existing?.updatedAt || 0).getTime();

      const remoteJudges = Array.isArray(cleanMeta.assignedJudgeIds)
        ? Array.from(new Set(cleanMeta.assignedJudgeIds.filter(Boolean)))
        : null;
      const localJudges = Array.isArray(existing?.assignedJudgeIds)
        ? Array.from(new Set(existing.assignedJudgeIds.filter(Boolean)))
        : [];
      const judgesDiffer = remoteJudges !== null && JSON.stringify(remoteJudges) !== JSON.stringify(localJudges);

      const differs = !existing ||
        remoteTs > localTs ||
        (cleanMeta.competitionTitle || cleanMeta.title) !== (existing.competitionTitle || existing.title) ||
        (cleanMeta.competitionCode || cleanMeta.code) !== (existing.competitionCode || existing.code) ||
        normCls !== existing.classification ||
        normCat !== existing.category ||
        remoteTax.competitionCategory !== (existing.competitionCategory || (existing.category === 'General' ? 'GENERAL' : 'STUDENTS')) ||
        (remoteTax.studentAgeCategory ?? null) !== (existing.studentAgeCategory ?? null) ||
        cleanMeta.type !== existing.type ||
        (cleanMeta.requiredMembers ?? null) !== (existing.requiredMembers ?? null) ||
        (cleanMeta.maxEntriesPerTeam ?? null) !== (existing.maxEntriesPerTeam ?? null) ||
        cleanMeta.venue !== existing.venue ||
        cleanMeta.date !== existing.date ||
        cleanMeta.time !== existing.time ||
        cleanMeta.maxParticipants !== existing.maxParticipants ||
        cleanMeta.status !== existing.status ||
        Boolean(cleanMeta.isPublished) !== Boolean(existing.isPublished) ||
        cleanMeta.rules !== existing.rules ||
        cleanMeta.eligibility !== existing.eligibility ||
        (cleanMeta.instructions !== undefined && cleanMeta.instructions !== existing.instructions) ||
        judgesDiffer;

      if (differs) {
        const mergedType = ['Individual', 'Group', 'Team'].includes(cleanMeta.type)
          ? cleanMeta.type
          : (existing?.type || masterMatch?.type || (normCat === 'General' ? 'Group' : 'Individual'));
        const mergedJudgeIds = remoteJudges !== null ? remoteJudges : localJudges;
        map.set(cc.id, {
          ...(existing || {}),
          ...cleanMeta,
          id: cc.id,
          competitionId: cleanMeta.competitionId || existing?.competitionId || cc.id,
          competitionCode: cleanMeta.competitionCode || cleanMeta.code || existing?.competitionCode || existing?.code,
          code: cleanMeta.code || cleanMeta.competitionCode || existing?.code || existing?.competitionCode,
          competitionTitle: cleanMeta.competitionTitle || cleanMeta.title || cleanMeta.name || existing?.competitionTitle || existing?.title,
          title: cleanMeta.title || cleanMeta.competitionTitle || cleanMeta.name || existing?.title || existing?.competitionTitle,
          name: cleanMeta.name || cleanMeta.title || cleanMeta.competitionTitle || existing?.name || existing?.title,
          classification: normCls,
          format: normCls === 'Off Stage' ? 'Off Stage' : 'On Stage',
          category: normCat,
          competitionCategory: remoteTax.competitionCategory,
          studentAgeCategory: remoteTax.studentAgeCategory,
          type: mergedType,
          requiredMembers: cleanMeta.requiredMembers !== undefined
            ? (cleanMeta.requiredMembers ? Number(cleanMeta.requiredMembers) : null)
            : (existing?.requiredMembers ?? masterMatch?.requiredMembers ?? null),
          maxEntriesPerTeam: Number(cleanMeta.maxEntriesPerTeam || existing?.maxEntriesPerTeam || ((mergedType === 'Group' || mergedType === 'Team') ? 2 : 3)),
          eligibility: cleanMeta.eligibility || existing?.eligibility || 'NAJMOVA & HIKMORA',
          eligibleTeamIds: resolveEligibleTeamIds({
            eligibility: cleanMeta.eligibility || existing?.eligibility,
            eligibleTeamIds: cleanMeta.eligibleTeamIds || existing?.eligibleTeamIds
          }),
          assignedJudgeIds: mergedJudgeIds,
          scheduleManuallyConfigured: Boolean(cleanMeta.scheduleManuallyConfigured || cleanMeta.venue || cleanMeta.date || cleanMeta.time),
          capacityManuallyConfigured: Boolean(cleanMeta.capacityManuallyConfigured || (Number(cleanMeta.maxParticipants) > 0)),
          participants: existing?.participants || [],
          generalEntries: existing?.generalEntries || []
        });
        changed = true;
      }
    });

    if (allowRemoteDeletion && cloudComps.length > 0) {
      for (const [existingId, existingItem] of Array.from(map.entries())) {
        const isCustom = !existingItem.isOfficialCharter && !charterIds.has(existingId);
        if (isCustom && existingItem.syncedToFirebase && !remoteIds.has(existingId)) {
          map.delete(existingId);
          changed = true;
        }
      }
    }

    if (changed) {
      targetData.programmeAssignments = Array.from(map.values());
      this._reconcileStagesAndOffStageSchedulesFromAssignments(targetData);
      this._rebuildProgrammeParticipantsFromAllocations(targetData);
      this._syncJudgeAssignedCompIdsFromAssignments(targetData);
      this.saveData();
      this._notify();
    }
    return changed;
  }

  async refreshCompetitionsFromFirebase() {
    const cloudComps = await fetchCompetitionsFromFirebase();
    if (Array.isArray(cloudComps)) {
      this._mergeCloudCompetitionsIntoData(this.data, cloudComps, { allowRemoteDeletion: false });
      this._notify();
    }
    return {
      success: true,
      count: (this.data.programmeAssignments || []).length,
      competitions: this.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })
    };
  }

  async addCompetition(compData, actorInfo = null) {
    const actorName = this._assertCompetitionWriteAuthority(actorInfo);
    const title = (compData.title || compData.competitionTitle || compData.name || '').trim();
    if (!title) throw new Error('Competition title is required.');

    if (compData.categoryArena) {
      throw new Error('Unsupported category field. Select official Student Category (SUB JUNIOR, JUNIOR, SENIOR) and Competition Type (ON STAGE, OFF STAGE, GENERAL).');
    }

    const rawCat = compData.category ? normalizeCategoryName(compData.category, { migrateLegacy: true }) : '';
    const rawCompCat = String(compData.competitionCategory || '').trim().toUpperCase();
    const rawAgeCat = compData.studentAgeCategory || compData.ageCategory || '';
    const rawCls = String(compData.classification || compData.competitionType || compData.format || 'Stage').trim().toLowerCase().replace(/[\s_-]/g, '');

    let isGeneral = rawCompCat === 'GENERAL' || rawCat === 'General' || rawCls === 'general';
    let finalClassification = '';
    if (rawCls === 'stage' || rawCls === 'onstage') finalClassification = 'Stage';
    else if (rawCls === 'offstage') finalClassification = 'Off Stage';
    else if (rawCls === 'general') {
      isGeneral = true;
      finalClassification = compData.format === 'Off Stage' ? 'Off Stage' : 'Stage';
    } else {
      throw new Error('Competition Type must be ON STAGE or OFF STAGE.');
    }

    let competitionCategory = isGeneral ? 'GENERAL' : 'STUDENTS';
    let studentAgeCategory = null;
    let category = '';

    if (isGeneral) {
      competitionCategory = 'GENERAL';
      studentAgeCategory = null;
      category = 'General';
    } else {
      const requestedCompCat = rawCompCat || (rawCat ? 'STUDENTS' : '');
      if (requestedCompCat && requestedCompCat !== 'STUDENTS' && !OFFICIAL_ALL_CATEGORIES.includes(rawCat)) {
        throw new Error('Competition Category must be STUDENTS or GENERAL.');
      }
      const rawAgeInput = rawAgeCat || (OFFICIAL_STUDENT_CATEGORIES.includes(rawCat) ? rawCat : '');
      const ageCandidate = rawAgeInput
        ? normalizeCategoryName(rawAgeInput, { migrateLegacy: true })
        : '';
      if (!OFFICIAL_STUDENT_CATEGORIES.includes(ageCandidate)) {
        throw new Error('Student Age Category (SUB JUNIOR, JUNIOR, or SENIOR) is required when Competition Category is STUDENTS.');
      }
      competitionCategory = 'STUDENTS';
      studentAgeCategory = ageCandidate;
      category = ageCandidate;
    }

    const rawType = String(compData.type || '').trim().toLowerCase();
    const type = rawType === 'team' ? 'Team' : rawType === 'group' ? 'Group' : (rawType === 'individual' ? 'Individual' : (isGeneral ? 'Group' : 'Individual'));
    const format = finalClassification === 'Off Stage' ? 'Off Stage' : 'On Stage';

    const parsedReqMembers = parseInt(compData.requiredMembers, 10);
    const requiredMembers = type === 'Individual'
      ? (isGeneral ? 1 : null)
      : (Number.isFinite(parsedReqMembers) && parsedReqMembers > 0 ? parsedReqMembers : null);

    const parsedMaxEntries = parseInt(compData.maxEntriesPerTeam, 10);
    const maxEntriesPerTeam = Number.isFinite(parsedMaxEntries) && parsedMaxEntries > 0
      ? parsedMaxEntries
      : (type === 'Team' ? 1 : (type === 'Group' ? 2 : 3));

    const eligibilityLabel = compData.eligibility || 'NAJMOVA & HIKMORA';
    const eligibleTeamIds = resolveEligibleTeamIds({
      eligibility: eligibilityLabel,
      eligibleTeamIds: compData.eligibleTeamIds
    });

    // Auto-generate code if missing
    let code = (compData.code || compData.competitionCode || '').trim().toUpperCase();
    if (!code) {
      const clsPrefix = finalClassification === 'Stage' ? 'STG' : (finalClassification === 'Off Stage' ? 'OFF' : 'GEN');
      const catPrefix = category === 'Sub Junior' ? 'SUB' : category.slice(0, 3).toUpperCase();
      const randNum = Math.floor(100 + Math.random() * 900);
      code = `${clsPrefix}-${catPrefix}-${randNum}`;
    }

    // Check code uniqueness
    if ((this.data.programmeAssignments || []).some(c => String(c.competitionCode || c.code || '').toUpperCase() === code)) {
      throw new Error(`Competition Code ${code} is already allocated to another event.`);
    }

    let maxNum = 77;
    let maxOrder = 77;
    (this.data.programmeAssignments || []).forEach(c => {
      const m = String(c.id || '').match(/(\d+)/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      if (typeof c.order === 'number' && c.order < 999) maxOrder = Math.max(maxOrder, c.order);
    });
    const nextNum = (maxNum + 1).toString().padStart(3, '0');
    const uniqueSuffix = Date.now().toString(36).slice(-4).toUpperCase();
    const autoId = `PRG-CST-${nextNum}-${uniqueSuffix}`;
    const autoCompId = `COMP-${category.slice(0, 3).toUpperCase()}-${nextNum}-${uniqueSuffix}`;

    const defaultCriteria = Array.isArray(compData.evaluationCriteria) && compData.evaluationCriteria.length > 0
      ? compData.evaluationCriteria
      : [
        { id: 'c1', name: 'Content & Expression', maxMarks: 40 },
        { id: 'c2', name: 'Presentation & Style', maxMarks: 30 },
        { id: 'c3', name: 'Accuracy & Technique', maxMarks: 20 },
        { id: 'c4', name: 'Overall Impression', maxMarks: 10 }
      ];

    const cleanVenue = String(compData.venue || '').trim();
    const cleanDate = String(compData.date || '').trim();
    const cleanTime = String(compData.time || '').trim();
    const parsedMax = parseInt(compData.maxParticipants, 10);
    const hasMax = Number.isFinite(parsedMax) && parsedMax > 0;
    const nowIso = new Date().toISOString();

    const newComp = {
      id: autoId,
      competitionId: autoCompId,
      competitionCode: code,
      code,
      competitionTitle: title,
      title,
      name: title,
      order: maxOrder + 1,
      classification: finalClassification,
      format,
      category,
      competitionCategory,
      studentAgeCategory,
      type,
      requiredMembers,
      venue: (cleanVenue && cleanVenue !== 'Not Configured') ? cleanVenue : null,
      stage: (cleanVenue && cleanVenue !== 'Not Configured') ? cleanVenue : null,
      date: (cleanDate && cleanDate !== 'Not Scheduled' && cleanDate !== 'TBA') ? cleanDate : null,
      time: (cleanTime && cleanTime !== 'Not Scheduled' && cleanTime !== 'TBA') ? cleanTime : null,
      scheduleManuallyConfigured: Boolean(cleanVenue || cleanDate || cleanTime),
      totalParticipants: 0,
      maxParticipants: hasMax ? parsedMax : null,
      capacityManuallyConfigured: hasMax,
      maxEntriesPerTeam,
      assignedJudgeIds: Array.isArray(compData.assignedJudgeIds) ? compData.assignedJudgeIds : [],
      evaluationCriteria: defaultCriteria,
      totalMaxMarks: parseInt(compData.totalMaxMarks, 10) || 100,
      instructions: compData.instructions || 'Adjudicate independently according to the official rubric.',
      description: compData.description || `Official Dalenzia Fest 2K26 ${category} ${finalClassification} competition.`,
      rules: compData.rules || 'Official Dalenzia Fest 2K26 Charter judging guidelines apply.',
      eligibility: eligibilityLabel,
      eligibleTeamIds,
      manuallyConfigured: true,
      status: compData.status || 'Upcoming',
      isPublished: false,
      publishedAt: null,
      isOfficialCharter: false,
      createdBy: actorName,
      createdAt: nowIso,
      updatedAt: nowIso,
      syncedToFirebase: true,
      participants: []
    };

    const syncRes = await syncCompetitionToFirebase(newComp);
    if (!syncRes?.success) {
      throw new Error(syncRes?.error || 'Failed to save competition to Firebase.');
    }

    if (!Array.isArray(this.data.programmeAssignments)) this.data.programmeAssignments = [];
    this.data.deletedCompetitionIds = (this.data.deletedCompetitionIds || []).filter(dId => dId !== newComp.id);
    this.data.programmeAssignments.push(newComp);
    this.addAuditLog(
      'COMPETITION_CREATED',
      `Created competition: ${title} (${code}) [${finalClassification} • ${category} • ${type}]`,
      actorName
    );
    this.saveData();
    this._notify();
    return { success: true, competition: newComp };
  }

  async updateCompetition(id, updateFields, actorInfo = null) {
    const actorName = this._assertCompetitionWriteAuthority(actorInfo);
    const idx = (this.data.programmeAssignments || []).findIndex(c =>
      c.id === id || c.competitionId === id || c.competitionCode === id
    );
    if (idx === -1) throw new Error('Competition not found.');
    const existingComp = this.data.programmeAssignments[idx];
    const comp = { ...existingComp };

    if (updateFields.categoryArena) {
      throw new Error('Unsupported category field. Select official Student Category (SUB JUNIOR, JUNIOR, SENIOR) and Competition Type (ON STAGE, OFF STAGE, GENERAL).');
    }

    if (updateFields.code && updateFields.code.toUpperCase() !== String(comp.competitionCode || comp.code || '').toUpperCase()) {
      const newCode = updateFields.code.trim().toUpperCase();
      if (this.data.programmeAssignments.some(c => c.id !== comp.id && String(c.competitionCode || c.code || '').toUpperCase() === newCode)) {
        throw new Error(`Competition Code ${newCode} is already in use.`);
      }
      comp.competitionCode = newCode;
      comp.code = newCode;
    }

    if (updateFields.title || updateFields.competitionTitle) {
      const nextTitle = (updateFields.title || updateFields.competitionTitle).trim();
      comp.competitionTitle = nextTitle;
      comp.title = nextTitle;
      comp.name = nextTitle;
    }

    if (updateFields.classification) {
      const rawCls = String(updateFields.classification).trim().toLowerCase().replace(/[\s_-]/g, '');
      if (rawCls === 'stage' || rawCls === 'onstage') comp.classification = 'Stage';
      else if (rawCls === 'offstage') comp.classification = 'Off Stage';
      else if (rawCls === 'general') {
        comp.classification = updateFields.format === 'Off Stage' ? 'Off Stage' : (comp.classification === 'Off Stage' ? 'Off Stage' : 'Stage');
      } else {
        throw new Error('Competition Type must be ON STAGE or OFF STAGE.');
      }
      comp.format = comp.classification === 'Off Stage' ? 'Off Stage' : 'On Stage';
    }

    if (
      updateFields.competitionCategory !== undefined ||
      updateFields.category !== undefined ||
      updateFields.studentAgeCategory !== undefined
    ) {
      const existingTax = resolveCompetitionTaxonomy(existingComp);
      const rawCompCat = updateFields.competitionCategory !== undefined
        ? String(updateFields.competitionCategory || '').trim().toUpperCase()
        : '';
      const normCat = updateFields.category !== undefined
        ? normalizeCategoryName(updateFields.category, { migrateLegacy: true })
        : existingTax.category;

      const nextIsGeneral =
        rawCompCat === 'GENERAL' ||
        (rawCompCat === '' && normCat === 'General');

      if (nextIsGeneral) {
        comp.competitionCategory = 'GENERAL';
        comp.studentAgeCategory = null;
        comp.category = 'General';
      } else {
        if (updateFields.category !== undefined && !OFFICIAL_ALL_CATEGORIES.includes(normCat)) {
          throw new Error('Competition Category must be STUDENTS or GENERAL.');
        }
        const rawAgeInput = updateFields.studentAgeCategory !== undefined
          ? updateFields.studentAgeCategory
          : (OFFICIAL_STUDENT_CATEGORIES.includes(normCat)
              ? normCat
              : (existingTax.studentAgeCategory || ''));
        const resolvedAge = rawAgeInput ? normalizeCategoryName(rawAgeInput, { migrateLegacy: true }) : '';
        if (!OFFICIAL_STUDENT_CATEGORIES.includes(resolvedAge)) {
          throw new Error('Student Age Category (SUB JUNIOR, JUNIOR, or SENIOR) is required when Competition Category is STUDENTS.');
        }
        comp.competitionCategory = 'STUDENTS';
        comp.studentAgeCategory = resolvedAge;
        comp.category = resolvedAge;
      }
    }

    if (updateFields.type !== undefined) {
      const rt = String(updateFields.type).trim().toLowerCase();
      comp.type = rt === 'team' ? 'Team' : rt === 'group' ? 'Group' : 'Individual';
    }

    if (updateFields.requiredMembers !== undefined) {
      if (comp.type === 'Individual') {
        comp.requiredMembers = comp.category === 'General' ? 1 : null;
      } else {
        const parsedReq = parseInt(updateFields.requiredMembers, 10);
        comp.requiredMembers = Number.isFinite(parsedReq) && parsedReq > 0 ? parsedReq : null;
      }
    }

    if (updateFields.maxEntriesPerTeam !== undefined) {
      const parsedEnt = parseInt(updateFields.maxEntriesPerTeam, 10);
      if (Number.isFinite(parsedEnt) && parsedEnt > 0) {
        comp.maxEntriesPerTeam = parsedEnt;
      }
    }

    if (updateFields.eligibility !== undefined || updateFields.eligibleTeamIds !== undefined) {
      const eligVal = updateFields.eligibility !== undefined ? updateFields.eligibility : comp.eligibility;
      comp.eligibility = eligVal || 'NAJMOVA & HIKMORA';
      comp.eligibleTeamIds = resolveEligibleTeamIds({
        eligibility: comp.eligibility,
        eligibleTeamIds: updateFields.eligibleTeamIds
      });
    }

    if (updateFields.venue !== undefined) {
      const cleanV = String(updateFields.venue || '').trim();
      comp.venue = (cleanV && cleanV !== 'Not Configured') ? cleanV : null;
      comp.stage = comp.venue;
    }
    if (updateFields.date !== undefined) {
      const cleanD = String(updateFields.date || '').trim();
      comp.date = (cleanD && cleanD !== 'Not Scheduled' && cleanD !== 'TBA') ? cleanD : null;
    }
    if (updateFields.time !== undefined) {
      const cleanT = String(updateFields.time || '').trim();
      comp.time = (cleanT && cleanT !== 'Not Scheduled' && cleanT !== 'TBA') ? cleanT : null;
    }
    if (updateFields.venue !== undefined || updateFields.date !== undefined || updateFields.time !== undefined) {
      comp.scheduleManuallyConfigured = Boolean(comp.venue || comp.date || comp.time);
    }
    if (updateFields.status) comp.status = updateFields.status;
    if (updateFields.rules !== undefined) comp.rules = updateFields.rules;
    if (updateFields.description !== undefined) comp.description = updateFields.description;
    if (updateFields.eligibility !== undefined) comp.eligibility = updateFields.eligibility;
    if (updateFields.instructions !== undefined) comp.instructions = updateFields.instructions;
    if (updateFields.maxParticipants !== undefined) {
      const parsedCap = parseInt(updateFields.maxParticipants, 10);
      if (Number.isFinite(parsedCap) && parsedCap > 0) {
        comp.maxParticipants = parsedCap;
        comp.capacityManuallyConfigured = true;
      } else {
        comp.maxParticipants = null;
        comp.capacityManuallyConfigured = false;
      }
    }
    if (updateFields.totalMaxMarks) comp.totalMaxMarks = parseInt(updateFields.totalMaxMarks, 10);

    if (Array.isArray(updateFields.evaluationCriteria)) {
      comp.evaluationCriteria = updateFields.evaluationCriteria;
    }

    if (Array.isArray(updateFields.assignedJudgeIds)) {
      comp.assignedJudgeIds = updateFields.assignedJudgeIds;
    }

    comp.maxEntriesPerTeam = Number(comp.maxEntriesPerTeam) > 0
      ? Number(comp.maxEntriesPerTeam)
      : (comp.type === 'Team' ? 1 : (comp.type === 'Group' ? 2 : 3));
    comp.manuallyConfigured = true;
    comp.updatedAt = new Date().toISOString();
    comp.updatedBy = actorName;
    comp.syncedToFirebase = true;

    const syncRes = await syncCompetitionToFirebase(comp);
    if (!syncRes?.success) {
      throw new Error(syncRes?.error || 'Failed to update competition in Firebase.');
    }

    this.data.programmeAssignments[idx] = comp;

    // Sync in resultPosters if published
    (this.data.resultPosters || []).forEach(rp => {
      if (rp.competitionId === comp.competitionId) {
        rp.competitionTitle = comp.competitionTitle;
        rp.competitionCode = comp.competitionCode;
        rp.category = comp.category;
        rp.venue = comp.venue;
      }
    });

    this.addAuditLog(
      'COMPETITION_UPDATED',
      `Updated competition ${comp.competitionTitle} (${comp.competitionCode})`,
      actorName
    );
    this.saveData();
    this._notify();
    return { success: true, competition: comp };
  }

  async deleteCompetition(id, force = false, actorInfo = null) {
    const actorName = this._assertCompetitionWriteAuthority(actorInfo);
    const comp = (this.data.programmeAssignments || []).find(c =>
      c.id === id || c.competitionId === id || c.competitionCode === id
    );
    if (!comp) throw new Error('Competition not found.');

    const isOfficialCharter = Boolean(comp.isOfficialCharter) || OFFICIAL_CHARTER_PROGRAMMES.some(p => p.id === comp.id);
    if (isOfficialCharter && !force) {
      throw new Error(`Official Charter programme "${comp.competitionTitle}" (${comp.competitionCode}) cannot be deleted.`);
    }

    const hasSubmittedMarks = (this.data.submittedEvaluations || []).some(se =>
      se.assignmentId === comp.id || se.competitionId === comp.competitionId
    );
    const hasPublishedResult = (this.data.resultPosters || []).some(rp =>
      rp.competitionId === comp.competitionId || rp.competitionCode === comp.competitionCode
    );

    if ((hasSubmittedMarks || hasPublishedResult) && !force) {
      throw new Error(`Cannot delete ${comp.competitionTitle} because evaluation marks or official results are already logged. Confirm force deletion to proceed.`);
    }

    const delRes = await deleteCompetitionFromFirebase(comp.id);
    if (!delRes?.success) {
      throw new Error(delRes?.error || 'Failed to delete competition from Firebase.');
    }

    if (force) {
      this.data.submittedEvaluations = (this.data.submittedEvaluations || []).filter(se =>
        se.assignmentId !== comp.id && se.competitionId !== comp.competitionId
      );
      this.data.resultPosters = (this.data.resultPosters || []).filter(rp =>
        rp.competitionId !== comp.competitionId && rp.competitionCode !== comp.competitionCode
      );
    }

    if (!Array.isArray(this.data.deletedCompetitionIds)) this.data.deletedCompetitionIds = [];
    if (!this.data.deletedCompetitionIds.includes(comp.id)) {
      this.data.deletedCompetitionIds.push(comp.id);
    }
    this.data.programmeAssignments = this.data.programmeAssignments.filter(c => c.id !== comp.id);

    this.addAuditLog(
      'COMPETITION_DELETED',
      `Permanently deleted competition ${comp.competitionTitle} (${comp.competitionCode})`,
      actorName
    );
    this.saveData();
    this._notify();
    return { success: true };
  }

  async registerParticipantForCompetition(competitionId, studentId, options = {}, actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    return this.assignStudentToProgramme({
      studentId,
      programmeId: competitionId,
      entryIndex: options.entryIndex || 1,
      notes: options.notes || ''
    }, actorInfo);
  }

  async enrollMultipleParticipantsForCompetition(competitionId, studentIds = [], actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    const cleanIds = Array.from(new Set(Array.isArray(studentIds) ? studentIds : [])).filter(Boolean);
    if (cleanIds.length === 0) {
      throw new Error('Please select at least one student to enrol.');
    }
    const enrolled = [];
    const errors = [];
    for (const sid of cleanIds) {
      try {
        const res = await this.assignStudentToProgramme(
          { studentId: sid, programmeId: competitionId },
          actorInfo
        );
        if (res?.allocation) enrolled.push(res.allocation);
      } catch (err) {
        errors.push({ studentId: sid, reason: err?.message || 'Failed to enrol student' });
      }
    }
    if (enrolled.length === 0 && errors.length > 0) {
      throw new Error(errors[0].reason);
    }
    return { success: true, enrolled, errors };
  }

  async registerGeneralTeamEntry({ competitionId, teamId, leaderStudentId = null, memberIds = [], entryIndex = null }, actorInfo = null) {
    const resolvedLeaderId = leaderStudentId || (Array.isArray(memberIds) ? memberIds.find(Boolean) : null);
    if (!resolvedLeaderId) {
      throw new Error('Please select one student from the Student List as the Group Leader.');
    }

    const stu = (this.data.registeredStudents || []).find(s => s.id === resolvedLeaderId || s.chestNo === resolvedLeaderId);
    if (!stu) throw new Error(`Group Leader "${resolvedLeaderId}" not found in student registry.`);

    const resolvedTeamId = teamId || stu.teamId;
    const team = (this.data.teams || []).find(t => t.id === resolvedTeamId);
    if (!team) throw new Error('Team not found.');
    if (stu.teamId !== resolvedTeamId) {
      throw new Error(`${stu.name} belongs to ${stu.teamName}, not ${team.name}.`);
    }

    const resolvedActor = actorInfo || { role: 'MAIN_ADMIN', teamId: resolvedTeamId, name: team.leader || 'Administrator' };

    const comp = (this.data.programmeAssignments || []).find(c =>
      c.id === competitionId || c.competitionId === competitionId || c.competitionCode === competitionId
    );
    if (!comp) throw new Error('Target General / Group competition not found.');
    if (!isGroupOrGeneralProgramme(comp)) {
      throw new Error('Selected competition is not a General / Group item.');
    }

    const existingLeaderEntry = (comp.participants || []).find(p => p.teamId === resolvedTeamId) ||
      (Array.isArray(comp.generalEntries) ? comp.generalEntries.find(g => g.teamId === resolvedTeamId) : null);
    if (existingLeaderEntry) {
      throw new Error(
        `Only one Group Leader is allowed per team for General Group items. "${team.displayName || team.name}" already has ${existingLeaderEntry.leaderName || existingLeaderEntry.name || 'a Group Leader'} registered.`
      );
    }

    const res = await this.assignStudentToProgramme({
      studentId: stu.id,
      programmeId: comp.id,
      entryIndex: 1,
      isGroupLeaderOnly: true,
      notes: `Group Leader Team Entry (${team.displayName || team.name})`
    }, resolvedActor);

    return {
      success: true,
      leader: stu,
      team,
      entry: res.allocation,
      entries: [res.allocation],
      competition: comp
    };
  }

  /**
   * Build strictly separated Team-Wise General Programme views for:
   *   TEAM 1: HIKMORA (حكمة) – IRFAN (Crimson, team-2)
   *   TEAM 2: NAJMOVA (نجم) – NOUFAL (Gold, team-1)
   */
  getGeneralTeamWiseSnapshot() {
    const allComps = this.getCompetitions({ sortBy: 'order', sortOrder: 'asc' });
    const generalComps = allComps.filter(c => normalizeCategoryName(c.category) === 'General');

    return OFFICIAL_GENERAL_TEAMS.map((teamMeta) => {
      const programmes = generalComps.map((comp) => {
        const isGroup = isGroupOrGeneralProgramme(comp);
        const isTalkMaster = isTalkMasterArabicProgramme(comp);
        const teamParticipants = (comp.participants || []).filter(p => p.teamId === teamMeta.teamId);
        const teamEntries = (comp.generalEntries || []).filter(g => g.teamId === teamMeta.teamId);

        let talkMasterTeams = [];
        if (isTalkMaster) {
          talkMasterTeams = [1, 2].map((idx) => {
            const members = teamParticipants.filter(p => Number(p.entryIndex || 1) === idx);
            return {
              entryIndex: idx,
              label: `Team ${idx}`,
              members
            };
          });
        }

        const effectiveEntryCount = isTalkMaster
          ? talkMasterTeams.filter(t => t.members.length > 0).length
          : isGroup
          ? (teamEntries.length > 0 ? 1 : (teamParticipants.length > 0 ? 1 : 0))
          : teamParticipants.length;

        return {
          ...comp,
          isGroup,
          isTalkMaster,
          teamId: teamMeta.teamId,
          teamName: teamMeta.name,
          teamParticipants,
          teamEntries,
          talkMasterTeams,
          groupLeader: isGroup && !isTalkMaster ? (teamEntries[0] || teamParticipants[0] || null) : null,
          effectiveEntryCount
        };
      });

      const offStage = programmes.filter(p => p.classification === 'Off Stage');
      const onStage = programmes.filter(p => p.classification !== 'Off Stage');
      const totalParticipantRecords = programmes.reduce((acc, p) => acc + p.teamParticipants.length, 0);
      const totalGroupEntries = programmes.filter(p => p.isGroup).reduce((acc, p) => acc + p.effectiveEntryCount, 0);
      const totalIndividualEntries = programmes.filter(p => !p.isGroup).reduce((acc, p) => acc + p.teamParticipants.length, 0);

      return {
        ...teamMeta,
        offStage,
        onStage,
        programmes,
        summary: {
          totalProgrammes: programmes.length,
          offStageCount: offStage.length,
          onStageCount: onStage.length,
          totalParticipantRecords,
          totalGroupEntries,
          totalIndividualEntries
        }
      };
    });
  }

  /**
   * Safely synchronize the official Team-Wise General Programme enrollments
   * for HIKMORA (team-2) and NAJMOVA (team-1) without touching any non-General
   * Student competition registrations, Results, Stages, or Judge assignments.
   */
  async syncOfficialGeneralTeamEnrollments(actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    if (!this._isMainAdminActor(actorInfo)) {
      throw new Error('Only authorized Main Admin can run the official General Programme team-wise sync.');
    }

    const desiredRows = flattenOfficialGeneralEnrollments('all');
    const desiredKeys = new Set(desiredRows.map(r => `${r.programmeId}::${r.studentId}::${r.entryIndex}`));
    const generalProgrammeIds = new Set(Object.keys(OFFICIAL_GENERAL_PROGRAMME_TYPES));

    // Ensure master programme types are up-to-date before validating & assigning
    this._rebuildProgrammeParticipantsFromAllocations(this.data);

    let removedCount = 0;
    let addedCount = 0;
    let preservedCount = 0;
    const errors = [];

    // 1. Remove only mismatched/stale General Programme allocations (NEVER touch non-General!)
    const currentGeneralAllocs = (this.data.studentProgrammeAllocations || []).filter(
      a => generalProgrammeIds.has(a.programmeId)
    );

    for (const alloc of currentGeneralAllocs) {
      const k = `${alloc.programmeId}::${alloc.studentId}::${Number(alloc.entryIndex || 1)}`;
      if (!desiredKeys.has(k)) {
        try {
          await this.removeStudentFromProgramme({
            studentId: alloc.studentId,
            programmeId: alloc.programmeId
          }, actorInfo);
          removedCount += 1;
        } catch (err) {
          errors.push(`Remove ${alloc.studentId} from ${alloc.programmeId}: ${err.message}`);
        }
      }
    }

    // 2. Add missing official General Programme allocations while preserving matching records
    const remainingKeys = new Set(
      (this.data.studentProgrammeAllocations || [])
        .filter(a => generalProgrammeIds.has(a.programmeId))
        .map(a => `${a.programmeId}::${a.studentId}::${Number(a.entryIndex || 1)}`)
    );

    for (const row of desiredRows) {
      const k = `${row.programmeId}::${row.studentId}::${row.entryIndex}`;
      if (remainingKeys.has(k)) {
        preservedCount += 1;
        continue;
      }
      try {
        await this.assignStudentToProgramme({
          studentId: row.studentId,
          programmeId: row.programmeId,
          entryIndex: row.entryIndex,
          isGroupLeaderOnly: row.isGroupLeaderOnly,
          notes: row.notes
        }, actorInfo);
        addedCount += 1;
      } catch (err) {
        errors.push(`Assign ${row.studentId} to ${row.programmeId}: ${err.message}`);
      }
    }

    this._rebuildProgrammeParticipantsFromAllocations(this.data);
    this.saveData();

    return {
      success: errors.length === 0,
      addedCount,
      preservedCount,
      removedCount,
      totalOfficialRecords: desiredRows.length,
      errors
    };
  }

  async removeParticipantFromCompetition(competitionId, studentId, actorInfo = { role: 'MAIN_ADMIN', name: 'Main Admin' }) {
    const stu = (this.data.registeredStudents || []).find(s => s.id === studentId || s.chestNo === studentId);
    const resolvedStudentId = stu ? stu.id : studentId;
    const comp = (this.data.programmeAssignments || []).find(c =>
      c.id === competitionId || c.competitionId === competitionId || c.competitionCode === competitionId
    );
    if (!comp) throw new Error('Target competition not found.');
    return this.removeStudentFromProgramme({
      studentId: resolvedStudentId,
      programmeId: comp.id
    }, actorInfo);
  }

  updateCompetitionStatus(id, newStatus) {
    const comp = (this.data.programmeAssignments || []).find(c =>
      c.id === id || c.competitionId === id || c.competitionCode === id
    );
    if (!comp) throw new Error('Competition not found.');

    comp.status = newStatus;
    if (newStatus === 'Published') {
      comp.isPublished = true;
      comp.publishedAt = new Date().toLocaleString();
    }

    this.addAuditLog(
      'COMPETITION_STATUS_UPDATED',
      `Changed status of ${comp.competitionTitle} to ${newStatus}`
    );
    this.saveData();
    return { success: true, status: newStatus };
  }

  updateEvaluationCriteria(competitionId, criteriaArray, totalMax = 100) {
    const comp = (this.data.programmeAssignments || []).find(c =>
      c.id === competitionId || c.competitionId === competitionId || c.competitionCode === competitionId
    );
    if (!comp) throw new Error('Competition not found.');

    if (!Array.isArray(criteriaArray) || criteriaArray.length === 0) {
      throw new Error('Please supply at least one evaluation criterion.');
    }

    const calculatedSum = criteriaArray.reduce((acc, c) => acc + (parseInt(c.maxMarks, 10) || 0), 0);
    if (calculatedSum !== totalMax) {
      throw new Error(`Criteria marks sum (${calculatedSum}) must equal total competition maximum marks (${totalMax}).`);
    }

    comp.evaluationCriteria = criteriaArray;
    comp.totalMaxMarks = totalMax;

    this.addAuditLog(
      'EVALUATION_CRITERIA_UPDATED',
      `Updated rubric criteria for ${comp.competitionTitle}`
    );
    this.saveData();
    return { success: true };
  }

  assignJudgesToCompetition(competitionId, judgeIds) {
    const comp = (this.data.programmeAssignments || []).find(c =>
      c.id === competitionId || c.competitionId === competitionId || c.competitionCode === competitionId
    );
    if (!comp) throw new Error('Competition not found.');

    comp.assignedJudgeIds = Array.isArray(judgeIds)
      ? Array.from(new Set(judgeIds.filter(Boolean)))
      : [];
    comp.updatedAt = new Date().toISOString();
    this._syncJudgeAssignedCompIdsFromAssignments(this.data);
    syncCompetitionToFirebase(comp).catch(() => {});

    this.addAuditLog(
      'JUDGES_ASSIGNED',
      `Updated adjudicator panel for ${comp.competitionTitle} (${comp.assignedJudgeIds.length} judges)`
    );
    this.saveData();
    return { success: true };
  }

  // =========================================================================
  // RESULTS & SCORING METHODS (Step 05 - Complete Functional Development)
  // =========================================================================

  getScoringConfig() {
    if (!this.data.scoringConfig) {
      this.data.scoringConfig = JSON.parse(JSON.stringify(OFFICIAL_SCORING_CONFIG));
    }
    return this.data.scoringConfig;
  }

  getScoringRules() {
    const config = this.getScoringConfig();
    const pos = getPositionPointsTable(config);
    return {
      individual: {
        first: pos.individual[1],
        second: pos.individual[2],
        third: pos.individual[3],
        label: `Individual Event (${pos.individual[1]} - ${pos.individual[2]} - ${pos.individual[3]} Points per Updated Charter p.4)`
      },
      group: {
        first: pos.group[1],
        second: pos.group[2],
        third: pos.group[3],
        label: `Group / General Event (${pos.group[1]} - ${pos.group[2]} - ${pos.group[3]} Points per Updated Charter p.4)`
      },
      isGradePointsActive: Boolean(config.isGradePointsActive),
      grades: config.grades || OFFICIAL_SCORING_CONFIG.grades,
      gradeRules: config.gradeRules || OFFICIAL_SCORING_CONFIG.gradeRules,
      tieHandlingMode: config.tieHandlingMode || 'FLAG_FOR_ADMIN',
      pendingAdminConfirmations: config.pendingAdminConfirmations || OFFICIAL_SCORING_CONFIG.pendingAdminConfirmations,
      entryLimits: config.entryLimits || OFFICIAL_SCORING_CONFIG.entryLimits
    };
  }

  updateScoringConfig(newConfig, { adminConfirmation = false, updatedBy = 'Super Admin' } = {}) {
    if (!this.data.scoringConfig) {
      this.data.scoringConfig = JSON.parse(JSON.stringify(OFFICIAL_SCORING_CONFIG));
    }

    if (newConfig.isGradePointsActive && !this.data.scoringConfig.isGradePointsActive) {
      if (!adminConfirmation) {
        throw new Error('Authorized Main Admin confirmation is strictly required before activating automatic grade points.');
      }
      // Ensure numeric grade thresholds & points exist when activating
      const grades = newConfig.grades || this.data.scoringConfig.grades || [];
      const hasMissingThreshold = grades.some(g => g.minMarks === null || g.minMarks === undefined || g.minMarks === '');
      if (hasMissingThreshold) {
        throw new Error('Please configure numeric minimum mark percentages (%) for all grades (A+, A, B, C) before activating grade points.');
      }
    }

    this.data.scoringConfig = {
      ...this.data.scoringConfig,
      ...newConfig,
      audit: {
        lastUpdatedBy: updatedBy,
        lastUpdatedAt: new Date().toISOString(),
        confirmedByAdmin: Boolean(adminConfirmation)
      }
    };

    syncScoringConfigToFirebase(this.data.scoringConfig).catch(() => {});
    this._recomputeStandingsIntoData(this.data);
    this.addAuditLog('SCORING_CONFIG_UPDATED', `Scoring & Grade configuration updated by ${updatedBy}`);
    this.saveData();
    this._notify();
    return { success: true, scoringConfig: this.data.scoringConfig };
  }

  getResultsDashboardStats() {
    const competitions = this.data.programmeAssignments || [];
    const evaluations = this.data.submittedEvaluations || [];
    const posters = this.data.resultPosters || [];
    const teams = this.getTeams();

    const totalCompetitions = competitions.length;
    const totalEvaluations = evaluations.length;
    const submittedEvaluations = evaluations.filter(e => e.status === 'Submitted' || e.status === 'Verified' || e.status === 'Under Verification').length;
    const pendingEvaluations = evaluations.filter(e => e.status === 'Draft' || e.status === 'Correction Requested').length;

    const resultsAwaitingVerification = competitions.filter(c =>
      !c.isPublished && (c.status === 'Under Verification' || c.status === 'Submitted' || evaluations.some(e => e.competitionId === c.competitionId || e.assignmentId === c.id))
    ).length;

    const publishedResults = posters.length;
    const totalTeamPoints = teams.reduce((acc, t) => acc + (t.points || 0), 0);

    return {
      totalCompetitions,
      totalEvaluations,
      submittedEvaluations,
      pendingEvaluations,
      resultsAwaitingVerification,
      publishedResults,
      totalTeamPoints,
      recentSubmissions: evaluations.slice(0, 6),
      publishedPosters: posters.slice(0, 4)
    };
  }

  getAllSubmittedEvaluations({ query = '', competitionId = 'all', status = 'all' } = {}) {
    let list = (this.data.submittedEvaluations || []).map(ev => {
      const comp = (this.data.programmeAssignments || []).find(c =>
        c.id === ev.assignmentId || c.competitionId === ev.competitionId
      );
      return {
        ...ev,
        competitionTitle: comp ? comp.competitionTitle : (ev.competitionId || 'Competition'),
        competitionCode: comp ? comp.competitionCode : 'COMP',
        category: comp ? comp.category : 'General'
      };
    });

    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(e =>
        e.judgeName.toLowerCase().includes(q) ||
        e.competitionTitle.toLowerCase().includes(q) ||
        e.competitionCode.toLowerCase().includes(q) ||
        (e.scores && e.scores.some(s => s.name.toLowerCase().includes(q) || (s.chestNo || '').toLowerCase().includes(q)))
      );
    }

    if (competitionId && competitionId !== 'all') {
      list = list.filter(e => e.competitionId === competitionId || e.assignmentId === competitionId);
    }

    if (status && status !== 'all') {
      list = list.filter(e => e.status.toLowerCase() === status.toLowerCase());
    }

    return list;
  }

  async refreshEvaluationsAndResultsFromFirebase(scope = {}) {
    try {
      const [evalRes, pubRes] = await Promise.all([
        fetchEvaluationsFromFirebase(scope),
        fetchPublishedResultsFromFirebase()
      ]);
      const resolvedRole = String(scope?.role || this._detectActiveSessionScope()?.role || 'PUBLIC').toUpperCase();
      let changed = false;

      if (evalRes?.success && Array.isArray(evalRes.evaluations) && evalRes.evaluations.length > 0) {
        const map = new Map((this.data.submittedEvaluations || []).map(e => [e.id, e]));
        evalRes.evaluations.forEach(ce => {
          if (!ce?.id) return;
          if (resolvedRole === 'JUDGE' && scope?.judgeId && ce.judgeId !== scope.judgeId) return;
          map.set(ce.id, { ...ce });
          changed = true;
        });
        this.data.submittedEvaluations = Array.from(map.values());
      }

      if (pubRes?.success && Array.isArray(pubRes.results) && pubRes.results.length > 0) {
        const pMap = new Map((this.data.resultPosters || []).map(p => [p.competitionId || p.id, p]));
        pubRes.results.forEach(cr => {
          const key = cr?.competitionId || cr?.id;
          if (!key) return;
          const stLower = String(cr.status || '').toLowerCase();
          const isPub = cr.isPublished === true && stLower !== 'correction required' && stLower !== 'cancelled';
          pMap.set(key, { ...cr, id: cr.id || key, isPublished: isPub });
          changed = true;
        });
        this.data.resultPosters = Array.from(pMap.values());
      }

      if (changed) {
        if (resolvedRole !== 'JUDGE') {
          (this.data.programmeAssignments || []).forEach(a => {
            if (!a) return;
            try { this.recalculateCompetitionWorkflow(a.competitionId || a.id, { silent: true, skipFirebaseSync: true }); } catch {}
          });
        }
        this._recomputeStandingsIntoData(this.data);
        this.saveData();
        this._notify();
      }
      return { success: true, changed };
    } catch (err) {
      return { success: false, error: err?.message };
    }
  }

  calculateAggregatedResults(competitionId, options = {}) {
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) return null;

    if (!options.includeCancelled && (assignment.scoringSessionCancelled === true || String(assignment.status || '').toLowerCase() === 'cancelled')) {
      return null;
    }

    const aggregationMode = options.aggregationMode || assignment.aggregationMode || 'average';
    const tieBreakerRule = options.tieBreakerRule || 'criteria_weight';

    const evals = (this.data.submittedEvaluations || []).filter(e =>
      e &&
      (e.competitionId === assignment.competitionId || e.assignmentId === assignment.id) &&
      (options.includeCancelled || (e.sessionCancelled !== true && String(e.status || '').toLowerCase() !== 'cancelled'))
    );

    if (evals.length === 0) return null;

    const isGroup = isGroupOrGeneralProgramme(assignment);
    const participantMap = {};

    // 1. Seed entries from active competition (handles General multi-entry slots cleanly)
    if (isGroup && Array.isArray(assignment.generalEntries) && assignment.generalEntries.length > 0) {
      assignment.generalEntries.forEach(ge => {
        const key = `${ge.teamId}::${ge.entryIndex || 1}`;
        participantMap[key] = {
          studentId: null,
          chestNo: '',
          name: ge.entryLabel || ge.teamName,
          entryLabel: ge.entryLabel || ge.teamName,
          entryIndex: ge.entryIndex || 1,
          teamId: ge.teamId,
          teamName: ge.teamName,
          memberIds: ge.memberIds || [],
          memberNames: ge.memberNames || [],
          judgeScores: [],
          criteriaTotals: {},
          totalSum: 0,
          averageScore: 0
        };
      });
    } else if (!isGroup) {
      (assignment.participants || []).forEach(p => {
        const key = p.studentId || p.chestNo || p.id;
        if (!key) return;
        participantMap[key] = {
          studentId: p.studentId || null,
          chestNo: p.chestNo || '',
          name: p.name || p.teamName,
          teamId: p.teamId,
          teamName: p.teamName || p.name,
          judgeScores: [],
          criteriaTotals: {},
          totalSum: 0,
          averageScore: 0
        };
      });
    }

    // 2. Fold all evaluation sheets dynamically
    evals.forEach(ev => {
      if (Array.isArray(ev.scores)) {
        ev.scores.forEach(sc => {
          const key = isGroup
            ? `${sc.teamId}::${sc.entryIndex || 1}`
            : (sc.studentId || sc.teamId);
          if (!key) return;
          if (!participantMap[key]) {
            participantMap[key] = {
              studentId: sc.studentId || null,
              chestNo: sc.chestNo || '',
              name: sc.entryLabel || sc.name || sc.teamName,
              entryLabel: sc.entryLabel || sc.name || sc.teamName,
              entryIndex: sc.entryIndex || 1,
              teamId: sc.teamId,
              teamName: sc.teamName || sc.name,
              memberIds: sc.memberIds || [],
              memberNames: sc.memberNames || [],
              judgeScores: [],
              criteriaTotals: {},
              totalSum: 0,
              averageScore: 0
            };
          }
          const p = participantMap[key];
          const val = Number(sc.total ?? sc.score ?? 0);
          p.judgeScores.push({
            judgeId: ev.judgeId,
            judgeName: ev.judgeName,
            criteriaMarks: sc.criteriaMarks || {},
            total: val,
            remarks: sc.remarks || ''
          });
          p.totalSum += val;
          if (sc.criteriaMarks) {
            Object.entries(sc.criteriaMarks).forEach(([critId, mark]) => {
              p.criteriaTotals[critId] = (p.criteriaTotals[critId] || 0) + (mark || 0);
            });
          }
        });
      }
    });

    const scoredParticipants = Object.values(participantMap).filter(p => p.judgeScores.length > 0);
    if (scoredParticipants.length === 0) return null;

    const averagedEntries = scoredParticipants.map(p => {
      const count = p.judgeScores.length || 1;
      const avg = parseFloat((p.totalSum / count).toFixed(2));
      return {
        ...p,
        averageScore: avg,
        score: aggregationMode === 'average' ? avg : Number(p.totalSum.toFixed(2))
      };
    });

    // Delegate strictly to centralized scoringEngine
    const calc = calculateCompetitionResults({
      competition: assignment,
      scores: averagedEntries,
      scoringConfig: this.getScoringConfig(),
      teams: this.data.teams || [],
      registeredStudents: this.data.registeredStudents || []
    });

    const rankedParticipants = calc.entries.map(e => ({
      ...e,
      averageScore: e.totalScore,
      computedScore: e.totalScore,
      finalScore: e.totalScore,
      isTie: e.isTied,
      pointsAwarded: e.totalPoints,
      grade: e.grade || null,
      disqualified: false
    }));

    return {
      assignment,
      totalJudgesAssigned: Array.isArray(assignment.assignedJudgeIds) ? assignment.assignedJudgeIds.length : 0,
      judgesSubmitted: evals.length,
      rankedParticipants,
      hasTie: calc.hasTie,
      tieDetails: calc.tieDetails,
      positionPointRule: calc.positionPointRule,
      isGradePointsActive: calc.isGradePointsActive,
      hasConfiguredGradeThresholds: calc.hasConfiguredGradeThresholds,
      isComplete: evals.length > 0,
      aggregationMode,
      tieBreakerRule
    };
  }

  verifyResult(competitionId, { adminNotes = '', verifiedBy = 'Super Admin', actorSession } = {}) {
    const actor = this._resolveJudgeControlActor(actorSession);
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a && (a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId)
    );
    if (!assignment) throw new Error('Competition not found.');

    assignment.verificationStatus = 'Verified';
    assignment.verifiedAt = new Date().toISOString();
    assignment.verifiedBy = verifiedBy || actor.name;
    assignment.verificationNotes = adminNotes;

    const wf = this.recalculateCompetitionWorkflow(assignment.competitionId, { silent: true });

    this.addAuditLog(
      'RESULT_VERIFIED',
      `Reviewed & verified calculations for ${assignment.competitionTitle || assignment.title} by ${verifiedBy || actor.name}`,
      actor.name
    );
    this.saveData();
    this._notify();
    return { success: true, assignment, workflow: wf };
  }

  approveAndPublishResult(competitionId, options = {}) {
    return this._publishCompetitionResultInternal(competitionId, options);
  }

  correctPublishedResult(competitionId, { reason, correctedParticipants, adminUser = 'Super Admin' } = {}) {
    const assignment = (this.data.programmeAssignments || []).find(a =>
      a.competitionId === competitionId || a.id === competitionId || a.competitionCode === competitionId
    );
    if (!assignment) throw new Error('Target competition not found.');
    if (!reason || reason.trim() === '') throw new Error('Correction reason is mandatory.');

    let poster = this.data.resultPosters.find(p =>
      p.competitionId === assignment.competitionId || p.competitionCode === assignment.competitionCode
    );

    this.data.resultCorrectionHistory = this.data.resultCorrectionHistory || [];
    const historyEntry = {
      id: `CORR-${Date.now().toString().slice(-5)}`,
      competitionId: assignment.competitionId,
      competitionTitle: assignment.competitionTitle,
      reason: reason.trim(),
      correctedBy: adminUser,
      timestamp: new Date().toLocaleString(),
      previousPoster: poster ? JSON.parse(JSON.stringify(poster)) : null
    };
    this.data.resultCorrectionHistory.unshift(historyEntry);

    // Revert old poster points from teams
    if (poster) {
      [poster.firstPrize, poster.secondPrize, poster.thirdPrize].forEach(prize => {
        if (prize && prize.teamId && prize.points) {
          const team = this.data.teams.find(t => t.id === prize.teamId);
          if (team) team.points = Math.max(0, (team.points || 0) - prize.points);
        }
      });
    }

    // Apply new corrected participants if provided
    if (Array.isArray(correctedParticipants) && correctedParticipants.length > 0) {
      const p1 = correctedParticipants[0];
      const p2 = correctedParticipants[1];
      const p3 = correctedParticipants[2];

      const newPosterData = {
        firstPrize: p1 ? { name: p1.name, chestNo: p1.chestNo, teamId: p1.teamId, teamName: p1.teamName, score: `${p1.averageScore || p1.score} / 100`, points: p1.pointsAwarded || 30 } : null,
        secondPrize: p2 ? { name: p2.name, chestNo: p2.chestNo, teamId: p2.teamId, teamName: p2.teamName, score: `${p2.averageScore || p2.score} / 100`, points: p2.pointsAwarded || 20 } : null,
        thirdPrize: p3 ? { name: p3.name, chestNo: p3.chestNo, teamId: p3.teamId, teamName: p3.teamName, score: `${p3.averageScore || p3.score} / 100`, points: p3.pointsAwarded || 10 } : null,
        publishedAt: new Date().toLocaleString()
      };

      if (poster) {
        Object.assign(poster, newPosterData);
      }

      [newPosterData.firstPrize, newPosterData.secondPrize, newPosterData.thirdPrize].forEach(prize => {
        if (prize && prize.teamId && prize.points) {
          const team = this.data.teams.find(t => t.id === prize.teamId);
          if (team) team.points = (team.points || 0) + prize.points;
        }
      });
      this.recalculateTeamRankings();
    }

    this.addAuditLog(
      'RESULT_CORRECTED',
      `Corrected results for ${assignment.competitionTitle}: ${reason} by ${adminUser}`
    );
    this.saveData();
    return { success: true, historyEntry };
  }

  rejectResultEvaluation(evalId, reason, adminUser = 'Super Admin') {
    const ev = (this.data.submittedEvaluations || []).find(e => e.id === evalId);
    if (!ev) throw new Error('Evaluation sheet not found.');

    ev.status = 'Correction Requested';
    ev.statusNote = reason || 'Correction requested by festival secretariat.';
    ev.adminFeedbackNote = ev.statusNote;

    this.addAuditLog(
      'EVALUATION_REJECTED',
      `Rejected evaluation sheet ${evalId} (${ev.judgeName}): ${reason} by ${adminUser}`
    );
    this.saveData();
    return { success: true, evaluation: ev };
  }

  getResultCorrectionHistory(competitionId = null) {
    const list = this.data.resultCorrectionHistory || [];
    if (competitionId) {
      return list.filter(h => h.competitionId === competitionId);
    }
    return list;
  }

  // =========================================================================
  // GALLERY MANAGEMENT SYSTEM (STEP 10 - GALLERY MANAGEMENT)
  // =========================================================================

  getGalleryCategories() {
    return this.data.galleryCategories || [];
  }

  getGalleryAlbums(options = {}) {
    const {
      status = 'all',
      category = 'all',
      date = 'all',
      query = '',
      sortBy = 'order',
      includeArchived = false
    } = options;

    let list = (this.data.galleryAlbums || []).map(album => {
      // Compute dynamic media count from galleryMedia
      const allMedia = this.data.galleryMedia || [];
      const albumMedia = allMedia.filter(m => m.albumId === album.id && (includeArchived || !m.isArchived));
      const photoCount = albumMedia.filter(m => m.type === 'photo').length;
      const videoCount = albumMedia.filter(m => m.type === 'video').length;

      return {
        ...album,
        mediaCount: albumMedia.length,
        photoCount,
        videoCount
      };
    });

    if (!includeArchived) {
      list = list.filter(a => !a.isArchived && a.status !== 'Archived');
    }

    if (status !== 'all') {
      list = list.filter(a => a.status === status);
    }

    if (category !== 'all') {
      list = list.filter(a => a.category.toLowerCase() === category.toLowerCase());
    }

    if (date !== 'all') {
      list = list.filter(a => String(a.date).includes(date));
    }

    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(a =>
        a.title.toLowerCase().includes(q) ||
        (a.description && a.description.toLowerCase().includes(q)) ||
        a.category.toLowerCase().includes(q)
      );
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === 'order') return (a.displayOrder || 999) - (b.displayOrder || 999);
      if (sortBy === 'date') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      if (sortBy === 'mediaCount') return (b.mediaCount || 0) - (a.mediaCount || 0);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return 0;
    });

    return list;
  }

  getGalleryAlbumById(id) {
    if (!id) return null;
    const album = (this.data.galleryAlbums || []).find(a => a.id === id);
    if (!album) return null;

    const allMedia = this.data.galleryMedia || [];
    const media = allMedia.filter(m => m.albumId === id && !m.isArchived);
    media.sort((a, b) => (a.displayOrder || 999) - (b.displayOrder || 999));

    return {
      ...album,
      mediaCount: media.length,
      photoCount: media.filter(m => m.type === 'photo').length,
      videoCount: media.filter(m => m.type === 'video').length,
      media
    };
  }

  addGalleryAlbum(albumData, adminUser = 'Super Admin') {
    if (!albumData.title || !albumData.title.trim()) {
      throw new Error('Album title is mandatory.');
    }

    const nextNum = (this.data.galleryAlbums ? this.data.galleryAlbums.length : 0) + 1;
    const newId = `ALB-${nextNum.toString().padStart(2, '0')}`;

    const now = new Date().toISOString();
    const newAlbum = {
      id: newId,
      title: albumData.title.trim(),
      description: (albumData.description || '').trim(),
      date: albumData.date || 'Dec 21, 2026',
      category: albumData.category || 'Festival Moments',
      coverImage: albumData.coverImage || '/assets/main_poster.jpg',
      displayOrder: Number(albumData.displayOrder) || nextNum,
      status: albumData.status || 'Published',
      isArchived: false,
      createdAt: now,
      updatedAt: now
    };

    if (!this.data.galleryAlbums) this.data.galleryAlbums = [];
    this.data.galleryAlbums.push(newAlbum);

    this.addAuditLog(
      'GALLERY_ALBUM_CREATED',
      `Created gallery album "${newAlbum.title}" (${newAlbum.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true, album: newAlbum };
  }

  updateGalleryAlbum(id, updateData, adminUser = 'Super Admin') {
    const album = (this.data.galleryAlbums || []).find(a => a.id === id);
    if (!album) throw new Error('Gallery album not found.');

    if (updateData.title && updateData.title.trim()) {
      album.title = updateData.title.trim();
      // Synchronize denormalized albumTitle on child media
      if (this.data.galleryMedia) {
        this.data.galleryMedia.forEach(m => {
          if (m.albumId === id) m.albumTitle = album.title;
        });
      }
    }
    if (updateData.description !== undefined) album.description = updateData.description.trim();
    if (updateData.date) album.date = updateData.date;
    if (updateData.category) album.category = updateData.category;
    if (updateData.coverImage) album.coverImage = updateData.coverImage;
    if (updateData.displayOrder !== undefined) album.displayOrder = Number(updateData.displayOrder);
    if (updateData.status) album.status = updateData.status;

    album.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_ALBUM_UPDATED',
      `Updated gallery album "${album.title}" (${album.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true, album };
  }

  deleteGalleryAlbum(id, { deleteMedia = false, adminUser = 'Super Admin' } = {}) {
    const idx = (this.data.galleryAlbums || []).findIndex(a => a.id === id);
    if (idx === -1) throw new Error('Gallery album not found.');

    const album = this.data.galleryAlbums[idx];

    if (deleteMedia) {
      // Delete child media items
      this.data.galleryMedia = (this.data.galleryMedia || []).filter(m => m.albumId !== id);
    } else {
      // Safe unlink: detach media from album so original files are NEVER lost or orphaned
      (this.data.galleryMedia || []).forEach(m => {
        if (m.albumId === id) {
          m.albumId = null;
          m.albumTitle = null;
          m.updatedAt = new Date().toISOString();
        }
      });
    }

    this.data.galleryAlbums.splice(idx, 1);

    this.addAuditLog(
      'GALLERY_ALBUM_DELETED',
      `Deleted album "${album.title}" (${album.id}) with deleteMedia=${deleteMedia} by ${adminUser}`
    );
    this.saveData();
    return { success: true, deletedAlbum: album };
  }

  archiveGalleryAlbum(id, adminUser = 'Super Admin') {
    const album = (this.data.galleryAlbums || []).find(a => a.id === id);
    if (!album) throw new Error('Gallery album not found.');

    album.isArchived = true;
    album.status = 'Archived';
    album.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_ALBUM_ARCHIVED',
      `Archived album "${album.title}" (${album.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true, album };
  }

  restoreGalleryAlbum(id, adminUser = 'Super Admin') {
    const album = (this.data.galleryAlbums || []).find(a => a.id === id);
    if (!album) throw new Error('Gallery album not found.');

    album.isArchived = false;
    album.status = 'Published';
    album.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_ALBUM_RESTORED',
      `Restored album "${album.title}" (${album.id}) to Published by ${adminUser}`
    );
    this.saveData();
    return { success: true, album };
  }

  publishGalleryAlbum(id, isPublished = true, adminUser = 'Super Admin') {
    const album = (this.data.galleryAlbums || []).find(a => a.id === id);
    if (!album) throw new Error('Gallery album not found.');

    album.status = isPublished ? 'Published' : 'Draft';
    album.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_ALBUM_PUBLISH_TOGGLED',
      `Set album "${album.title}" (${album.id}) status to ${album.status} by ${adminUser}`
    );
    this.saveData();
    return { success: true, album };
  }

  getGalleryMedia(options = {}) {
    const {
      albumId = 'all',
      type = 'all',
      status = 'all',
      category = 'all',
      date = 'all',
      programmeId = 'all',
      query = '',
      sortBy = 'order',
      includeArchived = false,
      page = 1,
      limit = null
    } = options;

    let list = [...(this.data.galleryMedia || [])];

    if (!includeArchived) {
      list = list.filter(m => !m.isArchived && m.status !== 'Archived');
    }

    if (albumId !== 'all') {
      if (albumId === 'unassigned') {
        list = list.filter(m => !m.albumId);
      } else {
        list = list.filter(m => m.albumId === albumId);
      }
    }

    if (type !== 'all') {
      list = list.filter(m => m.type === type);
    }

    if (status !== 'all') {
      list = list.filter(m => m.status === status);
    }

    if (category !== 'all') {
      list = list.filter(m => m.category && m.category.toLowerCase() === category.toLowerCase());
    }

    if (date !== 'all') {
      list = list.filter(m => String(m.date).includes(date));
    }

    if (programmeId !== 'all') {
      list = list.filter(m => m.relatedProgrammeId === programmeId);
    }

    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      list = list.filter(m =>
        (m.title && m.title.toLowerCase().includes(q)) ||
        (m.caption && m.caption.toLowerCase().includes(q)) ||
        (m.category && m.category.toLowerCase().includes(q)) ||
        (m.albumTitle && m.albumTitle.toLowerCase().includes(q)) ||
        (m.relatedProgrammeTitle && m.relatedProgrammeTitle.toLowerCase().includes(q))
      );
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === 'order') return (a.displayOrder || 999) - (b.displayOrder || 999);
      if (sortBy === 'newest') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      if (sortBy === 'oldest') return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      return 0;
    });

    const totalCount = list.length;

    if (limit && Number(limit) > 0) {
      const start = (Number(page) - 1) * Number(limit);
      list = list.slice(start, start + Number(limit));
    }

    return {
      media: list,
      totalCount,
      page: Number(page),
      totalPages: limit ? Math.ceil(totalCount / Number(limit)) : 1
    };
  }

  getGalleryMediaById(id) {
    if (!id) return null;
    return (this.data.galleryMedia || []).find(m => m.id === id) || null;
  }

  addGalleryMedia(mediaData, adminUser = 'Super Admin') {
    if (!mediaData.title || !mediaData.title.trim()) {
      throw new Error('Media title is mandatory.');
    }
    if (!mediaData.url || !mediaData.url.trim()) {
      throw new Error('Media file URL is mandatory.');
    }

    const nextNum = (this.data.galleryMedia ? this.data.galleryMedia.length : 0) + 1;
    const newId = `MED-${nextNum.toString().padStart(2, '0')}`;

    // Resolve album title if albumId given
    let albumTitle = null;
    if (mediaData.albumId) {
      const alb = (this.data.galleryAlbums || []).find(a => a.id === mediaData.albumId);
      if (alb) albumTitle = alb.title;
    }

    // Resolve programme title if relatedProgrammeId given
    let programmeTitle = null;
    if (mediaData.relatedProgrammeId) {
      const prog = (this.data.programmes || []).find(p => p.id === mediaData.relatedProgrammeId);
      if (prog) programmeTitle = prog.title;
    }

    const now = new Date().toISOString();
    const newMedia = {
      id: newId,
      title: mediaData.title.trim(),
      type: mediaData.type === 'video' ? 'video' : 'photo',
      url: mediaData.url.trim(),
      thumbnailUrl: (mediaData.thumbnailUrl || mediaData.url).trim(),
      caption: (mediaData.caption || '').trim(),
      albumId: mediaData.albumId || null,
      albumTitle,
      category: mediaData.category || 'Festival Moments',
      date: mediaData.date || 'Dec 21, 2026',
      relatedProgrammeId: mediaData.relatedProgrammeId || null,
      relatedProgrammeTitle: programmeTitle,
      relatedCompetitionId: mediaData.relatedCompetitionId || null,
      displayOrder: Number(mediaData.displayOrder) || nextNum,
      status: mediaData.status || 'Published',
      isArchived: false,
      fileSize: mediaData.fileSize || '2.5 MB',
      dimensions: mediaData.dimensions || '1920x1080',
      createdAt: now,
      updatedAt: now
    };

    if (!this.data.galleryMedia) this.data.galleryMedia = [];
    this.data.galleryMedia.push(newMedia);

    // Update album updatedAt if assigned
    if (mediaData.albumId) {
      const album = (this.data.galleryAlbums || []).find(a => a.id === mediaData.albumId);
      if (album) album.updatedAt = now;
    }

    this.addAuditLog(
      'GALLERY_MEDIA_ADDED',
      `Added ${newMedia.type} "${newMedia.title}" (${newMedia.id}) to album ${albumTitle || 'Unassigned'} by ${adminUser}`
    );
    this.saveData();
    return { success: true, media: newMedia };
  }

  updateGalleryMedia(id, updateData, adminUser = 'Super Admin') {
    const media = (this.data.galleryMedia || []).find(m => m.id === id);
    if (!media) throw new Error('Gallery media not found.');

    if (updateData.title && updateData.title.trim()) media.title = updateData.title.trim();
    if (updateData.caption !== undefined) media.caption = updateData.caption.trim();
    if (updateData.type) media.type = updateData.type;
    if (updateData.url) media.url = updateData.url.trim();
    if (updateData.thumbnailUrl) media.thumbnailUrl = updateData.thumbnailUrl.trim();
    if (updateData.category) media.category = updateData.category;
    if (updateData.date) media.date = updateData.date;
    if (updateData.displayOrder !== undefined) media.displayOrder = Number(updateData.displayOrder);
    if (updateData.status) media.status = updateData.status;

    if (updateData.albumId !== undefined) {
      media.albumId = updateData.albumId || null;
      if (media.albumId) {
        const alb = (this.data.galleryAlbums || []).find(a => a.id === media.albumId);
        media.albumTitle = alb ? alb.title : null;
      } else {
        media.albumTitle = null;
      }
    }

    if (updateData.relatedProgrammeId !== undefined) {
      media.relatedProgrammeId = updateData.relatedProgrammeId || null;
      if (media.relatedProgrammeId) {
        const prog = (this.data.programmes || []).find(p => p.id === media.relatedProgrammeId);
        media.relatedProgrammeTitle = prog ? prog.title : null;
      } else {
        media.relatedProgrammeTitle = null;
      }
    }

    if (updateData.relatedCompetitionId !== undefined) {
      media.relatedCompetitionId = updateData.relatedCompetitionId || null;
    }

    media.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_MEDIA_UPDATED',
      `Updated media "${media.title}" (${media.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true, media };
  }

  deleteGalleryMedia(id, { adminUser = 'Super Admin' } = {}) {
    const idx = (this.data.galleryMedia || []).findIndex(m => m.id === id);
    if (idx === -1) throw new Error('Gallery media not found.');

    const media = this.data.galleryMedia[idx];
    this.data.galleryMedia.splice(idx, 1);

    this.addAuditLog(
      'GALLERY_MEDIA_DELETED',
      `Deleted media "${media.title}" (${media.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true, deletedMedia: media };
  }

  archiveGalleryMedia(id, adminUser = 'Super Admin') {
    const media = (this.data.galleryMedia || []).find(m => m.id === id);
    if (!media) throw new Error('Gallery media not found.');

    media.isArchived = true;
    media.status = 'Archived';
    media.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_MEDIA_ARCHIVED',
      `Archived media "${media.title}" (${media.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true, media };
  }

  restoreGalleryMedia(id, adminUser = 'Super Admin') {
    const media = (this.data.galleryMedia || []).find(m => m.id === id);
    if (!media) throw new Error('Gallery media not found.');

    media.isArchived = false;
    media.status = 'Published';
    media.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_MEDIA_RESTORED',
      `Restored media "${media.title}" (${media.id}) to Published by ${adminUser}`
    );
    this.saveData();
    return { success: true, media };
  }

  assignMediaToAlbum(mediaIds, albumId, adminUser = 'Super Admin') {
    if (!Array.isArray(mediaIds) || mediaIds.length === 0) return { success: false };
    const album = (this.data.galleryAlbums || []).find(a => a.id === albumId);
    if (!album) throw new Error('Target album not found.');

    const now = new Date().toISOString();
    mediaIds.forEach(mid => {
      const media = (this.data.galleryMedia || []).find(m => m.id === mid);
      if (media) {
        media.albumId = album.id;
        media.albumTitle = album.title;
        media.updatedAt = now;
      }
    });

    album.updatedAt = now;
    this.addAuditLog(
      'GALLERY_MEDIA_ASSIGNED',
      `Assigned ${mediaIds.length} media items to album "${album.title}" (${album.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true };
  }

  removeMediaFromAlbum(mediaId, adminUser = 'Super Admin') {
    const media = (this.data.galleryMedia || []).find(m => m.id === mediaId);
    if (!media) throw new Error('Media not found.');

    const oldAlbum = media.albumTitle;
    media.albumId = null;
    media.albumTitle = null;
    media.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_MEDIA_UNASSIGNED',
      `Removed media "${media.title}" (${media.id}) from album ${oldAlbum || 'Unknown'} without file deletion by ${adminUser}`
    );
    this.saveData();
    return { success: true, media };
  }

  setAlbumCover(albumId, imageUrl, adminUser = 'Super Admin') {
    const album = (this.data.galleryAlbums || []).find(a => a.id === albumId);
    if (!album) throw new Error('Album not found.');
    if (!imageUrl || !imageUrl.trim()) throw new Error('Image URL is required.');

    album.coverImage = imageUrl.trim();
    album.updatedAt = new Date().toISOString();

    this.addAuditLog(
      'GALLERY_ALBUM_COVER_UPDATED',
      `Updated cover image for album "${album.title}" (${album.id}) by ${adminUser}`
    );
    this.saveData();
    return { success: true, album };
  }

  reorderGalleryMedia(albumId, orderedMediaIds, adminUser = 'Super Admin') {
    if (!Array.isArray(orderedMediaIds)) return;
    orderedMediaIds.forEach((mid, idx) => {
      const media = (this.data.galleryMedia || []).find(m => m.id === mid);
      if (media) media.displayOrder = idx + 1;
    });

    this.addAuditLog(
      'GALLERY_MEDIA_REORDERED',
      `Reordered ${orderedMediaIds.length} media items in album ${albumId} by ${adminUser}`
    );
    this.saveData();
    return { success: true };
  }

  reorderGalleryAlbums(orderedAlbumIds, adminUser = 'Super Admin') {
    if (!Array.isArray(orderedAlbumIds)) return;
    orderedAlbumIds.forEach((aid, idx) => {
      const album = (this.data.galleryAlbums || []).find(a => a.id === aid);
      if (album) album.displayOrder = idx + 1;
    });

    this.addAuditLog(
      'GALLERY_ALBUMS_REORDERED',
      `Reordered ${orderedAlbumIds.length} gallery albums by ${adminUser}`
    );
    this.saveData();
    return { success: true };
  }

  getGalleryDashboardStats() {
    const allMedia = (this.data.galleryMedia || []).filter(m => !m.isArchived);
    const allAlbums = (this.data.galleryAlbums || []).filter(a => !a.isArchived);

    const totalMediaFiles = allMedia.length;
    const totalPhotos = allMedia.filter(m => m.type === 'photo').length;
    const totalVideos = allMedia.filter(m => m.type === 'video').length;
    const totalAlbums = allAlbums.length;

    const publishedMedia = allMedia.filter(m => m.status === 'Published').length;
    const pendingApproval = allMedia.filter(m => m.status === 'Draft' || m.status === 'Pending').length;
    const archivedMedia = (this.data.galleryMedia || []).filter(m => m.isArchived || m.status === 'Archived').length;
    const archivedAlbums = (this.data.galleryAlbums || []).filter(a => a.isArchived || a.status === 'Archived').length;

    // Recent uploads (latest 5)
    const recentUploads = [...allMedia]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);

    // Recently updated albums (latest 5)
    const recentlyUpdatedAlbums = [...allAlbums]
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
      .slice(0, 5);

    return {
      totalMediaFiles,
      totalPhotos,
      totalVideos,
      totalAlbums,
      publishedMedia,
      pendingApproval,
      archivedMedia,
      archivedAlbums,
      recentUploads,
      recentlyUpdatedAlbums
    };
  }

  getPublicGalleryAlbums() {
    // Only published and non-archived albums
    return this.getGalleryAlbums({
      status: 'Published',
      includeArchived: false,
      sortBy: 'order'
    });
  }

  getPublicGalleryMedia(options = {}) {
    const { albumId = 'all', category = 'all', type = 'all', query = '' } = options;
    const result = this.getGalleryMedia({
      albumId,
      category,
      type,
      query,
      status: 'Published',
      includeArchived: false,
      sortBy: 'order'
    });

    // Public sanitization: ensure no internal notes or sensitive data
    const sanitized = result.media.map(m => ({
      id: m.id,
      title: m.title,
      type: m.type,
      url: m.url,
      thumbnailUrl: m.thumbnailUrl,
      caption: m.caption,
      albumId: m.albumId,
      albumTitle: m.albumTitle,
      category: m.category,
      date: m.date,
      relatedProgrammeId: m.relatedProgrammeId,
      relatedProgrammeTitle: m.relatedProgrammeTitle,
      relatedCompetitionId: m.relatedCompetitionId,
      dimensions: m.dimensions,
      displayOrder: m.displayOrder
    }));

    return sanitized;
  }


  // =========================================================================
  // STEP 09 - POSTERS & TEMPLATES MANAGEMENT
  // =========================================================================

  getPosterCategories() {
    return this.data.posterCategories || [];
  }

  getPosters(options = {}) {
    let list = [...(this.data.posters || [])];
    const {
      category = 'all',
      status = 'all',
      programmeId = 'all',
      competitionId = 'all',
      includeArchived = false,
      query = '',
      sortBy = 'newest'
    } = options;

    if (!includeArchived) {
      list = list.filter(p => !p.isArchived && p.status !== 'Archived');
    }

    if (category && category !== 'all') {
      list = list.filter(p => p.category === category);
    }

    if (status && status !== 'all') {
      list = list.filter(p => p.status === status);
    }

    if (programmeId && programmeId !== 'all') {
      list = list.filter(p => p.relatedProgrammeId === programmeId);
    }

    if (competitionId && competitionId !== 'all') {
      list = list.filter(p => p.relatedCompetitionId === competitionId);
    }

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter(p =>
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.shortDescription && p.shortDescription.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.relatedProgrammeTitle && p.relatedProgrammeTitle.toLowerCase().includes(q)) ||
        (p.relatedCompetitionTitle && p.relatedCompetitionTitle.toLowerCase().includes(q)) ||
        (p.tags && p.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortBy === 'oldest') {
      list.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else if (sortBy === 'order') {
      list.sort((a, b) => (a.displayOrder || 999) - (b.displayOrder || 999));
    } else if (sortBy === 'downloads') {
      list.sort((a, b) => (b.downloadsCount || 0) - (a.downloadsCount || 0));
    } else if (sortBy === 'title') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }

    return list;
  }

  getPosterById(id) {
    return (this.data.posters || []).find(p => p.id === id) || null;
  }

  addPoster(posterData, adminUser = 'Super Admin') {
    const list = this.data.posters || [];
    const maxNum = list.reduce((max, p) => {
      const match = (p.id || '').match(/POSTER-(\d+)/i);
      if (match) {
        const n = parseInt(match[1], 10);
        return n > max ? n : max;
      }
      return max;
    }, 0);
    const newId = `POSTER-${(maxNum + 1).toString().padStart(2, '0')}`;

    // Auto-resolve programme title if ID provided
    let progTitle = posterData.relatedProgrammeTitle || null;
    if (posterData.relatedProgrammeId && !progTitle) {
      const prog = (this.data.programmes || []).find(p => p.id === posterData.relatedProgrammeId);
      if (prog) progTitle = prog.title;
    }

    // Auto-resolve competition title if ID provided
    let compTitle = posterData.relatedCompetitionTitle || null;
    if (posterData.relatedCompetitionId && !compTitle) {
      const comp = this.getCompetitionById(posterData.relatedCompetitionId);
      if (comp) compTitle = comp.title;
    }

    const now = new Date().toISOString();
    const createdDate = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const newPoster = {
      id: newId,
      title: posterData.title || 'Untitled Poster',
      shortDescription: posterData.shortDescription || '',
      category: posterData.category || 'Festival Main Posters',
      fileUrl: posterData.fileUrl || '/assets/main_poster.jpg',
      fileName: posterData.fileName || 'poster_file.jpg',
      fileSize: posterData.fileSize || '3.5 MB',
      fileType: posterData.fileType || 'image/jpeg',
      dimensions: posterData.dimensions || '1080 x 1350 px',
      relatedProgrammeId: posterData.relatedProgrammeId || null,
      relatedProgrammeTitle: progTitle,
      relatedCompetitionId: posterData.relatedCompetitionId || null,
      relatedCompetitionTitle: compTitle,
      relatedResultId: posterData.relatedResultId || null,
      displayOrder: parseInt(posterData.displayOrder, 10) || (list.length + 1),
      status: posterData.status || 'Draft',
      isArchived: false,
      rejectionReason: null,
      downloadsCount: 0,
      viewsCount: 0,
      tags: Array.isArray(posterData.tags) ? posterData.tags : (posterData.tags ? posterData.tags.split(',').map(t => t.trim()) : []),
      createdAt: now,
      createdDate: createdDate,
      updatedAt: now,
      approvalHistory: [
        {
          status: posterData.status || 'Draft',
          changedBy: adminUser,
          changedAt: now,
          reason: posterData.status === 'Published' ? 'Published upon creation' : 'Initial upload'
        }
      ]
    };

    this.data.posters.unshift(newPoster);
    this.addAuditLog('POSTER_CREATED', adminUser, `Created poster "${newPoster.title}" (${newPoster.id}) in category ${newPoster.category}`);
    this.saveData();
    return newPoster;
  }

  updatePoster(id, updateData, adminUser = 'Super Admin') {
    const poster = this.getPosterById(id);
    if (!poster) throw new Error(`Poster ${id} not found`);

    // Auto-resolve programme title if changed
    if (updateData.relatedProgrammeId && updateData.relatedProgrammeId !== poster.relatedProgrammeId) {
      const prog = (this.data.programmes || []).find(p => p.id === updateData.relatedProgrammeId);
      if (prog) updateData.relatedProgrammeTitle = prog.title;
    }

    // Auto-resolve competition title if changed
    if (updateData.relatedCompetitionId && updateData.relatedCompetitionId !== poster.relatedCompetitionId) {
      const comp = this.getCompetitionById(updateData.relatedCompetitionId);
      if (comp) updateData.relatedCompetitionTitle = comp.title;
    }

    if (updateData.status && updateData.status !== poster.status) {
      if (!poster.approvalHistory) poster.approvalHistory = [];
      poster.approvalHistory.push({
        status: updateData.status,
        changedBy: adminUser,
        changedAt: new Date().toISOString(),
        reason: updateData.statusReason || `Status changed to ${updateData.status}`
      });
      if (updateData.status === 'Archived') {
        poster.isArchived = true;
      } else if (poster.isArchived && updateData.status !== 'Archived') {
        poster.isArchived = false;
      }
    }

    Object.assign(poster, updateData);
    poster.updatedAt = new Date().toISOString();

    this.addAuditLog('POSTER_UPDATED', adminUser, `Updated poster "${poster.title}" (${poster.id})`);
    this.saveData();
    return poster;
  }

  approvePoster(id, adminUser = 'Super Admin') {
    const poster = this.getPosterById(id);
    if (!poster) throw new Error(`Poster ${id} not found`);

    if (!poster.approvalHistory) poster.approvalHistory = [];
    poster.approvalHistory.push({
      status: 'Approved',
      changedBy: adminUser,
      changedAt: new Date().toISOString(),
      reason: 'Approved for festival publication'
    });

    poster.status = 'Approved';
    poster.rejectionReason = null;
    poster.updatedAt = new Date().toISOString();

    this.addAuditLog('POSTER_APPROVED', adminUser, `Approved poster "${poster.title}" (${poster.id})`);
    this.saveData();
    return poster;
  }

  rejectPoster(id, reason, adminUser = 'Super Admin') {
    const poster = this.getPosterById(id);
    if (!poster) throw new Error(`Poster ${id} not found`);

    if (!poster.approvalHistory) poster.approvalHistory = [];
    poster.approvalHistory.push({
      status: 'Draft',
      changedBy: adminUser,
      changedAt: new Date().toISOString(),
      reason: reason || 'Revision required'
    });

    poster.status = 'Draft';
    poster.rejectionReason = reason || 'Revision required by administration';
    poster.updatedAt = new Date().toISOString();

    this.addAuditLog('POSTER_REJECTED', adminUser, `Rejected poster "${poster.title}" (${poster.id}): ${reason}`);
    this.saveData();
    return poster;
  }

  publishPoster(id, isPublished = true, adminUser = 'Super Admin') {
    const poster = this.getPosterById(id);
    if (!poster) throw new Error(`Poster ${id} not found`);

    const newStatus = isPublished ? 'Published' : 'Draft';
    if (!poster.approvalHistory) poster.approvalHistory = [];
    poster.approvalHistory.push({
      status: newStatus,
      changedBy: adminUser,
      changedAt: new Date().toISOString(),
      reason: isPublished ? 'Published to public portal' : 'Unpublished to draft'
    });

    poster.status = newStatus;
    poster.isArchived = false;
    poster.updatedAt = new Date().toISOString();

    this.addAuditLog('POSTER_PUBLISH_TOGGLE', adminUser, `Set poster "${poster.title}" status to ${newStatus}`);
    this.saveData();
    return poster;
  }

  archivePoster(id, adminUser = 'Super Admin') {
    const poster = this.getPosterById(id);
    if (!poster) throw new Error(`Poster ${id} not found`);

    if (!poster.approvalHistory) poster.approvalHistory = [];
    poster.approvalHistory.push({
      status: 'Archived',
      changedBy: adminUser,
      changedAt: new Date().toISOString(),
      reason: 'Archived by administrator'
    });

    poster.status = 'Archived';
    poster.isArchived = true;
    poster.updatedAt = new Date().toISOString();

    this.addAuditLog('POSTER_ARCHIVED', adminUser, `Archived poster "${poster.title}" (${poster.id})`);
    this.saveData();
    return poster;
  }

  restorePoster(id, adminUser = 'Super Admin') {
    const poster = this.getPosterById(id);
    if (!poster) throw new Error(`Poster ${id} not found`);

    if (!poster.approvalHistory) poster.approvalHistory = [];
    poster.approvalHistory.push({
      status: 'Draft',
      changedBy: adminUser,
      changedAt: new Date().toISOString(),
      reason: 'Restored from archive'
    });

    poster.status = 'Draft';
    poster.isArchived = false;
    poster.updatedAt = new Date().toISOString();

    this.addAuditLog('POSTER_RESTORED', adminUser, `Restored poster "${poster.title}" (${poster.id}) to Draft`);
    this.saveData();
    return poster;
  }

  deletePoster(id, { adminUser = 'Super Admin' } = {}) {
    const index = (this.data.posters || []).findIndex(p => p.id === id);
    if (index === -1) throw new Error(`Poster ${id} not found`);

    const deleted = this.data.posters.splice(index, 1)[0];
    this.addAuditLog('POSTER_DELETED', adminUser, `Permanently deleted poster "${deleted.title}" (${deleted.id})`);
    this.saveData();
    return deleted;
  }

  replacePosterFile(id, fileData, adminUser = 'Super Admin') {
    const poster = this.getPosterById(id);
    if (!poster) throw new Error(`Poster ${id} not found`);

    poster.fileUrl = fileData.fileUrl || poster.fileUrl;
    poster.fileName = fileData.fileName || poster.fileName;
    poster.fileSize = fileData.fileSize || poster.fileSize;
    poster.fileType = fileData.fileType || poster.fileType;
    if (fileData.dimensions) poster.dimensions = fileData.dimensions;
    poster.updatedAt = new Date().toISOString();

    if (!poster.approvalHistory) poster.approvalHistory = [];
    poster.approvalHistory.push({
      status: poster.status,
      changedBy: adminUser,
      changedAt: new Date().toISOString(),
      reason: `Replaced poster file with ${poster.fileName}`
    });

    this.addAuditLog('POSTER_FILE_REPLACED', adminUser, `Replaced graphic file for poster "${poster.title}" (${poster.id})`);
    this.saveData();
    return poster;
  }

  incrementPosterDownload(id) {
    const poster = this.getPosterById(id);
    if (poster) {
      poster.downloadsCount = (poster.downloadsCount || 0) + 1;
      this.saveData();
      return poster.downloadsCount;
    }
    return 0;
  }

  // --- TEMPLATES METHODS ---

  getPosterTemplates(options = {}) {
    let list = [...(this.data.posterTemplates || [])];
    const {
      category = 'all',
      status = 'all',
      includeArchived = false,
      query = ''
    } = options;

    if (!includeArchived) {
      list = list.filter(t => !t.isArchived && t.status !== 'Archived');
    }

    if (category && category !== 'all') {
      list = list.filter(t => t.category === category);
    }

    if (status && status !== 'all') {
      list = list.filter(t => t.status === status);
    }

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter(t =>
        (t.name && t.name.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.category && t.category.toLowerCase().includes(q)) ||
        (t.softwareFormat && t.softwareFormat.toLowerCase().includes(q))
      );
    }

    return list;
  }

  getPosterTemplateById(id) {
    return (this.data.posterTemplates || []).find(t => t.id === id) || null;
  }

  addPosterTemplate(templateData, adminUser = 'Super Admin') {
    const list = this.data.posterTemplates || [];
    const maxNum = list.reduce((max, t) => {
      const match = (t.id || '').match(/TMPL-(\d+)/i);
      if (match) {
        const n = parseInt(match[1], 10);
        return n > max ? n : max;
      }
      return max;
    }, 0);
    const newId = `TMPL-${(maxNum + 1).toString().padStart(2, '0')}`;
    const now = new Date().toISOString();

    const newTemplate = {
      id: newId,
      name: templateData.name || 'Untitled Template',
      category: templateData.category || 'Result Posters',
      previewUrl: templateData.previewUrl || '/assets/brand/official_dalenzia_fest_gold.png',
      originalFileUrl: templateData.originalFileUrl || templateData.previewUrl || '/assets/brand/official_dalenzia_fest_gold.png',
      originalFileName: templateData.originalFileName || 'template_master.psd',
      description: templateData.description || '',
      dimensions: templateData.dimensions || '1080 x 1350 px',
      softwareFormat: templateData.softwareFormat || 'Adobe Photoshop (.PSD)',
      fileSize: templateData.fileSize || '15.0 MB',
      status: templateData.status || 'Active',
      isArchived: false,
      downloadsCount: 0,
      createdAt: now,
      updatedAt: now
    };

    this.data.posterTemplates.unshift(newTemplate);
    this.addAuditLog('TEMPLATE_CREATED', adminUser, `Created design template "${newTemplate.name}" (${newTemplate.id})`);
    this.saveData();
    return newTemplate;
  }

  updatePosterTemplate(id, updateData, adminUser = 'Super Admin') {
    const template = this.getPosterTemplateById(id);
    if (!template) throw new Error(`Template ${id} not found`);

    Object.assign(template, updateData);
    template.updatedAt = new Date().toISOString();

    this.addAuditLog('TEMPLATE_UPDATED', adminUser, `Updated design template "${template.name}" (${template.id})`);
    this.saveData();
    return template;
  }

  togglePosterTemplateStatus(id, adminUser = 'Super Admin') {
    const template = this.getPosterTemplateById(id);
    if (!template) throw new Error(`Template ${id} not found`);

    template.status = template.status === 'Active' ? 'Inactive' : 'Active';
    template.updatedAt = new Date().toISOString();

    this.addAuditLog('TEMPLATE_STATUS_TOGGLE', adminUser, `Toggled template "${template.name}" to ${template.status}`);
    this.saveData();
    return template;
  }

  archivePosterTemplate(id, adminUser = 'Super Admin') {
    const template = this.getPosterTemplateById(id);
    if (!template) throw new Error(`Template ${id} not found`);

    template.status = 'Archived';
    template.isArchived = true;
    template.updatedAt = new Date().toISOString();

    this.addAuditLog('TEMPLATE_ARCHIVED', adminUser, `Archived template "${template.name}" (${template.id})`);
    this.saveData();
    return template;
  }

  deletePosterTemplate(id, { adminUser = 'Super Admin' } = {}) {
    const index = (this.data.posterTemplates || []).findIndex(t => t.id === id);
    if (index === -1) throw new Error(`Template ${id} not found`);

    const deleted = this.data.posterTemplates.splice(index, 1)[0];
    this.addAuditLog('TEMPLATE_DELETED', adminUser, `Deleted template "${deleted.name}" (${deleted.id})`);
    this.saveData();
    return deleted;
  }

  incrementTemplateDownload(id) {
    const template = this.getPosterTemplateById(id);
    if (template) {
      template.downloadsCount = (template.downloadsCount || 0) + 1;
      this.saveData();
      return template.downloadsCount;
    }
    return 0;
  }

  // --- RESULT POSTER AUTO-GENERATION ---

  generateResultPoster(competitionId, options = {}, adminUser = 'Super Admin') {
    const comp = this.getCompetitionById(competitionId);
    if (!comp) throw new Error(`Competition ${competitionId} not found`);

    // Look up verified result in resultPosters
    const resultPoster = (this.data.resultPosters || []).find(rp => rp.competitionId === competitionId);
    if (!resultPoster && !comp.resultPublished) {
      throw new Error(`No published verified results found for competition ${comp.title}`);
    }

    const firstPrize = resultPoster ? resultPoster.firstPrize : (comp.winners && comp.winners[0]);
    const winnerText = firstPrize ? `Winner: ${firstPrize.name} (${firstPrize.teamName || 'Team'})` : 'Official Proclamation';

    const posterTitle = `${comp.title} — Official Result Proclamation`;
    const posterDesc = `Official verified winner honors folio for ${comp.title}${comp.venue ? ` conducted at ${comp.venue}` : ''}. ${winnerText}.`;

    // Check if an existing result poster already exists
    let existing = (this.data.posters || []).find(p => p.relatedCompetitionId === competitionId && p.category === 'Result Posters');
    if (existing) {
      existing.shortDescription = posterDesc;
      existing.status = 'Published';
      existing.updatedAt = new Date().toISOString();
      this.saveData();
      return existing;
    }

    const newPoster = this.addPoster({
      title: posterTitle,
      shortDescription: posterDesc,
      category: 'Result Posters',
      fileUrl: options.fileUrl || '/assets/results/results_hero_stage.png',
      fileName: `result_${comp.code || comp.id}.png`,
      fileSize: '5.2 MB',
      fileType: 'image/png',
      dimensions: '1080 x 1350 px',
      relatedProgrammeId: comp.programmeId || null,
      relatedProgrammeTitle: comp.programmeTitle || null,
      relatedCompetitionId: comp.id,
      relatedCompetitionTitle: comp.title,
      relatedResultId: resultPoster ? resultPoster.id : null,
      displayOrder: 1,
      status: 'Published',
      tags: ['Result', 'Verified', 'Official', comp.category || 'Competition']
    }, adminUser);

    return newPoster;
  }

  // --- POSTERS DASHBOARD METRICS ---

  getPosterDashboardStats() {
    const posters = this.data.posters || [];
    const templates = this.data.posterTemplates || [];

    const totalPosters = posters.length;
    const publishedPosters = posters.filter(p => p.status === 'Published' && !p.isArchived).length;
    const draftPosters = posters.filter(p => p.status === 'Draft' && !p.isArchived).length;
    const pendingPosters = posters.filter(p => p.status === 'Pending Approval' && !p.isArchived).length;
    const approvedPosters = posters.filter(p => p.status === 'Approved' && !p.isArchived).length;
    const archivedPosters = posters.filter(p => p.status === 'Archived' || p.isArchived).length;

    const totalTemplates = templates.length;
    const activeTemplates = templates.filter(t => t.status === 'Active' && !t.isArchived).length;
    const archivedTemplates = templates.filter(t => t.status === 'Archived' || t.isArchived).length;

    const totalDownloads = posters.reduce((sum, p) => sum + (p.downloadsCount || 0), 0) +
      templates.reduce((sum, t) => sum + (t.downloadsCount || 0), 0);

    const recentPosters = [...posters]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);

    const recentTemplates = [...templates]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 4);

    return {
      totalPosters,
      publishedPosters,
      draftPosters,
      pendingPosters,
      approvedPosters,
      archivedPosters,
      totalTemplates,
      activeTemplates,
      archivedTemplates,
      totalDownloads,
      recentPosters,
      recentTemplates
    };
  }

  // --- PUBLIC WEBSITE INTEGRATION ---

  getPublicPosters(options = {}) {
    // Strictly ONLY Published, non-archived posters
    const { category = 'all', query = '', sortBy = 'order' } = options;
    const list = this.getPosters({
      category,
      status: 'Published',
      includeArchived: false,
      query,
      sortBy
    });

    // Strip internal administrative data
    return list.map(p => ({
      id: p.id,
      title: p.title,
      shortDescription: p.shortDescription,
      category: p.category,
      fileUrl: p.fileUrl,
      fileName: p.fileName,
      fileSize: p.fileSize,
      fileType: p.fileType,
      dimensions: p.dimensions,
      relatedProgrammeId: p.relatedProgrammeId,
      relatedProgrammeTitle: p.relatedProgrammeTitle,
      relatedCompetitionId: p.relatedCompetitionId,
      relatedCompetitionTitle: p.relatedCompetitionTitle,
      displayOrder: p.displayOrder,
      downloadsCount: p.downloadsCount,
      createdDate: p.createdDate,
      tags: p.tags
    }));
  }

  getPublicPosterTemplates(options = {}) {
    // Strictly Active, non-archived templates
    const { category = 'all', query = '' } = options;
    const list = this.getPosterTemplates({
      category,
      status: 'Active',
      includeArchived: false,
      query
    });

    return list.map(t => ({
      id: t.id,
      name: t.name,
      category: t.category,
      previewUrl: t.previewUrl,
      originalFileUrl: t.originalFileUrl,
      originalFileName: t.originalFileName,
      description: t.description,
      dimensions: t.dimensions,
      softwareFormat: t.softwareFormat,
      fileSize: t.fileSize,
      downloadsCount: t.downloadsCount
    }));
  }


  // =========================================================================
  // STEP 11 - ANNOUNCEMENTS MANAGEMENT
  // =========================================================================

  getAnnouncementCategories() {
    return this.data.announcementCategories || [];
  }

  // Evaluate scheduled releases and expired entries based on current local time
  _evaluateAnnouncementTimings() {
    const now = new Date();
    let hasChanges = false;

    (this.data.announcements || []).forEach(ann => {
      // 1. Scheduled -> Published transition if scheduled time reached
      if (ann.status === 'Scheduled' && ann.publishTimestamp) {
        const schedTime = new Date(ann.publishTimestamp);
        if (now >= schedTime) {
          ann.status = 'Published';
          ann.updatedAt = now.toISOString();
          hasChanges = true;
          // Dispatch in-app notification if audience includes Judges or Everyone
          this._syncAnnouncementNotification(ann);
        }
      }

      // 2. Published -> Expired transition if expiry time passed
      if (ann.status === 'Published' && ann.expiryTimestamp) {
        const expTime = new Date(ann.expiryTimestamp);
        if (now > expTime) {
          ann.status = 'Expired';
          ann.updatedAt = now.toISOString();
          hasChanges = true;
        }
      }
    });

    if (hasChanges) {
      this.saveData();
    }
  }

  _syncAnnouncementNotification(ann) {
    if (!this.data.notifications) this.data.notifications = [];
    const notifKey = `ANN-NOTIF-${ann.id}`;
    const alreadyExists = this.data.notifications.some(n => n.announcementId === ann.id || n.id === notifKey);
    if (alreadyExists) return;

    if (ann.targetAudience === 'Judges' || ann.targetAudience === 'Everyone') {
      const newNotif = {
        id: notifKey,
        announcementId: ann.id,
        judgeId: null, // Broadcast to all judges
        recipientName: 'All Official Adjudicators',
        type: ann.category || 'Announcement',
        title: ann.title,
        message: ann.summary || ann.title,
        date: `${ann.publishDate || 'Today'}, ${ann.publishTime || 'Now'}`,
        priority: ann.priority,
        read: false,
        createdAt: new Date().toISOString()
      };
      this.data.notifications.unshift(newNotif);
    }
  }

  getAnnouncements(options = {}) {
    this._evaluateAnnouncementTimings();

    let list = [...(this.data.announcements || [])];
    const {
      category = 'all',
      audience = 'all',
      priority = 'all',
      status = 'all',
      includeArchived = false,
      programmeId = 'all',
      competitionId = 'all',
      query = '',
      sortBy = 'newest',
      portalRole = null // 'student' | 'team_leader' | 'judge' | 'public' | 'admin'
    } = options;

    if (!includeArchived) {
      list = list.filter(a => !a.isArchived && a.status !== 'Archived');
    }

    // Role-based Audience Filtering
    if (portalRole === 'public') {
      list = list.filter(a => a.targetAudience === 'Everyone' && a.status === 'Published');
    } else if (portalRole === 'student') {
      list = list.filter(a => (a.targetAudience === 'Everyone' || a.targetAudience === 'Students') && a.status === 'Published');
    } else if (portalRole === 'team_leader') {
      list = list.filter(a => (a.targetAudience === 'Everyone' || a.targetAudience === 'Team Leaders') && a.status === 'Published');
    } else if (portalRole === 'judge') {
      list = list.filter(a => (a.targetAudience === 'Everyone' || a.targetAudience === 'Judges') && a.status === 'Published');
    } else if (audience && audience !== 'all') {
      list = list.filter(a => a.targetAudience === audience);
    }

    if (category && category !== 'all') {
      list = list.filter(a => a.category === category);
    }

    if (priority && priority !== 'all') {
      list = list.filter(a => a.priority === priority);
    }

    if (status && status !== 'all') {
      list = list.filter(a => a.status === status);
    }

    if (programmeId && programmeId !== 'all') {
      list = list.filter(a => a.relatedProgrammeId === programmeId);
    }

    if (competitionId && competitionId !== 'all') {
      list = list.filter(a => a.relatedCompetitionId === competitionId);
    }

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter(a =>
        (a.title && a.title.toLowerCase().includes(q)) ||
        (a.summary && a.summary.toLowerCase().includes(q)) ||
        (a.content && a.content.toLowerCase().includes(q)) ||
        (a.category && a.category.toLowerCase().includes(q)) ||
        (a.targetAudience && a.targetAudience.toLowerCase().includes(q)) ||
        (a.author && a.author.toLowerCase().includes(q))
      );
    }

    // Sort order
    if (sortBy === 'pinned_first') {
      list.sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
    } else if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortBy === 'oldest') {
      list.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else if (sortBy === 'priority') {
      const pWeight = { 'Urgent': 3, 'Important': 2, 'Normal': 1 };
      list.sort((a, b) => (pWeight[b.priority] || 0) - (pWeight[a.priority] || 0));
    } else if (sortBy === 'views') {
      list.sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0));
    } else if (sortBy === 'title') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }

    return list;
  }

  getAnnouncementById(id) {
    this._evaluateAnnouncementTimings();
    return (this.data.announcements || []).find(a => a.id === id) || null;
  }

  addAnnouncement(annData, adminUser = 'Super Admin') {
    if (!annData.title || !annData.title.trim()) {
      throw new Error('Announcement title is mandatory.');
    }

    const list = this.data.announcements || [];
    const maxNum = list.reduce((max, a) => {
      const match = (a.id || '').match(/ANN-(\d+)/i);
      if (match) {
        const n = parseInt(match[1], 10);
        return n > max ? n : max;
      }
      return max;
    }, 0);
    const newId = `ANN-${(maxNum + 1).toString().padStart(2, '0')}`;

    // Auto-resolve programme title
    let progTitle = annData.relatedProgrammeTitle || null;
    if (annData.relatedProgrammeId && !progTitle) {
      const prog = (this.data.programmes || []).find(p => p.id === annData.relatedProgrammeId);
      if (prog) progTitle = prog.title;
    }

    // Auto-resolve competition title
    let compTitle = annData.relatedCompetitionTitle || null;
    if (annData.relatedCompetitionId && !compTitle) {
      const comp = this.getCompetitionById(annData.relatedCompetitionId);
      if (comp) compTitle = comp.title;
    }

    const now = new Date();
    const createdDateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const createdTimeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    // Compute publish timestamps
    let pubTimestamp = now.toISOString();
    let initialStatus = annData.status || 'Draft';

    if (annData.publishDate && annData.publishTime) {
      try {
        const parsedPub = new Date(`${annData.publishDate} ${annData.publishTime}`);
        if (!isNaN(parsedPub.getTime())) {
          pubTimestamp = parsedPub.toISOString();
          if (parsedPub > now && initialStatus !== 'Draft') {
            initialStatus = 'Scheduled';
          }
        }
      } catch (e) {
        console.warn('Date parse fallback', e);
      }
    }

    // Compute expiry timestamp
    let expTimestamp = null;
    if (annData.expiryDate) {
      try {
        const parsedExp = new Date(`${annData.expiryDate} ${annData.expiryTime || '11:59 PM'}`);
        if (!isNaN(parsedExp.getTime())) {
          expTimestamp = parsedExp.toISOString();
        }
      } catch (e) {
        console.warn('Expiry date parse fallback', e);
      }
    }

    const newAnnouncement = {
      id: newId,
      title: annData.title.trim(),
      summary: (annData.summary || '').trim(),
      content: (annData.content || annData.summary || '').trim(),
      category: annData.category || 'General Announcement',
      targetAudience: annData.targetAudience || 'Everyone',
      relatedProgrammeId: annData.relatedProgrammeId || null,
      relatedProgrammeTitle: progTitle,
      relatedCompetitionId: annData.relatedCompetitionId || null,
      relatedCompetitionTitle: compTitle,
      priority: annData.priority || 'Normal',
      status: initialStatus,
      publishDate: annData.publishDate || createdDateStr,
      publishTime: annData.publishTime || createdTimeStr,
      publishTimestamp: pubTimestamp,
      expiryDate: annData.expiryDate || null,
      expiryTime: annData.expiryTime || null,
      expiryTimestamp: expTimestamp,
      featuredImageUrl: annData.featuredImageUrl || null,
      attachmentUrl: annData.attachmentUrl || null,
      attachmentName: annData.attachmentName || null,
      attachmentSize: annData.attachmentSize || null,
      viewsCount: 0,
      isPinned: Boolean(annData.isPinned),
      isArchived: false,
      author: annData.author || adminUser || 'Festival Secretariat',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };

    this.data.announcements.unshift(newAnnouncement);

    // If published immediately, dispatch notification to judges
    if (newAnnouncement.status === 'Published') {
      this._syncAnnouncementNotification(newAnnouncement);
    }

    this.addAuditLog('ANNOUNCEMENT_CREATED', adminUser, `Created announcement "${newAnnouncement.title}" (${newAnnouncement.id}) for audience ${newAnnouncement.targetAudience}`);
    this.saveData();
    return newAnnouncement;
  }

  updateAnnouncement(id, updateData, adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    // Auto-resolve programme title if changed
    if (updateData.relatedProgrammeId && updateData.relatedProgrammeId !== ann.relatedProgrammeId) {
      const prog = (this.data.programmes || []).find(p => p.id === updateData.relatedProgrammeId);
      if (prog) updateData.relatedProgrammeTitle = prog.title;
    }

    // Auto-resolve competition title if changed
    if (updateData.relatedCompetitionId && updateData.relatedCompetitionId !== ann.relatedCompetitionId) {
      const comp = this.getCompetitionById(updateData.relatedCompetitionId);
      if (comp) updateData.relatedCompetitionTitle = comp.title;
    }

    // Recompute timestamps if date/time altered
    if (updateData.publishDate || updateData.publishTime) {
      const dateStr = updateData.publishDate || ann.publishDate;
      const timeStr = updateData.publishTime || ann.publishTime;
      try {
        const parsed = new Date(`${dateStr} ${timeStr}`);
        if (!isNaN(parsed.getTime())) {
          updateData.publishTimestamp = parsed.toISOString();
          const now = new Date();
          if (parsed > now && (updateData.status || ann.status) !== 'Draft') {
            updateData.status = 'Scheduled';
          }
        }
      } catch (e) { }
    }

    if (updateData.expiryDate) {
      const dateStr = updateData.expiryDate;
      const timeStr = updateData.expiryTime || ann.expiryTime || '11:59 PM';
      try {
        const parsed = new Date(`${dateStr} ${timeStr}`);
        if (!isNaN(parsed.getTime())) {
          updateData.expiryTimestamp = parsed.toISOString();
        }
      } catch (e) { }
    }

    Object.assign(ann, updateData);
    ann.updatedAt = new Date().toISOString();

    if (ann.status === 'Published') {
      this._syncAnnouncementNotification(ann);
    }

    this.addAuditLog('ANNOUNCEMENT_UPDATED', adminUser, `Updated announcement "${ann.title}" (${ann.id})`);
    this.saveData();
    return ann;
  }

  publishAnnouncement(id, adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    ann.status = 'Published';
    ann.isArchived = false;
    ann.updatedAt = new Date().toISOString();

    this._syncAnnouncementNotification(ann);
    this.addAuditLog('ANNOUNCEMENT_PUBLISHED', adminUser, `Published announcement "${ann.title}" (${ann.id})`);
    this.saveData();
    return ann;
  }

  unpublishAnnouncement(id, adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    ann.status = 'Draft';
    ann.updatedAt = new Date().toISOString();

    this.addAuditLog('ANNOUNCEMENT_UNPUBLISHED', adminUser, `Unpublished announcement "${ann.title}" (${ann.id}) to Draft`);
    this.saveData();
    return ann;
  }

  scheduleAnnouncement(id, publishDate, publishTime, adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    const parsed = new Date(`${publishDate} ${publishTime}`);
    if (isNaN(parsed.getTime())) throw new Error('Invalid schedule date or time');

    ann.publishDate = publishDate;
    ann.publishTime = publishTime;
    ann.publishTimestamp = parsed.toISOString();
    ann.status = 'Scheduled';
    ann.updatedAt = new Date().toISOString();

    this.addAuditLog('ANNOUNCEMENT_SCHEDULED', adminUser, `Scheduled announcement "${ann.title}" (${ann.id}) for ${publishDate} ${publishTime}`);
    this.saveData();
    return ann;
  }

  extendAnnouncementExpiry(id, newExpiryDate, newExpiryTime = '11:59 PM', adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    const parsed = new Date(`${newExpiryDate} ${newExpiryTime}`);
    if (isNaN(parsed.getTime())) throw new Error('Invalid expiry date or time');

    ann.expiryDate = newExpiryDate;
    ann.expiryTime = newExpiryTime;
    ann.expiryTimestamp = parsed.toISOString();
    if (ann.status === 'Expired' && parsed > new Date()) {
      ann.status = 'Published';
    }
    ann.updatedAt = new Date().toISOString();

    this.addAuditLog('ANNOUNCEMENT_EXPIRY_EXTENDED', adminUser, `Extended expiry for "${ann.title}" (${ann.id}) to ${newExpiryDate}`);
    this.saveData();
    return ann;
  }

  togglePinAnnouncement(id, adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    ann.isPinned = !ann.isPinned;
    ann.updatedAt = new Date().toISOString();

    this.addAuditLog('ANNOUNCEMENT_PIN_TOGGLED', adminUser, `Toggled pinned status for "${ann.title}" (${ann.id}) to ${ann.isPinned}`);
    this.saveData();
    return ann;
  }

  archiveAnnouncement(id, adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    ann.status = 'Archived';
    ann.isArchived = true;
    ann.updatedAt = new Date().toISOString();

    this.addAuditLog('ANNOUNCEMENT_ARCHIVED', adminUser, `Archived announcement "${ann.title}" (${ann.id})`);
    this.saveData();
    return ann;
  }

  restoreAnnouncement(id, adminUser = 'Super Admin') {
    const ann = this.getAnnouncementById(id);
    if (!ann) throw new Error(`Announcement ${id} not found`);

    ann.status = 'Draft';
    ann.isArchived = false;
    ann.updatedAt = new Date().toISOString();

    this.addAuditLog('ANNOUNCEMENT_RESTORED', adminUser, `Restored announcement "${ann.title}" (${ann.id}) to Draft`);
    this.saveData();
    return ann;
  }

  deleteAnnouncement(id, { adminUser = 'Super Admin' } = {}) {
    const index = (this.data.announcements || []).findIndex(a => a.id === id);
    if (index === -1) throw new Error(`Announcement ${id} not found`);

    const deleted = this.data.announcements.splice(index, 1)[0];
    this.addAuditLog('ANNOUNCEMENT_DELETED', adminUser, `Permanently deleted announcement "${deleted.title}" (${deleted.id})`);
    this.saveData();
    return deleted;
  }

  incrementAnnouncementView(id) {
    const ann = (this.data.announcements || []).find(a => a.id === id);
    if (ann) {
      ann.viewsCount = (ann.viewsCount || 0) + 1;
      this.saveData();
      return ann.viewsCount;
    }
    return 0;
  }

  // --- ANNOUNCEMENT DASHBOARD METRICS ---

  getAnnouncementDashboardStats() {
    this._evaluateAnnouncementTimings();

    const list = this.data.announcements || [];

    const totalAnnouncements = list.length;
    const publishedAnnouncements = list.filter(a => a.status === 'Published' && !a.isArchived).length;
    const draftAnnouncements = list.filter(a => a.status === 'Draft' && !a.isArchived).length;
    const scheduledAnnouncements = list.filter(a => a.status === 'Scheduled' && !a.isArchived).length;
    const expiredAnnouncements = list.filter(a => a.status === 'Expired' && !a.isArchived).length;
    const archivedAnnouncements = list.filter(a => a.status === 'Archived' || a.isArchived).length;

    const urgentAnnouncements = list.filter(a => a.priority === 'Urgent' && a.status === 'Published' && !a.isArchived).length;

    const audienceDistribution = {
      everyone: list.filter(a => a.targetAudience === 'Everyone').length,
      teamLeaders: list.filter(a => a.targetAudience === 'Team Leaders').length,
      students: list.filter(a => a.targetAudience === 'Students').length,
      judges: list.filter(a => a.targetAudience === 'Judges').length,
      adminOnly: list.filter(a => a.targetAudience === 'Admin Only').length
    };

    const recentAnnouncements = [...list]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);

    return {
      totalAnnouncements,
      publishedAnnouncements,
      draftAnnouncements,
      scheduledAnnouncements,
      expiredAnnouncements,
      archivedAnnouncements,
      urgentAnnouncements,
      audienceDistribution,
      recentAnnouncements
    };
  }

  // --- PUBLIC & PORTAL INTEGRATION ---

  getPublicAnnouncements(options = {}) {
    // Strictly: targetAudience === 'Everyone', status === 'Published', unexpired, non-archived
    return this.getAnnouncements({
      ...options,
      portalRole: 'public',
      includeArchived: false,
      sortBy: 'pinned_first'
    }).map(a => ({
      id: a.id,
      title: a.title,
      summary: a.summary,
      content: a.content,
      category: a.category,
      priority: a.priority,
      publishDate: a.publishDate,
      publishTime: a.publishTime,
      featuredImageUrl: a.featuredImageUrl,
      attachmentUrl: a.attachmentUrl,
      attachmentName: a.attachmentName,
      attachmentSize: a.attachmentSize,
      isPinned: a.isPinned,
      author: a.author,
      relatedProgrammeTitle: a.relatedProgrammeTitle,
      relatedCompetitionTitle: a.relatedCompetitionTitle
    }));
  }

  getAudienceAnnouncements(audienceRole, options = {}) {
    return this.getAnnouncements({
      ...options,
      portalRole: audienceRole,
      includeArchived: false,
      sortBy: 'pinned_first'
    });
  }



  // =========================================================================
  // STEP 12: REPORTS & ANALYTICS MODULE INTEGRATION METHODS
  // =========================================================================

  getFestivalAnalyticsOverview(filters = {}) {
    const students = this.getStudents();
    const teams = this.getTeams();
    const competitions = this.getCompetitions();
    const programmes = this.getProgrammes();
    const judges = this.getJudges();
    const guests = this.getProgrammeGuests();
    const posters = this.data.resultPosters || [];
    const gallery = this.data.galleryMedia || [];
    const announcements = this.data.announcements || [];
    const evaluations = this.getAllSubmittedEvaluations();

    // 1. Festival Overview
    const totalStudents = students.length;
    const totalTeams = teams.filter(t => t.status === 'Active' || !t.status).length;
    const totalCompetitions = competitions.length;
    const totalProgrammes = programmes.length;
    const totalJudges = judges.length;
    const activeJudges = judges.filter(j => j.status === 'Active' || !j.status).length;
    const totalProgrammeGuests = guests.length;
    const publishedPosters = posters.filter(p => p.status === 'Published');
    const totalPublishedResults = publishedPosters.length;
    const totalGalleryMedia = gallery.length;

    // 2. Competition Overview
    let totalCompetitionRegistrations = 0;
    const categoryMap = {};
    competitions.forEach(c => {
      const regCount = c.participants?.length || c.registeredCount || 0;
      totalCompetitionRegistrations += regCount;
      const cat = c.category || 'General';
      if (!categoryMap[cat]) {
        categoryMap[cat] = { name: cat, count: 0, publishedCount: 0, registrations: 0 };
      }
      categoryMap[cat].count++;
      categoryMap[cat].registrations += regCount;
      if (c.isPublished || (c.resultPoster && c.resultPoster.status === 'Published')) {
        categoryMap[cat].publishedCount++;
      }
    });

    const completedCompetitions = competitions.filter(c => c.isPublished || c.status === 'Approved' || c.status === 'Completed').length;
    const pendingEvaluations = competitions.filter(c => !c.isPublished && (c.status === 'Under Verification' || (c.submittedEvaluationsCount > 0 && c.submittedEvaluationsCount < (c.assignedJudgeIds?.length || 1)))).length;

    const competitionCategories = Object.values(categoryMap);

    // 3. Programme Overview
    const scheduledProgrammes = programmes.filter(p => p.status === 'Scheduled').length;
    const completedProgrammes = programmes.filter(p => p.status === 'Completed').length;
    const cancelledProgrammes = programmes.filter(p => p.status === 'Cancelled').length;
    const upcomingProgrammes = scheduledProgrammes;
    const guestParticipation = programmes.filter(p => p.guestName || p.guestId || p.guest).length;

    const progCategoryMap = {};
    programmes.forEach(p => {
      const cat = p.category || 'General';
      progCategoryMap[cat] = (progCategoryMap[cat] || 0) + 1;
    });
    const programmeCategories = Object.entries(progCategoryMap).map(([name, count]) => ({
      name,
      count,
      percentage: totalProgrammes > 0 ? Math.round((count / totalProgrammes) * 100) : 0
    }));

    // 4. Team Overview
    const totalTeamPoints = teams.reduce((acc, t) => acc + (t.points || 0), 0);
    const sortedTeams = [...teams].sort((a, b) => (b.points || 0) - (a.points || 0));

    let firstPositionsCount = 0;
    let secondPositionsCount = 0;
    let thirdPositionsCount = 0;
    publishedPosters.forEach(p => {
      if (p.firstPrize) firstPositionsCount++;
      if (p.secondPrize) secondPositionsCount++;
      if (p.thirdPrize) thirdPositionsCount++;
    });

    const teamPerformanceSummary = sortedTeams.map(t => {
      let firsts = 0;
      let seconds = 0;
      let thirds = 0;
      publishedPosters.forEach(p => {
        if (p.firstPrize?.teamId === t.id) firsts++;
        if (p.secondPrize?.teamId === t.id) seconds++;
        if (p.thirdPrize?.teamId === t.id) thirds++;
      });
      return {
        teamId: t.id,
        teamCode: t.code,
        teamName: t.name,
        subname: t.subname,
        points: t.points || 0,
        rank: t.rank || 0,
        badge: t.badge,
        firsts,
        seconds,
        thirds,
        totalAwards: firsts + seconds + thirds
      };
    });

    return {
      festivalOverview: {
        totalStudents,
        totalTeams,
        totalCompetitions,
        totalProgrammes,
        totalJudges,
        activeJudges,
        totalProgrammeGuests,
        totalPublishedResults,
        totalGalleryMedia,
        totalAnnouncements: announcements.filter(a => a.status === 'Published').length,
        totalPosters: (this.data.posters || []).length
      },
      competitionOverview: {
        totalRegistrations: totalCompetitionRegistrations,
        completedCompetitions,
        pendingEvaluations,
        publishedResults: totalPublishedResults,
        categories: competitionCategories
      },
      programmeOverview: {
        totalProgrammes,
        scheduledProgrammes,
        completedProgrammes,
        cancelledProgrammes,
        upcomingProgrammes,
        guestParticipation,
        categories: programmeCategories
      },
      teamOverview: {
        totalTeamPoints,
        rankedTeams: teamPerformanceSummary,
        firstPositionsAwarded: firstPositionsCount,
        secondPositionsAwarded: secondPositionsCount,
        thirdPositionsAwarded: thirdPositionsCount,
        totalAwardsAwarded: firstPositionsCount + secondPositionsCount + thirdPositionsCount,
        topTeam: sortedTeams[0] || null,
        averageTeamPoints: teams.length > 0 ? Math.round(totalTeamPoints / teams.length) : 0
      }
    };
  }

  getTeamPerformanceReports(filters = {}) {
    const teams = this.getTeams();
    const students = this.getStudents();
    const competitions = this.getCompetitions();
    const standings = this.getCentralizedStandings();
    const standingMap = new Map(standings.teamStandings.map(s => [s.id, s]));

    let reports = teams.map(t => {
      const teamStudents = students.filter(s => s.teamId === t.id);
      const calcTeam = standingMap.get(t.id) || {};

      let compRegs = 0;
      let individualEntriesCount = 0;
      let groupEntriesCount = 0;
      let onStageEntriesCount = 0;
      let offStageEntriesCount = 0;
      const competitionPerformance = [];

      competitions.forEach(c => {
        const teamPts = (c.participants || []).filter(p =>
          p.teamId === t.id || teamStudents.some(s => s.id === p.studentId)
        );
        if (teamPts.length > 0) {
          compRegs += teamPts.length;
          const isGrp = isGroupOrGeneralProgramme(c);
          const clsNorm = String(c.classification || c.format || '').toLowerCase().replace(/[\s_-]/g, '');
          if (isGrp) groupEntriesCount += teamPts.length;
          else individualEntriesCount += teamPts.length;
          if (clsNorm === 'offstage') offStageEntriesCount += teamPts.length;
          else onStageEntriesCount += teamPts.length;

          const matchedCompStanding = standings.computedCompetitions.find(sc => sc.competitionId === c.id || sc.competitionCode === c.code);
          const teamResultEntries = matchedCompStanding
            ? (matchedCompStanding.entries || []).filter(e => e.teamId === t.id)
            : [];
          const earnedPoints = teamResultEntries.reduce((sum, e) => sum + Number(e.totalPoints || 0), 0);
          competitionPerformance.push({
            competitionId: c.id,
            code: c.code || c.competitionCode,
            title: c.title || c.competitionTitle,
            category: c.category,
            classification: c.classification || c.format || 'On Stage',
            type: c.type || (isGrp ? 'Group' : 'Individual'),
            entriesCount: teamPts.length,
            isPublished: Boolean(c.isPublished || matchedCompStanding),
            earnedPoints,
            bestRank: teamResultEntries.length > 0 ? Math.min(...teamResultEntries.map(e => e.rank || 99)) : null
          });
        }
      });

      const categoryDistribution = {
        'Sub Junior': teamStudents.filter(s => normalizeCategoryName(s.classCategory, { migrateLegacy: true }) === 'Sub Junior').length,
        'Junior': teamStudents.filter(s => normalizeCategoryName(s.classCategory, { migrateLegacy: true }) === 'Junior').length,
        'Senior': teamStudents.filter(s => normalizeCategoryName(s.classCategory, { migrateLegacy: true }) === 'Senior').length
      };

      const resultsList = [];
      standings.computedCompetitions.forEach(comp => {
        comp.entries.forEach(entry => {
          if (entry.teamId === t.id && (entry.totalPoints > 0 || entry.rank <= 3)) {
            resultsList.push({
              competitionTitle: comp.competitionTitle,
              competitionCode: comp.competitionCode,
              category: comp.category,
              classification: comp.classification,
              isGroup: comp.isGroup,
              position: entry.positionLabel,
              rank: entry.rank,
              studentName: entry.entryLabel || entry.name,
              chestNo: entry.chestNo,
              score: `${entry.totalScore} / ${comp.maxMarks}`,
              grade: entry.grade,
              positionPoints: entry.positionPoints,
              gradePoints: entry.gradePoints,
              points: entry.totalPoints
            });
          }
        });
      });

      const firsts = calcTeam.goldCount || 0;
      const seconds = calcTeam.silverCount || 0;
      const thirds = calcTeam.bronzeCount || 0;

      return {
        teamId: t.id,
        teamCode: t.code,
        teamName: t.name,
        subname: t.subname,
        leader: t.leader,
        leaderContact: t.leaderContact,
        totalStudents: teamStudents.length || t.members || 0,
        actualStudentRecordsCount: teamStudents.length,
        categoryDistribution,
        totalCompetitionRegistrations: compRegs,
        totalParticipations: compRegs,
        individualEntriesCount,
        groupEntriesCount,
        onStageEntriesCount,
        offStageEntriesCount,
        publishedResultsCount: competitionPerformance.filter(cp => cp.isPublished).length,
        firstPositions: firsts,
        secondPositions: seconds,
        thirdPositions: thirds,
        totalAwards: firsts + seconds + thirds,
        individualPoints: calcTeam.individualPoints || 0,
        groupGeneralPoints: calcTeam.groupGeneralPoints || 0,
        totalPoints: calcTeam.points || 0,
        currentRank: calcTeam.rank || 1,
        badge: t.badge,
        status: t.status || 'Active',
        results: resultsList,
        competitionPerformance,
        categoryPerformance: calcTeam.categoryPoints || {}
      };
    });

    // Apply Filters
    if (filters.teamId && filters.teamId !== 'all') {
      reports = reports.filter(r => r.teamId === filters.teamId);
    }
... [truncated for diff preview]