// DALENZIA FEST 2K26 - Centralized Firebase Firestore & Cloud Synchronization Service
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  query,
  where,
  orderBy,
  runTransaction,
  serverTimestamp
} from "firebase/firestore";
import { db, auth, analytics } from "./config.js";

const isIsolatedTestEnv = () => Boolean(typeof globalThis !== 'undefined' && globalThis.__DALENZIA_ISOLATED_TEST__);
const getMockFirestoreAdapter = () => (typeof globalThis !== 'undefined' ? globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ : null);

/**
 * Collections schema for DALENZIA FEST 2K26:
 * - 'registrations': Centralized registration desk records (Main Admin & Convener)
 * - 'students': Official Dalailussunna Dars student registry (46 scholars)
 * - 'programmes': 77 official charter programmes across Sub Junior, Junior, Senior, General
 * - 'evaluations': Judge score sheets and submitted evaluations
 * - 'published_results': Verified and published competition results & posters
 * - 'system_config': Scoring configurations, marks schema, and festival metadata
 */

export const COLLECTIONS = {
  REGISTRATIONS: "registrations",
  STUDENTS: "students",
  PROGRAMMES: "programmes",
  STUDENT_PROGRAMME_ALLOCATIONS: "student_programme_allocations",
  CENTRAL_PROGRAMMES: "central_programmes",
  CENTRAL_PROGRAMME_REVIEWS: "central_programme_reviews",
  CENTRAL_PROGRAMME_HISTORY: "central_programme_history",
  SCHEDULES: "programme_schedules",
  STAGES: "stages",
  OFF_STAGE_SCHEDULES: "off_stage_schedules",
  OFF_STAGE_ATTENDANCE: "off_stage_attendance",
  EVALUATIONS: "evaluations",
  PUBLISHED_RESULTS: "published_results",
  TEAMS: "teams",
  TEAM_ALLOCATIONS: "team_allocations",
  PORTAL_ACCOUNTS: "portal_accounts",
  CONFIG: "system_config",
  LOGS: "audit_logs"
};

/**
 * Save / Update a Team record to Firebase Firestore
 */
