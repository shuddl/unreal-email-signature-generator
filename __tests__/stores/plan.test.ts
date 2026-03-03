import { usePlanStore } from '../../lib/stores/plan';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
  },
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
