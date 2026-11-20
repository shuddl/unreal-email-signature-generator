/**
 * Migration safety audit.
 *
 * Postgres tables with user data MUST have row-level security enabled,
 * otherwise any authenticated user can read every other user's rows
 * (the supabase-js client uses the user's JWT, not service role, so
 * RLS is the only barrier between users).
 *
 * This sentinel walks every migration file and asserts:
 *
 *   1. Every `CREATE TABLE` statement is followed (in the same migration)
 *      by `ENABLE ROW LEVEL SECURITY` for that table — OR the table is on
 *      the explicit allowlist of public lookup tables (e.g. `templates`).
 *   2. No migration uses `DROP TABLE` without an `IF EXISTS` guard
 *      (catches the class of bug where re-running migrations bricks the DB).
 *   3. Every migration filename uses the YYYYMMDDHHMMSS_name.sql format
 *      so they sort correctly.
 *
 * The classes of bug this catches:
 *   - Adding a new table without RLS (data leak)
 *   - Adding a table with RLS enabled but no policies (silent rejection
 *     of every query — caught structurally below)
 *   - Migration filename collisions or non-sortable names
 */

import * as fs from 'fs';
import * as path from 'path';

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'supabase', 'migrations');

// Tables that are intentionally world-readable (e.g. seed templates) and
// don't need RLS. Adding to this list should be a deliberate decision.
const PUBLIC_TABLES = new Set<string>([
  // none — every user table requires RLS
]);

// Tables that have RLS enabled but are accessed ONLY by edge functions
// using the service role key (which bypasses RLS by design). They have
// no user-facing policy on purpose. Adding to this list should be a
// deliberate decision documented at the migration that creates the table.
const SERVICE_ROLE_ONLY_TABLES = new Set<string>([
  // Per-domain enrichment cache, not per-user — see
  // 20260223000000_create_enrichment_cache.sql
  'enrichment_cache',
  // PII-free deletion audit trail, intentionally denied to client roles — see
  // 20260604000200_account_deletion_audit.sql
  'account_deletion_audit',
]);

interface MigrationFile {
  name: string;
  source: string;
  tables: string[];
  enabledRls: Set<string>;
  policies: Set<string>;
}

function parseTables(source: string): string[] {
  const tables: string[] = [];
  // Match `CREATE TABLE [IF NOT EXISTS] [public.]name` — the optional
  // IF NOT EXISTS clause must be consumed before the name capture so
  // we don't end up with "if" as the table name.
  const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    tables.push(m[1].toLowerCase());
  }
  return tables;
}

function parseEnabledRls(source: string): Set<string> {
  const enabled = new Set<string>();
  const re = /alter\s+table\s+(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)\s+enable\s+row\s+level\s+security/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    enabled.add(m[1].toLowerCase());
  }
  return enabled;
}

function parsePolicies(source: string): Set<string> {
  const tables = new Set<string>();
  // CREATE POLICY "name" ON [public.]table — accept either a quoted
  // policy name or a bare identifier, but stop at the next keyword.
  // [^;]*? prevents the wildcard from spanning statement boundaries.
  const re = /create\s+policy\s+(?:"[^"]*"|[a-zA-Z_][a-zA-Z0-9_]*)\s+on\s+(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    tables.add(m[1].toLowerCase());
  }
  return tables;
}

function stripSqlComments(source: string): string {
  // Remove `-- line comments` and `/* block comments */` so we don't
  // false-positive on documentation that mentions DDL keywords.
  return source.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

function loadMigrations(): MigrationFile[] {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((n) => n.endsWith('.sql'))
    .sort()
    .map((name) => {
      const raw = fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8');
      const source = stripSqlComments(raw);
      return {
        name,
        source,
        tables: parseTables(source),
        enabledRls: parseEnabledRls(source),
        policies: parsePolicies(source),
      };
    });
}

describe('Migration RLS audit', () => {
  const migrations = loadMigrations();

  it('discovers every migration file', () => {
    expect(migrations.length).toBeGreaterThan(0);
  });

  it('every migration filename uses the YYYYMMDDHHMMSS_name.sql format', () => {
    for (const m of migrations) {
      expect(m.name).toMatch(/^\d{14}_[a-z0-9_-]+\.sql$/);
    }
  });

  it('every CREATE TABLE has ENABLE ROW LEVEL SECURITY (in same migration or any later one)', () => {
    // Build cumulative state across migrations.
    const allTables = new Set<string>();
    const allRls = new Set<string>();
    for (const m of migrations) {
      m.tables.forEach((t) => allTables.add(t));
      m.enabledRls.forEach((t) => allRls.add(t));
    }

    const missing: string[] = [];
    for (const table of allTables) {
      if (PUBLIC_TABLES.has(table)) continue;
      if (!allRls.has(table)) missing.push(table);
    }
    expect(missing).toEqual([]);
  });

  it('every table with RLS enabled has at least one policy (or is service-role-only)', () => {
    const allRls = new Set<string>();
    const allPolicies = new Set<string>();
    for (const m of migrations) {
      m.enabledRls.forEach((t) => allRls.add(t));
      m.policies.forEach((t) => allPolicies.add(t));
    }
    const missing: string[] = [];
    for (const table of allRls) {
      if (SERVICE_ROLE_ONLY_TABLES.has(table)) continue;
      if (!allPolicies.has(table)) missing.push(table);
    }
    expect(missing).toEqual([]);
  });

  it('no migration uses DROP TABLE without IF EXISTS guard', () => {
    const offenders: string[] = [];
    for (const m of migrations) {
      // Strip comments and strings to avoid false positives.
      const stripped = m.source
        .replace(/--.*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '');
      // DROP TABLE foo (no IF EXISTS) → bad
      // DROP TABLE IF EXISTS foo → good
      const dropRe = /drop\s+table\s+(?!if\s+exists)/gi;
      if (dropRe.test(stripped)) offenders.push(m.name);
    }
    expect(offenders).toEqual([]);
  });

  it('no migration grants permissions on public schemas to anon role inappropriately', () => {
    // Catches accidental `grant all on schema public to anon` which would
    // bypass RLS entirely. Only allow specific narrow grants.
    const offenders: string[] = [];
    for (const m of migrations) {
      const stripped = m.source.replace(/--.*$/gm, '');
      if (/grant\s+all\s+on\s+schema\s+public\s+to\s+anon/i.test(stripped)) {
        offenders.push(m.name);
      }
    }
    expect(offenders).toEqual([]);
  });
});
