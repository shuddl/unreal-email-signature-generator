import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

const mockLoadProfile = jest.fn().mockResolvedValue(undefined);
const mockLoadSummary = jest.fn().mockResolvedValue(undefined);
const mockProfileState = {
  profile: null as any,
  error: null as string | null,
};
const mockAnalyticsState = {
  summary: null as any,
  error: null as string | null,
  isLoading: false,
};

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

jest.mock('../../lib/stores/agent-profile', () => ({
  useAgentProfileStore: () => ({
    profile: mockProfileState.profile,
    error: mockProfileState.error,
    loadProfile: mockLoadProfile,
  }),
}));

jest.mock('../../lib/stores/analytics', () => ({
  useAnalyticsStore: () => ({
    summary: mockAnalyticsState.summary,
    error: mockAnalyticsState.error,
    isLoading: mockAnalyticsState.isLoading,
    loadSummary: mockLoadSummary,
  }),
}));

jest.mock('../../components/ui', () => {
  const { Text: RNText } = require('react-native');
  return {
    Text: ({ children, ...props }: any) => <RNText {...props}>{children}</RNText>,
    ScreenHeader: ({ title }: any) => <RNText>{title}</RNText>,
    Divider: () => null,
    Button: ({ label, onPress }: any) => <RNText onPress={onPress}>{label}</RNText>,
  };
});

const DailyBriefScreen = require('../../app/agent/brief').default;

describe('DailyBriefScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProfileState.profile = null;
    mockProfileState.error = null;
    mockAnalyticsState.summary = null;
    mockAnalyticsState.error = null;
    mockAnalyticsState.isLoading = false;
  });

  it('renders the brief header', async () => {
    const screen = render(<DailyBriefScreen />);

    await waitFor(() => expect(screen.getByText('BRIEF')).toBeTruthy());
  });

  it('renders an actionable empty state when no brief is available yet', async () => {
    const screen = render(<DailyBriefScreen />);

    await waitFor(() => expect(screen.getByText('No daily brief available')).toBeTruthy());
    await act(async () => {
      fireEvent.press(screen.getByText('Refresh brief'));
    });

    expect(mockLoadProfile).toHaveBeenCalledTimes(2);
    expect(mockLoadSummary).toHaveBeenCalledTimes(2);
  });

  it('renders a retryable route-level error state when brief loading fails', async () => {
    mockAnalyticsState.error = 'Load failed';

    const screen = render(<DailyBriefScreen />);

    await waitFor(() => expect(screen.getByText('Daily brief failed to load')).toBeTruthy());
    await act(async () => {
      fireEvent.press(screen.getByText('Retry brief'));
    });

    expect(mockLoadProfile).toHaveBeenCalledTimes(2);
    expect(mockLoadSummary).toHaveBeenCalledTimes(2);
  });
});
