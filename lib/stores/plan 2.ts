import { create } from 'zustand';
import { supabase } from '../supabase';
import type { UserPlan } from '../types/template';
import Purchases from 'react-native-purchases';
import { isRevenueCatConfigured, planFromEntitlements } from '../services/revenuecat';

const VALID_PLANS: UserPlan[] = ['free', 'pro', 'business', 'enterprise'];

export interface TierLimits {
  maxSignatures: number;
  maxBanners: number;
  maxTemplates: number;
  analyticsRetentionDays: number;
  maxVersionHistory: number;
  abTesting: boolean;
  dynamicBlocks: boolean;
  campaignScheduling: boolean;
  integrations: boolean;
  orgFeatures: boolean;
  agentEnabled: boolean;
  maxVariants: number;
  maxCampaignsPerMonth: number;
}

export const TIER_LIMITS: Record<UserPlan, TierLimits> = {
  free: {
    maxSignatures: 1,
    maxBanners: 1,
    maxTemplates: 3,
    analyticsRetentionDays: 7,
    maxVersionHistory: 3,
    abTesting: false,
    dynamicBlocks: false,
    campaignScheduling: false,
    integrations: false,
    orgFeatures: false,
    agentEnabled: false,
    maxVariants: 0,
    maxCampaignsPerMonth: 0,
  },
  pro: {
    maxSignatures: Infinity,
    maxBanners: Infinity,
    maxTemplates: Infinity,
    analyticsRetentionDays: 365,
    maxVersionHistory: Infinity,
    abTesting: true,
    dynamicBlocks: true,
    campaignScheduling: true,
    integrations: false,
    orgFeatures: false,
    agentEnabled: true,
    maxVariants: 3,
    maxCampaignsPerMonth: 5,
  },
  business: {
    maxSignatures: Infinity,
    maxBanners: Infinity,
    maxTemplates: Infinity,
    analyticsRetentionDays: 365,
    maxVersionHistory: Infinity,
    abTesting: true,
    dynamicBlocks: true,
    campaignScheduling: true,
    integrations: true,
    orgFeatures: true,
    agentEnabled: true,
    maxVariants: Infinity,
    maxCampaignsPerMonth: Infinity,
  },
  enterprise: {
    maxSignatures: Infinity,
    maxBanners: Infinity,
    maxTemplates: Infinity,
    analyticsRetentionDays: Infinity,
    maxVersionHistory: Infinity,
    abTesting: true,
    dynamicBlocks: true,
    campaignScheduling: true,
    integrations: true,
    orgFeatures: true,
    agentEnabled: true,
    maxVariants: Infinity,
    maxCampaignsPerMonth: Infinity,
  },
};

interface PlanStore {
  plan: UserPlan;
  isLoading: boolean;
  error: string | null;
  setPlan: (plan: UserPlan) => void;
  loadPlan: () => Promise<void>;
  syncWithRevenueCat: () => Promise<void>;
  canAccessPremium: () => boolean;
  canCreateSignature: (currentCount: number) => boolean;
  getLimits: () => TierLimits;
  canUseFeature: (feature: keyof TierLimits) => boolean;
}

export const usePlanStore = create<PlanStore>((set, get) => ({
  plan: 'free',
  isLoading: false,
  error: null,

  setPlan: (plan: UserPlan) => {
    set({ plan });
  },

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

  syncWithRevenueCat: async () => {
    if (!isRevenueCatConfigured()) return;

    set({ isLoading: true, error: null });
    try {
      const customerInfo = await Purchases.getCustomerInfo();
      const plan = planFromEntitlements(customerInfo);
      set({ plan, isLoading: false });
    } catch (e: any) {
      // syncWithRevenueCat failed silently — plan stays at default
      set({ isLoading: false, error: e?.message ?? 'Failed to sync purchases' });
    }
  },

  canAccessPremium: () => {
    const { plan } = get();
    return plan !== 'free';
  },

  canCreateSignature: (currentCount: number) =>
    currentCount < TIER_LIMITS[get().plan].maxSignatures,

  getLimits: () => TIER_LIMITS[get().plan],

  canUseFeature: (feature: keyof TierLimits) => {
    const limits = TIER_LIMITS[get().plan];
    const value = limits[feature];
    if (typeof value === 'boolean') return value;
    return value > 0;
  },
}));
