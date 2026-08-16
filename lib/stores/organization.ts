import { create } from 'zustand';
import { supabase } from '../supabase';
import type { Database, Json } from '../types/database';
import type {
  OrganizationRecord,
  DepartmentRecord,
  OrgMemberRecord,
  OrgRole,
  BrandKit,
  ComplianceStats,
  CreateInviteInput,
} from '../types/organization';

// ─── Row Types ──────────────────────────────────────────────────────────────

type OrgRow = Database['public']['Tables']['organizations']['Row'];
type OrgUpdate = Database['public']['Tables']['organizations']['Update'];
type DeptRow = Database['public']['Tables']['departments']['Row'];
type DeptInsert = Database['public']['Tables']['departments']['Insert'];
type MemberRow = Database['public']['Tables']['org_members']['Row'];
type MemberInsert = Database['public']['Tables']['org_members']['Insert'];

// ─── Helpers ────────────────────────────────────────────────────────────────

function asBrandKit(value: Json | null): BrandKit | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as unknown as BrandKit;
  }
  return null;
}

function asOrgPlan(value: string | null): OrganizationRecord['plan'] {
  if (value === 'business' || value === 'enterprise') return value;
  return null;
}

function asOrgRole(value: string): OrgRole {
  if (value === 'owner' || value === 'dept_admin' || value === 'member') return value;
  if (value === 'admin' || value === 'org_admin') return 'org_admin';
  return 'member';
}

function toPersistedOrgRole(value: OrgRole): MemberInsert['role'] {
  if (value === 'org_admin') return 'admin';
  return value;
}

function toOrg(row: OrgRow): OrganizationRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug ?? row.name.toLowerCase().replace(/\s+/g, '-'),
    logoUrl: row.logo_url,
    brandKit: asBrandKit(row.brand_kit),
    plan: asOrgPlan(row.plan),
    createdAt: row.created_at,
  };
}

function toDept(row: DeptRow): DepartmentRecord {
  return {
    id: row.id,
    orgId: row.org_id,
    name: row.name,
    createdAt: row.created_at,
  };
}

