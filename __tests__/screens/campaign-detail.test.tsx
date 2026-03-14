import React from 'react';
import { ActivityIndicator } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockLoadCampaigns = jest.fn().mockResolvedValue(undefined);
const mockUpdateStatus = jest.fn().mockResolvedValue(undefined);
const mockDeleteCampaign = jest.fn().mockResolvedValue(undefined);
const mockEmitRouteEvent = jest.fn();

let mockCampaignId: string | undefined = 'c-1';
let mockCampaignState: any = {};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: mockCampaignId }),
  useRouter: () => ({ replace: mockReplace, back: mockBack }),
}));

jest.mock('../../lib/stores/campaigns', () => ({
  useCampaignStore: Object.assign(
    jest.fn((selector: (state: any) => unknown) => selector(mockCampaignState)),
    {
      getState: () => mockCampaignState,
    }
  ),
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
  classifyRouteError: () => 'unknown',
}));

const CampaignDetailScreen = require('../../app/campaign/[id]').default;

describe('CampaignDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCampaignId = 'c-1';
    mockCampaignState = {
      campaigns: [],
      isLoading: false,
      error: null,
      loadCampaigns: (...args: any[]) => mockLoadCampaigns(...args),
      updateStatus: (...args: any[]) => mockUpdateStatus(...args),
      deleteCampaign: (...args: any[]) => mockDeleteCampaign(...args),
    };
  });

  it('renders loading state while campaigns are loading', async () => {
    mockCampaignState.isLoading = true;
    const { UNSAFE_getByType } = render(<CampaignDetailScreen />);
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    await waitFor(() => {
      expect(mockLoadCampaigns).toHaveBeenCalled();
    });
  });

  it('renders error state and retries loading', async () => {
    mockCampaignState.error = 'load failed';
    const { getByText } = render(<CampaignDetailScreen />);

    await waitFor(() => {
      expect(getByText('LOAD FAILED')).toBeTruthy();
    });

    fireEvent.press(getByText('RETRY'));
    await waitFor(() => {
      expect(mockLoadCampaigns).toHaveBeenCalledTimes(2);
    });
  });

  it('renders not found state after load when campaign does not exist', async () => {
    const { getByText } = render(<CampaignDetailScreen />);

    await waitFor(() => {
      expect(getByText('CAMPAIGN NOT FOUND.')).toBeTruthy();
    });

    fireEvent.press(getByText('BACK TO CAMPAIGNS'));
    expect(mockReplace).toHaveBeenCalledWith('/campaigns');
  });

  it('renders campaign details and action buttons when campaign exists', async () => {
    mockCampaignState.campaigns = [
      {
        id: 'c-1',
        name: 'Holiday Blast',
        description: 'Promo',
        contentType: 'banner',
        contentConfig: {},
        defaultContentConfig: null,
        scheduleType: 'one_time',
        scheduleRules: {
          type: 'one_time',
          startDate: '2026-12-15T10:00:00.000Z',
          endDate: '2026-12-31T10:00:00.000Z',
        },
        targetScope: 'self',
        targetIds: [],
        status: 'scheduled',
        timezone: 'America/New_York',
        createdAt: '2026-03-01T00:00:00.000Z',
        updatedAt: '2026-03-01T00:00:00.000Z',
      },
    ];

    const { getByText } = render(<CampaignDetailScreen />);

    await waitFor(() => {
      expect(getByText('HOLIDAY BLAST')).toBeTruthy();
    });

    expect(getByText('ACTIVATE')).toBeTruthy();
    expect(getByText('DELETE CAMPAIGN')).toBeTruthy();
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_detail_view',
      route: '/campaign/[id]',
      entityId: 'c-1',
    });
  });

  it('emits status transition submit/success events', async () => {
    mockCampaignState.campaigns = [
      {
        id: 'c-1',
        name: 'Holiday Blast',
        description: 'Promo',
        contentType: 'banner',
        contentConfig: {},
        defaultContentConfig: null,
        scheduleType: 'one_time',
        scheduleRules: {
          type: 'one_time',
          startDate: '2026-12-15T10:00:00.000Z',
          endDate: '2026-12-31T10:00:00.000Z',
        },
        targetScope: 'self',
        targetIds: [],
        status: 'scheduled',
        timezone: 'America/New_York',
        createdAt: '2026-03-01T00:00:00.000Z',
        updatedAt: '2026-03-01T00:00:00.000Z',
      },
    ];

    const { getByText } = render(<CampaignDetailScreen />);
    await waitFor(() => {
      expect(getByText('ACTIVATE')).toBeTruthy();
    });

    fireEvent.press(getByText('ACTIVATE'));
    await waitFor(() => {
      expect(mockUpdateStatus).toHaveBeenCalledWith('c-1', 'active');
    });

    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_status_submit',
      route: '/campaign/[id]',
      entityId: 'c-1',
    });
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_status_success',
      route: '/campaign/[id]',
      entityId: 'c-1',
    });
  });

  it('handles invalid route params', async () => {
    mockCampaignId = undefined;
    const { getByText } = render(<CampaignDetailScreen />);
    expect(getByText('INVALID CAMPAIGN ROUTE.')).toBeTruthy();
    await waitFor(() => {
      expect(mockLoadCampaigns).toHaveBeenCalled();
    });
  });
});
