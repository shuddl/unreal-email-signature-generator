-- Create enrichment cache table for storing domain scraping results
-- Cached per-domain (not per-user) since company data is shared across employees
-- Expires after 30 days

CREATE TABLE IF NOT EXISTS public.enrichment_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL UNIQUE,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT now() + interval '30 days'
);

CREATE INDEX IF NOT EXISTS idx_enrichment_cache_domain ON public.enrichment_cache(domain);

-- Enable RLS (Edge Function uses service role key which bypasses RLS)
ALTER TABLE public.enrichment_cache ENABLE ROW LEVEL SECURITY;

-- No user-facing policy needed — only the Edge Function (service role) accesses this table
