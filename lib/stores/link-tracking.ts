// lib/stores/link-tracking.ts
import { create } from 'zustand';
import { supabase } from '../supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface SignatureClick {
  id: string;
  variantId: string | null;
  trackingSlug: string;
  clickedAt: string;
  referrer: string | null;
  deviceType: string | null;
  ipHash: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

interface SignatureClickRow {
  id: string;
  variant_id: string | null;
  tracking_slug: string;
  clicked_at: string;
  referrer: string | null;
  device_type: string | null;
  ip_hash: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
}

export interface VariantClickData {
  variantId: string;
  count: number;
  recentClicks: SignatureClick[];
}

// ─── Mapper ─────────────────────────────────────────────────────────────────

function toClick(row: SignatureClickRow): SignatureClick {
  return {
    id: row.id,
    variantId: row.variant_id,
    trackingSlug: row.tracking_slug,
    clickedAt: row.clicked_at,
    referrer: row.referrer,
    deviceType: row.device_type,
    ipHash: row.ip_hash,
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    utmCampaign: row.utm_campaign,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface LinkTrackingStore {
  // Keyed by variant_id → aggregated click data
  clicks: Record<string, VariantClickData>;
  isLoading: boolean;
  error: string | null;
  loadClicksForVariant: (variantId: string) => Promise<VariantClickData>;
}

export const useLinkTrackingStore = create<LinkTrackingStore>((set, get) => ({
  clicks: {},
  isLoading: false,
  error: null,

  loadClicksForVariant: async (variantId: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('signature_clicks')
      .select('*')
      .eq('variant_id', variantId)
      .order('clicked_at', { ascending: false })
      .limit(50);

    if (error) {
      set({ isLoading: false, error: error.message });
      const existing = get().clicks[variantId] ?? { variantId, count: 0, recentClicks: [] };
      return existing;
    }

    const recentClicks: SignatureClick[] = (data ?? []).map(toClick);
    const variantData: VariantClickData = {
      variantId,
      count: recentClicks.length,
      recentClicks,
    };

    set((state) => ({
      clicks: { ...state.clicks, [variantId]: variantData },
      isLoading: false,
    }));

    return variantData;
  },
}));
