# Backend Rebuild v1 — Narayan AI Voice Agent

## Non-negotiable constraints
- Preserve the existing React/Vite frontend and its current UI.
- Preserve the existing Supabase project, Auth users, tenant, memberships, tables, and data.
- Never reset or drop the existing database.
- Keep the current browser API contract under `/api/v1` during the migration.
- No real outbound calling until provider credentials, consent controls, webhook verification, and explicit end-to-end tests are complete.
- Never expose Supabase secret/service credentials in browser code or `VITE_*` variables.

## Audit findings from the current `supabase-backend` branch
1. The API is a large single `apps/api/src/server.js` module containing route definitions, validation, business rules, provider calls, and response formatting.
2. Supabase Auth is called through hand-written `fetch` helpers in the browser; refresh, recovery callback, and sign-out behavior are maintained manually.
3. The API verifies a bearer token by calling Supabase Auth, then uses a server-side secret key for membership lookup and database access.
4. A legacy local JSON store and Firebase Admin dependency remain in the API package, although the active API route uses the Supabase store. This creates two persistence paths and confusing configuration.
5. Voice provider is explicitly `mock`; current call actions are simulations, not telephone calls.
6. The frontend calls the existing endpoints `/api/v1/dashboard`, `/agents`, `/calls`, `/contacts`, `/knowledge`, and `/voice/chat`. These paths and response envelopes must remain compatible.
7. No checked-in Supabase migration file was found at the expected `supabase/migrations/20261215000000_initial_schema.sql` path during this audit. The live project already has tables; schema must be introspected and captured before any migration is applied.

## Target architecture

```
apps/api/src/
  app.js                    # Express app, middleware, route mounting
  server.js                 # process startup and graceful shutdown
  config/
    env.js                  # validated environment configuration
  lib/
    supabase.js             # server-only Supabase clients
    errors.js               # typed application errors
    logger.js               # structured redacted logging
  middleware/
    authenticate.js         # verify user access token
    workspace.js            # resolve active membership + tenant scope
    error-handler.js
    request-id.js
  modules/
    auth/                   # auth/session-related API only if needed
    agents/
      agents.routes.js
      agents.service.js
      agents.repository.js
      agents.schema.js
    contacts/
    calls/
    knowledge/
    dashboard/
    voice/
      voice.service.js
      providers/mock.provider.js
      providers/provider.interface.js
  tests/
    unit/
    integration/
```

## Security model
- Browser receives only the Supabase publishable key.
- API receives the publishable key for Auth token validation and the secret key only in server runtime.
- Authenticate every protected API request, then resolve an active membership for the requested workspace.
- Every repository query must be tenant-scoped; do not trust a tenant ID from the request without membership verification.
- Database RLS remains enabled and is treated as defense in depth. Never rely on `authenticated` role alone as tenant authorization.
- Do not use user-editable user metadata for authorization.
- Validate input at the API boundary and return stable error envelopes without leaking provider credentials or raw internal errors.
- Outbound calling must require explicit recorded consent, enforce test-mode restrictions, and verify provider webhooks.

## Migration sequence (small, reversible steps)
### Phase 0 — Baseline (this branch)
- Record the existing API contract and audit.
- Keep frontend untouched.
- Capture the live schema and current RLS policies before proposing migrations.

### Phase 1 — Backend foundation
- Add validated env config, server-only Supabase client construction, request IDs, redacted logger, typed errors, and centralized error handler.
- Add unit tests for env validation, auth parsing, tenant authorization, and error serialization.
- Do not change database schema.

### Phase 2 — Modular API
- Move existing endpoints into feature modules without changing paths, payloads, or response shapes.
- Preserve current frontend compatibility.
- Add tests for all existing endpoints and tenant-isolation cases.

### Phase 3 — Persistence and auth hardening
- Remove legacy Firebase/local JSON persistence from the active production path only after verifying no feature depends on it.
- Use one documented Supabase persistence path.
- Replace manual browser auth plumbing with the supported Supabase JS client only after package lock and recovery redirect configuration are verified.

### Phase 4 — Voice providers
- Keep mock provider as default.
- Add a real provider behind a strict interface, test mode, consent guard, webhook signature verification, idempotency, and provider event persistence.
- Do not report a call as real until provider confirms it.

### Phase 5 — Release gate
- Run unit/integration tests, frontend build, security review, tenant-isolation checks, and a staging smoke test.
- Merge only after checks pass and the owner approves.

## Current branch status
- Branch: `rebuild/backend-v1`
- Base: `supabase-backend`
- This commit records the rebuild plan and audit only. It does not alter the frontend, live Supabase schema, secrets, or production behavior.
