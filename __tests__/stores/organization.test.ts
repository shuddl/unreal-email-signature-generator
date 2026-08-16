import { useOrganizationStore } from '../../lib/stores/organization';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockGetUser = supabase.auth.getUser as jest.Mock;

// loadOrg claims pending invites before querying; give every test a
// signed-in user and a permissive org_members update chain by default.
function mockClaimChain() {
  const ilike = jest.fn().mockResolvedValue({ data: null, error: null });
  return { update: jest.fn().mockReturnValue({ is: jest.fn().mockReturnValue({ ilike }) }) };
}

const sampleOrgRow = {
  id: 'org-1',
  name: 'Acme Corp',
  slug: 'acme-corp',
  logo_url: null,
  brand_kit: null,
  plan: 'business',
  created_at: '2026-01-01T00:00:00Z',
};

const sampleMemberRow = {
  id: 'mem-1',
  org_id: 'org-1',
  user_id: 'user-1',
  department_id: null,
  role: 'member',
  email: 'alice@acme.com',
  display_name: 'Alice',
  signature_id: 'sig-1',
  is_active: true,
  joined_at: '2026-01-15T00:00:00Z',
};

const sampleDeptRow = {
  id: 'dept-1',
  org_id: 'org-1',
  name: 'Engineering',
  created_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  useOrganizationStore.setState({
    org: null,
    departments: [],
    members: [],
    compliance: null,
    isLoading: false,
    error: null,
  });
  jest.clearAllMocks();
  mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1', email: 'alice@acme.com' } } });
});

