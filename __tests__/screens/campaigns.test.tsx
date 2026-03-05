import React from 'react';
import { ActivityIndicator } from 'react-native';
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
    const { UNSAFE_getByType } = render(<CampaignsScreen />);
    // The SafeAreaView mock strips props (including testID), so query by component
    // type instead. ActivityIndicator is only rendered in the loading branch.
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
  });

  it('renders empty state for active tab', () => {
    const { useCampaignStore } = require('../../lib/stores/campaigns');
    useCampaignStore.setState({ isLoading: false, campaigns: [] });
    const { getByText } = render(<CampaignsScreen />);
    // EmptyState message is "NO CAMPAIGNS." in the new screen
    expect(getByText('NO CAMPAIGNS.')).toBeTruthy();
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
    // CampaignCard renders item.name.toUpperCase()
    expect(getByText('HOLIDAY SALE')).toBeTruthy();
  });

  it('renders tab buttons', () => {
    const { useCampaignStore } = require('../../lib/stores/campaigns');
    useCampaignStore.setState({ isLoading: false, campaigns: [] });
    const { getByText } = render(<CampaignsScreen />);
    // FILTER_TABS labels are rendered uppercase
    expect(getByText('ACTIVE')).toBeTruthy();
    expect(getByText('SCHEDULED')).toBeTruthy();
    expect(getByText('COMPLETED')).toBeTruthy();
  });
});