function toMember(row: MemberRow): OrgMemberRecord {
  return {
    id: row.id,
    orgId: row.org_id,
    userId: row.user_id ?? '',
    departmentId: row.department_id,
    role: asOrgRole(row.role),
    email: row.email ?? '',
    displayName: row.display_name,
    signatureId: row.signature_id,
    isActive: row.is_active ?? true,
    joinedAt: row.joined_at ?? row.invited_at ?? '',
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface OrganizationStore {
  org: OrganizationRecord | null;
  departments: DepartmentRecord[];
  members: OrgMemberRecord[];
  compliance: ComplianceStats | null;
  isLoading: boolean;
  error: string | null;

  loadOrg: () => Promise<void>;
  claimPendingInvites: () => Promise<void>;
  loadMembers: () => Promise<void>;
  loadDepartments: () => Promise<void>;
  inviteMember: (input: CreateInviteInput) => Promise<string>;
  removeMember: (memberId: string) => Promise<void>;
  updateMemberRole: (memberId: string, role: OrgRole) => Promise<void>;
  updateBrandKit: (brandKit: BrandKit) => Promise<void>;
  createDepartment: (name: string) => Promise<string>;
  deleteDepartment: (id: string) => Promise<void>;
  computeCompliance: () => void;
}

export const useOrganizationStore = create<OrganizationStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  org: null,
  departments: [],
  members: [],
  compliance: null,
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  claimPendingInvites: async () => {
    // Claim any pending invites (org_members rows with our email and no
    // user_id). RLS policy members_claim_invite permits exactly this
    // update: the invite email must match the JWT email and the new
    // user_id must be our own uid. No-op when there is nothing to claim.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return;

    await supabase
      .from('org_members')
      .update({ user_id: user.id, joined_at: new Date().toISOString() })
      .is('user_id', null)
      .ilike('email', user.email);
  },

  loadOrg: async () => {
    set({ isLoading: true, error: null });

    // Claim invites first so a freshly invited user becomes a member
    // before we query for their organization.
    await get().claimPendingInvites();

    // maybeSingle: a user with no organization is an empty state, not an
    // error — .single() returns PGRST116 on zero rows and every new user
    // would see an error banner.
    const { data, error } = await supabase
      .from('organizations')
      .select()
      .limit(1)
      .maybeSingle();

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ org: data ? toOrg(data) : null, isLoading: false });
  },

  loadMembers: async () => {
    set({ error: null });
    const org = get().org;
    if (!org) return;

    const { data, error } = await supabase
      .from('org_members')
      .select()
      .eq('org_id', org.id)
      .order('joined_at', { ascending: true });

    if (error) {
      set({ error: error.message });
      return;
    }

    const members = (data ?? []).map(toMember);
    set({ members });
    get().computeCompliance();
  },

  loadDepartments: async () => {
    set({ error: null });
    const org = get().org;
    if (!org) return;

    const { data, error } = await supabase
      .from('departments')
      .select()
      .eq('org_id', org.id)
      .order('name', { ascending: true });

    if (error) {
      set({ error: error.message });
      return;
    }

    set({ departments: (data ?? []).map(toDept) });
  },

  inviteMember: async (input: CreateInviteInput) => {
    set({ error: null });
    const org = get().org;
    if (!org) throw new Error('No organization loaded');

    const row: MemberInsert = {
        org_id: org.id,
        email: input.email,
        role: toPersistedOrgRole(input.role),
        department_id: input.departmentId ?? null,
        is_active: true,
      };

    const { data, error } = await supabase
      .from('org_members')
      .insert(row)
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to invite member';
      set({ error: msg });
      throw new Error(msg);
    }

    const member = toMember(data);
    set((state) => ({ members: [...state.members, member] }));
    get().computeCompliance();
    return member.id;
  },

  removeMember: async (memberId: string) => {
    set({ error: null });

    const { error } = await supabase.from('org_members').delete().eq('id', memberId);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      members: state.members.filter((m) => m.id !== memberId),
    }));
    get().computeCompliance();
  },

  updateMemberRole: async (memberId: string, role: OrgRole) => {
    set({ error: null });

    const { error } = await supabase
      .from('org_members')
      .update({ role })
      .eq('id', memberId);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      members: state.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
    }));
  },

  updateBrandKit: async (brandKit: BrandKit) => {
    set({ error: null });
    const org = get().org;
    if (!org) return;

    const updates: OrgUpdate = { brand_kit: brandKit as unknown as Json };
    const { error } = await supabase
      .from('organizations')
      .update(updates)
      .eq('id', org.id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set({ org: { ...org, brandKit } });
  },

  createDepartment: async (name: string) => {
    set({ error: null });
    const org = get().org;
    if (!org) throw new Error('No organization loaded');

    const row: DeptInsert = { org_id: org.id, name };
    const { data, error } = await supabase
      .from('departments')
      .insert(row)
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to create department';
      set({ error: msg });
      throw new Error(msg);
    }

    const dept = toDept(data);
    set((state) => ({ departments: [...state.departments, dept] }));
    return dept.id;
  },

  deleteDepartment: async (id: string) => {
    set({ error: null });

    const { error } = await supabase.from('departments').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      departments: state.departments.filter((d) => d.id !== id),
    }));
  },

  computeCompliance: () => {
    const members = get().members;
    const total = members.length;
    if (total === 0) {
      set({
        compliance: {
          totalMembers: 0,
          activeMembers: 0,
          adoptionRate: 0,
          staleSignatures: 0,
          missingSignatures: 0,
        },
      });
      return;
    }

    const activeMembers = members.filter((m) => m.isActive);
    const withSignature = members.filter((m) => m.signatureId !== null).length;
    const missing = Math.max(0, activeMembers.length - withSignature);

    set({
      compliance: {
        totalMembers: total,
        activeMembers: activeMembers.length,
        adoptionRate:
          activeMembers.length > 0
            ? Math.round((withSignature / activeMembers.length) * 100)
            : 0,
        staleSignatures: 0, // Would need updated_at comparison — computed server-side
        missingSignatures: missing,
      },
    });
  },
}));
