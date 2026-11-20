import { create } from 'zustand';
import { supabase } from '../supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

export type InsightType = 'win' | 'warning' | 'opportunity' | 'action';

export interface InsightRecord {
  id: string;
  type: InsightType;
  title: string;
  description: string;
  priority: number;
  suggestedAction?: string;
  createdAt: string;
  isRead: boolean;
}

// Assumptions:
// - Insights are stored in-memory only. No DB persistence is required for now.
// - Each generateInsights call replaces the previous set (not appended).
// - A new set of insights replaces previous reads.

interface AnalyticsInsightsStore {
  insights: InsightRecord[];
  isLoading: boolean;
  error: string | null;
  lastGeneratedAt: string | null;

  generateInsights: (period: '7d' | '30d') => Promise<void>;
  markAsRead: (id: string) => void;
  clearInsights: () => void;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAnalyticsInsightsStore = create<AnalyticsInsightsStore>((set) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  insights: [],
  isLoading: false,
  error: null,
  lastGeneratedAt: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  generateInsights: async (period: '7d' | '30d') => {
    set({ isLoading: true, error: null });

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      set({ isLoading: false, error: 'Not authenticated' });
      return;
    }

    const { data, error } = await supabase.functions.invoke('generate-analytics-insights', {
      body: { period },
    });

    if (error || !data) {
      set({ isLoading: false, error: error?.message ?? 'Failed to generate insights' });
      return;
    }

    const now = new Date().toISOString();

    // Normalize insights from edge function response, adding client-side fields
    const insights: InsightRecord[] = (data.insights ?? []).map(
      (ins: Omit<InsightRecord, 'createdAt' | 'isRead'>) => ({
        ...ins,
        createdAt: now,
        isRead: false,
      })
    );

    set({
      isLoading: false,
      insights,
      lastGeneratedAt: now,
      error: null,
    });
  },

  markAsRead: (id: string) => {
    set((state) => ({
      insights: state.insights.map((ins) => (ins.id === id ? { ...ins, isRead: true } : ins)),
    }));
  },

  clearInsights: () => {
    set({ insights: [], lastGeneratedAt: null, error: null });
  },
}));
