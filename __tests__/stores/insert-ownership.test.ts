/**
 * Insert ownership sentinel.
 *
 * Owner-scoped tables use `user_id = auth.uid()` RLS policies. Unless
 * the column defaults to auth.uid(), a client insert that omits user_id
 * is rejected ("new row violates row-level security policy"). That is
 * exactly how campaign creation was broken for every user: the store
 * never set user_id and campaigns.user_id has no default.
 *
 * For every store that inserts into a user-owned table, the insert
 * payload must carry user_id (or the column must default to auth.uid()).
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const STORES_DIR = path.join(ROOT, 'lib', 'stores');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');

// Stores whose inserts intentionally carry no user_id, with the reason.
const EXEMPT: Record<string, string> = {
  // Pending invites are org_members rows with email set and user_id null
  // until claimed; organizations are owned via owner_id.
  'organization.ts': 'invite rows are unowned until claimed',
  // Known-broken store behind the OFF crmIntegrations flag; tracked in
  // docs/PRODUCT_COMPLETION_PLAN.md §10. Must be fixed before that flag
  // graduates.
  'integrations.ts': 'flagged off; tracked for the CRM cycle',
};

function migrationSql(): string {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((n) => n.endsWith('.sql'))
    .sort()
    .map((n) => fs.readFileSync(path.join(MIGRATIONS_DIR, n), 'utf8'))
    .join('\n')
    .replace(/--.*$/gm, '');
}

/** Tables with a user_id column, and whether it defaults to auth.uid(). */
function userOwnedTables(sql: string): Map<string, { defaultsToAuthUid: boolean }> {
  const tables = new Map<string, { defaultsToAuthUid: boolean }>();
  const createRe =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(([\s\S]*?)\n\);/gi;
  let m: RegExpExecArray | null;
  while ((m = createRe.exec(sql)) !== null) {
    const line = m[2].split('\n').find((l) => /^\s*user_id\s/i.test(l));
    if (!line) continue;
    tables.set(m[1].toLowerCase(), { defaultsToAuthUid: /default\s+auth\.uid\(\)/i.test(line) });
  }
  return tables;
}

/** Table names a store inserts into: `.from('x')` followed by `.insert(`. */
function insertTargets(source: string): string[] {
  const targets = new Set<string>();
  const re = /\.from\(\s*'(\w+)'\s*\)\s*\.insert\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) targets.add(m[1]);
  return [...targets];
}

describe('Insert ownership sentinel', () => {
  const owned = userOwnedTables(migrationSql());
  const storeFiles = fs.readdirSync(STORES_DIR).filter((n) => n.endsWith('.ts'));

  it('recognises the owner-scoped tables', () => {
    expect(owned.has('campaigns')).toBe(true);
    expect(owned.get('campaigns')?.defaultsToAuthUid).toBe(false);
    expect(owned.get('signatures')?.defaultsToAuthUid).toBe(true);
  });

  it('every store inserting into a user-owned table sets user_id', () => {
    const offenders: string[] = [];
    for (const file of storeFiles) {
      if (EXEMPT[file]) continue;
      const source = fs.readFileSync(path.join(STORES_DIR, file), 'utf8');
      for (const table of insertTargets(source)) {
        const info = owned.get(table);
        if (!info || info.defaultsToAuthUid) continue;
        if (!/\buser_id\s*:/.test(source)) offenders.push(`${file} → ${table}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the campaigns store is covered by the sentinel, not exempted', () => {
    expect(EXEMPT['campaigns.ts']).toBeUndefined();
    const source = fs.readFileSync(path.join(STORES_DIR, 'campaigns.ts'), 'utf8');
    expect(insertTargets(source)).toContain('campaigns');
  });
});
