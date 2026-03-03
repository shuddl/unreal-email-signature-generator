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
      campaigns: [],
      isLoading: false,
      error: null,
      loadCampaigns: jest.fn(),
      deleteCampaign: jest.fn(),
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

import CampaignsScreen from '../../app/(tabs)/campaigns/index';

describe('CampaignsScreen', () => {
  it('renders loading state', () => {
    const { useCampaignStore } = require('../../lib/stores/campaigns');
    useCampaignStore.setState({ isLoading: true, campaigns: [] });
    const { getByTestId } = render(<CampaignsScreen />);
    expect(getByTestId('campaigns-loading')).toBeTruthy();
  });

  it('renders empty state for active tab', () => {
    const { useCampaignStore } = require('../../lib/stores/campaigns');
    useCampaignStore.setState({ isLoading: false, campaigns: [] });
    const { getByText } = render(<CampaignsScreen />);
    expect(getByText(/no active campaigns/i)).toBeTruthy();
  });

  it('renders campaign cards when data exists', () => {
    const { useCampaignStore } = require('../../lib/stores/campaigns');
    useCampaignStore.setState({
      isLoading: false,
      campaigns: [
        {
          id: 'c1',
          name: 'Holiday Sale',
          description: 'Big promo',
          contentType: 'banner',
          scheduleType: 'one_time',
          status: 'active',
          scheduleRules: { type: 'one_time', startDate: '2026-12-15', endDate: '2026-12-31' },
          targetScope: 'self',
          targetIds: [],
          timezone: 'America/New_York',
          createdAt: '2026-03-03',
          updatedAt: '2026-03-03',
        },
      ],
    });
    const { getByText } = render(<CampaignsScreen />);
    expect(getByText('Holiday Sale')).toBeTruthy();
  });

  it('renders tab buttons', () => {
    const { useCampaignStore } = require('../../lib/stores/campaigns');
    useCampaignStore.setState({ isLoading: false, campaigns: [] });
    const { getByText } = render(<CampaignsScreen />);
    expect(getByText('Active')).toBeTruthy();
    expect(getByText('Scheduled')).toBeTruthy();
    expect(getByText('Completed')).toBeTruthy();
  });
});
