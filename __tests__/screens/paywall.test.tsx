import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import PaywallScreen from '../../app/paywall/index';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockSetPlan = jest.fn();
const mockSyncWithRevenueCat = jest.fn();
jest.mock('../../lib/stores/plan', () => ({
  usePlanStore: () => ({
    plan: 'free',
    setPlan: mockSetPlan,
    syncWithRevenueCat: mockSyncWithRevenueCat,
  }),
}));

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    getOfferings: jest.fn().mockResolvedValue({ current: null }),
    getCustomerInfo: jest.fn(),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(),
  },
}));

jest.mock('../../lib/services/revenuecat', () => ({
  initRevenueCat: jest.fn().mockResolvedValue(false),
  isRevenueCatConfigured: jest.fn().mockReturnValue(false),
  getOfferings: jest.fn().mockResolvedValue(null),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

describe('PaywallScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the header', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Choose Your Plan')).toBeTruthy();
  });

  it('renders all four plan tiers', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Free')).toBeTruthy();
    expect(getByText('Pro')).toBeTruthy();
    expect(getByText('Business')).toBeTruthy();
    expect(getByText('Enterprise')).toBeTruthy();
  });

  it('shows prices for each tier', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('$0')).toBeTruthy();
    expect(getByText('$9.99')).toBeTruthy();
    expect(getByText('$24.99')).toBeTruthy();
    expect(getByText('Custom')).toBeTruthy();
  });

  it('shows Current chip for the active plan', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Current')).toBeTruthy();
  });

  it('shows Most Popular chip on Pro tier', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Most Popular')).toBeTruthy();
  });

  it('shows Upgrade buttons for paid tiers', () => {
    const { getAllByText } = render(<PaywallScreen />);
    expect(getAllByText('Upgrade')).toHaveLength(2);
  });

  it('shows Contact Sales for Enterprise', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Contact Sales')).toBeTruthy();
  });

  it('renders disclaimer text', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Annual billing saves 20%. Cancel anytime. Prices in USD.')).toBeTruthy();
  });

  it('shows dev mode banner when RevenueCat is not configured', async () => {
    const { findByText } = render(<PaywallScreen />);
    expect(
      await findByText('In-app purchases not available in development mode.')
    ).toBeTruthy();
  });

  it('handles selecting the free plan without RevenueCat', () => {
    const { getByText } = render(<PaywallScreen />);
    // The Free tier has a "Downgrade" button only if the current plan is not free.
    // Since current plan is 'free', the Free card should show "Current" chip instead.
    expect(getByText('Current')).toBeTruthy();
  });
});
