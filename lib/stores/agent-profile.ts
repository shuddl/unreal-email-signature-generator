import { create } from 'zustand';
import { supabase } from '../supabase';
import { AgentProfile } from '../types/agent';
import type { Database, Json } from '../types/database';
export type { AgentProfile };

// ─── Types ───────────────────────────────────────────────────────────────────

type AgentProfileRow = Database['public']['Tables']['agent_profiles']['Row'];
type AgentProfileInsert = Database['public']['Tables']['agent_profiles']['Insert'];
type AgentProfileUpdate = Database['public']['Tables']['agent_profiles']['Update'];

interface GuardrailsJson {
  max_sends_per_day?: number;
  require_approval_for_signature?: boolean;
  require_approval_for_campaign?: boolean;
}

interface WorkHoursJson {
  frequency?: string;
  timezone?: string;
}

interface AgentProfileStore {
  profile: AgentProfile | null;
  isLoading: boolean;
  error: string | null;
  loadProfile: () => Promise<void>;
  saveProfile: (updates: Partial<AgentProfile>) => Promise<void>;
  createDefaultProfile: (roleTemplate: AgentProfile['roleTemplate']) => Promise<void>;
}

// ─── Role defaults ────────────────────────────────────────────────────────────

const ROLE_DEFAULTS: Record<AgentProfile['roleTemplate'], Partial<AgentProfile>> = {
  founder: { roleTitle: 'Founder GTM Ops', tone: 'direct', primaryOffer: null },
  coach: { roleTitle: 'Coaching Business Ops', tone: 'warm', primaryOffer: null },
  agency: { roleTitle: 'Agency SDR Ops', tone: 'premium', primaryOffer: null },
  recruiter: { roleTitle: 'Talent Acquisition Ops', tone: 'minimal', primaryOffer: null },
};

function asObject(value: Json | null | undefined): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asGuardrails(value: Json | null | undefined): AgentProfile['guardrails'] {
  const obj = asObject(value) as GuardrailsJson;
  return {
    maxSendsPerDay: obj.max_sends_per_day ?? 50,
    requireApprovalForSignature: obj.require_approval_for_signature ?? true,
    requireApprovalForCampaign: obj.require_approval_for_campaign ?? true,
  };
}

function asWorkHours(value: Json | null | undefined): AgentProfile['workHours'] {
  const obj = asObject(value) as WorkHoursJson;
  return {
    frequency: obj.frequency ?? 'daily',
    timezone: obj.timezone ?? 'UTC',
  };
}

function asIcpDefinitions(value: Json | null | undefined): AgentProfile['icpDefinitions'] {
  if (Array.isArray(value)) {
    return value.filter((item): item is { name: string; description: string } => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return false;
      }
      const maybeItem = item as Record<string, unknown>;
      return typeof maybeItem.name === 'string' && typeof maybeItem.description === 'string';
    });
  }
  return [];
}

function toProfile(row: AgentProfileRow): AgentProfile {
  return {
    id: row.id,
    userId: row.user_id,
    roleTitle: row.role_title,
    roleTemplate: row.role_template as AgentProfile['roleTemplate'],
    tone: row.tone as AgentProfile['tone'],
    authorityLevel: row.authority_level as AgentProfile['authorityLevel'],
    workHours: asWorkHours(row.work_hours),
    brandVoice: row.brand_voice,
    bannedPhrases: row.banned_phrases ?? [],
    icpDefinitions: asIcpDefinitions(row.icp_definitions),
    primaryOffer: row.primary_offer,
    guardrails: asGuardrails(row.guardrails),
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAgentProfileStore = create<AgentProfileStore>((set, get) => ({
  profile: null,
  isLoading: false,
  error: null,

  loadProfile: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('agent_profiles')
      .select()
      .maybeSingle();

    if (error) {
      set({ error: error.message, isLoading: false });
      return;
    }

    if (!data) {
      set({ profile: null, isLoading: false });
      return;
    }

    set({
      profile: toProfile(data),
      isLoading: false,
    });
  },

  saveProfile: async (updates) => {
    set({ isLoading: true, error: null });
    const profile = get().profile;

    const payload: Omit<AgentProfileUpdate, 'updated_at'> = {
      role_title: updates.roleTitle ?? profile?.roleTitle,
      role_template: updates.roleTemplate ?? profile?.roleTemplate,
      tone: updates.tone ?? profile?.tone,
      authority_level: updates.authorityLevel ?? profile?.authorityLevel,
      work_hours: (updates.workHours ?? profile?.workHours) as unknown as Json,
      brand_voice: updates.brandVoice ?? profile?.brandVoice,
      banned_phrases: updates.bannedPhrases ?? profile?.bannedPhrases,
      icp_definitions: (updates.icpDefinitions ?? profile?.icpDefinitions) as unknown as Json,
      primary_offer: updates.primaryOffer ?? profile?.primaryOffer,
      guardrails: updates.guardrails
        ? {
            max_sends_per_day: updates.guardrails.maxSendsPerDay,
            require_approval_for_signature: updates.guardrails.requireApprovalForSignature,
            require_approval_for_campaign: updates.guardrails.requireApprovalForCampaign,
          } as unknown as Json
        : undefined,
    };
    const updateRow: AgentProfileUpdate = {
      ...payload,
      updated_at: new Date().toISOString(),
    };

    let error: { message: string } | null = null;
    if (profile) {
      ({ error } = await supabase
        .from('agent_profiles')
        .update(updateRow)
        .eq('id', profile.id));
    } else {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        set({ error: 'Not authenticated', isLoading: false });
        return;
      }
      const insertRow: AgentProfileInsert = {
        ...payload,
        user_id: userData.user.id,
      };
      ({ error } = await supabase.from('agent_profiles').insert(insertRow));
    }

    if (error) {
      set({ error: error.message, isLoading: false });
      return;
    }

    await get().loadProfile();
  },

  createDefaultProfile: async (roleTemplate) => {
    const defaults = ROLE_DEFAULTS[roleTemplate];
    await get().saveProfile({ roleTemplate, ...defaults });
  },
}));
