-- ============================================================
-- Phase 6: Analytics V1 — Materialized View Refresh
-- ============================================================

-- Enable pg_cron extension (available on Supabase Pro+ plans)
-- On free tier, materialized view will need manual refresh
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Refresh analytics_daily every hour
-- CONCURRENTLY allows reads during refresh (requires UNIQUE index, which exists)
SELECT cron.schedule(
  'refresh-analytics-daily',
  '0 * * * *',
  'REFRESH MATERIALIZED VIEW CONCURRENTLY analytics_daily'
);

-- Document intent: analytics_events are inserted by Cloudflare Workers using service-role key
-- SELECT is user-scoped via RLS policies defined in initial schema
COMMENT ON TABLE analytics_events IS 'Events inserted by Cloudflare Workers via service-role key. SELECT is user-scoped via RLS.';
