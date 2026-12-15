-- Narayan AI Voice Agent: allow Vapi-backed agents.
-- REVIEW AND APPLY MANUALLY ONLY AFTER BACKUP AND STAGING VALIDATION.
-- This migration is intentionally not applied to the live Supabase project.
ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_provider_check;
ALTER TABLE public.agents
  ADD CONSTRAINT agents_provider_check CHECK (provider IN ('mock', 'vapi'));
