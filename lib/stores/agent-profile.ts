import { create } from 'zustand';
import { supabase } from '../supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface AgentProfile {
  id: string;
  userId: string;
  roleTitle: string;
  roleTemplate: 'founder' | 'coach' | 'agency' | 'recruiter';
  tone: 'direct' | 'warm' | 'minimal' | 'playful' | 'premium';
  authorityLevel: 'suggest' | 'semi-auto' | 'auto';
  workHours: { frequency: string; timezone: string };
  brandVoice: string | null;
  bannedPhrases: string[];
  icpDefinitions: Array<{ name: string; description: string }>;
  primaryOffer: string | null;
  guardrails: {
    maxSendsPerDay: number;
    requireApprovalForSignature: boolean;
    requireApprovalForCampaign: boolean;
  };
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

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAgentProfileStore = create<AgentProfileStore>((set, get) => ({
  profile: null,
  isLoading: false,
  error: null,

  loadProfile: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('agent_profiles')
      .select('*')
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
      profile: {
        id: data.id,
        userId: data.user_id,
        roleTitle: data.role_title,
        roleTemplate: data.role_template,
        tone: data.tone,
        authorityLevel: data.authority_level,
        workHours: data.work_hours,
        brandVoice: data.brand_voice,
        bannedPhrases: data.banned_phrases ?? [],
        icpDefinitions: data.icp_definitions ?? [],
        primaryOffer: data.primary_offer,
        guardrails: {
          maxSendsPerDay: data.guardrails?.max_sends_per_day ?? 50,
          requireApprovalForSignature: data.guardrails?.require_approval_for_signature ?? true,
          requireApprovalForCampaign: data.guardrails?.require_approval_for_campaign ?? true,
        },
      },
      isLoading: false,
    });
  },

  saveProfile: async (updates) => {
    set({ isLoading: true, error: null });
    const profile = get().profile;

    const row = {
      role_title: updates.roleTitle ?? profile?.roleTitle,
      role_template: updates.roleTemplate ?? profile?.roleTemplate,
      tone: updates.tone ?? profile?.tone,
      authority_level: updates.authorityLevel ?? profile?.authorityLevel,
      work_hours: updates.workHours ?? profile?.workHours,
      brand_voice: updates.brandVoice ?? profile?.brandVoice,
      banned_phrases: updates.bannedPhrases ?? profile?.bannedPhrases,
      icp_definitions: updates.icpDefinitions ?? profile?.icpDefinitions,
      primary_offer: updates.primaryOffer ?? profile?.primaryOffer,
      guardrails: updates.guardrails
        ? {
            max_sends_per_day: updates.guardrails.maxSendsPerDay,
            require_approval_for_signature: updates.guardrails.requireApprovalForSignature,
            require_approval_for_campaign: updates.guardrails.requireApprovalForCampaign,
          }
        : undefined,
      updated_at: new Date().toISOString(),
    };

    const { error } = profile
      ? await (supabase.from as any)('agent_profiles').update(row).eq('id', profile.id)
      : await (supabase.from as any)('agent_profiles').insert(row);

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
