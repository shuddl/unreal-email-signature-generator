import { create } from 'zustand';
import { supabase } from '../supabase';
import type { UserPlan } from '../types/template';

const VALID_PLANS: UserPlan[] = ['free', 'pro', 'business', 'enterprise'];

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

    const rawPlan = data?.plan ?? 'free';
    const plan = VALID_PLANS.includes(rawPlan as UserPlan) ? (rawPlan as UserPlan) : 'free';
    set({ plan, isLoading: false });
  },

  canAccessPremium: () => {
    const { plan } = get();
    return plan !== 'free';
  },
}));
