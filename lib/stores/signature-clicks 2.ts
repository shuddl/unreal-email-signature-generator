import { create } from 'zustand';
import { supabase } from '../supabase';
import { SignatureClick } from '../types/agent';

// ─── Types ───────────────────────────────────────────────────────────────────

interface SignatureClickStore {
  clicks: SignatureClick[];
  isLoading: boolean;
  error: string | null;
  loadClicks: (signatureId: string) => Promise<void>;
  logClick: (input: Omit<SignatureClick, 'id' | 'userId' | 'timestamp'>) => Promise<void>;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useSignatureClicksStore = create<SignatureClickStore>((set) => ({
  clicks: [],
  isLoading: false,
  error: null,

  loadClicks: async (signatureId: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('signature_clicks')
      .select('*')
      .eq('signature_id', signatureId)
      .order('timestamp', { ascending: false })
      .limit(1000);

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      clicks: data ?? [],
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
      target_url: input.targetUrl,
      ip_address: input.ipAddress,
      user_agent: input.userAgent,
    };

    const { error } = await (supabase.from as any)('signature_clicks').insert(row);

    if (error) {
      // fire-and-forget — click logging failure is non-critical
    }
  },
}));
