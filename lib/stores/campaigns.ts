import { create } from 'zustand';
import { supabase } from '../supabase';
import type {
  CampaignRecord,
  CampaignStatus,
  ContentType,
  ScheduleType,
  TargetScope,
  ScheduleRules,
  CreateCampaignInput,
} from '../types/campaign';
import type { Database, Json } from '../types/database';

// ─── Types ──────────────────────────────────────────────────────────────────

type CampaignRow = Database['public']['Tables']['campaigns']['Row'];
type CampaignInsert = Database['public']['Tables']['campaigns']['Insert'];
type CampaignUpdate = Database['public']['Tables']['campaigns']['Update'];

// ─── Helpers ────────────────────────────────────────────────────────────────

function asObject(value: Json | null): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as unknown as Record<string, unknown>;
  }
  return null;
}

function toRecord(row: CampaignRow): CampaignRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    contentType: row.content_type as ContentType,
    contentConfig: asObject(row.content_config) ?? {},
    defaultContentConfig: asObject(row.default_content_config),
    scheduleType: row.schedule_type as ScheduleType,
    scheduleRules: row.schedule_rules as unknown as ScheduleRules,
    targetScope: (row.target_scope as TargetScope) ?? 'self',
    targetIds: row.target_ids ?? [],
    status: row.status as CampaignStatus,
    timezone: row.timezone,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface CampaignStore {
  campaigns: CampaignRecord[];
  isLoading: boolean;
  error: string | null;

  loadCampaigns: () => Promise<void>;
  createCampaign: (input: CreateCampaignInput) => Promise<string>;
  updateCampaign: (id: string, updates: Partial<CreateCampaignInput>) => Promise<void>;
  updateStatus: (id: string, status: CampaignStatus) => Promise<void>;
  deleteCampaign: (id: string) => Promise<void>;
}

export const useCampaignStore = create<CampaignStore>((set) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  campaigns: [],
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadCampaigns: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('campaigns')
      .select()
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      campaigns: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  createCampaign: async (input: CreateCampaignInput) => {
    set({ error: null });

    // campaigns.user_id has no column default and the RLS policy is
    // `user_id = auth.uid()`, so an insert without it is rejected.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      const msg = 'Not authenticated';
      set({ error: msg });
      throw new Error(msg);
    }

    const row: CampaignInsert = {
      user_id: user.id,
      name: input.name,
      description: input.description ?? null,
      content_type: input.contentType,
      content_config: input.contentConfig as unknown as Json,
      default_content_config: (input.defaultContentConfig ?? null) as Json | null,
      schedule_type: input.scheduleType,
      schedule_rules: input.scheduleRules as unknown as Json,
      target_scope: input.targetScope ?? 'self',
      status: 'scheduled',
      timezone: input.timezone ?? 'America/New_York',
    };

    const { data, error } = await supabase.from('campaigns').insert(row).select().single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to create campaign';
      set({ error: msg });
      throw new Error(msg);
    }

    const record = toRecord(data);
    set((state) => ({
      campaigns: [record, ...state.campaigns],
    }));

    return record.id;
  },

  updateCampaign: async (id: string, updates: Partial<CreateCampaignInput>) => {
    set({ error: null });

    const dbUpdates: CampaignUpdate = {};
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.description !== undefined) dbUpdates.description = updates.description;
    if (updates.contentType !== undefined) dbUpdates.content_type = updates.contentType;
    if (updates.contentConfig !== undefined)
      dbUpdates.content_config = updates.contentConfig as unknown as Json;
    if (updates.defaultContentConfig !== undefined)
      dbUpdates.default_content_config = updates.defaultContentConfig as unknown as Json;
    if (updates.scheduleType !== undefined) dbUpdates.schedule_type = updates.scheduleType;
    if (updates.scheduleRules !== undefined)
      dbUpdates.schedule_rules = updates.scheduleRules as unknown as Json;
    if (updates.targetScope !== undefined) dbUpdates.target_scope = updates.targetScope;
    if (updates.timezone !== undefined) dbUpdates.timezone = updates.timezone;

    const { error } = await supabase.from('campaigns').update(dbUpdates).eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      campaigns: state.campaigns.map((c) => {
        if (c.id !== id) return c;
        return {
          ...c,
          ...updates,
          scheduleRules: updates.scheduleRules ?? c.scheduleRules,
        };
      }),
    }));
  },

  updateStatus: async (id: string, status: CampaignStatus) => {
    set({ error: null });

    const { error } = await supabase.from('campaigns').update({ status }).eq('id', id);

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

    const { error } = await supabase.from('campaigns').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      campaigns: state.campaigns.filter((c) => c.id !== id),
    }));
  },
}));
