// DALENZIA FEST 2K26 - UNIFIED PORTAL AUTHENTICATION SERVICE
// Standardized cross-portal authentication engine enforcing official RBAC:
// MAIN_ADMIN, CONVENER, JUDGE, TEAM_LEADER, STUDENT, STAGE_CONTROLLER, VOLUNTEER

import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updatePassword as fbUpdatePassword,
  signOut as fbSignOut
} from "firebase/auth";
import { auth, db, firebaseConfig } from "../firebase/config.js";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { festivalStore } from "../admin/data/festivalStore.js";

export const PORTAL_ROLES = {
  MAIN_ADMIN: "MAIN_ADMIN",
  CONVENER: "CONVENER",
  JUDGE: "JUDGE",
  TEAM_LEADER: "TEAM_LEADER",
  STUDENT: "STUDENT",
  STAGE_CONTROLLER: "STAGE_CONTROLLER",
  VOLUNTEER: "VOLUNTEER"
};

export const PORTAL_DOMAINS = {
  admin: PORTAL_ROLES.MAIN_ADMIN,
  convener: PORTAL_ROLES.CONVENER,
  judge: PORTAL_ROLES.JUDGE,
  teamleader: PORTAL_ROLES.TEAM_LEADER,
  student: PORTAL_ROLES.STUDENT,
  stagecontroller: PORTAL_ROLES.STAGE_CONTROLLER,
  volunteer: PORTAL_ROLES.VOLUNTEER
};

export const FIRESTORE_ROLE_MAP = {
  [PORTAL_ROLES.MAIN_ADMIN]: "main_admin",
  [PORTAL_ROLES.CONVENER]: "convener",
  [PORTAL_ROLES.JUDGE]: "judge",
  [PORTAL_ROLES.TEAM_LEADER]: "team_leader",
  [PORTAL_ROLES.STUDENT]: "student",
  [PORTAL_ROLES.STAGE_CONTROLLER]: "stage_controller",
  [PORTAL_ROLES.VOLUNTEER]: "volunteer",
  main_admin: "main_admin",
  super_admin: "main_admin",
  admin: "admin",
  developer: "developer",
  convener: "convener",
  judge: "judge",
  team_leader: "team_leader",
  student: "student",
  stage_controller: "stage_controller",
  volunteer: "volunteer"
};

export const ROLE_LABELS = {
  [PORTAL_ROLES.MAIN_ADMIN]: "Developer & Main Admin",
  [PORTAL_ROLES.CONVENER]: "Festival Convener",
  [PORTAL_ROLES.JUDGE]: "Official Adjudicator / Judge",
  [PORTAL_ROLES.TEAM_LEADER]: "Team Leader",
  [PORTAL_ROLES.STUDENT]: "Registered Student",
  [PORTAL_ROLES.STAGE_CONTROLLER]: "Stage Controller",
  [PORTAL_ROLES.VOLUNTEER]: "Authorized Volunteer"
};

function isIsolatedTestEnv() {
  return typeof globalThis !== "undefined" && Boolean(globalThis.__DALENZIA_MOCK_AUTH_ADAPTER__);
}

function getAuthAdapter() {
  if (isIsolatedTestEnv()) {
    return globalThis.__DALENZIA_MOCK_AUTH_ADAPTER__;
  }
  return {
    auth,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    updatePassword: fbUpdatePassword,
    signOut: fbSignOut,
    getDoc,
    setDoc,
    doc,
    serverTimestamp,
    getSecondaryAuth() {
      const existing = getApps().find((a) => a.name === "dalenzia-admin-provisioner");
      const secApp = existing || initializeApp(firebaseConfig, "dalenzia-admin-provisioner");
      return getAuth(secApp);
    }
  };
}

export function toFirestoreRole(portalRole) {
  if (!portalRole) return "";
  const key = String(portalRole).trim();
  return FIRESTORE_ROLE_MAP[key] || FIRESTORE_ROLE_MAP[key.toUpperCase()] || key.toLowerCase();
}

/**
 * Parse standard username (e.g. noufal@teamleader, judge01@judge, stu1001@student)
 */
