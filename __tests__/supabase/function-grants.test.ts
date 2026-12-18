/**
 * Function grant sentinel.
 *
 * Postgres grants EXECUTE on every function to PUBLIC, and the anon and
 * authenticated roles inherit from PUBLIC. A migration that revokes only
 * from `anon, authenticated` therefore revokes nothing — which is how
 * resolve_ab_winner stayed callable by any client after the first
 * hardening pass. Privileged functions must be revoked from PUBLIC.
 */

import * as fs from 'fs';
import * as path from 'path';

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'supabase', 'migrations');

const SERVICE_ONLY = [
  'public.increment_link_clicks(uuid)',
  'public.increment_banner_impressions(uuid)',
  'public.resolve_ab_winner(uuid)',
];

function allSql(): string {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((n) => n.endsWith('.sql'))
    .sort()
    .map((n) => fs.readFileSync(path.join(MIGRATIONS_DIR, n), 'utf8'))
    .join('\n');
}

describe('privileged function grants', () => {
  const sql = allSql();
  const fix = fs.readFileSync(
    path.join(MIGRATIONS_DIR, '20261120000001_revoke_public_execute.sql'),
    'utf8'
  );

  it.each(SERVICE_ONLY)('%s is revoked from PUBLIC and granted to service_role', (fn) => {
    expect(fix).toContain(`'${fn}'`);
    expect(fix).toMatch(/REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated/);
    expect(fix).toMatch(/GRANT EXECUTE ON FUNCTION %s TO service_role/);
  });

  it('RLS helper functions stay executable by authenticated', () => {
    expect(fix).toContain("'public.auth_is_org_member(uuid)'");
    expect(fix).toMatch(/GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role/);
  });

  it('no later migration re-grants a service-only function to clients', () => {
    const after = sql.slice(sql.indexOf('Close the PUBLIC execute grant'));
    for (const fn of SERVICE_ONLY) {
      const name = fn.replace('public.', '').replace('(uuid)', '');
      const regrant = new RegExp(
        `GRANT\\s+[^;]*\\b${name}\\b[^;]*\\bTO\\b[^;]*\\b(anon|authenticated|PUBLIC)\\b`,
        'i'
      );
      expect(after).not.toMatch(regrant);
    }
  });

  it('new SECURITY DEFINER functions are not left with only an anon/authenticated revoke', () => {
    // Any statement that revokes EXECUTE from anon/authenticated without
    // PUBLIC is a no-op; only the original (superseded) migration may.
    const offenders: string[] = [];
    for (const name of fs.readdirSync(MIGRATIONS_DIR).filter((n) => n.endsWith('.sql'))) {
      if (name.startsWith('20260814000001')) continue;
      const source = fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8').replace(/--.*$/gm, '');
      for (const stmt of source.split(';')) {
        if (/REVOKE\s+(EXECUTE|ALL)\s+ON\s+FUNCTION/i.test(stmt) && !/\bPUBLIC\b/i.test(stmt)) {
          offenders.push(`${name}: ${stmt.trim().slice(0, 80)}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
