// lib/stores/signature-variants.ts
import { create } from 'zustand';
import { supabase } from '../supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

export type VariantType = 'outbound' | 'support' | 'investor' | 'recruiting' | 'custom';
export type CtaType = 'book_call' | 'case_study' | 'download' | 'waitlist' | 'follow' | 'custom';

export interface SignatureVariant {
  id: string;
  userId: string;
  signatureId: string;
  name: string;
  variantType: VariantType;
  html: string;
  ctaType: CtaType | null;
  ctaLabel: string | null;
  ctaDestinationUrl: string | null;
  trackingSlug: string | null;
  isActive: boolean;
  isControl: boolean;
  weight: number;
  createdAt: string;
}

interface SignatureVariantRow {
  id: string;
  user_id: string;
  signature_id: string;
  name: string;
  variant_type: string;
  html: string;
  cta_type: string | null;
  cta_label: string | null;
  cta_destination_url: string | null;
  tracking_slug: string | null;
  is_active: boolean;
  is_control: boolean;
  weight: number;
  created_at: string;
}

export type CreateVariantInput = Omit<SignatureVariant, 'id' | 'createdAt'>;

// ─── Mapper ─────────────────────────────────────────────────────────────────

function toVariant(row: SignatureVariantRow): SignatureVariant {
  return {
    id: row.id,
    userId: row.user_id,
    signatureId: row.signature_id,
    name: row.name,
    variantType: row.variant_type as VariantType,
    html: row.html,
    ctaType: row.cta_type as CtaType | null,
    ctaLabel: row.cta_label,
    ctaDestinationUrl: row.cta_destination_url,
    trackingSlug: row.tracking_slug,
    isActive: row.is_active,
    isControl: row.is_control,
    weight: row.weight,
    createdAt: row.created_at,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface SignatureVariantsStore {
  variants: SignatureVariant[];
  isLoading: boolean;
  error: string | null;
  loadVariants: (signatureId: string) => Promise<void>;
  createVariant: (data: CreateVariantInput) => Promise<void>;
  toggleVariant: (id: string, isActive: boolean) => Promise<void>;
  deleteVariant: (id: string) => Promise<void>;
}

export const useSignatureVariantsStore = create<SignatureVariantsStore>((set, get) => ({
  variants: [],
  isLoading: false,
  error: null,

  loadVariants: async (signatureId: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('signature_variants')
      .select('*')
      .eq('signature_id', signatureId)
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ variants: (data ?? []).map(toVariant), isLoading: false });
  },

  createVariant: async (data: CreateVariantInput) => {
    set({ isLoading: true, error: null });

    const row = {
      user_id: data.userId,
      signature_id: data.signatureId,
      name: data.name,
      variant_type: data.variantType,
      html: data.html,
      cta_type: data.ctaType ?? null,
      cta_label: data.ctaLabel ?? null,
      cta_destination_url: data.ctaDestinationUrl ?? null,
      tracking_slug: data.trackingSlug ?? null,
      is_active: data.isActive,
      is_control: data.isControl,
      weight: data.weight,
    };

    const { error } = await (supabase.from as any)('signature_variants').insert(row);

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    await get().loadVariants(data.signatureId);
  },

  toggleVariant: async (id: string, isActive: boolean) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('signature_variants')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      variants: state.variants.map((v) =>
        v.id === id ? { ...v, isActive } : v
      ),
    }));
  },

  deleteVariant: async (id: string) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('signature_variants')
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
}));
