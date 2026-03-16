import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import PaywallScreen from '../../app/paywall/index';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: any) => children,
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
  initRevenueCat: jest.fn().mockResolvedValue(true),
  isRevenueCatConfigured: jest.fn().mockReturnValue(false),
  getOfferings: jest.fn().mockResolvedValue({ current: null }),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

describe('PaywallScreen', () => {
  async function renderScreen() {
    const screen = render(<PaywallScreen />);
    await waitFor(() => expect(screen.getByText('RESTORE PURCHASES')).toBeTruthy());
    return screen;
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the header', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('UPGRADE')).toBeTruthy();
  });

  it('renders all four plan tiers', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('FREE')).toBeTruthy();
    expect(getByText('PRO')).toBeTruthy();
    expect(getByText('BUSINESS')).toBeTruthy();
    expect(getByText('ENTERPRISE')).toBeTruthy();
  });

  it('shows prices for each tier', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('$0')).toBeTruthy();
    expect(getByText('$9.99')).toBeTruthy();
    expect(getByText('$24.99')).toBeTruthy();
    expect(getByText('CUSTOM')).toBeTruthy();
  });

  it('shows CURRENT PLAN label for the active plan', async () => {
    const { getAllByText } = await renderScreen();
    expect(getAllByText('CURRENT PLAN')[0]).toBeTruthy();
  });

  it('renders the period label for Pro tier', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('/ MO')).toBeTruthy();
  });

  it('renders the CTA button for the current plan', async () => {
    const { getAllByText } = await renderScreen();
    // The CTA button label when selected plan matches current plan
    expect(getAllByText('CURRENT PLAN')[0]).toBeTruthy();
  });

  it('renders feature list items', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('— 1 signature')).toBeTruthy();
    expect(getByText('— Unlimited signatures')).toBeTruthy();
  });

  it('renders disclaimer text', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('ANNUAL BILLING SAVES 20%. CANCEL ANYTIME.')).toBeTruthy();
  });

  it('renders the tagline', async () => {
    const { getByText } = await renderScreen();
    expect(
      getByText('Unlock premium features to supercharge your email signatures.')
    ).toBeTruthy();
  });

  it('selecting a different plan updates the CTA label', async () => {
    const { getByText } = await renderScreen();
    // Press the PRO plan card
    fireEvent.press(getByText('PRO'));
    expect(getByText('START PRO')).toBeTruthy();
  });

  it('shows inline purchase-unavailable guidance when checkout is attempted without a configured store', async () => {
    const { getByText } = await renderScreen();

    fireEvent.press(getByText('PRO'));
    fireEvent.press(getByText('START PRO'));

    expect(getByText('In-app purchases are not available right now')).toBeTruthy();
  });
});
