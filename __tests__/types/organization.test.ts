import type {
  OrgRole,
  OrganizationRecord,
  DepartmentRecord,
  OrgMemberRecord,
  BrandKit,
  ComplianceStats,
  CreateInviteInput,
} from '../../lib/types/organization';
import { ORG_ROLE_LABELS } from '../../lib/types/organization';

describe('Organization types', () => {
  it('defines labels for all OrgRole values', () => {
    const roles: OrgRole[] = ['owner', 'org_admin', 'dept_admin', 'member'];
    for (const role of roles) {
      expect(ORG_ROLE_LABELS[role]).toBeDefined();
      expect(typeof ORG_ROLE_LABELS[role]).toBe('string');
    }
  });

  it('ORG_ROLE_LABELS has exactly 4 entries', () => {
    expect(Object.keys(ORG_ROLE_LABELS)).toHaveLength(4);
  });

  it('OrganizationRecord shape is valid', () => {
    const org: OrganizationRecord = {
      id: 'org-1',
      name: 'Acme Corp',
      slug: 'acme-corp',
      logoUrl: null,
      brandKit: null,
      plan: 'business',
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(org.id).toBe('org-1');
    expect(org.plan).toBe('business');
  });

  it('DepartmentRecord shape is valid', () => {
    const dept: DepartmentRecord = {
      id: 'dept-1',
      orgId: 'org-1',
      name: 'Engineering',
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(dept.orgId).toBe('org-1');
    expect(dept.name).toBe('Engineering');
  });

  it('OrgMemberRecord shape is valid', () => {
    const member: OrgMemberRecord = {
      id: 'mem-1',
      orgId: 'org-1',
      userId: 'user-1',
      departmentId: 'dept-1',
      role: 'member',
      email: 'alice@acme.com',
      displayName: 'Alice',
      signatureId: null,
      isActive: true,
      joinedAt: '2026-01-15T00:00:00Z',
    };
    expect(member.role).toBe('member');
    expect(member.isActive).toBe(true);
  });

  it('BrandKit accepts partial configuration', () => {
    const kit: BrandKit = {
      requiredBlocks: ['logo', 'disclaimer'],
      allowedColors: { primary: ['#6C63FF'] },
    };
    expect(kit.requiredBlocks).toHaveLength(2);
    expect(kit.allowedColors?.primary).toHaveLength(1);
  });

  it('ComplianceStats shape is valid', () => {
    const stats: ComplianceStats = {
      totalMembers: 10,
      activeMembers: 8,
      adoptionRate: 75,
      staleSignatures: 1,
      missingSignatures: 2,
    };
    expect(stats.adoptionRate).toBe(75);
    expect(stats.missingSignatures).toBe(2);
  });

  it('CreateInviteInput allows optional departmentId', () => {
    const invite: CreateInviteInput = {
      email: 'bob@acme.com',
      role: 'member',
    };
    expect(invite.email).toBe('bob@acme.com');
    expect(invite.departmentId).toBeUndefined();

    const inviteWithDept: CreateInviteInput = {
      email: 'carol@acme.com',
      role: 'dept_admin',
      departmentId: 'dept-1',
    };
    expect(inviteWithDept.departmentId).toBe('dept-1');
  });
});
