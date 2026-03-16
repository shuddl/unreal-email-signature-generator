import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '..', '..');
const migrationPath = path.join(
  repoRoot,
  'supabase',
  'migrations',
  '20260316143000_formalize_org_membership_invites.sql'
);

describe('org membership migration contract', () => {
  it('formalizes direct org_members invites without the self-join insert hole', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);

    const sql = fs.readFileSync(migrationPath, 'utf8');

    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.sync_org_owner_membership()');
    expect(sql).toContain('DROP TRIGGER IF EXISTS on_organization_created ON public.organizations;');
    expect(sql).toContain('CREATE TRIGGER sync_org_owner_membership_after_organization_write');
    expect(sql).toMatch(
      /CREATE POLICY "members_insert" ON public\.org_members\s+FOR INSERT WITH CHECK\s+\(\s*public\.auth_is_org_admin\(org_id\)\s*\);/m
    );
    expect(sql).not.toContain('user_id = auth.uid()');
    expect(sql).not.toContain('org_invitations');
  });
});
