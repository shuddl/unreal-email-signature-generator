import { create } from 'zustand';
import { supabase } from '../supabase';
import { CampaignVariant } from '../types/agent';
import type { Database } from '../types/database';

// ─── Row Type ────────────────────────────────────────────────────────────────

type CampaignVariantRow = Database['public']['Tables']['campaign_variants']['Row'];
type CampaignVariantInsert = Database['public']['Tables']['campaign_variants']['Insert'];
type CampaignVariantUpdate = Database['public']['Tables']['campaign_variants']['Update'];

// ─── Mapper ──────────────────────────────────────────────────────────────────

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

// ─── Store Interface ──────────────────────────────────────────────────────────

interface CampaignVariantsStore {
  variants: CampaignVariant[];
  isLoading: boolean;
  error: string | null;

  loadVariants: (campaignId: string) => Promise<void>;
  createVariant: (input: {
    campaignId: string;
    name: string;
    subjectLine?: string;
    bodyCopy: string;
    hook?: string;
    ctaSignatureVariantId?: string;
    isControl?: boolean;
    weight?: number;
  }) => Promise<string>;
  updateVariant: (id: string, updates: Partial<CampaignVariant>) => Promise<void>;
  deleteVariant: (id: string) => Promise<void>;
  declareWinner: (variantId: string) => Promise<void>;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useCampaignVariantsStore = create<CampaignVariantsStore>((set, get) => ({
  variants: [],
  isLoading: false,
  error: null,

  loadVariants: async (campaignId: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('campaign_variants')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ variants: (data ?? []).map(toVariant), isLoading: false });
  },

  createVariant: async (input) => {
    set({ error: null });

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      set({ error: 'Not authenticated' });
      throw new Error('Not authenticated');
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
      const msg = error?.message ?? 'Failed to create variant';
      set({ error: msg });
      throw new Error(msg);
    }

    const variant = toVariant(data);
    set((state) => ({ variants: [...state.variants, variant] }));
    return variant.id;
  },

  updateVariant: async (id: string, updates: Partial<CampaignVariant>) => {
    set({ error: null });

    const row: CampaignVariantUpdate = {};
    if (updates.name !== undefined) row.name = updates.name;
    if (updates.subjectLine !== undefined) row.subject_line = updates.subjectLine;
    if (updates.bodyCopy !== undefined) row.body_copy = updates.bodyCopy;
    if (updates.hook !== undefined) row.hook = updates.hook;
    if (updates.weight !== undefined) row.weight = updates.weight;
    if (updates.isControl !== undefined) row.is_control = updates.isControl;

    const { error } = await supabase
      .from('campaign_variants')
      .update(row)
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      variants: state.variants.map((v) => (v.id === id ? { ...v, ...updates } : v)),
    }));
  },

  deleteVariant: async (id: string) => {
    set({ error: null });

    const { error } = await supabase
      .from('campaign_variants')
      .delete()
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      variants: state.variants.filter((v) => v.id !== id),
    }));
  },

  declareWinner: async (variantId: string) => {
    set({ error: null });

    const winner = get().variants.find((v) => v.id === variantId);
    if (!winner) {
      set({ error: 'Variant not found' });
      return;
    }

    // Set winner to weight=100
    const { error: winErr } = await supabase
      .from('campaign_variants')
      .update({ weight: 100, is_control: true })
      .eq('id', variantId);

    if (winErr) {
      set({ error: winErr.message });
      return;
    }

    // Set siblings to weight=0
    const siblingIds = get()
      .variants.filter((v) => v.campaignId === winner.campaignId && v.id !== variantId)
      .map((v) => v.id);

    if (siblingIds.length > 0) {
      await supabase
        .from('campaign_variants')
        .update({ weight: 0 })
        .in('id', siblingIds);
    }

    // Optimistic update
    set((state) => ({
      variants: state.variants.map((v) => {
        if (v.id === variantId) return { ...v, weight: 100, isControl: true };
        if (v.campaignId === winner.campaignId) return { ...v, weight: 0 };
        return v;
      }),
    }));
  },
}));
