/**
 * Column-level Database type ↔ migration sync.
 *
 * The table-name sync test missed three production bugs where the
 * Database type declared columns no migration ever created
 * (org_members.email, organizations.slug, ...). This sentinel compares
 * every Row key in lib/types/database.ts against the columns the
 * migrations actually define (CREATE TABLE bodies + ADD COLUMN).
 *
 * A type column with no migration behind it means supabase-js will send
 * a column Postgres rejects. Fix it with a migration, or correct the type.
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
const DATABASE_TS = path.join(ROOT, 'lib', 'types', 'database.ts');

// Drift that exists today in features still behind an OFF flag. Each
// entry must name the flag; remove the entry when the feature's schema
// is reconciled. In-scope tables must never appear here.
const KNOWN_DRIFT: Record<string, { flag: string; columns: string[] }> = {
  integrations: {
    flag: 'crmIntegrations / calendarIntegration',
    columns: ['status', 'error_message'],
  },
  // The stores behind the entries below have no callers anywhere in app/
  // (verified 2026-11-20), so nothing reaches Postgres with these columns
  // today. They must be reconciled before anything starts calling them.
  agent_runs: {
    flag: 'agent (lib/stores/agent-runs.ts has no consumers)',
    columns: ['start_time', 'end_time', 'status', 'input'],
  },
  agent_memory: {
    flag: 'agent (lib/stores/agent-memory.ts has no consumers)',
    columns: ['source', 'expires_at'],
  },
  notifications: {
    flag: 'none (createNotification has no callers; server writes notifications)',
    columns: ['metadata'],
  },
};

const NON_COLUMN_KEYWORDS = new Set([
  'primary',
  'unique',
  'foreign',
  'constraint',
  'check',
  'exclude',
]);

export function columnsFromMigrations(): Map<string, Set<string>> {
  const tables = new Map<string, Set<string>>();
  const add = (table: string, column: string) => {
    const key = table.toLowerCase();
    if (!tables.has(key)) tables.set(key, new Set());
    tables.get(key)!.add(column.toLowerCase());
  };

  for (const name of fs.readdirSync(MIGRATIONS_DIR).sort()) {
    if (!name.endsWith('.sql')) continue;
    const source = fs
      .readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8')
      .replace(/--.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');

    const createRe =
      /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(([\s\S]*?)\n\);/gi;
    let m: RegExpExecArray | null;
    while ((m = createRe.exec(source)) !== null) {
      for (const rawLine of m[2].split('\n')) {
        const line = rawLine.trim();
        const col = line.match(/^"?(\w+)"?\s+\S/);
        if (!col) continue;
        if (NON_COLUMN_KEYWORDS.has(col[1].toLowerCase())) continue;
        add(m[1], col[1]);
      }
    }

    const alterRe = /alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?(\w+)([\s\S]*?);/gi;
    while ((m = alterRe.exec(source)) !== null) {
      const addRe = /add\s+column\s+(?:if\s+not\s+exists\s+)?"?(\w+)"?/gi;
      let a: RegExpExecArray | null;
      while ((a = addRe.exec(m[2])) !== null) add(m[1], a[1]);
    }
  }
  return tables;
}

function rowColumnsFromType(): Map<string, string[]> {
  const source = fs.readFileSync(DATABASE_TS, 'utf8');
  const tables = new Map<string, string[]>();
  const tableRe = /^ {6}([a-z_][a-z0-9_]*):\s*\{\s*\n\s*Row:\s*\{([\s\S]*?)\n {8}\};/gm;
  let m: RegExpExecArray | null;
  while ((m = tableRe.exec(source)) !== null) {
    const cols = Array.from(m[2].matchAll(/^\s*([a-z_][a-z0-9_]*)\??:/gm)).map((c) => c[1]);
    tables.set(m[1], cols);
  }
  return tables;
}

describe('Database type ↔ migration column sync', () => {
  const migrationColumns = columnsFromMigrations();
  const typeColumns = rowColumnsFromType();

  it('parses columns from both sources', () => {
    expect(migrationColumns.size).toBeGreaterThan(20);
    expect(typeColumns.size).toBeGreaterThan(20);
    expect(migrationColumns.get('campaigns')?.has('schedule_rules')).toBe(true);
    expect(typeColumns.get('campaigns')).toContain('schedule_rules');
  });

  it('every Row column in the Database type exists in a migration', () => {
    const drift: string[] = [];
    for (const [table, cols] of typeColumns) {
      const real = migrationColumns.get(table);
      if (!real) continue; // table-level sync is covered by database-sync.test.ts
      const allowed = new Set(KNOWN_DRIFT[table]?.columns ?? []);
      for (const col of cols) {
        if (!real.has(col) && !allowed.has(col)) drift.push(`${table}.${col}`);
      }
    }
    expect(drift).toEqual([]);
  });

  it('known-drift entries are still real drift (remove them once fixed)', () => {
    const stale: string[] = [];
    for (const [table, { columns }] of Object.entries(KNOWN_DRIFT)) {
      const real = migrationColumns.get(table) ?? new Set<string>();
      for (const col of columns) if (real.has(col)) stale.push(`${table}.${col}`);
    }
    expect(stale).toEqual([]);
  });

  it('campaigns, A/B and automation tables carry no allowlisted drift', () => {
    for (const table of [
      'campaigns',
      'campaign_variants',
      'signature_variants',
      'signature_impressions',
      'signature_clicks',
      'experiment_results',
      'automation_rules',
      'banners',
    ]) {
      expect(KNOWN_DRIFT[table]).toBeUndefined();
    }
  });
});
