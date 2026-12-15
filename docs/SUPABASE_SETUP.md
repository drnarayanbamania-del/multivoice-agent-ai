# Supabase backend setup

Project ref: `apwvkjnukxjgrospakyx`
Region: Mumbai (`ap-south-1`)
Database: PostgreSQL 17

## Schema
`schema.sql` defines tenants, memberships, agents, contacts, calls, and business knowledge. RLS is enabled on all six public tables. Active workspace members can read tenant data; only owners/admins can mutate application records. Membership creation is intentionally not self-service: provision the first owner from a trusted administrative backend after creating their Supabase Auth user.

## Environment variables (API server only)
- `SUPABASE_URL=https://apwvkjnukxjgrospakyx.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` for verifying user sessions with Supabase Auth
- `SUPABASE_SECRET_KEY` for trusted server-side database access only; never expose it in browser code or commit it.
- `DATA_STORE=supabase`

The publishable key is not a password. Never commit secret keys or database passwords.

## Current status
The schema has been applied directly to the hosted project and verified through the Supabase table listing. This SQL file is the reproducible schema snapshot. Application API integration, Auth onboarding, owner provisioning, existing JSON data migration, Data API exposure settings, and deployment remain separate steps. No user data has been imported.
