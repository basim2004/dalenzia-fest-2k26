#!/usr/bin/env node
/**
 * DALENZIA FEST 2K26 — Firebase Auth Users, Custom Claims & staff_roles/{uid} Provisioner
 *
 * Uses built-in Node.js crypto + fetch against Google Identity Toolkit & Cloud Firestore REST APIs
 * (requires NO external npm packages and NEVER stores service account credentials in code).
 *
 * Usage:
 *   Dry Run (verify account directory & claims structure without network calls):
 *     node scripts/setupFirebaseAuthAndRoles.mjs --dry-run
 *
 *   Zero-Key Admin Bootstrap (when Google Cloud Org Policy blocks Service Account JSON keys):
 *     1. Manually create Main Admin in Firebase Auth (basim.admin@auth.dalenziafest.in)
 *        and add staff_roles/{uid} = { role: "main_admin" } in Firestore Console.
 *     2. Run:
 *        node scripts/setupFirebaseAuthAndRoles.mjs --admin-bootstrap --admin-password "<ADMIN_PASSWORD>"
 *
 *   Live Provisioning via Service Account JSON (when org policy allows keys):
 *     node scripts/setupFirebaseAuthAndRoles.mjs --service-account C:\path\to\service-account.json
 *     (or set GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\service-account.json)
 *
 *   Optional flags:
 *     --enable-email-provider   Enable Email/Password sign-in on the project if currently disabled
 *     --sync-passwords          Overwrite Firebase Auth passwords for existing accounts from initial/store passwords
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

let PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.VITE_FIREBASE_PROJECT_ID ||
  "dalenziafest";
const SCOPES = [
  "https://www.googleapis.com/auth/cloud-platform",
  "https://www.googleapis.com/auth/identitytoolkit",
  "https://www.googleapis.com/auth/datastore"
].join(" ");

function parseArgs(argv) {
  const args = {
    project: PROJECT_ID,
    dryRun: false,
    adminBootstrap: false,
    adminEmail: "basim.admin@auth.dalenziafest.in",
    adminPassword: process.env.DALENZIA_ADMIN_PASSWORD || "",
    enableEmailProvider: false,
    syncPasswords: false,
    serviceAccountPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || ""
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--project" && argv[i + 1]) {
      args.project = argv[i + 1];
      PROJECT_ID = argv[i + 1];
      i += 1;
    } else if (arg === "--dry-run") args.dryRun = true;
    else if (arg === "--admin-bootstrap") args.adminBootstrap = true;
    else if (arg === "--admin-email" && argv[i + 1]) {
      args.adminEmail = argv[i + 1];
      i += 1;
    } else if (arg === "--admin-password" && argv[i + 1]) {
      args.adminPassword = argv[i + 1];
      i += 1;
    } else if (arg === "--enable-email-provider") args.enableEmailProvider = true;
    else if (arg === "--sync-passwords") args.syncPasswords = true;
    else if (arg === "--service-account" && argv[i + 1]) {
      args.serviceAccountPath = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getServiceAccountAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: SCOPES,
      aud: sa.token_uri || "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  const signature = signer
    .sign(sa.private_key)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  const assertion = `${signingInput}.${signature}`;
  const resp = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  const data = await resp.json();
  if (!resp.ok || !data.access_token) {
    throw new Error(`OAuth token exchange failed: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function apiJson(url, token, method = "GET", body = null) {
  const resp = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await resp.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!resp.ok) {
    const errMsg = json?.error?.message || text || `HTTP ${resp.status}`;
    const err = new Error(errMsg);
    err.status = resp.status;
    err.payload = json;
    throw err;
  }
  return json;
}

function toFirestoreField(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreField) } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    fields[k] = toFirestoreField(v);
  }
  return fields;
}

async function runAdminBootstrap({ directory, roleSummary, adminEmail, adminPassword }) {
  const { initializeApp } = await import("firebase/app");
  const {
    getAuth,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut
  } = await import("firebase/auth");
  const { getFirestore, doc, getDoc, setDoc } = await import("firebase/firestore");
  const configUrl = pathToFileURL(path.resolve("src/firebase/config.js")).href;
  const { firebaseConfig } = await import(configUrl);

  const adminEntry = directory.find(
    (d) => d.canonicalEmail.toLowerCase() === adminEmail.trim().toLowerCase()
  );
  const resolvedPass = (adminPassword || adminEntry?.initialPassword || "").trim();
  if (!resolvedPass) {
    throw new Error("Admin password is required. Pass --admin-password or set DALENZIA_ADMIN_PASSWORD.");
  }

  const primaryApp = initializeApp(firebaseConfig, "dalenzia-bootstrap-primary");
  const primaryAuth = getAuth(primaryApp);
  const primaryDb = getFirestore(primaryApp);

  const secondaryApp = initializeApp(firebaseConfig, "dalenzia-bootstrap-secondary");
  const secondaryAuth = getAuth(secondaryApp);

  const cred = await signInWithEmailAndPassword(primaryAuth, adminEmail.trim().toLowerCase(), resolvedPass);
  const adminUid = cred.user.uid;
  const tokenRes = await cred.user.getIdTokenResult(true);
  let adminRole = tokenRes?.claims?.role || "";
  if (!adminRole) {
    const snap = await getDoc(doc(primaryDb, "staff_roles", adminUid));
    if (snap.exists()) {
      adminRole = snap.data()?.role || "";
    }
  }
  if (!["admin", "main_admin", "super_admin", "developer"].includes(adminRole)) {
    throw new Error(
      `Signed-in user (${adminEmail}, uid=${adminUid}) does not have main_admin role yet. ` +
      `Create staff_roles/${adminUid} with { role: "main_admin", uid: "${adminUid}" } in Firestore Console first.`
    );
  }

  const results = {
    expectedTotal: 57,
    identified: directory.length,
    created: 0,
    existingLinked: 0,
    duplicatesPrevented: 0,
    staffRolesWritten: 0,
    missingSourceInfo: [],
    errors: []
  };

  // Pre-check duplicates & existing Firestore staff_roles before provisioning
  const seenEmails = new Set();
  const seenUsernames = new Set();
  const { collection, getDocs } = await import("firebase/firestore");
  const existingStaffDocs = await getDocs(collection(primaryDb, "staff_roles")).catch(() => ({ docs: [] }));
  const existingByEmail = new Map();
  existingStaffDocs.docs.forEach((d) => {
    const data = d.data() || {};
    if (data.canonicalEmail) existingByEmail.set(String(data.canonicalEmail).toLowerCase(), { uid: d.id, ...data });
  });

  for (const entry of directory) {
    try {
      const emailKey = String(entry.canonicalEmail || "").toLowerCase();
      const userKey = String(entry.loginUsername || "").toLowerCase();
      if (!emailKey || !userKey || !entry.name) {
        results.missingSourceInfo.push({ id: entry.id, loginUsername: entry.loginUsername });
        continue;
      }
      if (seenEmails.has(emailKey) || seenUsernames.has(userKey)) {
        results.duplicatesPrevented += 1;
        continue;
      }
      seenEmails.add(emailKey);
      seenUsernames.add(userKey);

      let targetUid = existingByEmail.get(emailKey)?.uid || null;
      if (emailKey === adminEmail.trim().toLowerCase()) {
        targetUid = adminUid;
        results.existingLinked += 1;
      } else {
        const initialPass = String(entry.initialPassword || "").trim();
        if (initialPass.length < 6) {
          results.missingSourceInfo.push({ id: entry.id, loginUsername: entry.loginUsername, reason: "credential<6chars" });
          continue;
        }
        if (targetUid) {
          results.existingLinked += 1;
        } else {
          try {
            const created = await createUserWithEmailAndPassword(
              secondaryAuth,
              entry.canonicalEmail,
              initialPass
            );
            targetUid = created.user.uid;
            results.created += 1;
          } catch (err) {
            if (err?.code === "auth/email-already-in-use") {
              const signed = await signInWithEmailAndPassword(
                secondaryAuth,
                entry.canonicalEmail,
                initialPass
              );
              targetUid = signed.user.uid;
              results.existingLinked += 1;
            } else {
              throw err;
            }
          } finally {
            await signOut(secondaryAuth).catch(() => {});
          }
        }
      }

      const existingStaff = existingByEmail.get(emailKey);
      if (
        existingStaff &&
        existingStaff.role === entry.firestoreRole &&
        existingStaff.accountId === entry.id &&
        (existingStaff.teamId || "") === (entry.teamId || "") &&
        (existingStaff.studentId || "") === (entry.studentId || "")
      ) {
        results.staffRolesWritten += 1;
        continue;
      }

      await setDoc(
        doc(primaryDb, "staff_roles", targetUid),
        {
          uid: targetUid,
          role: entry.firestoreRole,
          portalRole: entry.portalRole,
          loginUsername: entry.loginUsername,
          canonicalEmail: entry.canonicalEmail,
          name: entry.name,
          accountId: entry.id,
          teamId: entry.teamId || "",
          studentId: entry.studentId || "",
          judgeId: entry.judgeId || "",
          stageId: entry.stageId || "",
          permissions: Array.isArray(existingStaff?.permissions) ? existingStaff.permissions : [],
          status: entry.status || "Active",
          provisionedBy: adminUid,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
      results.staffRolesWritten += 1;
    } catch (err) {
      results.errors.push({
        loginUsername: entry.loginUsername,
        error: err.message
      });
    }
  }

  await signOut(primaryAuth).catch(() => {});

  console.log(JSON.stringify({
    mode: "admin-bootstrap",
    projectId: PROJECT_ID,
    database: "(default)",
    totalAccounts: directory.length,
    reconciled57: (results.created + results.existingLinked) === 57 && results.errors.length === 0,
    roleCounts: roleSummary,
    ...results
  }, null, 2));

  if (results.errors.length > 0) {
    process.exitCode = 1;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const authServiceUrl = pathToFileURL(
    path.resolve("src/services/unifiedAuthService.js")
  ).href;

  const { buildOfficialAccountSeedDirectory } = await import(authServiceUrl);
  const directory = buildOfficialAccountSeedDirectory({ includeInitialPassword: true });

  const roleSummary = directory.reduce((acc, item) => {
    acc[item.firestoreRole] = (acc[item.firestoreRole] || 0) + 1;
    return acc;
  }, {});

  if (args.adminBootstrap) {
    await runAdminBootstrap({
      directory,
      roleSummary,
      adminEmail: args.adminEmail,
      adminPassword: args.adminPassword
    });
    return;
  }

  if (args.dryRun || !args.serviceAccountPath) {
    console.log(JSON.stringify({
      mode: "dry-run",
      projectId: PROJECT_ID,
      database: "(default)",
      totalAccounts: directory.length,
      roleCounts: roleSummary,
      sampleAccounts: directory.slice(0, 8).map((d) => ({
        id: d.id,
        name: d.name,
        portalRole: d.portalRole,
        firestoreRole: d.firestoreRole,
        loginUsername: d.loginUsername,
        canonicalEmail: d.canonicalEmail,
        claims: d.claims,
        passwordLength: (d.initialPassword || "").length
      })),
      nextStep: args.serviceAccountPath
        ? "Re-run without --dry-run to provision live accounts."
        : "Pass --service-account <path-to-service-account.json> to execute live setup."
    }, null, 2));
    return;
  }

  const saFullPath = path.resolve(args.serviceAccountPath);
  if (!fs.existsSync(saFullPath)) {
    throw new Error(`Service account JSON not found at: ${saFullPath}`);
  }
  const sa = JSON.parse(fs.readFileSync(saFullPath, "utf8"));
  if (sa.project_id && sa.project_id !== PROJECT_ID) {
    throw new Error(`Service account belongs to "${sa.project_id}", expected "${PROJECT_ID}". Aborting.`);
  }

  const token = await getServiceAccountAccessToken(sa);

  // 1. Check Email/Password Auth provider config
  const configUrl = `https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config`;
  let authConfig = await apiJson(configUrl, token, "GET");
  const emailEnabled = Boolean(authConfig?.signIn?.email?.enabled);
  if (!emailEnabled) {
    if (args.enableEmailProvider) {
      authConfig = await apiJson(
        `${configUrl}?updateMask=signIn.email.enabled,signIn.email.passwordRequired`,
        token,
        "PATCH",
        {
          signIn: {
            email: {
              enabled: true,
              passwordRequired: true
            }
          }
        }
      );
      console.log("[AUTH] Enabled Email/Password sign-in provider on project:", PROJECT_ID);
    } else {
      throw new Error(
        `Email/Password sign-in provider is currently DISABLED on ${PROJECT_ID}. ` +
        `Enable it in Firebase Console (https://console.firebase.google.com/project/${PROJECT_ID}/authentication/providers) ` +
        `or re-run with --enable-email-provider.`
      );
    }
  }

  // 2. Provision Auth users, Custom Claims & staff_roles/{uid}
  const results = {
    expectedTotal: 57,
    identified: directory.length,
    created: 0,
    existing: 0,
    duplicatesPrevented: 0,
    claimsUpdated: 0,
    staffRolesWritten: 0,
    missingSourceInfo: [],
    errors: []
  };

  const seenEmails = new Set();
  const seenUsernames = new Set();

  for (const entry of directory) {
    try {
      const emailKey = String(entry.canonicalEmail || "").toLowerCase();
      const userKey = String(entry.loginUsername || "").toLowerCase();
      if (!emailKey || !userKey || !entry.name) {
        results.missingSourceInfo.push({ id: entry.id, loginUsername: entry.loginUsername });
        continue;
      }
      if (seenEmails.has(emailKey) || seenUsernames.has(userKey)) {
        results.duplicatesPrevented += 1;
        continue;
      }
      seenEmails.add(emailKey);
      seenUsernames.add(userKey);

      const initialPass = String(entry.initialPassword || "").trim();
      if (initialPass.length < 6) {
        results.missingSourceInfo.push({ id: entry.id, loginUsername: entry.loginUsername, reason: "credential<6chars" });
        continue;
      }

      // Lookup existing user by canonical email
      const lookupResp = await apiJson(
        `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:lookup`,
        token,
        "POST",
        { email: [entry.canonicalEmail] }
      );

      let uid = lookupResp?.users?.[0]?.localId || null;

      if (!uid) {
        const created = await apiJson(
          `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts`,
          token,
          "POST",
          {
            email: entry.canonicalEmail,
            password: initialPass,
            displayName: entry.name,
            emailVerified: true,
            disabled: entry.status === "Inactive"
          }
        );
        uid = created.localId;
        results.created += 1;
      } else {
        results.existing += 1;
      }

      // Set server-verified Custom Claims (and optionally sync password only if requested)
      const updatePayload = {
        localId: uid,
        displayName: entry.name,
        emailVerified: true,
        disableUser: entry.status === "Inactive",
        customAttributes: JSON.stringify(entry.claims)
      };
      if (args.syncPasswords) {
        updatePayload.password = initialPass;
      }

      await apiJson(
        `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`,
        token,
        "POST",
        updatePayload
      );
      results.claimsUpdated += 1;

      // Mirror role profile into Admin-only staff_roles/{uid} directory
      const staffDocUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/staff_roles/${encodeURIComponent(uid)}`;
      await apiJson(staffDocUrl, token, "PATCH", {
        fields: toFirestoreFields({
          uid,
          role: entry.firestoreRole,
          portalRole: entry.portalRole,
          loginUsername: entry.loginUsername,
          canonicalEmail: entry.canonicalEmail,
          name: entry.name,
          accountId: entry.id,
          teamId: entry.teamId || "",
          studentId: entry.studentId || "",
          judgeId: entry.judgeId || "",
          stageId: entry.stageId || "",
          status: entry.status || "Active",
          updatedAt: new Date().toISOString()
        })
      });
      results.staffRolesWritten += 1;
    } catch (err) {
      results.errors.push({
        loginUsername: entry.loginUsername,
        error: err.message
      });
    }
  }

  console.log(JSON.stringify({
    mode: "live",
    projectId: PROJECT_ID,
    database: "(default)",
    emailProviderEnabled: true,
    totalAccounts: directory.length,
    reconciled57: (results.created + results.existing) === 57 && results.errors.length === 0,
    roleCounts: roleSummary,
    ...results
  }, null, 2));

  if (results.errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("SETUP_ERROR:", err.message);
  process.exit(1);
});
