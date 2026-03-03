import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/campaigns', () => {
  const { create } = require('zustand');
  return {
    useCampaignStore: create(() => ({
      createCampaign: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

import CampaignCreateScreen from '../../app/campaign/create';

describe('CampaignCreateScreen', () => {
  it('renders campaign name input', () => {
    const { getByPlaceholderText } = render(<CampaignCreateScreen />);
    expect(getByPlaceholderText(/holiday sale/i)).toBeTruthy();
  });

  it('renders content type chips', () => {
    const { getByText } = render(<CampaignCreateScreen />);
    expect(getByText('Banner Ad')).toBeTruthy();
    expect(getByText('Announcement Strip')).toBeTruthy();
    expect(getByText('CTA Button')).toBeTruthy();
  });

  it('renders schedule type chips', () => {
    const { getByText } = render(<CampaignCreateScreen />);
    expect(getByText('One-Time')).toBeTruthy();
    expect(getByText('Recurring')).toBeTruthy();
    expect(getByText('Rotating')).toBeTruthy();
  });

  it('renders create button', () => {
    const { getAllByText } = render(<CampaignCreateScreen />);
    // "Create Campaign" appears in both the Appbar title and the button
    expect(getAllByText('Create Campaign').length).toBeGreaterThanOrEqual(2);
  });
});
