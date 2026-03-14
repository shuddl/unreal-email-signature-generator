import { create } from 'zustand';
import { supabase } from '../supabase';
import { SignatureClick } from '../types/agent';
import type { Database } from '../types/database';

// ─── Types ───────────────────────────────────────────────────────────────────

type SignatureClickRow = Database['public']['Tables']['signature_clicks']['Row'];
type SignatureClickInsert = Database['public']['Tables']['signature_clicks']['Insert'];

interface SignatureClickStore {
  clicks: SignatureClick[];
  isLoading: boolean;
  error: string | null;
  loadClicks: (signatureId: string) => Promise<void>;
  logClick: (input: Omit<SignatureClick, 'id' | 'userId' | 'timestamp'>) => Promise<void>;
}

function toClick(row: SignatureClickRow, signatureId: string): SignatureClick {
  return {
    id: row.id,
    userId: row.user_id ?? '',
    signatureId: row.signature_id ?? signatureId,
    variantId: row.variant_id,
    timestamp: row.timestamp ?? row.clicked_at ?? new Date(0).toISOString(),
    targetUrl: row.target_url ?? row.referrer ?? '',
    ipAddress: row.ip_address ?? row.ip_hash,
    userAgent: row.user_agent,
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useSignatureClicksStore = create<SignatureClickStore>((set) => ({
  clicks: [],
  isLoading: false,
  error: null,

  loadClicks: async (signatureId: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('signature_clicks')
      .select()
      .eq('signature_id', signatureId)
      .order('timestamp', { ascending: false })
      .limit(1000);

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      clicks: (data ?? []).map((row) => toClick(row, signatureId)),
      isLoading: false,
    });
  },

  logClick: async (input) => {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      // not authenticated — fire-and-forget no-op
      return;
    }

    const row = {
      user_id: userData.user.id,
      signature_id: input.signatureId,
      variant_id: input.variantId,
      timestamp: new Date().toISOString(),
      clicked_at: new Date().toISOString(),
      target_url: input.targetUrl,
      tracking_slug: input.targetUrl || input.signatureId || input.variantId || 'click',
      referrer: input.targetUrl,
      ip_address: input.ipAddress,
      ip_hash: input.ipAddress,
      user_agent: input.userAgent,
    };

    const insertRow: SignatureClickInsert = row;

    const { error } = await supabase
      .from('signature_clicks')
      .insert(insertRow);

    if (error) {
      // fire-and-forget — click logging failure is non-critical
    }
  },
}));
