import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const FUNCTION_SOURCE = fs.readFileSync(
  path.join(ROOT, 'supabase', 'functions', 'compute-daily-agg', 'index.ts'),
  'utf8'
);
const DAILY_STATS_MIGRATION = fs.readFileSync(
  path.join(ROOT, 'supabase', 'migrations', '20260317000001_create_daily_signature_stats.sql'),
  'utf8'
);

describe('compute-daily-agg contract', () => {
  it('uses the current Supabase Edge Function dependency style', () => {
    expect(FUNCTION_SOURCE).toContain("from 'npm:@supabase/supabase-js@2'");
    expect(FUNCTION_SOURCE).toContain('Deno.serve');
  });

  it('accepts app-authenticated aggregation and cron-secret aggregation', () => {
    expect(FUNCTION_SOURCE).toContain('COMPUTE_DAILY_AGG_SECRET');
    expect(FUNCTION_SOURCE).toMatch(/auth\.getUser\s*\(/);
    expect(FUNCTION_SOURCE).toMatch(/authorization/i);
  });

  it('reads raw analytics sources and persists the daily dashboard read model', () => {
    expect(FUNCTION_SOURCE).toContain('analytics_events');
    expect(FUNCTION_SOURCE).toContain('signature_analytics_events');
    expect(FUNCTION_SOURCE).toContain('signature_events');
    expect(FUNCTION_SOURCE).toMatch(/from\(['"]daily_signature_stats['"]\)\s*\.upsert/s);
    expect(FUNCTION_SOURCE).toContain("onConflict: 'day,signature_id'");
  });

  it('migration supports the aggregate fields consumed by the dashboard', () => {
    for (const column of [
      'opens',
      'unique_opens',
      'clicks',
      'unique_clicks',
      'banner_impressions',
      'dynamic_impressions',
      'top_links',
      'device_breakdown',
      'email_client_breakdown',
      'geo_breakdown',
      'banner_performance',
      'raw_event_count',
      'recomputed_at',
    ]) {
      expect(DAILY_STATS_MIGRATION).toMatch(new RegExp(`\\b${column}\\b`));
    }
  });
});
