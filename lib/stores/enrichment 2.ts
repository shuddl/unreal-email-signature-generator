import { create } from 'zustand';
import { FunctionsHttpError } from '@supabase/supabase-js';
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
      // Try to extract the real error message from the edge function response body
      let message = error.message;
      if (error instanceof FunctionsHttpError) {
        try {
          const body = await error.context.json();
          if (body?.error) message = body.error;
        } catch {
          // JSON parse failed — fall back to the generic message
        }
      }
      set({ isLoading: false, error: message, result: null });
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