export function parsePortalUsername(usernameInput) {
  if (!usernameInput) return { raw: "", user: "", domain: "", role: null };
  const clean = usernameInput.trim().toLowerCase();
  const atIndex = clean.lastIndexOf("@");
  if (atIndex <= 0) {
    return { raw: clean, user: clean, domain: "", role: null };
  }
  const user = clean.substring(0, atIndex);
  const domain = clean.substring(atIndex + 1);
  const role = PORTAL_DOMAINS[domain] || null;
  return { raw: clean, user, domain, role };
}

/**
 * Map portal username to canonical internal Firebase Auth email without exposing it to the UI
 */
export function toInternalFirebaseAuthEmail(rawUsername) {
  const parsed = parsePortalUsername(rawUsername);
  const safeUser = parsed.user.replace(/[^a-z0-9._-]/g, "") || "user";
  const safeDomain = parsed.domain ? parsed.domain.replace(/[^a-z0-9._-]/g, "") : "portal";
  return `${safeUser}.${safeDomain}@auth.dalenziafest.in`;
}

/**
 * Resolve single canonical Firebase Auth email for a verified store session,
 * ensuring aliases (e.g. c101@student -> stu1001.student@auth.dalenziafest.in) always use one UID.
 */
export function toCanonicalFirebaseAuthEmail(session, fallbackUsername = "") {
  if (session?.loginUsername) {
    return toInternalFirebaseAuthEmail(session.loginUsername);
  }
  if (session?.role === PORTAL_ROLES.STUDENT && (session.studentId || session.id)) {
    const num = String(session.studentId || session.id).replace(/[^0-9]/g, "");
    const userPart = num ? `stu${num}` : String(session.studentId || session.id).toLowerCase();
    return toInternalFirebaseAuthEmail(`${userPart}@student`);
  }
  return toInternalFirebaseAuthEmail(fallbackUsername || session?.email || "");
}