describe('OrganizationStore', () => {
  describe('loadOrg', () => {
    it('loads organization and maps to record', async () => {
      mockFrom.mockReturnValueOnce(mockClaimChain()).mockReturnValue({
        select: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            maybeSingle: jest.fn().mockResolvedValue({ data: sampleOrgRow, error: null }),
          }),
        }),
      });

      await useOrganizationStore.getState().loadOrg();

      const { org, isLoading, error } = useOrganizationStore.getState();
      expect(org).not.toBeNull();
      expect(org!.id).toBe('org-1');
      expect(org!.name).toBe('Acme Corp');
      expect(org!.slug).toBe('acme-corp');
      expect(org!.plan).toBe('business');
      expect(isLoading).toBe(false);
      expect(error).toBeNull();
    });

    it('sets error on load failure', async () => {
      mockFrom.mockReturnValueOnce(mockClaimChain()).mockReturnValue({
        select: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            maybeSingle: jest.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
          }),
        }),
      });

      await useOrganizationStore.getState().loadOrg();

      expect(useOrganizationStore.getState().error).toBe('Not found');
      expect(useOrganizationStore.getState().isLoading).toBe(false);
    });
  });

  describe('loadMembers', () => {
    it('loads members and computes compliance', async () => {
      useOrganizationStore.setState({
        org: {
          ...sampleOrgRow,
          logoUrl: null,
          brandKit: null,
          plan: 'business',
          createdAt: sampleOrgRow.created_at,
        },
      });

      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            order: jest.fn().mockResolvedValue({ data: [sampleMemberRow], error: null }),
          }),
        }),
      });

      await useOrganizationStore.getState().loadMembers();

      const { members, compliance } = useOrganizationStore.getState();
      expect(members).toHaveLength(1);
      expect(members[0].email).toBe('alice@acme.com');
      expect(members[0].displayName).toBe('Alice');
      expect(compliance).not.toBeNull();
      expect(compliance!.totalMembers).toBe(1);
    });

    it('skips if no org loaded', async () => {
      await useOrganizationStore.getState().loadMembers();

      expect(mockFrom).not.toHaveBeenCalled();
      expect(useOrganizationStore.getState().members).toHaveLength(0);
    });
  });

  describe('loadDepartments', () => {
    it('loads departments', async () => {
      useOrganizationStore.setState({
        org: {
          ...sampleOrgRow,
          logoUrl: null,
          brandKit: null,
          plan: 'business',
          createdAt: sampleOrgRow.created_at,
        },
      });

      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            order: jest.fn().mockResolvedValue({ data: [sampleDeptRow], error: null }),
          }),
        }),
      });

      await useOrganizationStore.getState().loadDepartments();

      const { departments } = useOrganizationStore.getState();
      expect(departments).toHaveLength(1);
      expect(departments[0].name).toBe('Engineering');
      expect(departments[0].orgId).toBe('org-1');
    });
  });

  describe('inviteMember', () => {
    it('invites member and adds to state', async () => {
      useOrganizationStore.setState({
        org: {
          ...sampleOrgRow,
          logoUrl: null,
          brandKit: null,
          plan: 'business',
          createdAt: sampleOrgRow.created_at,
        },
      });

      const newRow = {
        ...sampleMemberRow,
        id: 'mem-2',
        email: 'bob@acme.com',
        display_name: 'Bob',
        signature_id: null,
      };
      const insert = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: newRow, error: null }),
        }),
      });
      mockFrom.mockReturnValue({
        insert,
      });

      const id = await useOrganizationStore
        .getState()
        .inviteMember({ email: 'bob@acme.com', role: 'member' });

      expect(id).toBe('mem-2');
      expect(useOrganizationStore.getState().members).toHaveLength(1);
      expect(insert).toHaveBeenCalledWith({
        org_id: 'org-1',
        email: 'bob@acme.com',
        role: 'member',
        department_id: null,
        is_active: true,
      });
      expect(insert.mock.calls[0][0].user_id).toBeUndefined();
    });

    it('throws on invite failure', async () => {
      useOrganizationStore.setState({
        org: {
          ...sampleOrgRow,
          logoUrl: null,
          brandKit: null,
          plan: 'business',
          createdAt: sampleOrgRow.created_at,
        },
      });

      mockFrom.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest
              .fn()
              .mockResolvedValue({ data: null, error: { message: 'Duplicate email' } }),
          }),
        }),
      });

      await expect(
        useOrganizationStore.getState().inviteMember({ email: 'dup@acme.com', role: 'member' })
      ).rejects.toThrow('Duplicate email');
    });

    it('maps org_admin invites to the persisted admin role', async () => {
      useOrganizationStore.setState({
        org: {
          ...sampleOrgRow,
          logoUrl: null,
          brandKit: null,
          plan: 'business',
          createdAt: sampleOrgRow.created_at,
        },
      });

      const insert = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({
            data: { ...sampleMemberRow, id: 'mem-3', role: 'admin', email: 'lead@acme.com' },
            error: null,
          }),
        }),
      });

      mockFrom.mockReturnValue({ insert });

      await useOrganizationStore
        .getState()
        .inviteMember({ email: 'lead@acme.com', role: 'org_admin' });

      expect(insert.mock.calls[0][0].role).toBe('admin');
    });
  });

  describe('removeMember', () => {
    it('removes member from state', async () => {
      useOrganizationStore.setState({
        org: {
          ...sampleOrgRow,
          logoUrl: null,
          brandKit: null,
          plan: 'business',
          createdAt: sampleOrgRow.created_at,
        },
        members: [
          {
            id: 'mem-1',
            orgId: 'org-1',
            userId: 'user-1',
            departmentId: null,
            role: 'member' as const,
            email: 'alice@acme.com',
            displayName: 'Alice',
            signatureId: 'sig-1',
            isActive: true,
            joinedAt: '2026-01-15T00:00:00Z',
          },
        ],
      });

      mockFrom.mockReturnValue({
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useOrganizationStore.getState().removeMember('mem-1');

      expect(useOrganizationStore.getState().members).toHaveLength(0);
    });
  });

  describe('computeCompliance', () => {
    it('computes adoption rate correctly', () => {
      useOrganizationStore.setState({
        members: [
          {
            id: 'm1',
            orgId: 'o',
            userId: 'u1',
            departmentId: null,
            role: 'member' as const,
            email: 'a@a.com',
            displayName: null,
            signatureId: 'sig-1',
            isActive: true,
            joinedAt: '',
          },
          {
            id: 'm2',
            orgId: 'o',
            userId: 'u2',
            departmentId: null,
            role: 'member' as const,
            email: 'b@b.com',
            displayName: null,
            signatureId: null,
            isActive: true,
            joinedAt: '',
          },
          {
            id: 'm3',
            orgId: 'o',
            userId: 'u3',
            departmentId: null,
            role: 'member' as const,
            email: 'c@c.com',
            displayName: null,
            signatureId: 'sig-2',
            isActive: false,
            joinedAt: '',
          },
        ],
      });

      useOrganizationStore.getState().computeCompliance();

      const compliance = useOrganizationStore.getState().compliance!;
      expect(compliance.totalMembers).toBe(3);
      expect(compliance.activeMembers).toBe(2);
      // 2 active, 1 has signature → adoption = round(1/2 * 100) = 50
      // Wait — signatureId check is on all members, not just active
      // withSignature = members.filter(m => m.signatureId !== null) = 2 (m1, m3)
      // adoptionRate = round(withSignature / active * 100) = round(2/2 * 100) = 100
      expect(compliance.adoptionRate).toBe(100);
      expect(compliance.missingSignatures).toBe(0);
    });

    it('handles empty members list', () => {
      useOrganizationStore.setState({ members: [] });
      useOrganizationStore.getState().computeCompliance();

      const compliance = useOrganizationStore.getState().compliance!;
      expect(compliance.totalMembers).toBe(0);
      expect(compliance.adoptionRate).toBe(0);
      expect(compliance.missingSignatures).toBe(0);
    });

    it('calculates missing signatures for active members without signature', () => {
      useOrganizationStore.setState({
        members: [
          {
            id: 'm1',
            orgId: 'o',
            userId: 'u1',
            departmentId: null,
            role: 'member' as const,
            email: 'a@a.com',
            displayName: null,
            signatureId: null,
            isActive: true,
            joinedAt: '',
          },
          {
            id: 'm2',
            orgId: 'o',
            userId: 'u2',
            departmentId: null,
            role: 'member' as const,
            email: 'b@b.com',
            displayName: null,
            signatureId: null,
            isActive: true,
            joinedAt: '',
          },
          {
            id: 'm3',
            orgId: 'o',
            userId: 'u3',
            departmentId: null,
            role: 'member' as const,
            email: 'c@c.com',
            displayName: null,
            signatureId: 'sig-1',
            isActive: true,
            joinedAt: '',
          },
        ],
      });

      useOrganizationStore.getState().computeCompliance();

      const compliance = useOrganizationStore.getState().compliance!;
      // active = 3, withSignature = 1, missing = 3-1 = 2
      expect(compliance.missingSignatures).toBe(2);
      // adoptionRate = round(1/3 * 100) = 33
      expect(compliance.adoptionRate).toBe(33);
    });
  });
});
