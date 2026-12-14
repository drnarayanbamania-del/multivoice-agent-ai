# Firebase authentication setup (alpha 3)

This release includes optional Firebase Email/Password sign-in and API-side Firebase ID-token verification. When enabled, the API checks the caller's active membership document before every `/api/v1/*` request and scopes local JSON reads/writes to that tenant ID. This is an alpha development arrangement, not Firestore persistence.

## 1. Firebase project
1. Create a Firebase project and register a Web App.
2. In **Authentication → Sign-in method**, enable **Email/Password**.
3. Create a Firestore database.
4. In Project settings, copy the Web App values into the `VITE_FIREBASE_*` entries in `.env`.
5. Configure the API's Application Default Credentials. For local development, set `GOOGLE_APPLICATION_CREDENTIALS` to the path of a service-account JSON file. Never commit that file.
6. Set `FIREBASE_AUTH_REQUIRED=true` in the project-root `.env` and restart the API. The API start script loads this file.

## 2. Create a workspace membership
Workspace provisioning UI is not included yet. Create the following Firestore documents in the Firebase Console (use your authenticated user's UID from Authentication → Users):

- `tenants/<WORKSPACE_ID>` with fields `name` (string), `ownerUid` (string), and `createdAt` (timestamp).
- `tenants/<WORKSPACE_ID>/members/<YOUR_FIREBASE_UID>` with fields `role: "owner"` and `status: "active"`.

Copy `<WORKSPACE_ID>` into the workspace ID field shown after sign-in. Every request carries the Firebase ID token and workspace ID; the API verifies membership server-side. A guessed or unauthorized workspace ID receives HTTP 403.

## 3. Local demo mode
Without Firebase Web App configuration, the UI remains in local demo mode and the API uses the `tenant_demo` workspace. Keep `FIREBASE_AUTH_REQUIRED=false` for this mode.

## 4. Emulator use
1. Install Node.js 20+, Java 17+, and Firebase CLI.
2. Copy `.firebaserc.example` to `.firebaserc` and set a project ID.
3. Run `npm run emulators` from the repository root.
4. Set `VITE_USE_FIREBASE_EMULATORS=true` and configure the Web App values.
5. For API emulator authentication, run the API with `FIREBASE_AUTH_REQUIRED=true`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`. Create the tenant/member documents in the Firestore emulator UI.

## Important alpha limitations
- Application records are still stored in the API's local JSON file, not Firestore. They are partitioned by verified tenant ID, but this is a single-server development store, not production-grade persistence or horizontal scaling.
- Workspace creation/invitation UI, password reset, MFA, App Check, rate limiting, audit logging, and production deployment hardening are not included.
- Calls remain mock simulations. No carrier, Vapi, ElevenLabs, Exotel, or Jio connection is active.
- Do not expose the development API publicly or use real customer data until a Firestore repository, operational security controls, and compliance review are completed.
