import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors as designColors } from '../../lib/constants/design';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();
const mockLoadCampaigns = jest.fn();
const mockUpdateStatus = jest.fn().mockResolvedValue(undefined);
const mockCampaignState = {
  campaigns: [
    {
      id: 'c-1',
      name: 'Founder Outbound Push',
      description: null,
      contentType: 'cta',
      contentConfig: { channel: 'email', goalCtr: 5, sends: 3, variantCount: 1 },
      defaultContentConfig: null,
      scheduleType: 'one_time',
      scheduleRules: {
        type: 'one_time',
        startDate: '2026-03-10T10:00:00.000Z',
        endDate: '2026-03-17T10:00:00.000Z',
      },
      targetScope: 'self',
      targetIds: [],
      status: 'active',
      timezone: 'America/Los_Angeles',
      createdAt: '2026-03-10T10:00:00.000Z',
      updatedAt: '2026-03-10T10:00:00.000Z',
    },
  ],
  isLoading: false,
  error: null as string | null,
};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: jest.fn(),
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

jest.mock('../../lib/stores/campaigns', () => ({
  useCampaignStore: () => ({
    campaigns: mockCampaignState.campaigns,
    isLoading: mockCampaignState.isLoading,
    error: mockCampaignState.error,
    loadCampaigns: mockLoadCampaigns,
    updateStatus: mockUpdateStatus,
    createCampaign: jest.fn(),
  }),
}));

const CampaignConsoleScreen = require('../../app/agent/campaign-console').default;

describe('CampaignConsoleScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
    mockCampaignState.campaigns = [
      {
        id: 'c-1',
        name: 'Founder Outbound Push',
        description: null,
        contentType: 'cta',
        contentConfig: { channel: 'email', goalCtr: 5, sends: 3, variantCount: 1 },
        defaultContentConfig: null,
        scheduleType: 'one_time',
        scheduleRules: {
          type: 'one_time',
          startDate: '2026-03-10T10:00:00.000Z',
          endDate: '2026-03-17T10:00:00.000Z',
        },
        targetScope: 'self',
        targetIds: [],
        status: 'active',
        timezone: 'America/Los_Angeles',
        createdAt: '2026-03-10T10:00:00.000Z',
        updatedAt: '2026-03-10T10:00:00.000Z',
      },
    ];
    mockCampaignState.isLoading = false;
    mockCampaignState.error = null;
  });

  it('renders the campaign console header', async () => {
    const screen = render(<CampaignConsoleScreen />);

    await waitFor(() => expect(screen.getByText('Campaign Console')).toBeTruthy());
  });

  it('uses canonical card and primary action styling', async () => {
    const screen = render(<CampaignConsoleScreen />);

    await waitFor(() => expect(screen.getByText('Campaign Console')).toBeTruthy());

    const card = screen.getByTestId('campaign-console-card-active-c-1');
    const fab = screen.getByTestId('campaign-console-fab');
    const cardStyle = StyleSheet.flatten(card.props.style);
    const fabStyle = StyleSheet.flatten(fab.props.style);

    expect(cardStyle.backgroundColor).toBe(designColors.surface);
    expect(cardStyle.borderRadius).toBe(0);
    expect(fabStyle.backgroundColor).toBe(designColors.fg);
    expect(fabStyle.minHeight).toBe(44);
  });

  it('renders an actionable route-level empty state when no campaigns exist', async () => {
    mockCampaignState.campaigns = [];

    const screen = render(<CampaignConsoleScreen />);

    await waitFor(() => expect(screen.getByText('No campaigns live yet')).toBeTruthy());
    expect(screen.getByText('Create your first campaign')).toBeTruthy();
  });

  it('renders a retryable route-level error state when the initial load fails', async () => {
    mockCampaignState.campaigns = [];
    mockCampaignState.error = 'Load failed';

    const screen = render(<CampaignConsoleScreen />);

    await waitFor(() => expect(screen.getByText('Campaigns failed to load')).toBeTruthy());
    expect(screen.getByText('Retry loading campaigns')).toBeTruthy();
  });

  it('falls back to the agent dashboard when the header back action has no history', async () => {
    const screen = render(<CampaignConsoleScreen />);

    await waitFor(() => expect(screen.getByText('Campaign Console')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Go back'));

    expect(mockReplace).toHaveBeenCalledWith('/agent/dashboard');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
