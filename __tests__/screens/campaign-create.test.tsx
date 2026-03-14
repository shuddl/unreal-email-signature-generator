import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockReplace = jest.fn();
const mockCreateCampaign = jest.fn();
const mockEmitRouteEvent = jest.fn();
let mockCampaignState: any = {};

jest.mock('../../lib/stores/campaigns', () => ({
  useCampaignStore: (selector?: (state: any) => unknown) =>
    selector ? selector(mockCampaignState) : mockCampaignState,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace }),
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

jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

jest.mock('../../lib/analytics/route-events', () => ({
  emitRouteEvent: (...args: any[]) => mockEmitRouteEvent(...args),
  classifyRouteError: () => 'unknown',
}));

const CampaignCreateScreen = require('../../app/campaign/create').default;

describe('CampaignCreateScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCampaignState = {
      createCampaign: (...args: any[]) => mockCreateCampaign(...args),
    };
    mockCreateCampaign.mockResolvedValue('c-1');
  });

  it('renders baseline content', () => {
    const { getByPlaceholderText, getByText } = render(<CampaignCreateScreen />);
    expect(getByPlaceholderText(/holiday sale/i)).toBeTruthy();
    expect(getByText('BANNER AD')).toBeTruthy();
    expect(getByText('ONE-TIME')).toBeTruthy();
    expect(getByText('SCHEDULE CAMPAIGN')).toBeTruthy();
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_create_view',
      route: '/campaign/create',
    });
  });

  it('submits a valid campaign and redirects', async () => {
    const { getByPlaceholderText, getByText } = render(<CampaignCreateScreen />);

    fireEvent.changeText(getByPlaceholderText(/holiday sale/i), 'Launch Campaign');
    fireEvent.press(getByText('SCHEDULE CAMPAIGN'));

    await waitFor(() => {
      expect(mockCreateCampaign).toHaveBeenCalledTimes(1);
    });

    expect(mockCreateCampaign).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Launch Campaign',
        contentType: 'banner',
        scheduleType: 'one_time',
      })
    );
    expect(mockReplace).toHaveBeenCalledWith('/campaign/c-1');
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_create_submit',
      route: '/campaign/create',
    });
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_create_success',
      route: '/campaign/create',
      entityId: 'c-1',
    });
  });

  it('prevents recurring submit when no active days are selected', () => {
    const { getByPlaceholderText, getByText } = render(<CampaignCreateScreen />);

    fireEvent.changeText(getByPlaceholderText(/holiday sale/i), 'Recurring Campaign');
    fireEvent.press(getByText('RECURRING'));

    fireEvent.press(getByText('MON'));
    fireEvent.press(getByText('TUE'));
    fireEvent.press(getByText('WED'));
    fireEvent.press(getByText('THU'));
    fireEvent.press(getByText('FRI'));

    fireEvent.press(getByText('SCHEDULE CAMPAIGN'));
    expect(mockCreateCampaign).not.toHaveBeenCalled();
  });

  it('shows async create failure message', async () => {
    mockCreateCampaign.mockRejectedValueOnce(new Error('server unavailable'));
    const { getByPlaceholderText, getByText } = render(<CampaignCreateScreen />);

    fireEvent.changeText(getByPlaceholderText(/holiday sale/i), 'Failing Campaign');
    fireEvent.press(getByText('SCHEDULE CAMPAIGN'));

    await waitFor(() => {
      expect(getByText('SERVER UNAVAILABLE')).toBeTruthy();
    });
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'campaign_create_failure',
      route: '/campaign/create',
      errorCode: 'unknown',
    });
  });
});
