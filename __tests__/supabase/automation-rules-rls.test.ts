import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '..', '..');
const migrationPath = path.join(
  repoRoot,
  'supabase',
  'migrations',
  '20260316235500_automation_rules_explicit_rls.sql'
);

describe('automation_rules RLS migration contract', () => {
  it('creates explicit select/insert/update/delete policies for user-owned automation rules', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);

    const sql = fs.readFileSync(migrationPath, 'utf8');

    expect(sql).toMatch(
      /CREATE POLICY "automation_rules_select" ON public\.automation_rules\s+FOR SELECT USING \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
    expect(sql).toMatch(
      /CREATE POLICY "automation_rules_insert" ON public\.automation_rules\s+FOR INSERT WITH CHECK \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
    expect(sql).toMatch(
      /CREATE POLICY "automation_rules_update" ON public\.automation_rules\s+FOR UPDATE USING \(\s*auth\.uid\(\)\s*=\s*user_id\s*\)\s+WITH CHECK \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
    expect(sql).toMatch(
      /CREATE POLICY "automation_rules_delete" ON public\.automation_rules\s+FOR DELETE USING \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
  });
});