function getCanonicalPasswordCandidates(session, enteredPassword) {
  const candidates = [];
  const pushUnique = (val) => {
    const clean = typeof val === "string" ? val.trim() : "";
    if (clean && clean.length >= 6 && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };

  pushUnique(enteredPassword);

  const data = festivalStore.data || {};
  if (session?.role === PORTAL_ROLES.MAIN_ADMIN) {
    const acc = (data.adminUsers || []).find((a) => a.id === session.id);
    pushUnique(acc?.password);
    pushUnique(acc?.initialPassword);
  } else if (session?.role === PORTAL_ROLES.CONVENER) {
    pushUnique(data.convenerUser?.password);
    pushUnique(data.convenerUser?.initialPassword);
  } else if (session?.role === PORTAL_ROLES.TEAM_LEADER) {
    const acc = (data.teamLeaders || []).find((l) => l.id === session.id || l.teamId === session.teamId);
    pushUnique(acc?.password);
    pushUnique(acc?.initialPassword);
  } else if (session?.role === PORTAL_ROLES.JUDGE) {
    const acc = (data.judges || []).find((j) => j.id === session.id);
    pushUnique(acc?.password);
    pushUnique(acc?.initialPassword);
  } else if (session?.role === PORTAL_ROLES.STAGE_CONTROLLER) {
    const acc = (data.stageControllers || []).find((c) => c.id === session.id || c.stageId === session.stageId);
    pushUnique(acc?.password);
    pushUnique(acc?.initialPassword);
  } else if (session?.role === PORTAL_ROLES.STUDENT) {
    const acc = (data.studentAccounts || []).find((a) => a.studentId === (session.studentId || session.id));
    pushUnique(acc?.password);
    pushUnique(acc?.initialPassword);
    pushUnique(session.studentId || session.id);
  }

  return candidates;
}

/**
 * Enumerate all official portal accounts from festivalStore for Firebase Auth / staff_roles provisioning.
 * Note: Initial passwords are kept strictly in memory for server-side Admin SDK provisioning only.
 */
export function buildOfficialAccountSeedDirectory({ includeInitialPassword = false } = {}) {
  const data = festivalStore.data || {};
  const entries = [];

  (data.adminUsers || []).forEach((a) => {
    const loginUsername = a.loginUsername || `${a.username}@admin`;
    entries.push({
      id: a.id,
      name: a.name,
      portalRole: PORTAL_ROLES.MAIN_ADMIN,
      firestoreRole: toFirestoreRole(PORTAL_ROLES.MAIN_ADMIN),
      loginUsername,
      canonicalEmail: toInternalFirebaseAuthEmail(loginUsername),
      claims: { role: toFirestoreRole(PORTAL_ROLES.MAIN_ADMIN), accountId: a.id },
      status: a.status || "Active",
      ...(includeInitialPassword ? { initialPassword: a.password || a.initialPassword || a.phone } : {})
    });
  });

  if (data.convenerUser) {
    const c = data.convenerUser;
    const loginUsername = c.loginUsername || `${c.username || "irfan"}@convener`;
    entries.push({
      id: c.id || "CNV-01",
      name: c.name,
      portalRole: PORTAL_ROLES.CONVENER,
      firestoreRole: toFirestoreRole(PORTAL_ROLES.CONVENER),
      loginUsername,
      canonicalEmail: toInternalFirebaseAuthEmail(loginUsername),
      claims: { role: toFirestoreRole(PORTAL_ROLES.CONVENER), accountId: c.id || "CNV-01" },
      status: c.status || "Active",
      ...(includeInitialPassword ? { initialPassword: c.password || c.initialPassword || c.phone } : {})
    });
  }

  (data.teamLeaders || []).forEach((l) => {
    const loginUsername = l.loginUsername || `${l.username}@teamleader`;
    entries.push({
      id: l.id,
      name: l.name,
      portalRole: PORTAL_ROLES.TEAM_LEADER,
      firestoreRole: toFirestoreRole(PORTAL_ROLES.TEAM_LEADER),
      loginUsername,
      canonicalEmail: toInternalFirebaseAuthEmail(loginUsername),
      teamId: l.teamId,
      studentId: l.studentId || "",
      claims: {
        role: toFirestoreRole(PORTAL_ROLES.TEAM_LEADER),
        teamId: l.teamId,
        studentId: l.studentId || "",
        accountId: l.id
      },
      status: l.status || "Active",
      ...(includeInitialPassword ? { initialPassword: l.password || l.initialPassword || l.phone } : {})
    });
  });

  (data.judges || []).forEach((j) => {
    const loginUsername = j.loginUsername || `${j.username || j.id}@judge`;
    entries.push({
      id: j.id,
      name: j.name,
      portalRole: PORTAL_ROLES.JUDGE,
      firestoreRole: toFirestoreRole(PORTAL_ROLES.JUDGE),
      loginUsername,
      canonicalEmail: toInternalFirebaseAuthEmail(loginUsername),
      judgeId: j.id,
      claims: {
        role: toFirestoreRole(PORTAL_ROLES.JUDGE),
        judgeId: j.id,
        accountId: j.id
      },
      status: j.status || "Active",
      ...(includeInitialPassword ? { initialPassword: j.password || j.initialPassword || j.phone } : {})
    });
  });

  (data.stageControllers || []).forEach((sc) => {
    const loginUsername = sc.loginUsername || `${sc.username}@stagecontroller`;
    entries.push({
      id: sc.id,
      name: sc.name,
      portalRole: PORTAL_ROLES.STAGE_CONTROLLER,
      firestoreRole: toFirestoreRole(PORTAL_ROLES.STAGE_CONTROLLER),
      loginUsername,
      canonicalEmail: toInternalFirebaseAuthEmail(loginUsername),
      stageId: sc.stageId,
      claims: {
        role: toFirestoreRole(PORTAL_ROLES.STAGE_CONTROLLER),
        stageId: sc.stageId,
        accountId: sc.id
      },
      status: sc.status || "Active",
      ...(includeInitialPassword ? { initialPassword: sc.password || sc.initialPassword || sc.phone } : {})
    });
  });

  const studentAccounts = data.studentAccounts || [];
  (data.registeredStudents || []).forEach((s) => {
    const acc = studentAccounts.find((a) => a.studentId === s.id);
    const num = String(s.id || "").replace(/[^0-9]/g, "");
    const loginUsername = acc?.loginUsername || `stu${num || s.id}@student`;
    entries.push({
      id: s.id,
      name: s.name,
      portalRole: PORTAL_ROLES.STUDENT,
      firestoreRole: toFirestoreRole(PORTAL_ROLES.STUDENT),
      loginUsername,
      canonicalEmail: toInternalFirebaseAuthEmail(loginUsername),
      studentId: s.id,
      teamId: s.teamId || "",
      chestNo: s.chestNo || "",
      claims: {
        role: toFirestoreRole(PORTAL_ROLES.STUDENT),
        studentId: s.id,
        teamId: s.teamId || "",
        accountId: s.id
      },
      status: s.status || "Active",
      ...(includeInitialPassword ? { initialPassword: acc?.password || acc?.initialPassword || s.id } : {})
    });
  });

  return entries;
}

/**
 * Inspect live Firebase Auth + Token Claims + staff_roles status for diagnostics / Admin UI
 */
export async function getFirebaseAuthStatus() {
  const adapter = getAuthAdapter();
  const user = adapter.auth?.currentUser;
  if (!user) {
    return {
      signedIn: false,
      uid: null,
      email: null,
      claims: {},
      staffRoleDoc: null,
      effectiveFirestoreRole: ""
    };
  }

  let claims = {};
  try {
    const tokenRes = await user.getIdTokenResult(false);
    claims = tokenRes?.claims || {};
  } catch {
    claims = {};
  }

  let staffRoleDoc = null;
  try {
    const snap = await adapter.getDoc(adapter.doc(db, "staff_roles", user.uid));
    if (snap && snap.exists()) {
      staffRoleDoc = snap.data();
    }
  } catch {
    staffRoleDoc = null;
  }

  const effectiveFirestoreRole = claims.role || staffRoleDoc?.role || "";
  return {
    signedIn: true,
    uid: user.uid,
    email: user.email || null,
    claims: {
      role: claims.role || "",
      teamId: claims.teamId || "",
      studentId: claims.studentId || "",
      judgeId: claims.judgeId || "",
      stageId: claims.stageId || "",
      permissions: Array.isArray(claims.permissions) ? claims.permissions : []
    },
    staffRoleDoc,
    effectiveFirestoreRole
  };
}

/**
 * Unified Login Executor across all portals
 */
export async function unifiedLogin(username, password, expectedRole) {
  const cleanUsername = (username || "").trim();
  const cleanPassword = (password || "").trim();

  if (!cleanUsername || !cleanPassword) {
    return { success: false, error: "Please enter both your authorized username and password." };
  }

  const parsed = parsePortalUsername(cleanUsername);

  if (!parsed.domain || !parsed.role) {
    const roleHints = {
      [PORTAL_ROLES.MAIN_ADMIN]: "username@admin",
      [PORTAL_ROLES.CONVENER]: "username@convener",
      [PORTAL_ROLES.JUDGE]: "username@judge",
      [PORTAL_ROLES.TEAM_LEADER]: "username@teamleader",
      [PORTAL_ROLES.STUDENT]: "username@student",
      [PORTAL_ROLES.STAGE_CONTROLLER]: "username@stagecontroller",
      [PORTAL_ROLES.VOLUNTEER]: "username@volunteer"
    };
    return {
      success: false,
      error: `Invalid username format. Expected format: ${roleHints[expectedRole] || "username@portal"}`
    };
  }

  if (expectedRole && parsed.role !== expectedRole) {
    return {
      success: false,
      error: `Access Denied: Account role (${ROLE_LABELS[parsed.role]}) is not authorized to access this portal (${ROLE_LABELS[expectedRole]}).`
    };
  }

  // 1. Verify credentials via Festival Data Store engine
  let storeRes;
  try {
    storeRes = festivalStore.verifyUnifiedLogin(cleanUsername, cleanPassword, expectedRole);
  } catch (err) {
    return { success: false, error: err.message || "Authentication error." };
  }

  if (!storeRes.success) {
    return storeRes;
  }

  const session = storeRes.session;
  const canonicalEmail = toCanonicalFirebaseAuthEmail(session, cleanUsername);
  const adapter = getAuthAdapter();

  let firebaseAuthSynced = false;
  let firebaseAuthStatus = "unattempted";
  let firebaseUid = null;
  let firebaseRole = "";

  // 2. Synchronize Firebase Auth session & inspect verified Custom Claims / staff_roles
  try {
    let signedInUser = null;
    const passwordCandidates = getCanonicalPasswordCandidates(session, cleanPassword);

    for (const candidatePass of passwordCandidates) {
      try {
        const cred = await adapter.signInWithEmailAndPassword(adapter.auth, canonicalEmail, candidatePass);
        signedInUser = cred?.user || adapter.auth?.currentUser || null;
        break;
      } catch (fbAuthErr) {
        const code = fbAuthErr?.code || "";
        if (code === "auth/configuration-not-found" || code === "auth/operation-not-allowed") {
          firebaseAuthStatus = "provider-disabled";
          break;
        }
        if (code === "auth/user-not-found") {
          try {
            const created = await adapter.createUserWithEmailAndPassword(adapter.auth, canonicalEmail, candidatePass);
            signedInUser = created?.user || adapter.auth?.currentUser || null;
          } catch (provErr) {
            if (provErr?.code === "auth/configuration-not-found" || provErr?.code === "auth/operation-not-allowed") {
              firebaseAuthStatus = "provider-disabled";
            } else {
              firebaseAuthStatus = provErr?.code || "provisioning-failed";
            }
          }
          break;
        }
        if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
          firebaseAuthStatus = "credential-mismatch";
          continue;
        }
        firebaseAuthStatus = code || "auth-error";
        break;
      }
    }

    if (signedInUser) {
      firebaseUid = signedInUser.uid;
      try {
        const tokenResult = await signedInUser.getIdTokenResult(true);
        firebaseRole = tokenResult?.claims?.role || "";
      } catch {
        firebaseRole = "";
      }

      if (!firebaseRole) {
        try {
          const staffSnap = await adapter.getDoc(adapter.doc(db, "staff_roles", signedInUser.uid));
          if (staffSnap && staffSnap.exists()) {
            firebaseRole = staffSnap.data()?.role || "";
          }
        } catch {
          // Non-fatal if rules prevent read until role is provisioned
        }
      }

      firebaseAuthSynced = Boolean(firebaseRole);
      firebaseAuthStatus = firebaseRole ? "authenticated" : "missing-role-claim";

      // Strict Firebase RBAC guard: never let a Convener (or non-admin) Firebase account access Main Admin
      const MAIN_ADMIN_FIREBASE_ROLES = ["admin", "main_admin", "super_admin", "developer", "result_mgr", "reg_mgr"];
      if (
        expectedRole === PORTAL_ROLES.MAIN_ADMIN &&
        firebaseRole &&
        !MAIN_ADMIN_FIREBASE_ROLES.includes(String(firebaseRole).toLowerCase())
      ) {
        try {
          await adapter.signOut(adapter.auth);
        } catch {
          // Ignore signOut cleanup errors
        }
        return {
          success: false,
          error: `Access Denied: Firebase role (${firebaseRole}) is not authorized for the Main Admin Portal.`
        };
      }
    }
  } catch {
    firebaseAuthStatus = "offline-fallback";
  }

  session.canonicalEmail = canonicalEmail;
  session.firebaseAuthSynced = firebaseAuthSynced;
  session.firebaseAuthStatus = firebaseAuthStatus;
  session.firebaseUid = firebaseUid;
  session.firebaseRole = firebaseRole;

  return {
    success: true,
    session,
    mustChangePassword: false,
    firebaseAuthSynced,
    firebaseAuthStatus,
    firebaseUid,
    firebaseRole,
    canonicalEmail
  };
}

