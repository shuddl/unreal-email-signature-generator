import { create } from 'zustand';
import { supabase } from '../supabase';
import type { DeliverabilityReport } from '../deliverability/types';

interface DeliverabilityStore {
  report: DeliverabilityReport | null;
  isLoading: boolean;
  error: string | null;

  runCheck: (domain: string, dkimSelectors?: string[]) => Promise<void>;
  clear: () => void;
}

export const useDeliverabilityStore = create<DeliverabilityStore>((set) => ({
  report: null,
  isLoading: false,
  error: null,

  runCheck: async (domain: string, dkimSelectors?: string[]) => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase.functions.invoke('check-deliverability', {
      body: { domain, ...(dkimSelectors?.length ? { dkimSelectors } : {}) },
    });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    if (!data || typeof data !== 'object' || !('spf' in data)) {
      set({ isLoading: false, error: 'Unexpected response from deliverability check' });
      return;
    }

    set({ isLoading: false, report: data as DeliverabilityReport });
  },

  clear: () => {
    set({ report: null, isLoading: false, error: null });
  },
}));
