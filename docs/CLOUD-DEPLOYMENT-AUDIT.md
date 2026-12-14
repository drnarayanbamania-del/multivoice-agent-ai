# Cloud Deployment Readiness Audit — Alpha 5

**Audit date:** 2026-12-14  
**Preparation branch:** `cloud-deployment-prep`

## Initial source audit
The initial Alpha 5 source used local JSON persistence and bound the API to loopback. Firebase Auth and rules foundations existed, but there was no production Firestore repository or Hosting configuration.

## Implemented on this branch
- Added a shared Firebase Admin initializer supporting local Application Default Credentials and a cloud secret environment variable.
- Added a tenant-scoped Firestore repository for agents, contacts, calls, and business knowledge.
- Added an explicit, non-destructive-by-default JSON-to-Firestore migration script; dry-run is the default and existing Firestore documents are skipped.
- Converted API data access to asynchronous tenant-scoped repository operations.
- Kept local JSON mode for local development.
- Made production fail closed unless Firestore storage and Firebase authentication are enabled.
- Changed API listening address to `0.0.0.0` for cloud platforms.
- Restricted direct client writes to protected tenant collections in Firestore rules.
- Updated Firebase setup and environment examples.

## Remaining blockers before public deployment
1. **No automatic local JSON migration:** export/import existing local data separately; do not switch an existing populated workspace without a verified migration.
2. **Workspace provisioning remains manual:** first owner and membership documents must be created in Firestore; no workspace onboarding UI exists.
3. **Hosting configuration not yet completed:** Firebase Hosting public directory and SPA rewrite still need adding.
4. **Frontend production API URL and CORS origin must be configured and smoke-tested.**
5. **Tests/build/deployment are not yet verified in a clean CI run.**
6. **Operational controls still needed:** rate limits, audit logs, App Check, password reset/MFA, backup/retention/deletion workflows, and a security review.
7. **Real telephony is not implemented:** current provider remains mock; no actual telephone calls are placed.

## Proposed architecture
- Firebase Hosting for the static Vite frontend.
- Render Free Web Service for an initial evaluation API only; expect sleeping/cold starts and do not treat it as always-on calling infrastructure.
- Firebase Authentication + Firestore for identity and persistent tenant data.
- LLM credentials remain server-side and usage must be capped.
- No paid services or billing changes are authorized by this work.

## Verification status
Source changes were committed to this branch. No dependency installation, test suite, production build, live Firebase emulator run, data migration, or cloud deployment has yet been executed for this branch. GitHub Actions validation is configured and will be checked separately. Treat this branch as implementation-in-progress, not deployment-ready.