/**
 * Unified Password Change Executor
 */
export async function unifiedChangePassword(role, accountId, oldPassword, newPassword) {
  if (!newPassword || newPassword.length < 6) {
    throw new Error("New password must be at least 6 characters.");
  }
  if (oldPassword === newPassword) {
    throw new Error("New password cannot be the same as the previous password.");
  }

  const res = festivalStore.updateUnifiedPassword(role, accountId, oldPassword, newPassword);
  const adapter = getAuthAdapter();

  let firebasePasswordUpdated = false;
  try {
    if (adapter.auth?.currentUser) {
      await adapter.updatePassword(adapter.auth.currentUser, newPassword);
      firebasePasswordUpdated = true;
    }
  } catch {
    // Fallback if Firebase Auth token expired or provider disabled
  }

  // Only MAIN_ADMIN can write portal_accounts directory under strict firestore.rules
  if (role === PORTAL_ROLES.MAIN_ADMIN && adapter.auth?.currentUser) {
    try {
      const accountRef = adapter.doc(db, "portal_accounts", `${role}_${accountId}`);
      await adapter.setDoc(
        accountRef,
        {
          role,
          accountId,
          passwordChanged: true,
          lastPasswordUpdate: adapter.serverTimestamp()
        },
        { merge: true }
      );
    } catch {
      // Non-blocking audit metadata fallback
    }
  }

  return {
    ...res,
    firebasePasswordUpdated
  };
}

