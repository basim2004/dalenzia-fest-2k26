# DALENZIA FEST 2K26 — Production Firebase Backend & Backup Guide

## 1. Active Production Firebase Project
- **Project ID:** `dalenziafest`
- **Project Number:** `2710565679`
- **Auth Domain:** `dalenziafest.firebaseapp.com`
- **Storage Bucket:** `dalenziafest.firebasestorage.app`
- **Recommended Firestore & Storage Region:** `asia-south1` (Mumbai — lowest latency for Dalailussunna Dars, Ayiroor / Kerala)
- **Web App Config File:** `src/firebase/config.js` (reads `VITE_FIREBASE_*` env vars from `.env.local` / Vercel Environment Variables, with `dalenziafest` client defaults)

## 2. Database & Storage Architecture

### Firestore Collections Used by Application
1. `staff_roles/{uid}` — Admin/server-managed RBAC mapping (`role`, `portalRole`, `loginUsername`, `teamId`, `studentId`, `judgeId`, `stageId`, `permissions`). Never stores plaintext passwords.
2. `students/{studentId}` — Private 46 official student candidate records (`STU-1001`–`STU-1046`). Never publicly readable.
3. `teams/{teamId}` — Official houses (`Dazzlers`, `Dynamos`) with stripped public member summary and live scores.
4. `team_allocations/{studentId}` — Team roster assignments scoped to Admin, Convener, and own Team Leader.
5. `programmes/{progId}` — Unified Competition & Programme Master (77 official definitions across Stage / Off Stage / General; Sub Junior / Junior / Senior; Category Arena removed).
6. `student_programme_allocations/{allocId}` — Clean manual-only `student <-> programme` participation mappings.
7. `programme_schedules/{scheduleId}` — Official stage schedules (`Cordova Grand Stage`, etc.).
8. `registrations/{regId}` — Registration Desk admissions & digital ticket verification records.
9. `evaluations/{evalId}` — Adjudicator marksheets scoped to assigned judges, Convener, and Admin.
10. `published_results/{competitionId}` — Verified published results & poster summaries.
11. `help_resources/{resourceId}` & `support_feedback/{feedbackId}` — Published guides and private Admin/Convener feedback inbox.
12. `central_programmes`, `central_programme_reviews`, `central_programme_history`, `audit_logs`, `portal_accounts`, `system_config` — Operational history, audit trails, and scoring/system metadata.

### Firebase Storage Paths (`storage.rules`)
- `resources/**` — Publicly readable official PDF user guides; write strictly Admin/Convener (< 25 MB).
- `gallery/**`, `posters/**`, `public_assets/**` — Public media/logos/result posters; write strictly Admin/Convener.
- `students/{studentId}/**` — Private student ID assets; strictly Admin, Convener, or matching Student UID (never public).
- `registrations/**`, `reports/**` — Restricted operational tickets and PDF exports; never public.

---

## 3. Authentication Workflow (`unifiedAuthService.js`)
- Username format mapped internally to Firebase Auth Email/Password:
  - `<user>@admin` → `<user>.admin@auth.dalenziafest.in` (`main_admin`)
  - `<user>@convener` → `<user>.convener@auth.dalenziafest.in` (`convener`)
  - `<user>@teamleader` → `<user>.teamleader@auth.dalenziafest.in` (`team_leader`)
  - `<user>@judge` → `<user>.judge@auth.dalenziafest.in` (`judge`)
  - `<user>@stagecontroller` → `<user>.stagecontroller@auth.dalenziafest.in` (`stage_controller`)
  - `<user>@student` → `<user>.student@auth.dalenziafest.in` (`student`)
- Mandatory first-login password change is **disabled** (`mustChangePassword: false`).
- Session persistence uses `browserLocalPersistence` (falling back to `browserSessionPersistence`).
- Plaintext passwords are rejected at the Firestore Security Rules layer (`hasNoPlaintextPassword()`).

---

## 4. Backup, Export & Accidental Deletion Recovery Strategy (Phase 12)

### A. Managed Automated Firestore Backups (Requires Blaze Plan)
Once on Blaze pay-as-you-go billing, enable daily Cloud Firestore backups + Point-in-Time Recovery (PITR):
```powershell
gcloud firestore backups schedules create `
  --project=dalenziafest `
  --database="(default)" `
  --retention=14d `
  --recurrence=daily
```
*Enable PITR (7-day continuous rollback):*
```powershell
gcloud firestore databases update `
  --project=dalenziafest `
  --database="(default)" `
  --enable-pitr
```

### B. On-Demand GCS Export & Restore Commands (Requires Blaze Plan)
*Export full database snapshot:*
```powershell
gcloud firestore export gs://dalenziafest-backups/firestore/$(Get-Date -Format 'yyyyMMdd-HHmmss') --project=dalenziafest
```
*Restore from snapshot:*
```powershell
gcloud firestore import gs://dalenziafest-backups/firestore/<SNAPSHOT_TIMESTAMP> --project=dalenziafest
```

### C. Zero-Cost JSON Backup Procedure (Spark Plan Compatible — Active Now)
1. In Main Admin → **System Settings**, click **Export JSON Backup** (`dalenzia_fest_backup_YYYY-MM-DD.json`) before and after major allocation/scoring milestones.
2. Store exports off-site (Google Drive / offline encrypted archive).

### D. Firebase Storage Backup
- Enable Object Versioning on the Cloud Storage bucket (Blaze/GCS):
  `gcloud storage buckets update gs://dalenziafest.firebasestorage.app --versioning`
- Mirror bucket periodically:
  `gcloud storage rsync --recursive gs://dalenziafest.firebasestorage.app gs://dalenziafest-backups/storage/`

### E. Project-Level Deletion Protection
1. Never delete Firebase/GCP projects directly — restrict Owner IAM role to trusted Maintainer(s) only and place an IAM lien on the production project:
   `gcloud alpha resource-manager liens create --project=dalenziafest --restrictions=resourcemanager.projects.delete --reason="Production DALENZIA FEST 2K26 database protection"`
2. If accidentally deleted, restore within 30 days via Google Cloud Console → **Manage Resources → Resources pending deletion**.

*Status note:* Automated GCP/Blaze backup schedules are **not active** until Blaze billing + `gcloud` commands above are executed and verified; Admin JSON export is available immediately.
