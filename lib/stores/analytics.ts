import { create } from 'zustand';
import { supabase } from '../supabase';
import type { AnalyticsSummary } from '../types/analytics';

interface AnalyticsStore {
  summary: AnalyticsSummary | null;
  selectedSignatureId: string | null;
  dateRange: number;
  isLoading: boolean;
  error: string | null;

  loadSummary: () => Promise<void>;
  setSignatureFilter: (id: string | null) => void;
  setDateRange: (days: number) => void;
}

export const useAnalyticsStore = create<AnalyticsStore>((set, get) => ({
  summary: null,
  selectedSignatureId: null,
  dateRange: 30,
  isLoading: false,
  error: null,

  loadSummary: async () => {
    set({ isLoading: true, error: null });

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      set({ isLoading: false, error: 'Not authenticated' });
      return;
    }

    const { selectedSignatureId, dateRange } = get();

    const { data, error } = await supabase.functions.invoke('analytics-summary', {
      body: {
        signatureId: selectedSignatureId,
        days: dateRange,
      },
    });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ isLoading: false, summary: data as AnalyticsSummary });
  },

  setSignatureFilter: (id: string | null) => {
    set({ selectedSignatureId: id });
  },

  setDateRange: (days: number) => {
    set({ dateRange: days });
  },
}));
