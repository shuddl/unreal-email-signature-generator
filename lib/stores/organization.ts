import { create } from 'zustand';
import { supabase } from '../supabase';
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

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  brand_kit: Record<string, unknown> | null;
  plan: string | null;
  created_at: string;
}

interface DeptRow {
  id: string;
  org_id: string;
  name: string;
  created_at: string;
}

interface MemberRow {
  id: string;
  org_id: string;
  user_id: string;
  department_id: string | null;
  role: string;
  email: string;
  display_name: string | null;
  signature_id: string | null;
  is_active: boolean;
  joined_at: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toOrg(row: OrgRow): OrganizationRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    logoUrl: row.logo_url,
    brandKit: row.brand_kit as BrandKit | null,
    plan: row.plan as OrganizationRecord['plan'],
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
    userId: row.user_id,
    departmentId: row.department_id,
    role: row.role as OrgRole,
    email: row.email,
    displayName: row.display_name,
    signatureId: row.signature_id,
    isActive: row.is_active,
    joinedAt: row.joined_at,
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

  loadOrg: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('organizations')
      .select()
      .limit(1)
      .single();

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

    const { data, error } = await (supabase.from as any)('org_members')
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

    const { data, error } = await (supabase.from as any)('departments')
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

    const { data, error } = await (supabase.from as any)('org_members')
      .insert({
        org_id: org.id,
        email: input.email,
        role: input.role,
        department_id: input.departmentId ?? null,
        is_active: true,
      })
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

    const { error } = await (supabase.from as any)('org_members').delete().eq('id', memberId);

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

    const { error } = await (supabase.from as any)('org_members')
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

    const { error } = await (supabase.from as any)('organizations')
      .update({ brand_kit: brandKit })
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

    const { data, error } = await (supabase.from as any)('departments')
      .insert({ org_id: org.id, name })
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

    const { error } = await (supabase.from as any)('departments').delete().eq('id', id);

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
    const activeWithSignature = activeMembers.filter((m) => m.signatureId !== null).length;
    const missing = activeMembers.length - activeWithSignature;

    set({
      compliance: {
        totalMembers: total,
        activeMembers: activeMembers.length,
        adoptionRate:
          activeMembers.length > 0
            ? Math.round((activeWithSignature / activeMembers.length) * 100)
            : 0,
        staleSignatures: 0, // Would need updated_at comparison — computed server-side
        missingSignatures: missing,
      },
    });
  },
}));
