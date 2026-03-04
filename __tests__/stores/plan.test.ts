import { usePlanStore } from '../../lib/stores/plan';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
  },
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

describe('Plan store', () => {
  beforeEach(() => {
    usePlanStore.setState({ plan: 'free', isLoading: false, error: null });
  });

  it('should initialize with free plan', () => {
    expect(usePlanStore.getState().plan).toBe('free');
    expect(usePlanStore.getState().isLoading).toBe(false);
  });

  it('canAccessPremium should return false for free plan', () => {
    expect(usePlanStore.getState().canAccessPremium()).toBe(false);
  });

  it('canAccessPremium should return true for pro plan', () => {
    usePlanStore.setState({ plan: 'pro' });
    expect(usePlanStore.getState().canAccessPremium()).toBe(true);
  });

  it('canAccessPremium should return true for business plan', () => {
    usePlanStore.setState({ plan: 'business' });
    expect(usePlanStore.getState().canAccessPremium()).toBe(true);
  });

  it('canAccessPremium should return true for enterprise plan', () => {
    usePlanStore.setState({ plan: 'enterprise' });
    expect(usePlanStore.getState().canAccessPremium()).toBe(true);
  });
});
