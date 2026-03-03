import { create } from 'zustand';
import { supabase } from '../supabase';
import { useSignatureStore } from './signatures';
import type { BannerRecord, GenerateOptions, StylePreset, BannerDimension } from '../types/banner';
import type { SignatureBlock } from '../html-generator/types';

// ─── Types ──────────────────────────────────────────────────────────────────

interface BannerRow {
  id: string;
  prompt: string;
  style_preset: string;
  image_url: string;
  thumbnail_url: string | null;
  dimensions: string;
  link_url: string | null;
  alt_text: string | null;
  is_active: boolean;
  ab_variant: string | null;
  impressions: number;
  clicks: number;
  status: string;
  signature_id: string | null;
  created_at: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRecord(row: BannerRow): BannerRecord {
  return {
    id: row.id,
    prompt: row.prompt,
    stylePreset: row.style_preset as StylePreset,
    imageUrl: row.image_url,
    thumbnailUrl: row.thumbnail_url,
    dimensions: row.dimensions as BannerDimension,
    linkUrl: row.link_url,
    altText: row.alt_text,
    isActive: row.is_active,
    abVariant: row.ab_variant,
    impressions: row.impressions,
    clicks: row.clicks,
    status: row.status as BannerRecord['status'],
    signatureId: row.signature_id,
    createdAt: row.created_at,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface BannerStore {
  banners: BannerRecord[];
  isLoading: boolean;
  isGenerating: boolean;
  error: string | null;

  loadBanners: () => Promise<void>;
  generateBanner: (prompt: string, options: GenerateOptions) => Promise<string>;
  deleteBanner: (id: string) => Promise<void>;
  toggleActive: (id: string, active: boolean) => Promise<void>;
  assignToSignature: (bannerId: string, signatureId: string) => Promise<void>;
}

export const useBannerStore = create<BannerStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  banners: [],
  isLoading: false,
  isGenerating: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadBanners: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('banners')
      .select()
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      banners: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  generateBanner: async (prompt: string, options: GenerateOptions) => {
    set({ isGenerating: true, error: null });

    const { data, error } = await supabase.functions.invoke('generate-banner', {
      body: {
        prompt,
        stylePreset: options.stylePreset,
        dimensions: options.dimensions,
        signatureId: options.signatureId,
        linkUrl: options.linkUrl,
      },
    });

    if (error || !data) {
      const msg = error?.message ?? 'Failed to generate banner';
      set({ isGenerating: false, error: msg });
      throw new Error(msg);
    }

    const record = toRecord(data);
    set((state) => ({
      banners: [record, ...state.banners],
      isGenerating: false,
    }));

    return record.id;
  },

  deleteBanner: async (id: string) => {
    set({ error: null });

    const { error } = await supabase.from('banners').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      banners: state.banners.filter((b) => b.id !== id),
    }));
  },

  toggleActive: async (id: string, active: boolean) => {
    set({ error: null });

    const { error } = await supabase.from('banners').update({ is_active: active }).eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      banners: state.banners.map((b) => (b.id === id ? { ...b, isActive: active } : b)),
    }));
  },

  assignToSignature: async (bannerId: string, signatureId: string) => {
    set({ error: null });

    const { error } = await supabase
      .from('banners')
      .update({ signature_id: signatureId })
      .eq('id', bannerId);

    if (error) {
      set({ error: error.message });
      return;
    }

    // Update local banner state
    const banner = get().banners.find((b) => b.id === bannerId);
    set((state) => ({
      banners: state.banners.map((b) => (b.id === bannerId ? { ...b, signatureId } : b)),
    }));

    // Update signature config with banner block and regenerate HTML
    if (banner) {
      const sigStore = useSignatureStore.getState();
      const sig = sigStore.signatures.find((s) => s.id === signatureId);
      if (sig) {
        const blocks = sig.config.blocks.filter((b) => b.type !== 'banner');
        const bannerBlock: SignatureBlock = {
          id: `banner-${bannerId}`,
          type: 'banner',
          enabled: true,
          order: blocks.length,
          config: {
            imageUrl: banner.imageUrl,
            linkUrl: banner.linkUrl ?? undefined,
            altText: banner.altText ?? undefined,
          },
        };
        const updatedConfig = {
          ...sig.config,
          blocks: [...blocks, bannerBlock],
        };
        await sigStore.updateSignature(signatureId, updatedConfig);
      }
    }
  },
}));
