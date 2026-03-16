import { create } from 'zustand';
import { supabase } from '../supabase';
import { usePlanStore } from './plan';
import type { Database, Json } from '../types/database';
import {
  AgentCampaign,
  AgentCampaignChannel,
  AgentCampaignGoals,
  AgentCampaignStatus,
  CampaignVariant,
  CreateAgentCampaignInput,
  CreateCampaignVariantInput,
} from '../types/agent';

// ─── Types ────────────────────────────────────────────────────────────────────

type AgentCampaignRow = Database['public']['Tables']['agent_campaigns']['Row'];
type AgentCampaignInsert = Database['public']['Tables']['agent_campaigns']['Insert'];
type AgentCampaignUpdate = Database['public']['Tables']['agent_campaigns']['Update'];
type CampaignVariantRow = Database['public']['Tables']['campaign_variants']['Row'];
type CampaignVariantInsert = Database['public']['Tables']['campaign_variants']['Insert'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function asObject(value: Json): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as unknown as Record<string, unknown>;
  }
  return {};
}

function toCampaign(row: AgentCampaignRow): AgentCampaign {
  return {
    id: row.id,
    userId: row.user_id,
    agentTaskId: row.agent_task_id,
    name: row.name,
    channel: row.channel as AgentCampaignChannel,
    status: row.status as AgentCampaignStatus,
    goals: asObject(row.goals) as unknown as AgentCampaignGoals,
    audience: asObject(row.audience),
    schedule: asObject(row.schedule),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toVariant(row: CampaignVariantRow): CampaignVariant {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    userId: row.user_id,
    name: row.name,
    subjectLine: row.subject_line,
    bodyCopy: row.body_copy,
    hook: row.hook,
    ctaSignatureVariantId: row.cta_signature_variant_id,
    isControl: row.is_control,
    weight: row.weight,
    createdAt: row.created_at,
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface AgentCampaignsStore {
  campaigns: AgentCampaign[];
  variantsByCampaign: Record<string, CampaignVariant[]>;
  isLoading: boolean;
  error: string | null;

  loadCampaigns: () => Promise<void>;
  loadVariants: (campaignId: string) => Promise<void>;

  createCampaign: (input: CreateAgentCampaignInput) => Promise<string>;
  createFromAgent: (taskId: string, payload: CreateAgentCampaignInput) => Promise<string>;
  updateStatus: (id: string, status: AgentCampaignStatus) => Promise<void>;
  deleteCampaign: (id: string) => Promise<void>;

  addVariant: (input: CreateCampaignVariantInput) => Promise<string>;
  removeVariant: (variantId: string, campaignId: string) => Promise<void>;
}

export const useAgentCampaignsStore = create<AgentCampaignsStore>((set, get) => ({
  campaigns: [],
  variantsByCampaign: {},
  isLoading: false,
  error: null,

  // ─── Campaign Actions ──────────────────────────────────────────────────────

  loadCampaigns: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('agent_campaigns')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      campaigns: (data ?? []).map(toCampaign),
      isLoading: false,
    });
  },

  loadVariants: async (campaignId: string) => {
    const { data, error } = await supabase
      .from('campaign_variants')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      variantsByCampaign: {
        ...state.variantsByCampaign,
        [campaignId]: (data ?? []).map(toVariant),
      },
    }));
  },

  createCampaign: async (input: CreateAgentCampaignInput) => {
    set({ error: null });

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      set({ error: 'Not authenticated' });
      throw new Error('Not authenticated');
    }

    const row: AgentCampaignInsert = {
      user_id: userData.user.id,
      agent_task_id: input.agentTaskId ?? null,
      name: input.name,
      channel: input.channel,
      status: 'draft',
      goals: {
        target_ctr: input.goals?.target_ctr ?? 0.05,
        target_replies: input.goals?.target_replies ?? 10,
      },
      audience: (input.audience ?? {}) as unknown as Json,
      schedule: (input.schedule ?? {}) as unknown as Json,
    };

    const { data, error } = await supabase
      .from('agent_campaigns')
      .insert(row)
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to create campaign';
      set({ error: msg });
      throw new Error(msg);
    }

    const campaign = toCampaign(data);
    set((state) => ({
      campaigns: [campaign, ...state.campaigns],
    }));

    return campaign.id;
  },

  /**
   * Create a campaign from an approved agent task.
   * Links the campaign to the source task via agentTaskId.
   */
  createFromAgent: async (taskId: string, payload: CreateAgentCampaignInput) => {
    return get().createCampaign({ ...payload, agentTaskId: taskId });
  },

  updateStatus: async (id: string, status: AgentCampaignStatus) => {
    set({ error: null });

    const updates: AgentCampaignUpdate = { status, updated_at: new Date().toISOString() };
    const { error } = await supabase
      .from('agent_campaigns')
      .update(updates)
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      campaigns: state.campaigns.map((c) => (c.id === id ? { ...c, status } : c)),
    }));
  },

  deleteCampaign: async (id: string) => {
    set({ error: null });

    const { error } = await supabase.from('agent_campaigns').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => {
      const remainingVariants = { ...state.variantsByCampaign };
      delete remainingVariants[id];
      return {
        campaigns: state.campaigns.filter((c) => c.id !== id),
        variantsByCampaign: remainingVariants,
      };
    });
  },

  // ─── Variant Actions ───────────────────────────────────────────────────────

  addVariant: async (input: CreateCampaignVariantInput) => {
    set({ error: null });

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      set({ error: 'Not authenticated' });
      throw new Error('Not authenticated');
    }

    // Plan gating for max variants
    const { getLimits } = usePlanStore.getState();
    const limits = getLimits();
    const currentVariants = get().variantsByCampaign[input.campaignId] ?? [];
    if (currentVariants.length >= limits.maxVariants) {
      const msg = `You have reached the maximum of ${limits.maxVariants} variants for your plan.`;
      set({ error: msg });
      throw new Error(msg);
    }

    const row: CampaignVariantInsert = {
      campaign_id: input.campaignId,
      user_id: userData.user.id,
      name: input.name,
      subject_line: input.subjectLine ?? null,
      body_copy: input.bodyCopy,
      hook: input.hook ?? null,
      cta_signature_variant_id: input.ctaSignatureVariantId ?? null,
      is_control: input.isControl ?? false,
      weight: input.weight ?? 50,
    };

    const { data, error } = await supabase
      .from('campaign_variants')
      .insert(row)
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to add variant';
      set({ error: msg });
      throw new Error(msg);
    }

    const variant = toVariant(data);
    set((state) => ({
      variantsByCampaign: {
        ...state.variantsByCampaign,
        [input.campaignId]: [
          ...(state.variantsByCampaign[input.campaignId] ?? []),
          variant,
        ],
      },
    }));

    return variant.id;
  },

  removeVariant: async (variantId: string, campaignId: string) => {
    set({ error: null });

    const { error } = await supabase
      .from('campaign_variants')
      .delete()
      .eq('id', variantId);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      variantsByCampaign: {
        ...state.variantsByCampaign,
        [campaignId]: (state.variantsByCampaign[campaignId] ?? []).filter(
          (v) => v.id !== variantId,
        ),
      },
    }));
  },
}));
