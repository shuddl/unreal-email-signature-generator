import { usePlanStore, TIER_LIMITS } from '../../lib/stores/plan';

jest.mock('../../lib/supabase', () => ({
  supabase: { auth: { getUser: jest.fn() }, from: jest.fn() },
}));

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    getCustomerInfo: jest.fn(),
    getOfferings: jest.fn(),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(),
  },
}));

jest.mock('../../lib/services/revenuecat', () => ({
  isRevenueCatConfigured: jest.fn().mockReturnValue(false),
  planFromEntitlements: jest.fn().mockReturnValue('free'),
}));

beforeEach(() => {
  usePlanStore.setState({ plan: 'free', isLoading: false, error: null });
});

describe('Tier limits', () => {
  it('TIER_LIMITS has entries for all 4 plans', () => {
    expect(Object.keys(TIER_LIMITS)).toEqual(['free', 'pro', 'business', 'enterprise']);
  });

  it('free tier has correct numeric limits', () => {
    const free = TIER_LIMITS.free;
    expect(free.maxSignatures).toBe(1);
    expect(free.maxBanners).toBe(1);
    expect(free.maxTemplates).toBe(3);
    expect(free.analyticsRetentionDays).toBe(7);
    expect(free.maxVersionHistory).toBe(3);
  });

  it('free tier disables premium features', () => {
    const free = TIER_LIMITS.free;
    expect(free.abTesting).toBe(false);
    expect(free.dynamicBlocks).toBe(false);
    expect(free.campaignScheduling).toBe(false);
    expect(free.integrations).toBe(false);
    expect(free.orgFeatures).toBe(false);
  });

  it('pro tier enables core premium features but not org/integrations', () => {
    const pro = TIER_LIMITS.pro;
    expect(pro.maxSignatures).toBe(Infinity);
    expect(pro.abTesting).toBe(true);
    expect(pro.dynamicBlocks).toBe(true);
    expect(pro.campaignScheduling).toBe(true);
    expect(pro.integrations).toBe(false);
    expect(pro.orgFeatures).toBe(false);
  });

  it('business tier enables integrations and org features', () => {
    const biz = TIER_LIMITS.business;
    expect(biz.integrations).toBe(true);
    expect(biz.orgFeatures).toBe(true);
  });

  it('enterprise tier enables everything', () => {
    const ent = TIER_LIMITS.enterprise;
    expect(ent.maxSignatures).toBe(Infinity);
    expect(ent.analyticsRetentionDays).toBe(Infinity);
    expect(ent.integrations).toBe(true);
    expect(ent.orgFeatures).toBe(true);
  });
});

describe('getLimits()', () => {
  it('returns free limits by default', () => {
    const limits = usePlanStore.getState().getLimits();
    expect(limits).toBe(TIER_LIMITS.free);
  });

  it('returns pro limits when plan is pro', () => {
    usePlanStore.setState({ plan: 'pro' });
    expect(usePlanStore.getState().getLimits()).toBe(TIER_LIMITS.pro);
  });
});

describe('canUseFeature()', () => {
  it('returns false for disabled boolean features on free', () => {
    expect(usePlanStore.getState().canUseFeature('abTesting')).toBe(false);
    expect(usePlanStore.getState().canUseFeature('dynamicBlocks')).toBe(false);
  });

  it('returns true for numeric features with value > 0', () => {
    expect(usePlanStore.getState().canUseFeature('maxSignatures')).toBe(true);
    expect(usePlanStore.getState().canUseFeature('maxTemplates')).toBe(true);
  });

  it('returns true for enabled features on pro', () => {
    usePlanStore.setState({ plan: 'pro' });
    expect(usePlanStore.getState().canUseFeature('abTesting')).toBe(true);
    expect(usePlanStore.getState().canUseFeature('dynamicBlocks')).toBe(true);
  });

  it('returns true for integrations on business', () => {
    usePlanStore.setState({ plan: 'business' });
    expect(usePlanStore.getState().canUseFeature('integrations')).toBe(true);
    expect(usePlanStore.getState().canUseFeature('orgFeatures')).toBe(true);
  });
});
