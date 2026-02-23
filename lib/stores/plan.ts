import { create } from 'zustand';
import { supabase } from '../supabase';
import type { UserPlan } from '../types/template';

interface PlanStore {
  plan: UserPlan;
  isLoading: boolean;
  error: string | null;
  loadPlan: () => Promise<void>;
  canAccessPremium: () => boolean;
}

export const usePlanStore = create<PlanStore>((set, get) => ({
  plan: 'free',
  isLoading: false,
  error: null,

  loadPlan: async () => {
    set({ isLoading: true, error: null });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      set({ isLoading: false, error: 'Not authenticated' });
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single();

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ plan: (data?.plan as UserPlan) ?? 'free', isLoading: false });
  },

  canAccessPremium: () => {
    const { plan } = get();
    return plan !== 'free';
  },
}));
