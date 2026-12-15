# Live Supabase and CI audit — 2026-12-15

## Scope and safety
This was a read-only inspection of the existing Supabase project `apwvkjnukxjgrospakyx`. No SQL writes, schema migrations, data changes, key rotations, or Auth configuration changes were made.

## Live public schema
The project currently has six public tables, all with Row Level Security enabled:

| Table | Approximate rows | Notes |
|---|---:|---|
| tenants | 1 | One existing workspace |
| memberships | 1 | Active membership exists |
| agents | 0 | Empty |
| contacts | 0 | Empty |
| calls | 0 | Empty |
| knowledge | 0 | Empty |

The existing schema includes tenant foreign keys on workspace-owned tables and composite tenant-aware foreign keys from calls to agents and contacts. The `memberships` table links `userId` to `auth.users.id`.

## RLS policy review
Read-only inspection of `pg_policies` found policies on all six tables:
- Workspace members can read tenant-scoped agents, contacts, calls, and knowledge.
- Owner/admin membership is required for writes to agents, contacts, calls, and knowledge.
- A user can read only their own membership rows.
- A tenant is visible only to active members of that tenant.

The current API uses the Supabase server secret for REST operations, which bypasses RLS. Therefore, server-side bearer-token verification, active-membership lookup, and tenant-scoped repository queries remain mandatory. RLS is defense in depth, not a substitute for API authorization.

## Supabase advisor findings
- Security warning: leaked-password protection is disabled in Supabase Auth. Enable it in the Supabase Dashboard after reviewing the product's password policy.
- Performance advisor: nine indexes are currently reported unused. Because this project currently has very little application data, do not drop them based only on this early usage signal.

## GitHub CI evidence
For commit `c39a547d4b3188bf58e39096a5ca4c9d828eaa91`, GitHub Actions completed successfully:
- 17 API tests passed.
- Syntax checks passed.
- Vite production build passed.

The npm install log for that run reported 31 dependency vulnerabilities (20 moderate, 10 high, 1 critical). This needs a dependency audit and a controlled remediation plan; do not run `npm audit fix --force` blindly.

## Current rebuild branch
Branch: `rebuild/backend-v1`

The API app composition has been separated into `apps/api/src/app.js`, the server lifecycle is in `apps/api/src/server.js`, and versioned routes are being extracted to `apps/api/src/routes/v1.js`. Integration tests cover the health route, auth gate, and CORS allowlist. The latest commits are being validated by GitHub Actions.

## Not yet production-ready
- The real telephony provider is not integrated; provider remains `mock`.
- No live provider webhook verification or real-call end-to-end test exists.
- Dependency vulnerabilities remain to be triaged.
- Auth and persistence modules still need a fuller feature-module/service/repository split.
- No live Supabase migration was applied.
- No production deployment or PR merge was performed.
