import { create } from 'zustand';
import { supabase } from '../supabase';
import { useSignatureStore } from './signatures';
import type {
  BannerRecord,
  BannerCopyVariant,
  GenerateOptions,
  StylePreset,
  BannerDimension,
  ABVariant,
  BannerCopyStyle,
} from '../types/banner';
import type { SignatureBlock } from '../html-generator/types';
import { getBannerServeUrl } from '../html-generator/banner-url';
import { Config } from '../constants/config';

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
  ab_test_id: string | null;
  impressions: number;
  clicks: number;
  status: string;
  signature_id: string | null;
  created_at: string;
  // AI copy fields (nullable — added in migration 20260304000004_banner_copy)
  copy_headline: string | null;
  copy_subtext: string | null;
  copy_cta: string | null;
  copy_variants: BannerCopyVariant[] | null;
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
    abVariant: row.ab_variant as ABVariant | null,
    abTestId: row.ab_test_id,
    impressions: row.impressions,
    clicks: row.clicks,
    status: row.status as BannerRecord['status'],
    signatureId: row.signature_id,
    createdAt: row.created_at,
    // AI copy fields — tolerate missing columns during migration rollout
    copyHeadline: row.copy_headline ?? null,
    copySubtext: row.copy_subtext ?? null,
    copyCta: row.copy_cta ?? null,
    copyVariants: row.copy_variants ?? null,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface BannerStore {
  banners: BannerRecord[];
  previewOptions: BannerRecord[];
  isLoading: boolean;
  isGenerating: boolean;
  isCopyGenerating: boolean;
  error: string | null;

  loadBanners: () => Promise<void>;
  generateBanner: (prompt: string, options: GenerateOptions) => Promise<string>;
  generateBannerOptions: (prompt: string, options: GenerateOptions) => Promise<BannerRecord[]>;
  selectBannerOption: (selectedId: string) => Promise<void>;
  clearPreviewOptions: () => void;
  deleteBanner: (id: string) => Promise<void>;
  toggleActive: (id: string, active: boolean) => Promise<void>;
  assignToSignature: (bannerId: string, signatureId: string) => Promise<void>;
  createABTest: (bannerIdA: string, bannerIdB: string) => Promise<string>;
  resolveABWinner: (abTestId: string) => Promise<string | null>;
  // AI copy generation
  generateCopy: (
    bannerId: string,
    goal: string,
    audience: string,
    style: BannerCopyStyle
  ) => Promise<BannerCopyVariant[]>;
  saveCopyVariant: (bannerId: string, variant: BannerCopyVariant) => Promise<void>;
}

