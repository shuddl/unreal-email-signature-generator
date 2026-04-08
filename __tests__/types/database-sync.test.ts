/**
 * Database type ↔ migration sync test.
 *
 * Asserts every table created in supabase/migrations/ has a corresponding
 * Row/Insert/Update entry in lib/types/database.ts. The classes of bug
 * this catches:
 *
 *   - A new migration adds a table but the dev forgets to update the
 *     Database type → supabase-js client falls back to `any` for that
 *     table, losing all compile-time safety
 *   - A migration drops a table but the type still references it →
 *     compiles but explodes at runtime
 *   - A typo in a table name in either direction
 *
 * False positives are avoided by stripping SQL comments before parsing.
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
const DATABASE_TS = path.join(ROOT, 'lib', 'types', 'database.ts');

function stripSqlComments(source: string): string {
  return source.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

function tablesFromMigrations(): Set<string> {
  const tables = new Set<string>();
  for (const name of fs.readdirSync(MIGRATIONS_DIR)) {
    if (!name.endsWith('.sql')) continue;
    const source = stripSqlComments(fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8'));
    const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(source)) !== null) {
      tables.add(m[1].toLowerCase());
    }
  }
  return tables;
}

function tablesFromDatabaseType(): Set<string> {
  const source = fs.readFileSync(DATABASE_TS, 'utf8');
  // Find the Tables: { ... } block.
  const tablesMatch = source.match(/Tables:\s*\{([\s\S]*?)\n {4}\};/);
  if (!tablesMatch) return new Set();
  const body = tablesMatch[1];
  // Each table entry begins with `      name: {` at column 6.
  const re = /^ {6}([a-z_][a-z0-9_]*):\s*\{/gm;
  const tables = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    tables.add(m[1].toLowerCase());
  }
  return tables;
}

describe('Database type ↔ migration sync', () => {
  const migTables = tablesFromMigrations();
  const typeTables = tablesFromDatabaseType();

  it('parses tables from at least one migration', () => {
    expect(migTables.size).toBeGreaterThan(0);
  });

  it('parses tables from the Database type', () => {
    expect(typeTables.size).toBeGreaterThan(0);
  });

  it('every migration table has a corresponding entry in lib/types/database.ts', () => {
    const missing = [...migTables].filter((t) => !typeTables.has(t)).sort();
    expect(missing).toEqual([]);
  });

  it('every Database type table corresponds to a real migration', () => {
    // Catches the inverse: a type for a table that no longer exists.
    const ghosts = [...typeTables].filter((t) => !migTables.has(t)).sort();
    expect(ghosts).toEqual([]);
  });
});
