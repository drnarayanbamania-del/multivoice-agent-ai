# Cloud Deployment Readiness Audit — Alpha 5

**Audit date:** 2026-12-14  
**Repository baseline:** `main` at the current Alpha 5 source  
**Preparation branch:** `cloud-deployment-prep`  
**Scope:** Free-tier-first website deployment preparation. No hosting service was created, no Firebase project was changed, no secrets were added, and no paid resource was enabled.

## Executive result

**Status: NOT READY for public production deployment.** The repository already contains useful Firebase Authentication and Firestore security-rule foundations, but the application data layer is still local JSON. The current API also binds to loopback, which prevents a typical cloud web-service platform from reaching it. Firebase Hosting deployment configuration is not present.

## What already exists

- React + Vite frontend in `apps/web`; production build command is `npm run build`.
- Express API in `apps/api`; start command is `npm run start -w apps/api` from the repository root.
- Firebase Web SDK setup and Email/Password sign-in UI.
- API-side Firebase ID-token verification and Firestore membership lookup when `FIREBASE_AUTH_REQUIRED=true`.
- Firestore rules and indexes files are present.
- Environment-variable examples and ignore rules cover `.env` and service-account JSON files.
- API unit tests include basic Firebase middleware cases.

## Blocking issues to resolve before deployment

1. **Local JSON persistence:** `apps/api/src/store.js` reads and writes `apps/api/data/db.json`. Firebase Auth membership verification does not migrate agents, contacts, calls, or business knowledge to Firestore. This is not safe for ephemeral filesystems or multiple instances.
2. **Cloud network binding:** `apps/api/src/server.js` calls `app.listen(PORT, '127.0.0.1', ...)`. A cloud service normally needs the API to listen on `0.0.0.0` (or omit the host) while respecting the injected `PORT`.
3. **Hosting configuration absent:** current `firebase.json` configures Firestore rules/indexes and emulators only; it has no Firebase Hosting public directory or SPA rewrite.
4. **Frontend/API production wiring:** `VITE_API_URL` is documented in `.env.example`, but production deployment still needs a verified deployed API URL and correct Vite build-time environment value. CORS `WEB_ORIGIN` must match the deployed frontend origin.
5. **Workspace provisioning is manual:** users can register/sign in, but workspace creation and owner membership provisioning are not implemented in the UI. The Firebase setup guide requires manual Firestore documents.
6. **Operational security gaps:** the repository docs already identify missing rate limiting, audit logs, App Check, password reset/MFA, backup/retention/deletion workflows, and production hardening. These must be prioritized according to exposure and data sensitivity.

## Recommended low-cost target architecture

- **Frontend:** Firebase Hosting (static Vite build).
- **API:** Render Free Web Service for initial evaluation only; expect cold starts/sleep and do not treat it as always-on production telephony.
- **Database and identity:** Firebase Authentication + Cloud Firestore. Move all tenant-owned application records into Firestore before using public/customer data.
- **AI:** retain server-side provider credentials only; set an explicit allowed model and enforce usage limits. Do not place provider keys in Vite `VITE_*` variables.
- **Telephony:** out of scope for this deployment milestone. Current provider is mock; the app does not place real phone calls.

## Suggested implementation order

1. Make the API cloud-bindable and add a health/readiness check suitable for hosting.
2. Implement a Firestore repository abstraction and migrate tenant-scoped collections: agents, contacts, calls, and knowledge. Keep demo JSON mode for local development only.
3. Add tests proving tenant isolation and that production mode cannot silently fall back to JSON/demo identity.
4. Add Firebase Hosting configuration and SPA rewrite; wire the API base URL and exact CORS origin through environment variables.
5. Add Render deployment configuration and document free-tier limitations.
6. Add a deployment checklist for Firebase project setup, Authentication, Firestore rules/indexes, environment variables, and rollback.
7. Run clean-install tests, API tests, frontend production build, and a deployment smoke test before any public release.

## Budget guardrails

- Do not enable Firebase billing/Blaze or a paid Render instance without explicit approval.
- Free-tier quotas and service behavior can change; check the current provider console before launch.
- Keep a separate AI usage cap. The previously discussed ₹500/month is a planning ceiling, not a guaranteed bill cap.
- Do not enable real telephony in this phase; carrier/provider call charges and Indian compliance work are separate.

## Verification caveats

This is a source-level repository audit. No dependency installation, production build, cloud deployment, live Firebase project test, Firestore migration test, or live AI-provider call was run as part of this audit.
