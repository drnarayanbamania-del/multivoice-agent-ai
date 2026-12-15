# Supabase backend setup

Project ref: `apwvkjnukxjgrospakyx`
Region: Mumbai (`ap-south-1`)
Database: PostgreSQL 17

## Schema and owner
`schema.sql` defines tenants, memberships, agents, contacts, calls, and business knowledge. RLS is enabled on all six public tables. Active workspace members can read tenant data; only owners/admins can mutate application records.

The initial owner membership is provisioned in the database:
- Workspace ID: `narayan-ai-voice-agent`
- Role: `owner`
- Status: `active`

## First-phase application integration
- The web sign-in screen uses Supabase Auth email/password.
- The Express API validates each bearer token through Supabase Auth's `/auth/v1/user` endpoint.
- The API checks the user's active membership for the supplied `X-Tenant-Id` before allowing API routes.
- The browser receives only the publishable key. The Supabase secret key remains server-only.
- Public self-registration is not enabled in the application UI.
- The default workspace ID in the sign-in screen is `narayan-ai-voice-agent`.

## Environment setup
Copy `.env.example` to `.env` in the repository root and fill:
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key (server-side token verification).
- `SUPABASE_SECRET_KEY`: Supabase secret key (server-side membership lookup only).
- `VITE_SUPABASE_PUBLISHABLE_KEY`: same publishable key for browser Supabase Auth.
- `VITE_SUPABASE_URL`: project URL (already prefilled).

Get keys from Supabase Dashboard → Project Settings → API Keys. Never put the secret key in a `VITE_` variable, commit it, or share it in chat.

## Important limitation — data persistence is not migrated yet
This phase connects authentication and membership authorization only. The Express application data store still uses local `apps/api/data/db.json`; agents, contacts, calls and knowledge are NOT yet persisted to Supabase tables. Existing local JSON data has not been imported. The next implementation phase must replace the JSON store with tenant-scoped Supabase queries and verify CRUD/RLS behavior before deployment.

## Phone calling
The provider remains `mock`. Supabase integration does not connect a phone network. Real calls require a separately selected telephony provider and consent/compliance controls.