/**
 * Sign out of Firebase Auth and clear portal sessionStorage keys cleanly
 */
export async function unifiedLogout(sessionKeys = []) {
  if (typeof window !== "undefined" && typeof sessionStorage !== "undefined") {
    sessionKeys.forEach((key) => {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // Ignore storage restrictions
      }
    });
  }
  const adapter = getAuthAdapter();
  try {
    if (adapter.auth?.currentUser) {
      await adapter.signOut(adapter.auth);
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err?.message || "Failed to sign out cleanly." };
  }
}

/**
 * Allow a verified signed-in Main Admin to provision a Firebase Auth user + staff_roles/{uid}
 * record for new staff/students without logging Main Admin out of the primary session.
 */
export async function provisionFirebaseAccountByAdmin({
  loginUsername,
  portalRole,
  initialPassword,
  name = "",
  accountId = "",
  teamId = "",
  studentId = "",
  judgeId = "",
  stageId = "",
  permissions = []
}) {
  const adapter = getAuthAdapter();
  const primaryUser = adapter.auth?.currentUser;
  if (!primaryUser) {
    throw new Error("Main Admin must be signed into Firebase Auth before provisioning accounts.");
  }

  const tokenRes = await primaryUser.getIdTokenResult(false);
  const callerClaimRole = tokenRes?.claims?.role || "";
  const ADMIN_ROLES = ["admin", "main_admin", "super_admin", "developer"];
  let isAuthorizedAdmin = ADMIN_ROLES.includes(callerClaimRole);

  if (!isAuthorizedAdmin) {
    const callerStaffSnap = await adapter.getDoc(adapter.doc(db, "staff_roles", primaryUser.uid));
    const docRole = callerStaffSnap?.exists() ? callerStaffSnap.data()?.role : "";
    isAuthorizedAdmin = ADMIN_ROLES.includes(docRole);
  }

  if (!isAuthorizedAdmin) {
    throw new Error("Permission Denied: Only verified Main Admin can provision staff_roles.");
  }

  const canonicalEmail = toInternalFirebaseAuthEmail(loginUsername);
  const firestoreRole = toFirestoreRole(portalRole);
  if (!canonicalEmail || !firestoreRole || !initialPassword || String(initialPassword).trim().length < 6) {
    throw new Error("Valid loginUsername, portalRole, and initialPassword (min 6 chars) are required.");
  }

  const secondaryAuth = adapter.getSecondaryAuth();
  let targetUid = null;

  try {
    try {
      const created = await adapter.createUserWithEmailAndPassword(
        secondaryAuth,
        canonicalEmail,
        String(initialPassword).trim()
      );
      targetUid = created.user.uid;
    } catch (err) {
      if (err?.code === "auth/email-already-in-use") {
        const signed = await adapter.signInWithEmailAndPassword(
          secondaryAuth,
          canonicalEmail,
          String(initialPassword).trim()
        );
        targetUid = signed.user.uid;
      } else {
        throw err;
      }
    }
  } finally {
    try {
      await adapter.signOut(secondaryAuth);
    } catch {
      // Best-effort secondary cleanup
    }
  }

  if (!targetUid) {
    throw new Error("Unable to resolve target Firebase Auth UID during provisioning.");
  }

  await adapter.setDoc(
    adapter.doc(db, "staff_roles", targetUid),
    {
      uid: targetUid,
      role: firestoreRole,
      portalRole,
      loginUsername,
      canonicalEmail,
      name,
      accountId,
      teamId,
      studentId,
      judgeId,
      stageId,
      permissions: Array.isArray(permissions) ? permissions : [],
      provisionedBy: primaryUser.uid,
      updatedAt: adapter.serverTimestamp()
    },
    { merge: true }
  );

  return {
    success: true,
    uid: targetUid,
    canonicalEmail,
    firestoreRole
  };
}

