import { create } from 'zustand';
import { supabase } from '../supabase';
import type { EnrichmentResult } from '../types/enrichment';

interface EnrichmentStore {
  result: EnrichmentResult | null;
  isLoading: boolean;
  error: string | null;
  enrich: (email: string) => Promise<void>;
  clear: () => void;
}

export const useEnrichmentStore = create<EnrichmentStore>((set) => ({
  result: null,
  isLoading: false,
  error: null,

  enrich: async (email: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase.functions.invoke('enrich', {
      body: { email },
    });

    if (error) {
      set({ isLoading: false, error: error.message, result: null });
      return;
    }

    if (data && data.individual && data.company) {
      set({ isLoading: false, result: data as EnrichmentResult });
    } else {
      set({ isLoading: false, error: 'Unexpected response format', result: null });
    }
  },

  clear: () => set({ result: null, isLoading: false, error: null }),
}));