export async function syncTeamToFirebase(teamRecord) {
  try {
    if (isIsolatedTestEnv() || !teamRecord || !teamRecord.id) return { success: false, error: "Skipped or missing team ID" };
    const docRef = doc(db, COLLECTIONS.TEAMS, String(teamRecord.id));
    // Strip private student PII (phone, email, dob) from public team leaderboard summary
    const safeStudents = Array.isArray(teamRecord.students)
      ? teamRecord.students.map((s) => ({
          id: s.id,
          chestNo: s.chestNo,
          name: s.name,
          category: s.category || s.classCategory,
          isLeader: Boolean(s.isLeader),
          isAsstLeader: Boolean(s.isAsstLeader),
          role: s.role || null
        }))
      : [];
    await setDoc(docRef, {
      ...teamRecord,
      students: safeStudents,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: teamRecord.id };
  } catch (err) {
    console.warn("Failed to sync team to Firebase:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Save / Update a student team assignment in Firebase Firestore
 */
export async function syncStudentTeamAssignmentToFirebase(assignment) {
  try {
    if (!assignment || !assignment.studentId) return { success: false, error: "Missing student ID" };
    const docRef = doc(db, COLLECTIONS.TEAM_ALLOCATIONS, String(assignment.studentId));
    await setDoc(docRef, {
      ...assignment,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (err) {
    console.warn("Failed to sync student team assignment to Firebase:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Record a team allocation audit log entry to Firebase Firestore
 */
export async function syncTeamAuditLogToFirebase(logEntry) {
  try {
    const docRef = doc(db, COLLECTIONS.LOGS, logEntry.id || `LOG-${Date.now()}`);
    await setDoc(docRef, {
      ...logEntry,
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (err) {
    console.warn("Failed to sync team audit log to Firebase:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Subscribe to real-time teams updates (Shared across Team Leader, Convener & Main Admin)
 */
export function subscribeToTeams(onUpdate, onError) {
  try {
    const colRef = collection(db, COLLECTIONS.TEAMS);
    return onSnapshot(colRef, (snapshot) => {
      const records = [];
      snapshot.forEach((doc) => {
        records.push({ ...doc.data(), id: doc.id });
      });
      if (onUpdate) onUpdate(records);
    }, (err) => {
      console.warn("Real-time teams listener fallback:", err);
      if (onError) onError(err);
    });
  } catch (err) {
    console.warn("Failed to initialize teams snapshot listener:", err);
    return () => {};
  }
}

/**
 * Subscribe to real-time student registry updates from Firebase Firestore
 */
export function subscribeToStudents(onUpdate, onError, scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.subscribeStudents) {
    return mock.subscribeStudents(onUpdate, onError, scope);
  }
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.STUDENTS);
    const role = String(scope?.role || '').toUpperCase();
    // Scope Firestore query so Team Leader / Student rules validate deterministically
    if (role === 'STUDENT' && scope?.studentId) {
      const docRef = doc(db, COLLECTIONS.STUDENTS, String(scope.studentId));
      return onSnapshot(docRef, (snap) => {
        if (onUpdate) onUpdate(snap.exists() ? [{ ...snap.data(), id: snap.id }] : []);
      }, (err) => {
        if (onError) onError(err);
      });
    }
    const targetQuery = role === 'TEAM_LEADER' && scope?.teamId
      ? query(colRef, where('teamId', '==', String(scope.teamId)))
      : colRef;

    return onSnapshot(targetQuery, (snapshot) => {
      const records = [];
      snapshot.forEach((d) => {
        records.push({ ...d.data(), id: d.id });
      });
      if (onUpdate) onUpdate(records);
    }, (err) => {
      console.warn("Real-time students listener fallback:", err);
      if (onError) onError(err);
    });
  } catch (err) {
    console.warn("Failed to initialize students snapshot listener:", err);
    return () => {};
  }
}

/**
 * Fetch students from Firebase Firestore using rule-compatible scoped queries
 */
export async function fetchStudentsFromFirebase(scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.fetchStudents) {
    return mock.fetchStudents(scope);
  }
  try {
    if (isIsolatedTestEnv() || !db) {
      return { success: false, error: "Firebase unavailable in current environment.", students: [] };
    }
    const colRef = collection(db, COLLECTIONS.STUDENTS);
    const role = String(scope?.role || '').toUpperCase();
    if (role === 'STUDENT' && scope?.studentId) {
      const snap = await getDoc(doc(db, COLLECTIONS.STUDENTS, String(scope.studentId)));
      return { success: true, students: snap.exists() ? [{ ...snap.data(), id: snap.id }] : [] };
    }
    const targetQuery = role === 'TEAM_LEADER' && scope?.teamId
      ? query(colRef, where('teamId', '==', String(scope.teamId)))
      : colRef;

    const snapshot = await getDocs(targetQuery);
    const records = [];
    snapshot.forEach((d) => {
      records.push({ ...d.data(), id: d.id });
    });
    return { success: true, students: records };
  } catch (err) {
    console.warn("Failed to fetch students from Firebase Firestore:", err);
    return { success: false, error: err.message, code: err.code, students: [] };
  }
}

/**
 * Save / Update a single student record in Firebase Firestore
 */
export async function syncStudentToFirebase(student) {
  const mock = getMockFirestoreAdapter();
  if (mock?.saveStudent) {
    return mock.saveStudent(student);
  }
  try {
    if (isIsolatedTestEnv()) {
      return { success: false, error: "Firebase writes disabled in isolated offline mode." };
    }
    if (!db || !student || !student.id) {
      return { success: false, error: "Missing student ID or Firebase database instance." };
    }
    if (student.name !== undefined && String(student.name).trim() === "") {
      return { success: false, error: "Student name cannot be empty." };
    }
    const permanentId = String(student.id).trim();
    const docRef = doc(db, COLLECTIONS.STUDENTS, permanentId);
    const {
      password: _pw,
      initialPassword: _ipw,
      plaintextPassword: _ppw,
      rawPassword: _rpw,
      ...cleanStudent
    } = student;
    await setDoc(docRef, {
      ...cleanStudent,
      id: permanentId,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: permanentId };
  } catch (err) {
    console.warn("Failed to sync student to Firebase:", err);
    return { success: false, error: err.message, code: err.code };
  }
}

/**
 * Permanently delete a single student record from Firebase Firestore
 */
export async function deleteStudentFromFirebase(studentId) {
  const mock = getMockFirestoreAdapter();
  if (mock?.deleteStudent) {
    return mock.deleteStudent(studentId);
  }
  try {
    if (isIsolatedTestEnv()) {
      return { success: false, error: "Firebase deletes disabled in isolated offline mode." };
    }
    if (!db || !studentId) {
      return { success: false, error: "Missing student ID or Firebase database instance." };
    }
    const docRef = doc(db, COLLECTIONS.STUDENTS, String(studentId));
    await deleteDoc(docRef);
    return { success: true, id: String(studentId) };
  } catch (err) {
    console.warn("Failed to delete student from Firebase:", err);
    return { success: false, error: err.message, code: err.code };
  }
}

/**
 * Test connectivity with Firebase Firestore
 */
export async function testFirebaseConnection() {
  try {
    const testDocRef = doc(db, COLLECTIONS.CONFIG, "connectivity_status");
    const activeProject = db?.app?.options?.projectId || "dalenziafest";
    await setDoc(testDocRef, {
      lastChecked: serverTimestamp(),
      projectId: activeProject,
      festival: "DALENZIA FEST 2K26",
      edition: "NUEVA ERA",
      clientVersion: "2.6.0",
      status: "online"
    }, { merge: true });
    return { success: true, message: `Connected to Firebase Firestore (${activeProject})` };
  } catch (err) {
    console.warn("Firebase Firestore connection notice:", err.message);
    return { success: false, message: err.message, code: err.code };
  }
}

/**
 * Save / Update a registration record to Firebase Firestore
 */
export async function syncRegistrationToFirebase(regRecord) {
  try {
    if (!regRecord || !regRecord.id) return { success: false, error: "Missing registration ID" };
    const docRef = doc(db, COLLECTIONS.REGISTRATIONS, String(regRecord.id));
    await setDoc(docRef, {
      ...regRecord,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: regRecord.id };
  } catch (err) {
    console.warn("Failed to sync registration to Firebase:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Subscribe to real-time registration desk updates (Shared across Main Admin & Convener)
 */
export function subscribeToRegistrations(onUpdate, onError) {
  try {
    const colRef = collection(db, COLLECTIONS.REGISTRATIONS);
    return onSnapshot(colRef, (snapshot) => {
      const records = [];
      snapshot.forEach((doc) => {
        records.push({ ...doc.data(), id: doc.id });
      });
      if (onUpdate) onUpdate(records);
    }, (err) => {
      console.warn("Real-time registration listener fallback:", err);
      if (onError) onError(err);
    });
  } catch (err) {
    console.warn("Failed to initialize registration snapshot listener:", err);
    return () => {};
  }
}

/**
 * Sync scoring & marks configuration to Firebase Firestore
 */
export async function syncScoringConfigToFirebase(scoringConfig) {
  try {
    if (isIsolatedTestEnv() || !db || !scoringConfig) return { success: false };
    const docRef = doc(db, COLLECTIONS.CONFIG, "scoring_engine");
    await setDoc(docRef, {
      ...scoringConfig,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (err) {
    console.warn("Failed to sync scoring config to Firebase:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Export full festival snapshot to Firebase
 */
export async function syncFestivalStoreToCloud(storeData) {
  const results = {
    programmes: 0,
    students: 0,
    teams: 0,
    registrations: 0,
    errors: []
  };

  try {
    // 1. Sync programmes (stripping legacy inline participants & categoryArena fields)
    if (storeData.programmes && Array.isArray(storeData.programmes)) {
      for (const prog of storeData.programmes) {
        const res = await syncCompetitionToFirebase(prog);
        if (res.success) results.programmes++;
        else results.errors.push(`Prog ${prog?.id}: ${res.error}`);
      }
    }

    // 2. Sync students (stripping any password fields)
    const studentList = storeData.students || storeData.registeredStudents;
    if (Array.isArray(studentList)) {
      for (const stud of studentList) {
        const res = await syncStudentToFirebase(stud);
        if (res.success) results.students++;
        else results.errors.push(`Student ${stud?.id}: ${res.error}`);
      }
    }

    // 3. Sync teams (with stripped public student summary)
    if (Array.isArray(storeData.teams)) {
      for (const team of storeData.teams) {
        const res = await syncTeamToFirebase(team);
        if (res.success) results.teams++;
        else results.errors.push(`Team ${team?.id}: ${res.error}`);
      }
    }

    // 4. Sync registrations
    if (storeData.registrations && Array.isArray(storeData.registrations)) {
      for (const reg of storeData.registrations) {
        const res = await syncRegistrationToFirebase(reg);
        if (res.success) results.registrations++;
        else results.errors.push(`Reg ${reg?.id}: ${res.error}`);
      }
    }

    return {
      success: results.errors.length === 0,
      ...(results.errors.length > 0 ? { error: `${results.errors.length} records failed to sync (${results.errors[0]})` } : {}),
      results
    };
  } catch (err) {
    return { success: false, error: err.message, results };
  }
}

/**
 * Save / Update a Programme Schedule entry in Firebase Firestore
 */
export async function syncScheduleToFirebase(scheduleEntry) {
  try {
    if (!db) return { success: false, error: "Firebase not initialized" };
    const docId = String(scheduleEntry.id);
    const docRef = doc(db, COLLECTIONS.SCHEDULES, docId);
    await setDoc(docRef, {
      ...scheduleEntry,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (error) {
    console.error("Error syncing schedule to Firebase:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Fetch all Programme Schedules from Firebase Firestore
 */
export async function fetchSchedulesFromFirebase() {
  try {
    if (isIsolatedTestEnv() || !db) return [];
    const colRef = collection(db, COLLECTIONS.SCHEDULES);
    const snapshot = await getDocs(colRef);
    const schedules = [];
    snapshot.forEach(d => {
      schedules.push({ id: d.id, ...d.data() });
    });
    return schedules;
  } catch (error) {
    console.error("Error fetching schedules from Firebase:", error);
    return [];
  }
}

/**
 * Real-time listener for Programme Schedules
 */
export function subscribeToSchedules(callback) {
  if (!db) return () => {};
  const colRef = collection(db, COLLECTIONS.SCHEDULES);
  return onSnapshot(colRef, (snapshot) => {
    const list = [];
    snapshot.forEach(d => list.push({ id: d.id, ...d.data() }));
    callback(list);
  }, (err) => {
    console.error("Schedule subscription error:", err);
  });
}

/**
 * Delete a Programme Schedule entry from Firebase Firestore
 */
export async function deleteScheduleFromFirebase(scheduleId) {
  try {
    if (!db) return { success: false, error: "Firebase not initialized" };
    const { deleteDoc } = await import("firebase/firestore");
    const docRef = doc(db, COLLECTIONS.SCHEDULES, String(scheduleId));
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    console.error("Error deleting schedule from Firebase:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Save / Update an active competition / programme record to Firestore ('programmes')
 */
export async function syncCompetitionToFirebase(competitionData) {
  try {
    if (!competitionData?.id) return { success: false, error: "Invalid competition data or missing competition ID" };
    const docId = String(competitionData.id);
    const {
      participants: _legacyPts,
      generalEntries: _legacyGen,
      categoryArena: _legacyArena,
      arena: _legacyArenaField,
      ...cleanCompetition
    } = competitionData;

    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.syncCompetition) {
        const mockRes = await adapter.syncCompetition(docId, cleanCompetition);
        return (mockRes && typeof mockRes === 'object')
          ? { success: mockRes.success !== false, id: docId, ...mockRes }
          : { success: true, id: docId };
      }
      return { success: false, error: "Mock Firestore adapter unavailable" };
    }
    if (!db) return { success: false, error: "Firebase Firestore is not initialized" };

    const compRef = doc(db, COLLECTIONS.PROGRAMMES, docId);
    if (isBlockedDemo79Record(docId, cleanCompetition)) {
      return { success: false, blocked: true, error: "Removed demo programme PRG-DEMO-79 cannot be synced." };
    }
    await setDoc(compRef, {
      ...cleanCompetition,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: docId };
  } catch (error) {
    console.error("Error syncing competition to Firebase:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Delete a competition / programme document permanently from Firestore ('programmes')
 */
export async function deleteCompetitionFromFirebase(competitionId) {
  try {
    if (!competitionId) return { success: false, error: "Invalid competition ID" };
    const docId = String(competitionId);
    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.deleteCompetition) {
        await adapter.deleteCompetition(docId);
        return { success: true, id: docId };
      }
      return { success: false, error: "Mock Firestore adapter unavailable" };
    }
    if (!db) return { success: false, error: "Firebase Firestore is not initialized" };

    const compRef = doc(db, COLLECTIONS.PROGRAMMES, docId);
    await deleteDoc(compRef);
    return { success: true, id: docId };
  } catch (error) {
    console.error("Error deleting competition from Firebase:", error);
    return { success: false, error: error.message };
  }
}

export function isBlockedDemo79Record(docId, data = null) {
  const re = /prg[-_]?demo[-_]?79|demo[-_]?79|\bdemo\s*79\b/i;
  if (docId && re.test(String(docId))) return true;
  if (!data || typeof data !== 'object') return false;
  const fields = [
    data.id,
    data.competitionId,
    data.programmeId,
    data.assignmentId,
    data.code,
    data.competitionCode,
    data.programmeCode,
    data.name,
    data.title,
    data.competitionTitle,
    data.programmeName
  ];
  return fields.some(v => v && re.test(String(v)));
}

/**
 * Fetch all competitions directly from Firestore ('programmes')
 */
export async function fetchCompetitionsFromFirebase() {
  if (isIsolatedTestEnv()) {
    const adapter = getMockFirestoreAdapter();
    if (adapter?.fetchCompetitions) {
      return adapter.fetchCompetitions();
    }
    return [];
  }
  if (!db) return [];
  const colRef = collection(db, COLLECTIONS.PROGRAMMES);
  const snapshot = await getDocs(colRef);
  const list = [];
  snapshot.forEach(d => {
    const data = d.data();
    if (isBlockedDemo79Record(d.id, data)) return;
    list.push({ id: d.id, ...data });
  });
  return list;
}

/**
 * Real-time listener for active competitions / programme definitions ('programmes')
 */
export function subscribeToCompetitions(onUpdate, onError) {
  if (isIsolatedTestEnv()) {
    const adapter = getMockFirestoreAdapter();
    if (adapter?.subscribeCompetitions) {
      return adapter.subscribeCompetitions(onUpdate, onError);
    }
    return () => {};
  }
  if (!db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.PROGRAMMES);
    return onSnapshot(colRef, (snapshot) => {
      const list = [];
      snapshot.forEach(d => {
        const data = d.data();
        if (d.id === 'PUBLIC_TEAM_STANDINGS_SNAPSHOT' || data?.isTeamStandingsSnapshot === true) return;
        if (isBlockedDemo79Record(d.id, data)) return;
        list.push({ id: d.id, ...data });
      });
      onUpdate(list);
    }, (err) => {
      console.error("Competitions subscription error:", err);
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

/**
 * Sync judge evaluation / approval status to Firestore
 */
export async function syncEvaluationToFirebase(evaluationData) {
  try {
    if (!evaluationData?.id) return { success: false, error: "Invalid evaluation data" };
    const docId = String(evaluationData.id);
    if (isBlockedDemo79Record(docId, evaluationData)) {
      return { success: false, blocked: true, error: "Removed demo programme PRG-DEMO-79 cannot be synced." };
    }
    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.syncEvaluation) {
        const res = await adapter.syncEvaluation(docId, evaluationData);
        return (res && typeof res === 'object') ? { success: res.success !== false, id: docId, ...res } : { success: true, id: docId };
      }
      return { success: false, error: "Mock Firestore adapter unavailable" };
    }
    if (!db) return { success: false, error: "Firebase Firestore is not initialized" };

    const evalRef = doc(db, COLLECTIONS.EVALUATIONS, docId);
    await setDoc(evalRef, {
      ...evaluationData,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: docId };
  } catch (error) {
    console.error("Error syncing evaluation to Firebase:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Fetch evaluations directly from Firestore ('evaluations') with optional judge/team scope
 */
export async function fetchEvaluationsFromFirebase(scope = {}) {
  try {
    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.fetchEvaluations) {
        return await adapter.fetchEvaluations(scope);
      }
      return { success: true, evaluations: [] };
    }
    if (!db) return { success: false, evaluations: [] };
    const colRef = collection(db, COLLECTIONS.EVALUATIONS);
    const q = (scope?.role === 'JUDGE' && scope?.judgeId)
      ? query(colRef, where("judgeId", "==", String(scope.judgeId)))
      : colRef;
    const snap = await getDocs(q);
    const evaluations = [];
    snap.forEach(d => {
      const data = d.data();
      if (isBlockedDemo79Record(d.id, data)) return;
      evaluations.push({ id: d.id, ...data });
    });
    return { success: true, evaluations };
  } catch (error) {
    console.error("Error fetching evaluations from Firebase:", error);
    return { success: false, error: error.message, evaluations: [] };
  }
}

/**
 * Real-time listener for judge evaluations & approvals (strictly scoped for Judge role)
 */
export function subscribeToEvaluations(onUpdate, onError, scope = {}) {
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.EVALUATIONS);
    const targetQuery = (scope?.role === 'JUDGE' && scope?.judgeId)
      ? query(colRef, where("judgeId", "==", String(scope.judgeId)))
      : colRef;
    return onSnapshot(targetQuery, (snapshot) => {
      const list = [];
      snapshot.forEach(d => {
        const data = d.data();
        if (isBlockedDemo79Record(d.id, data)) return;
        list.push({ id: d.id, ...data });
      });
      onUpdate(list);
    }, (err) => {
      console.error("Evaluations subscription error:", err);
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

export async function deleteEvaluationFromFirebase(evalId) {
  try {
    if (!evalId) return { success: false, error: "Invalid evaluation ID" };
    const docId = String(evalId);
    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.deleteEvaluation) {
        return await adapter.deleteEvaluation(docId);
      }
      return { success: true };
    }
    if (!db) return { success: false, error: "Firebase Firestore is not initialized" };
    const { deleteDoc } = await import("firebase/firestore");
    await deleteDoc(doc(db, COLLECTIONS.EVALUATIONS, docId));
    return { success: true };
  } catch (error) {
    console.warn("Evaluation delete fallback:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Sync official published result poster / verification state to Firestore
 */
export async function syncPublishedResultToFirebase(resultData) {
  try {
    if (!resultData?.competitionId) return { success: false, error: "Invalid published result" };
    const docId = String(resultData.competitionId);
    if (isBlockedDemo79Record(docId, resultData)) {
      return { success: false, blocked: true, error: "Removed demo programme PRG-DEMO-79 cannot be published." };
    }
    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.syncPublishedResult) {
        const res = await adapter.syncPublishedResult(docId, resultData);
        return (res && typeof res === 'object') ? { success: res.success !== false, id: docId, ...res } : { success: true, id: docId };
      }
      return { success: false, error: "Mock Firestore adapter unavailable" };
    }
    if (!db) return { success: false, error: "Firebase Firestore is not initialized" };

    const resRef = doc(db, COLLECTIONS.PUBLISHED_RESULTS, docId);
    await setDoc(resRef, {
      ...resultData,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: docId };
  } catch (error) {
    console.error("Error syncing published result to Firebase:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Fetch official published results directly from Firestore ('published_results')
 */
export async function fetchPublishedResultsFromFirebase() {
  try {
    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.fetchPublishedResults) {
        return await adapter.fetchPublishedResults();
      }
      return { success: true, results: [] };
    }
    if (!db) return { success: false, results: [] };
    const snap = await getDocs(collection(db, COLLECTIONS.PUBLISHED_RESULTS));
    const results = [];
    snap.forEach(d => {
      const data = d.data();
      if (d.id === 'PUBLIC_TEAM_STANDINGS_SNAPSHOT' || data?.isTeamStandingsSnapshot === true) return;
      if (isBlockedDemo79Record(d.id, data)) return;
      results.push({ id: d.id, ...data });
    });
    return { success: true, results };
  } catch (error) {
    console.error("Error fetching published results from Firebase:", error);
    return { success: false, error: error.message, results: [] };
  }
}

/**
 * Real-time listener for official published results
 */
export function subscribeToPublishedResults(onUpdate, onError) {
  if (!db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.PUBLISHED_RESULTS);
    return onSnapshot(colRef, (snapshot) => {
      const list = [];
      snapshot.forEach(d => {
        const data = d.data();
        if (d.id === 'PUBLIC_TEAM_STANDINGS_SNAPSHOT' || data?.isTeamStandingsSnapshot === true) return;
        if (isBlockedDemo79Record(d.id, data)) return;
        list.push({ id: d.id, ...data });
      });
      onUpdate(list);
    }, (err) => {
      console.error("Published results subscription error:", err);
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

export async function deletePublishedResultFromFirebase(resId) {
  try {
    if (!resId) return { success: false, error: "Invalid published result ID" };
    const docId = String(resId);
    if (isIsolatedTestEnv()) {
      const adapter = getMockFirestoreAdapter();
      if (adapter?.deletePublishedResult) {
        return await adapter.deletePublishedResult(docId);
      }
      return { success: true };
    }
    if (!db) return { success: false, error: "Firebase Firestore is not initialized" };
    const { deleteDoc } = await import("firebase/firestore");
    await deleteDoc(doc(db, COLLECTIONS.PUBLISHED_RESULTS, docId));
    return { success: true };
  } catch (error) {
    console.warn("Published result delete fallback:", error.message);
    return { success: false, error: error.message };
  }
}

export const TEAM_STANDINGS_SNAPSHOT_DOC_ID = "PUBLIC_TEAM_STANDINGS_SNAPSHOT";

/**
 * Publish or update the official milestone Team Standings snapshot (After 10, 20, 30, 40, 50...)
 * Stored inside published_results/PUBLIC_TEAM_STANDINGS_SNAPSHOT so public visitors read in real time
 * and only Admin / Convener can publish updates.
 */
export async function syncPublicTeamStandingsSnapshotToFirebase(snapshotPayload) {
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, error: "Firebase not initialized" };
    const docRef = doc(db, COLLECTIONS.PUBLISHED_RESULTS, TEAM_STANDINGS_SNAPSHOT_DOC_ID);
    await setDoc(docRef, {
      ...stripUndefinedDeep(snapshotPayload),
      id: TEAM_STANDINGS_SNAPSHOT_DOC_ID,
      isTeamStandingsSnapshot: true,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: TEAM_STANDINGS_SNAPSHOT_DOC_ID };
  } catch (error) {
    console.error("Error syncing public team standings snapshot:", error);
    return { success: false, error: error.message };
  }
}

export async function fetchPublicTeamStandingsSnapshotFromFirebase() {
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, data: null };
    const snap = await getDoc(doc(db, COLLECTIONS.PUBLISHED_RESULTS, TEAM_STANDINGS_SNAPSHOT_DOC_ID));
    if (!snap.exists()) return { success: true, data: null };
    return { success: true, data: { id: snap.id, ...snap.data() } };
  } catch (error) {
    console.error("Error fetching public team standings snapshot:", error);
    return { success: false, error: error.message, data: null };
  }
}

export function subscribeToPublicTeamStandingsSnapshot(onUpdate, onError) {
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const docRef = doc(db, COLLECTIONS.PUBLISHED_RESULTS, TEAM_STANDINGS_SNAPSHOT_DOC_ID);
    return onSnapshot(docRef, (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
      } else {
        onUpdate({ id: snap.id, ...snap.data() });
      }
    }, (err) => {
      console.error("Public team standings subscription error:", err);
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

/**
 * Real-time listener for Scoring Config document
 */
export function subscribeToScoringConfig(onUpdate, onError) {
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const configRef = doc(db, COLLECTIONS.CONFIG, "scoring_engine");
    return onSnapshot(configRef, (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data());
      }
    }, (err) => {
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

/**
 * Save pre-migration charter v1 snapshot safely into Firestore system_config
 */
export async function syncCharterMigrationBackupToFirebase(backupSnapshot) {
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, error: "Firebase not initialized" };
    const backupRef = doc(db, COLLECTIONS.CONFIG, "charter_v1_backup");
    await setDoc(backupRef, {
      ...backupSnapshot,
      backedUpAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================================
// CENTRAL PROGRAMME MANAGEMENT & STUDENT ALLOCATION SYNC (SHARED DB)
// ============================================================================

export async function syncCentralProgrammeToFirebase(programmeRecord) {
  try {
    if (isIsolatedTestEnv() || !db || !programmeRecord?.id) {
      return { success: false, error: "Skipped or missing programme ID" };
    }
    const docRef = doc(db, COLLECTIONS.CENTRAL_PROGRAMMES, String(programmeRecord.id));
    await setDoc(docRef, {
      ...programmeRecord,
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: programmeRecord.id };
  } catch (error) {
    console.warn("Central programme sync fallback:", error.message);
    return { success: false, error: error.message };
  }
}

export async function deleteCentralProgrammeFromFirebase(programmeId) {
  try {
    if (isIsolatedTestEnv() || !db || !programmeId) {
      return { success: false, error: "Skipped or missing programme ID" };
    }
    const { deleteDoc } = await import("firebase/firestore");
    const docRef = doc(db, COLLECTIONS.CENTRAL_PROGRAMMES, String(programmeId));
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    console.warn("Central programme delete fallback:", error.message);
    return { success: false, error: error.message };
  }
}

export function subscribeToCentralProgrammes(onUpdate, onError) {
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.CENTRAL_PROGRAMMES);
    return onSnapshot(colRef, (snapshot) => {
      const list = [];
      snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
      if (onUpdate) onUpdate(list);
    }, (err) => {
      console.warn("Central programmes subscription fallback:", err.message);
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

export async function syncCentralProgrammeReviewToFirebase(reviewRecord) {
  try {
    if (isIsolatedTestEnv() || !db || !reviewRecord?.id) {
      return { success: false, error: "Skipped or missing review ID" };
    }
    const docRef = doc(db, COLLECTIONS.CENTRAL_PROGRAMME_REVIEWS, String(reviewRecord.id));
    await setDoc(docRef, {
      ...reviewRecord,
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (error) {
    console.warn("Central review sync fallback:", error.message);
    return { success: false, error: error.message };
  }
}

export function subscribeToCentralProgrammeReviews(onUpdate, onError) {
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.CENTRAL_PROGRAMME_REVIEWS);
    return onSnapshot(colRef, (snapshot) => {
      const list = [];
      snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
      if (onUpdate) onUpdate(list);
    }, (err) => {
      console.warn("Central programme reviews subscription fallback:", err.message);
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

export async function syncCentralProgrammeHistoryToFirebase(historyEntry) {
  try {
    if (isIsolatedTestEnv() || !db || !historyEntry?.id) {
      return { success: false };
    }
    const docRef = doc(db, COLLECTIONS.CENTRAL_PROGRAMME_HISTORY, String(historyEntry.id));
    await setDoc(docRef, {
      ...historyEntry,
      syncedAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function syncCentralProgrammeBackupToFirebase(backupPayload) {
  try {
    if (isIsolatedTestEnv() || !db) return { success: false };
    const docRef = doc(db, COLLECTIONS.CONFIG, "central_programme_pre_import_backup");
    await setDoc(docRef, {
      ...backupPayload,
      backedUpAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================================================
// STUDENT-WISE PROGRAMME ALLOCATIONS (SINGLE SOURCE OF TRUTH)
// ============================================================================

export function buildAllocationDocId(studentId, programmeId) {
  return `ALLOC-${String(studentId || '').trim()}-${String(programmeId || '').trim()}`;
}

export async function fetchStudentProgrammeAllocationsFromFirebase(scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.fetchAllocations) {
    return mock.fetchAllocations(scope);
  }
  try {
    if (isIsolatedTestEnv() || !db) {
      return { success: false, records: [], error: "Firebase unavailable in current environment." };
    }
    const colRef = collection(db, COLLECTIONS.STUDENT_PROGRAMME_ALLOCATIONS);
    const role = String(scope?.role || '').toUpperCase();
    let targetQuery = colRef;
    if (role === 'TEAM_LEADER' && scope?.teamId) {
      targetQuery = query(colRef, where('teamId', '==', String(scope.teamId)));
    } else if (role === 'STUDENT' && scope?.studentId) {
      targetQuery = query(colRef, where('studentId', '==', String(scope.studentId)));
    } else if (role === 'JUDGE' && scope?.programmeId) {
      targetQuery = query(colRef, where('programmeId', '==', String(scope.programmeId)));
    }
    const snapshot = await getDocs(targetQuery);
    const records = [];
    snapshot.forEach((d) => records.push({ id: d.id, ...d.data() }));
    return { success: true, records };
  } catch (error) {
    return { success: false, records: [], error: error.message || "Failed to load allocations from Firebase.", code: error.code };
  }
}

export const REGISTRATION_LOCK_MESSAGE =
  "Student Programme Allotment is currently locked by Main Admin. New allotments and modifications are not permitted.";

function isGeneralProgrammeAllocationRecord(rec = {}) {
  const cat = String(rec?.programmeCategory || rec?.category || '').trim().toLowerCase();
  const type = String(rec?.programmeType || '').trim().toUpperCase();
  return cat === 'general' || type === 'GENERAL';
}

export async function fetchStudentProgrammeRegistrationLockFromFirebase() {
  const mock = getMockFirestoreAdapter();
  if (mock?.getRegistrationLock) {
    return mock.getRegistrationLock();
  }
  try {
    if (isIsolatedTestEnv() || !db) {
      return { success: false, lock: null, error: "Firebase unavailable in current environment." };
    }
    const lockRef = doc(db, COLLECTIONS.CONFIG, "student_programme_registration_lock");
    const snap = await getDoc(lockRef);
    return {
      success: true,
      lock: snap.exists() ? snap.data() : null
    };
  } catch (error) {
    return { success: false, lock: null, error: error.message || "Failed to fetch registration lock.", code: error.code };
  }
}

export async function syncStudentProgrammeRegistrationLockToFirebase(lockPayload) {
  const mock = getMockFirestoreAdapter();
  if (mock?.saveRegistrationLock) {
    return mock.saveRegistrationLock(lockPayload);
  }
  try {
    if (isIsolatedTestEnv()) {
      return { success: false, error: "Firebase writes disabled in isolated offline mode." };
    }
    if (!db || !lockPayload) {
      return { success: false, error: "Missing registration lock payload or Firebase database instance." };
    }
    const lockRef = doc(db, COLLECTIONS.CONFIG, "student_programme_registration_lock");
    const saved = await runTransaction(db, async (tx) => {
      const prevSnap = await tx.get(lockRef);
      const prevData = prevSnap.exists() ? prevSnap.data() : {};
      const prevHist = Array.isArray(prevData?.history) ? prevData.history : [];
      const incomingHist = Array.isArray(lockPayload.history) ? lockPayload.history : [];
      const seenIds = new Set();
      const mergedHistory = [...incomingHist, ...prevHist].filter((entry) => {
        const key = entry?.id || `${entry?.action}_${entry?.timestamp}`;
        if (seenIds.has(key)) return false;
        seenIds.add(key);
        return true;
      }).slice(0, 100);

      const nextDoc = {
        ...prevData,
        ...lockPayload,
        history: mergedHistory,
        syncedAt: serverTimestamp()
      };
      tx.set(lockRef, nextDoc);
      return nextDoc;
    });
    return { success: true, lock: saved };
  } catch (error) {
    return { success: false, error: error.message || "Failed to update registration lock in Firebase.", code: error.code };
  }
}

export function subscribeToStudentProgrammeRegistrationLock(onUpdate, onError) {
  const mock = getMockFirestoreAdapter();
  if (mock?.subscribeRegistrationLock) {
    return mock.subscribeRegistrationLock(onUpdate, onError);
  }
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const lockRef = doc(db, COLLECTIONS.CONFIG, "student_programme_registration_lock");
    return onSnapshot(lockRef, (snap) => {
      if (snap.exists() && onUpdate) {
        onUpdate(snap.data());
      }
    }, (err) => {
      if (onError) onError(err);
    });
  } catch {
    return () => {};
  }
}

export async function syncStudentProgrammeAllocationToFirebase(allocRecord, options = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.saveAllocation) {
    return mock.saveAllocation(allocRecord, options);
  }
  try {
    if (isIsolatedTestEnv()) {
      return { success: false, error: "Firebase writes disabled in isolated offline mode." };
    }
    if (!db || !allocRecord?.id) {
      return { success: false, error: "Missing allocation ID or Firebase database instance." };
    }
    const docRef = doc(db, COLLECTIONS.STUDENT_PROGRAMME_ALLOCATIONS, String(allocRecord.id));
    const lockRef = doc(db, COLLECTIONS.CONFIG, "student_programme_registration_lock");
    const isGeneral = isGeneralProgrammeAllocationRecord(allocRecord);
    const isMainAdminActor = Boolean(options?.isMainAdminActor);
    await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (!isMainAdminActor && !isGeneral && lockSnap.exists() && lockSnap.data()?.isLocked === true) {
        throw new Error(REGISTRATION_LOCK_MESSAGE);
      }
      tx.set(docRef, {
        ...allocRecord,
        syncedAt: serverTimestamp()
      });
    });
    return { success: true, id: allocRecord.id };
  } catch (error) {
    return { success: false, error: error.message || "Failed to save allocation to Firebase.", code: error.code };
  }
}

export async function deleteStudentProgrammeAllocationFromFirebase(allocId, options = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.deleteAllocation) {
    return mock.deleteAllocation(allocId, options);
  }
  try {
    if (isIsolatedTestEnv()) {
      return { success: false, error: "Firebase deletes disabled in isolated offline mode." };
    }
    if (!db || !allocId) {
      return { success: false, error: "Missing allocation ID or Firebase database instance." };
    }
    const docRef = doc(db, COLLECTIONS.STUDENT_PROGRAMME_ALLOCATIONS, String(allocId));
    const lockRef = doc(db, COLLECTIONS.CONFIG, "student_programme_registration_lock");
    const isMainAdminActor = Boolean(options?.isMainAdminActor);
    await runTransaction(db, async (tx) => {
      const [lockSnap, targetSnap] = await Promise.all([tx.get(lockRef), tx.get(docRef)]);
      const targetData = targetSnap.exists() ? targetSnap.data() : options;
      const isGeneral = Boolean(options?.isGeneral) || isGeneralProgrammeAllocationRecord(targetData);
      if (!isMainAdminActor && !isGeneral && lockSnap.exists() && lockSnap.data()?.isLocked === true) {
        throw new Error(REGISTRATION_LOCK_MESSAGE);
      }
      tx.delete(docRef);
    });
    return { success: true, id: allocId };
  } catch (error) {
    return { success: false, error: error.message || "Failed to delete allocation from Firebase.", code: error.code };
  }
}

/**
 * Targeted permanent cleanup of ONLY legacy student-programme allocation records in Firebase.
 * Preserves all 46 students, 77 programme definitions, 2 teams, accounts, schedules, and results.
 */
export async function purgeLegacyStudentProgrammeAllocationsInFirebase({ clearAllocationsCollection = true } = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.purgeLegacy) {
    return mock.purgeLegacy({ clearAllocationsCollection });
  }
  if (isIsolatedTestEnv() || !db) {
    return { success: false, error: "Firebase unavailable in current environment." };
  }
  try {
    let deletedAllocDocs = 0;
    let deletedCentralDocs = 0;
    let deletedReviewDocs = 0;
    let cleanedProgrammes = 0;

    if (clearAllocationsCollection) {
      const allocSnap = await getDocs(collection(db, COLLECTIONS.STUDENT_PROGRAMME_ALLOCATIONS));
      for (const d of allocSnap.docs) {
        await deleteDoc(doc(db, COLLECTIONS.STUDENT_PROGRAMME_ALLOCATIONS, d.id));
        deletedAllocDocs++;
      }
    }

    const centralSnap = await getDocs(collection(db, COLLECTIONS.CENTRAL_PROGRAMMES));
    for (const d of centralSnap.docs) {
      await deleteDoc(doc(db, COLLECTIONS.CENTRAL_PROGRAMMES, d.id));
      deletedCentralDocs++;
    }

    const reviewSnap = await getDocs(collection(db, COLLECTIONS.CENTRAL_PROGRAMME_REVIEWS));
    for (const d of reviewSnap.docs) {
      await deleteDoc(doc(db, COLLECTIONS.CENTRAL_PROGRAMME_REVIEWS, d.id));
      deletedReviewDocs++;
    }

    const progSnap = await getDocs(collection(db, COLLECTIONS.PROGRAMMES));
    for (const d of progSnap.docs) {
      const data = d.data();
      if ((Array.isArray(data.participants) && data.participants.length > 0) || (Array.isArray(data.generalEntries) && data.generalEntries.length > 0)) {
        await setDoc(doc(db, COLLECTIONS.PROGRAMMES, d.id), {
          participants: [],
          generalEntries: [],
          totalParticipants: 0,
          registeredCount: 0,
          allocationsClearedAt: serverTimestamp()
        }, { merge: true });
        cleanedProgrammes++;
      }
    }

    await setDoc(doc(db, COLLECTIONS.CONFIG, "allocation_reset_status"), {
      resetCompleted: true,
      resetVersion: "CLEAN_MANUAL_V1",
      resetAt: serverTimestamp(),
      deletedAllocDocs,
      deletedCentralDocs,
      deletedReviewDocs,
      cleanedProgrammes
    }, { merge: true });

    return {
      success: true,
      deletedAllocDocs,
      deletedCentralDocs,
      deletedReviewDocs,
      cleanedProgrammes
    };
  } catch (error) {
    return { success: false, error: error.message || "Failed to purge legacy allocations in Firebase.", code: error.code };
  }
}

export async function syncStageToFirebase(stageRecord) {
  const mock = getMockFirestoreAdapter();
  if (mock?.syncStage) {
    return mock.syncStage(stageRecord);
  }
  try {
    if (isIsolatedTestEnv() || !db || !stageRecord?.id) return { success: false, error: "Skipped or missing stage ID" };
    const { password: _p, initialPassword: _ip, ...safeStage } = stageRecord;
    const docRef = doc(db, COLLECTIONS.STAGES, String(stageRecord.id));
    await setDoc(docRef, {
      ...safeStage,
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: stageRecord.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function fetchStagesFromFirebase() {
  const mock = getMockFirestoreAdapter();
  if (mock?.fetchStages) {
    return mock.fetchStages();
  }
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, stages: [] };
    const snap = await getDocs(collection(db, COLLECTIONS.STAGES));
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    return { success: true, stages: list };
  } catch (error) {
    return { success: false, stages: [], error: error.message };
  }
}

export async function deleteStageFromFirebase(stageId) {
  const mock = getMockFirestoreAdapter();
  if (mock?.deleteStage) {
    return mock.deleteStage(stageId);
  }
  try {
    if (isIsolatedTestEnv() || !db || !stageId) return { success: false };
    await deleteDoc(doc(db, COLLECTIONS.STAGES, String(stageId)));
    return { success: true, id: stageId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export function subscribeToStages(onUpdate, onError) {
  const mock = getMockFirestoreAdapter();
  if (mock?.subscribeStages) {
    return mock.subscribeStages(onUpdate, onError);
  }
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.STAGES);
    return onSnapshot(colRef, (snapshot) => {
      const list = [];
      snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
      if (onUpdate) onUpdate(list);
    }, (err) => {
      if (onError) onError(err);
    });
  } catch {
    return () => {};
  }
}

export async function syncStageControllerToFirebase(controllerRecord) {
  const mock = getMockFirestoreAdapter();
  if (mock?.syncStageController) {
    return mock.syncStageController(controllerRecord);
  }
  try {
    if (isIsolatedTestEnv() || !db || !controllerRecord?.id) return { success: false };
    const {
      password: _p,
      initialPassword: _ip,
      plaintextPassword: _pp,
      rawPassword: _rp,
      pass: _ps,
      ...safeCtrl
    } = controllerRecord;
    const docId = `CTRL_${String(controllerRecord.id)}`;
    await setDoc(doc(db, COLLECTIONS.PORTAL_ACCOUNTS, docId), {
      ...safeCtrl,
      accountType: 'stage_controller',
      controllerId: controllerRecord.id,
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: docId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function deleteStageControllerFromFirebase(controllerId) {
  const mock = getMockFirestoreAdapter();
  if (mock?.deleteStageController) {
    return mock.deleteStageController(controllerId);
  }
  try {
    if (isIsolatedTestEnv() || !db || !controllerId) return { success: false };
    await deleteDoc(doc(db, COLLECTIONS.PORTAL_ACCOUNTS, `CTRL_${String(controllerId)}`));
    return { success: true, id: controllerId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function fetchStageControllersFromFirebase() {
  const mock = getMockFirestoreAdapter();
  if (mock?.fetchStageControllers) {
    return mock.fetchStageControllers();
  }
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, controllers: [] };
    const q = query(collection(db, COLLECTIONS.PORTAL_ACCOUNTS), where('accountType', '==', 'stage_controller'));
    const snap = await getDocs(q);
    const list = [];
    snap.forEach((d) => {
      const data = d.data() || {};
      list.push({ ...data, id: data.controllerId || d.id.replace(/^CTRL_/, '') });
    });
    return { success: true, controllers: list };
  } catch (error) {
    return { success: false, controllers: [], error: error.message };
  }
}

export function subscribeToStageControllers(onUpdate, onError) {
  const mock = getMockFirestoreAdapter();
  if (mock?.subscribeStageControllers) {
    return mock.subscribeStageControllers(onUpdate, onError);
  }
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const q = query(collection(db, COLLECTIONS.PORTAL_ACCOUNTS), where('accountType', '==', 'stage_controller'));
    return onSnapshot(q, (snapshot) => {
      const list = [];
      snapshot.forEach((d) => {
        const data = d.data() || {};
        list.push({ ...data, id: data.controllerId || d.id.replace(/^CTRL_/, '') });
      });
      if (onUpdate) onUpdate(list);
    }, (err) => {
      if (onError) onError(err);
    });
  } catch {
    return () => {};
  }
}

export function subscribeToStudentProgrammeAllocations(onUpdate, onError, scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.subscribeAllocations) {
    return mock.subscribeAllocations(onUpdate, onError, scope);
  }
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.STUDENT_PROGRAMME_ALLOCATIONS);
    const role = String(scope?.role || '').toUpperCase();
    let targetQuery = colRef;
    if (role === 'TEAM_LEADER' && scope?.teamId) {
      targetQuery = query(colRef, where('teamId', '==', String(scope.teamId)));
    } else if (role === 'STUDENT' && scope?.studentId) {
      targetQuery = query(colRef, where('studentId', '==', String(scope.studentId)));
    } else if (role === 'JUDGE' && scope?.programmeId) {
      targetQuery = query(colRef, where('programmeId', '==', String(scope.programmeId)));
    }
    return onSnapshot(targetQuery, (snapshot) => {
      const list = [];
      snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
      if (onUpdate) onUpdate(list);
    }, (err) => {
      if (onError) onError(err);
    });
  } catch (error) {
    return () => {};
  }
}

export async function syncOffStageScheduleToFirebase(scheduleRecord) {
  const mock = getMockFirestoreAdapter();
  if (mock?.syncOffStageSchedule) {
    return mock.syncOffStageSchedule(scheduleRecord);
  }
  try {
    if (isIsolatedTestEnv() || !db || !scheduleRecord?.id) return { success: false };
    const docRef = doc(db, COLLECTIONS.OFF_STAGE_SCHEDULES, String(scheduleRecord.id));
    await setDoc(docRef, {
      ...scheduleRecord,
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: scheduleRecord.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function deleteOffStageScheduleFromFirebase(scheduleId) {
  const mock = getMockFirestoreAdapter();
  if (mock?.deleteOffStageSchedule) {
    return mock.deleteOffStageSchedule(scheduleId);
  }
  try {
    if (isIsolatedTestEnv() || !db || !scheduleId) return { success: false };
    await deleteDoc(doc(db, COLLECTIONS.OFF_STAGE_SCHEDULES, String(scheduleId)));
    return { success: true, id: scheduleId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export function subscribeToOffStageSchedules(onUpdate, onError, scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.subscribeOffStageSchedules) {
    return mock.subscribeOffStageSchedules(onUpdate, onError, scope);
  }
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.OFF_STAGE_SCHEDULES);
    const role = String(scope?.role || '').toUpperCase();
    if (role === 'STAGE_CONTROLLER' && !scope?.stageId) return () => {};
    const targetQuery = role === 'STAGE_CONTROLLER' && scope?.stageId
      ? query(colRef, where('stageId', '==', String(scope.stageId)))
      : colRef;
    return onSnapshot(targetQuery, (snapshot) => {
      const list = [];
      snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
      if (onUpdate) onUpdate(list);
    }, (err) => {
      if (onError) onError(err);
    });
  } catch {
    return () => {};
  }
}

/**
 * Resilient cloud mirror for Stages, Stage Controllers (without passwords), and Off Stage Schedules
 * inside existing system_config/stages_offstage_registry so desktop & mobile syncs cleanly even before console rules updates.
 */
function stripUndefinedDeep(value) {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map(stripUndefinedDeep).filter((v) => v !== undefined);
  }
  const out = {};
  Object.keys(value).forEach((k) => {
    const cleaned = stripUndefinedDeep(value[k]);
    if (cleaned !== undefined) out[k] = cleaned;
  });
  return out;
}

export async function syncStagesAndOffStageRegistryToConfig({
  stages = [],
  stageControllers = [],
  offStageSchedules = [],
  onStageSchedules = [],
  offStageAttendance = [],
  judges = [],
  stageDrawSessions = [],
  stageDrawResults = [],
  announcements = []
} = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.syncStagesRegistryConfig) {
    return mock.syncStagesRegistryConfig({
      stages,
      stageControllers,
      offStageSchedules,
      onStageSchedules,
      offStageAttendance,
      judges,
      stageDrawSessions,
      stageDrawResults,
      announcements
    });
  }
  try {
    if (isIsolatedTestEnv() || !db) return { success: false };
    const cleanStages = (Array.isArray(stages) ? stages : []).map(({ password: _p, initialPassword: _ip, ...rest }) => rest);
    const cleanCtrls = (Array.isArray(stageControllers) ? stageControllers : []).map(({
      password: _p,
      initialPassword: _ip,
      plaintextPassword: _pp,
      rawPassword: _rp,
      pass: _ps,
      ...rest
    }) => rest);
    const cleanJudges = (Array.isArray(judges) ? judges : []).map(({
      password: _p,
      initialPassword: _ip,
      plaintextPassword: _pp,
      rawPassword: _rp,
      pass: _ps,
      ...rest
    }) => rest);
    const cleanSchedules = Array.isArray(offStageSchedules) ? offStageSchedules : [];
    const cleanOnStageSchedules = Array.isArray(onStageSchedules) ? onStageSchedules : [];
    const cleanAttendance = Array.isArray(offStageAttendance) ? offStageAttendance : [];
    const cleanDrawSessions = Array.isArray(stageDrawSessions) ? stageDrawSessions : [];
    const cleanDrawResults = Array.isArray(stageDrawResults) ? stageDrawResults : [];
    const cleanAnnouncements = Array.isArray(announcements) ? announcements : [];
    await setDoc(doc(db, COLLECTIONS.CONFIG, 'stages_offstage_registry'), {
      ...stripUndefinedDeep({
        stages: cleanStages,
        stageControllers: cleanCtrls,
        offStageSchedules: cleanSchedules,
        onStageSchedules: cleanOnStageSchedules,
        offStageAttendance: cleanAttendance,
        judges: cleanJudges,
        stageDrawSessions: cleanDrawSessions,
        stageDrawResults: cleanDrawResults,
        announcements: cleanAnnouncements,
        updatedAt: new Date().toISOString()
      }),
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function fetchStagesAndOffStageRegistryFromConfig() {
  const mock = getMockFirestoreAdapter();
  if (mock?.fetchStagesRegistryConfig) {
    return mock.fetchStagesRegistryConfig();
  }
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, data: null };
    const docRef = doc(db, COLLECTIONS.CONFIG, 'stages_offstage_registry');
    let snap;
    try {
      snap = await getDocFromServer(docRef);
    } catch {
      snap = await getDoc(docRef);
    }
    if (!snap || !snap.exists()) return { success: true, data: null };
    return { success: true, data: snap.data() || null };
  } catch (error) {
    return { success: false, data: null, error: error.message };
  }
}

export function subscribeToStagesAndOffStageRegistryConfig(onUpdate, onError) {
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const docRef = doc(db, COLLECTIONS.CONFIG, 'stages_offstage_registry');
    return onSnapshot(docRef, (snap) => {
      if (snap && snap.exists()) {
        onUpdate(snap.data() || null);
      }
    }, (error) => {
      if (onError) onError(error);
    });
  } catch (error) {
    if (onError) onError(error);
    return () => {};
  }
}

export async function syncOffStageAttendanceToFirebase(attendanceRecord) {
  const mock = getMockFirestoreAdapter();
  if (mock?.syncOffStageAttendance) {
    return mock.syncOffStageAttendance(attendanceRecord);
  }
  try {
    if (isIsolatedTestEnv() || !db || !attendanceRecord?.id) return { success: false };
    const docRef = doc(db, COLLECTIONS.OFF_STAGE_ATTENDANCE, String(attendanceRecord.id));
    await setDoc(docRef, {
      ...stripUndefinedDeep(attendanceRecord),
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: attendanceRecord.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Syncs a stage competition's Participant Code Letters (A, B, C...) and Scratch Card Draw
 * session/results via the existing stage-controller-writable off_stage_attendance channel
 * (doc ID prefix: DRAW_<stageId>_<competitionId>, docType: STAGE_CODE_DRAW_BUNDLE)
 * so Phone & Laptop Stage Controllers, Judges, Convener, and Admin stay 100% live-synced.
 */
export async function syncStageCodeAndDrawBundleToFirebase({
  stageId,
  competitionId,
  codes = [],
  session = null,
  results = [],
  operationalStatus = ''
} = {}) {
  try {
    if (isIsolatedTestEnv() || !db || !stageId || !competitionId) return { success: false };
    const docId = `DRAW_${String(stageId).trim()}_${String(competitionId).trim()}`;
    const docRef = doc(db, COLLECTIONS.OFF_STAGE_ATTENDANCE, docId);
    await setDoc(docRef, {
      ...stripUndefinedDeep({
        id: docId,
        docType: 'STAGE_CODE_DRAW_BUNDLE',
        stageId: String(stageId).trim(),
        competitionId: String(competitionId).trim(),
        status: 'Saved',
        codes: Array.isArray(codes) ? codes : [],
        session: session || null,
        results: Array.isArray(results) ? results : [],
        ...(operationalStatus ? { operationalStatus: String(operationalStatus) } : {}),
        updatedAt: new Date().toISOString()
      }),
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: docId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function fetchOffStageSchedulesFromFirebase(scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.fetchOffStageSchedules) {
    return mock.fetchOffStageSchedules(scope);
  }
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, schedules: [] };
    const colRef = collection(db, COLLECTIONS.OFF_STAGE_SCHEDULES);
    const role = String(scope?.role || '').toUpperCase();
    if (role === 'STAGE_CONTROLLER' && !scope?.stageId) return { success: true, schedules: [] };
    const targetQuery = role === 'STAGE_CONTROLLER' && scope?.stageId
      ? query(colRef, where('stageId', '==', String(scope.stageId)))
      : colRef;
    let snap;
    try {
      snap = await getDocsFromServer(targetQuery);
    } catch {
      snap = await getDocs(targetQuery);
    }
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    return { success: true, schedules: list };
  } catch (error) {
    return { success: false, schedules: [], error: error.message };
  }
}

export async function fetchOffStageAttendanceFromFirebase(scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.fetchOffStageAttendance) {
    return mock.fetchOffStageAttendance(scope);
  }
  try {
    if (isIsolatedTestEnv() || !db) return { success: false, attendance: [] };
    const colRef = collection(db, COLLECTIONS.OFF_STAGE_ATTENDANCE);
    const role = String(scope?.role || '').toUpperCase();
    if (role === 'STAGE_CONTROLLER' && !scope?.stageId) return { success: true, attendance: [] };
    const targetQuery = role === 'STAGE_CONTROLLER' && scope?.stageId
      ? query(colRef, where('stageId', '==', String(scope.stageId)))
      : colRef;
    let snap;
    try {
      snap = await getDocsFromServer(targetQuery);
    } catch {
      snap = await getDocs(targetQuery);
    }
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    return { success: true, attendance: list };
  } catch (error) {
    return { success: false, attendance: [], error: error.message };
  }
}

export function subscribeToOffStageAttendance(onUpdate, onError, scope = {}) {
  const mock = getMockFirestoreAdapter();
  if (mock?.subscribeOffStageAttendance) {
    return mock.subscribeOffStageAttendance(onUpdate, onError, scope);
  }
  if (isIsolatedTestEnv() || !db) return () => {};
  try {
    const colRef = collection(db, COLLECTIONS.OFF_STAGE_ATTENDANCE);
    const role = String(scope?.role || '').toUpperCase();
    if (role === 'STAGE_CONTROLLER' && !scope?.stageId) return () => {};
    const targetQuery = role === 'STAGE_CONTROLLER' && scope?.stageId
      ? query(colRef, where('stageId', '==', String(scope.stageId)))
      : colRef;
    return onSnapshot(targetQuery, (snapshot) => {
      const list = [];
      snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
      if (onUpdate) onUpdate(list);
    }, (err) => {
      if (onError) onError(err);
    });
  } catch {
    return () => {};
  }
}