/**
 * Unified Account Management Data Fetcher (Strictly Main Admin / Developer Only)
 */
export function getUnifiedPortalAccounts(actorRole = null) {
  if (typeof window !== "undefined" && !actorRole) {
    try {
      const stored = sessionStorage.getItem("dalenzia_admin_session");
      if (stored) {
        const parsed = JSON.parse(stored);
        actorRole = parsed?.role || parsed?.portalRole;
      }
    } catch {
      // Ignore storage error
    }
  }
  return festivalStore.getUnifiedAccounts(actorRole);
}

/**
 * Toggle Portal Account Activation (Strictly Main Admin / Developer Only)
 */
export function togglePortalAccountStatus(role, accountId, newStatus, actorRole = null) {
  if (typeof window !== "undefined" && !actorRole) {
    try {
      const stored = sessionStorage.getItem("dalenzia_admin_session");
      if (stored) {
        const parsed = JSON.parse(stored);
        actorRole = parsed?.role || parsed?.portalRole;
      }
    } catch {
      // Ignore storage error
    }
  }
  return festivalStore.setUnifiedAccountStatus(role, accountId, newStatus, actorRole);
}

/**
 * Reset Portal Account to Initial Password (Strictly Main Admin / Developer Only)
 */
export function resetPortalAccountPassword(role, accountId, actorRole = null) {
  if (typeof window !== "undefined" && !actorRole) {
    try {
      const stored = sessionStorage.getItem("dalenzia_admin_session");
      if (stored) {
        const parsed = JSON.parse(stored);
        actorRole = parsed?.role || parsed?.portalRole;
      }
    } catch {
      // Ignore storage error
    }
  }
  return festivalStore.resetUnifiedAccountPassword(role, accountId, actorRole);
}

/**
 * Send official Firebase Auth password reset email for authorized accounts with valid recovery email
 */
export async function sendAuthorizedPasswordResetEmail(emailAddress) {
  const clean = String(emailAddress || "").trim();
  if (!clean || !clean.includes("@")) {
    return { success: false, error: "A valid authorized email address is required for password recovery." };
  }
  try {
    await sendPasswordResetEmail(auth, clean);
    return { success: true, email: clean };
  } catch (err) {
    return { success: false, error: err?.message || "Failed to dispatch password reset email.", code: err?.code };
  }
}

export default {
  PORTAL_ROLES,
  PORTAL_DOMAINS,
  FIRESTORE_ROLE_MAP,
  ROLE_LABELS,
  toFirestoreRole,
  parsePortalUsername,
  toInternalFirebaseAuthEmail,
  toCanonicalFirebaseAuthEmail,
  buildOfficialAccountSeedDirectory,
  getFirebaseAuthStatus,
  unifiedLogin,
  unifiedChangePassword,
  unifiedLogout,
  provisionFirebaseAccountByAdmin,
  getUnifiedPortalAccounts,
  togglePortalAccountStatus,
  resetPortalAccountPassword
};