export const useBannerStore = create<BannerStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  banners: [],
  previewOptions: [],
  isLoading: false,
  isGenerating: false,
  isCopyGenerating: false,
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
      banners: ((data ?? []) as unknown as BannerRow[]).map(toRecord),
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

  generateBannerOptions: async (prompt: string, options: GenerateOptions) => {
    set({ isGenerating: true, error: null, previewOptions: [] });

    const calls = Array.from({ length: 4 }, () =>
      supabase.functions.invoke('generate-banner', {
        body: {
          prompt,
          stylePreset: options.stylePreset,
          dimensions: options.dimensions,
          signatureId: options.signatureId,
          linkUrl: options.linkUrl,
        },
      })
    );

    const results = await Promise.allSettled(calls);
    const records: BannerRecord[] = [];

    for (const result of results) {
      if (result.status === 'fulfilled' && result.value.data && !result.value.error) {
        records.push(toRecord(result.value.data));
      }
    }

    if (records.length === 0) {
      set({ isGenerating: false, error: 'All banner generations failed' });
      throw new Error('All banner generations failed');
    }

    // Mark all as drafts locally — user hasn't picked yet
    set({ isGenerating: false, previewOptions: records });
    return records;
  },

  selectBannerOption: async (selectedId: string) => {
    const { previewOptions } = get();
    const selected = previewOptions.find((b) => b.id === selectedId);
    if (!selected) return;

    // Activate the selected banner
    await supabase.from('banners').update({ status: 'active' }).eq('id', selectedId);

    // Delete the rejected options
    const rejectedIds = previewOptions.filter((b) => b.id !== selectedId).map((b) => b.id);
    if (rejectedIds.length > 0) {
      await supabase.from('banners').delete().in('id', rejectedIds);
    }

    set((state) => ({
      banners: [{ ...selected, status: 'active' as const }, ...state.banners],
      previewOptions: [],
    }));
  },

  clearPreviewOptions: () => {
    const { previewOptions } = get();
    // Clean up draft banners from DB
    if (previewOptions.length > 0) {
      const ids = previewOptions.map((b) => b.id);
      supabase
        .from('banners')
        .delete()
        .in('id', ids)
        .then(() => {});
    }
    set({ previewOptions: [] });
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
        // Route the installed banner through the worker /b/:id so every render
        // logs an impression and resolves A/B + scheduled-campaign overrides
        // without a signature reinstall. The static asset URL is kept for
        // preview only. Falls back to the static asset if no worker is set.
        const workerUrl = Config.cloudflare.workerUrl;
        const serveUrl = workerUrl ? getBannerServeUrl(workerUrl, bannerId) : banner.imageUrl;
        const bannerBlock: SignatureBlock = {
          id: `banner-${bannerId}`,
          type: 'banner',
          enabled: true,
          order: blocks.length,
          config: {
            bannerId,
            imageUrl: serveUrl,
            sourceImageUrl: banner.imageUrl,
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

  createABTest: async (bannerIdA: string, bannerIdB: string) => {
    set({ error: null });

    const abTestId =
      globalThis.crypto?.randomUUID?.() ??
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

    const { error: errA } = await supabase
      .from('banners')
      .update({ ab_variant: 'A', ab_test_id: abTestId })
      .eq('id', bannerIdA);

    if (errA) {
      set({ error: errA.message });
      throw new Error(errA.message);
    }

    const { error: errB } = await supabase
      .from('banners')
      .update({ ab_variant: 'B', ab_test_id: abTestId })
      .eq('id', bannerIdB);

    if (errB) {
      set({ error: errB.message });
      throw new Error(errB.message);
    }

    set((state) => ({
      banners: state.banners.map((b) => {
        if (b.id === bannerIdA) return { ...b, abVariant: 'A' };
        if (b.id === bannerIdB) return { ...b, abVariant: 'B' };
        return b;
      }),
    }));

    return abTestId;
  },

  resolveABWinner: async (abTestId: string) => {
    set({ error: null });

    const { data, error } = await supabase.functions.invoke('resolve-ab-winner', {
      body: { abTestId },
    });

    if (error || !data) {
      set({ error: error?.message ?? 'Failed to resolve A/B test' });
      return null;
    }

    if (data.winnerId) {
      // Refresh banners to pick up updated state
      await get().loadBanners();
    }

    return data.winnerId ?? null;
  },

  // ─── AI Copy Generation ──────────────────────────────────────────────────

  generateCopy: async (
    bannerId: string,
    goal: string,
    audience: string,
    style: BannerCopyStyle
  ) => {
    set({ isCopyGenerating: true, error: null });

    const { data, error } = await supabase.functions.invoke('generate-banner-copy', {
      body: { bannerId, goal, audience, style },
    });

    if (error || !data) {
      const msg = error?.message ?? 'Failed to generate copy';
      set({ isCopyGenerating: false, error: msg });
      throw new Error(msg);
    }

    const variants: BannerCopyVariant[] = data.variants ?? [];

    // Update the banner's copy_variants in local state so UI can display them
    set((state) => ({
      isCopyGenerating: false,
      banners: state.banners.map((b) => (b.id === bannerId ? { ...b, copyVariants: variants } : b)),
    }));

    return variants;
  },

  saveCopyVariant: async (bannerId: string, variant: BannerCopyVariant) => {
    set({ error: null });

    const { error } = await supabase
      .from('banners')
      .update({
        copy_headline: variant.headline,
        copy_subtext: variant.subtext,
        copy_cta: variant.cta,
      })
      .eq('id', bannerId);

    if (error) {
      set({ error: error.message });
      return;
    }

    // Apply selected variant fields to the local banner record
    set((state) => ({
      banners: state.banners.map((b) =>
        b.id === bannerId
          ? {
              ...b,
              copyHeadline: variant.headline,
              copySubtext: variant.subtext,
              copyCta: variant.cta,
            }
          : b
      ),
    }));
  },
}));
