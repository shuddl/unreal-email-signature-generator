// Campaigns are gated behind a feature flag for v1; the test exercises the
// gated screen so we enable the flag at module load (before requires).
process.env.EXPO_PUBLIC_FEATURE_CAMPAIGNS = 'true';

import React from 'react';
import { ActivityIndicator } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockLoadCampaigns = jest.fn().mockResolvedValue(undefined);
const mockDeleteCampaign = jest.fn().mockResolvedValue(undefined);
const mockEmitRouteEvent = jest.fn();
let mockCampaignState: any = {};

jest.mock('../../lib/stores/campaigns', () => ({
  useCampaignStore: (selector?: (state: any) => unknown) =>
    selector ? selector(mockCampaignState) : mockCampaignState,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  Redirect: () => null,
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

jest.mock('../../lib/analytics/route-events', () => ({
  emitRouteEvent: (...args: any[]) => mockEmitRouteEvent(...args),
}));

const CampaignsScreen = require('../../app/(tabs)/campaigns/index').default;

describe('CampaignsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCampaignState = {
      campaigns: [],
      isLoading: false,
      error: null,
      loadCampaigns: (...args: any[]) => mockLoadCampaigns(...args),
      deleteCampaign: (...args: any[]) => mockDeleteCampaign(...args),
    };
  });

  it('renders loading state', () => {
    mockCampaignState.isLoading = true;
    const { UNSAFE_getByType, getByText } = render(<CampaignsScreen />);
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    expect(getByText('LOADING CAMPAIGNS...')).toBeTruthy();
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_list_view',
      route: '/campaigns',
    });
  });

  it('renders a retryable route-level error state', () => {
    mockCampaignState.error = 'failed to load campaigns';
    const { getByText } = render(<CampaignsScreen />);

    expect(getByText('Campaigns failed to load')).toBeTruthy();
    fireEvent.press(getByText('RETRY CAMPAIGNS'));

    expect(mockLoadCampaigns).toHaveBeenCalledTimes(2);
  });

  it('renders empty state for active tab', () => {
    const { getByText } = render(<CampaignsScreen />);
    expect(getByText('NO CAMPAIGNS.')).toBeTruthy();
  });

  it('renders campaign cards when data exists', () => {
    mockCampaignState.campaigns = [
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
    ];

    const { getByText } = render(<CampaignsScreen />);
    expect(getByText('HOLIDAY SALE')).toBeTruthy();
  });

  it('navigates to campaign create from NEW action', () => {
    const { getByText } = render(<CampaignsScreen />);
    fireEvent.press(getByText('NEW'));
    expect(mockPush).toHaveBeenCalledWith('/campaign/create');
  });

  it('navigates to campaign detail from card press', () => {
    mockCampaignState.campaigns = [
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
    ];

    const { getByText } = render(<CampaignsScreen />);
    fireEvent.press(getByText('HOLIDAY SALE'));
    expect(mockPush).toHaveBeenCalledWith('/campaign/c1');
  });
});
