/**
 * Cron job ↔ edge function sync test.
 *
 * Postgres cron jobs in supabase/migrations/ call edge functions via
 * net.http_post('...supabase_url.../functions/v1/<name>'). If the
 * referenced function doesn't exist on disk, the cron silently fails
 * every interval forever (the cron job system doesn't surface errors
 * to the dashboard by default).
 *
 * This sentinel:
 *   1. Walks every migration file
 *   2. Extracts every `/functions/v1/<name>` URL it can find
 *   3. Asserts each name maps to a real directory under supabase/functions/
 *
 * The class of bug this catches: a migration scheduling cron for an
 * edge function that was renamed, deleted, or never deployed.
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
const FUNCTIONS_DIR = path.join(ROOT, 'supabase', 'functions');

interface CronJobReference {
  migration: string;
  jobName: string;
  schedule: string;
  functionName: string;
}

function extractCronJobs(): CronJobReference[] {
  const jobs: CronJobReference[] = [];
  for (const file of fs.readdirSync(MIGRATIONS_DIR)) {
    if (!file.endsWith('.sql')) continue;
    const source = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');

    // Match cron.schedule('job-name', 'cron expression', $$ ... $$)
    const cronRe = /cron\.schedule\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = cronRe.exec(source)) !== null) {
      const jobName = m[1];
      const schedule = m[2];

      // Find the function URL within a reasonable window after the match.
      const window = source.slice(m.index, m.index + 800);
      const fnMatch = window.match(/\/functions\/v1\/([a-z0-9-]+)/);
      if (fnMatch) {
        jobs.push({ migration: file, jobName, schedule, functionName: fnMatch[1] });
      }
    }
  }
  return jobs;
}

function listEdgeFunctions(): Set<string> {
  return new Set(
    fs
      .readdirSync(FUNCTIONS_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== '_shared')
      .map((e) => e.name),
  );
}

describe('Cron job ↔ edge function sync', () => {
  const jobs = extractCronJobs();
  const functions = listEdgeFunctions();

  it('discovers cron jobs from migrations', () => {
    // We currently have 3 cron-scheduled HTTP jobs.
    // Plus 1 in-database refresh. The HTTP jobs are the ones we care about.
    expect(jobs.length).toBeGreaterThanOrEqual(2);
  });

  it.each(extractCronJobs().map((j) => [j.jobName, j] as const))(
    'cron job %s references an edge function that exists on disk',
    (_name, job) => {
      expect(functions.has(job.functionName)).toBe(true);
    },
  );

  it.each(extractCronJobs().map((j) => [j.jobName, j] as const))(
    'cron job %s uses a valid 5-field cron expression',
    (_name, job) => {
      // Standard 5-field cron: minute hour dom month dow
      const fields = job.schedule.trim().split(/\s+/);
      expect(fields.length).toBe(5);
      // Each field must be a number, *, or a comma/range/step expression.
      const fieldRe = /^(\*|[\d*,/-]+)$/;
      for (const f of fields) {
        expect(f).toMatch(fieldRe);
      }
    },
  );

  it('every cron-scheduled function runs through Bearer auth (CRON_SECRET pattern)', () => {
    for (const file of fs.readdirSync(MIGRATIONS_DIR)) {
      if (!file.endsWith('.sql')) continue;
      const source = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      if (!source.includes('cron.schedule')) continue;
      if (!source.includes('/functions/v1/')) continue;
      // Make sure auth is set on the http_post — defends against unauthenticated cron calls.
      expect(source).toMatch(/Authorization|cron_secret|service_role_key/i);
    }
  });
});
