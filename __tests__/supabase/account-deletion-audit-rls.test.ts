import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '..', '..');
const migrationPath = path.join(
  repoRoot,
  'supabase',
  'migrations',
  '20260604000200_account_deletion_audit.sql'
);

describe('account_deletion_audit migration contract', () => {
  let sql = '';

  beforeAll(() => {
    expect(fs.existsSync(migrationPath)).toBe(true);
    sql = fs.readFileSync(migrationPath, 'utf8');
  });

  it('creates the audit table', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.account_deletion_audit/);
  });

  it('has no foreign key to auth.users (the row must outlive the user)', () => {
    expect(sql).not.toMatch(/REFERENCES\s+auth\.users/i);
  });

  it('stores an email hash, not the raw email', () => {
    expect(sql).toContain('email_hash');
    expect(sql).not.toMatch(/\bemail\s+TEXT/i);
  });

  it('enables RLS with no policies (service-role only)', () => {
    expect(sql).toMatch(/ALTER TABLE public\.account_deletion_audit ENABLE ROW LEVEL SECURITY;/);
    expect(sql).not.toMatch(/CREATE POLICY/i);
  });
});
