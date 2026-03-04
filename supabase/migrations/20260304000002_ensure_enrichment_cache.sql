-- Guard migration: ensure enrichment_cache table exists.
-- The original migration (20260223000000_create_enrichment_cache.sql) uses
-- CREATE TABLE IF NOT EXISTS, so this is safe to run even if the table already
-- exists.  This migration exists so that environments where the original
-- migration was never applied (e.g. fresh local Supabase instances or staging
-- environments seeded from a partial snapshot) will still get the table.
--
-- Assumption: schema and index names match the original migration exactly so
-- that IF NOT EXISTS semantics are honoured by Postgres.

CREATE TABLE IF NOT EXISTS public.enrichment_cache (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  domain     TEXT        NOT NULL UNIQUE,
  result     JSONB       NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT now() + interval '30 days'
);

CREATE INDEX IF NOT EXISTS idx_enrichment_cache_domain
  ON public.enrichment_cache (domain);

-- Enable RLS — the Edge Function uses the service role key which bypasses RLS,
-- so no user-facing policy is required.
ALTER TABLE public.enrichment_cache ENABLE ROW LEVEL SECURITY;
