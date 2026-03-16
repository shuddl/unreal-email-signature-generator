import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
  },
}));

jest.mock('../../lib/stores/analytics', () => {
  const { create } = require('zustand');
  return {
    useAnalyticsStore: create(() => ({
      summary: null,
      selectedSignatureId: null,
      dateRange: 30,
      isLoading: false,
      error: null,
      loadSummary: jest.fn(),
      setSignatureFilter: jest.fn(),
      setDateRange: jest.fn(),
    })),
  };
});

jest.mock('../../lib/stores/analytics-insights', () => {
  const { create } = require('zustand');
  return {
    useAnalyticsInsightsStore: create(() => ({
      insights: [],
      isLoading: false,
      error: null,
      lastGeneratedAt: null,
      generateInsights: jest.fn().mockResolvedValue(undefined),
      markAsRead: jest.fn(),
    })),
  };
});

jest.mock('../../lib/stores/signatures', () => {
  const { create } = require('zustand');
  return {
    useSignatureStore: create(() => ({
      signatures: [],
      loadSignatures: jest.fn(),
    })),
  };
});

jest.mock('react-native-chart-kit', () => ({
  LineChart: () => null,
}));

jest.mock('react-native-svg', () => ({}));

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation(() => ({
    write: jest.fn(),
    uri: 'file:///cache/analytics-export.csv',
  })),
  Paths: { cache: '/cache/' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(false),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn().mockResolvedValue({ uri: '/cache/print.pdf' }),
}));

import AnalyticsScreen from '../../app/(tabs)/analytics/index';
import { useAnalyticsStore } from '../../lib/stores/analytics';
import { useAnalyticsInsightsStore } from '../../lib/stores/analytics-insights';

describe('AnalyticsScreen', () => {
  beforeEach(() => {
    useAnalyticsInsightsStore.setState({
      insights: [],
      isLoading: false,
      error: null,
      lastGeneratedAt: null,
      generateInsights: jest.fn().mockResolvedValue(undefined),
      markAsRead: jest.fn(),
    });
  });

  it('renders loading state', () => {
    useAnalyticsStore.setState({ isLoading: true, summary: null });
    const { getByTestId } = render(<AnalyticsScreen />);
    expect(getByTestId('analytics-loading')).toBeTruthy();
  });

  it('renders empty state when no data', () => {
    useAnalyticsStore.setState({ isLoading: false, summary: null, error: null });
    const { getByText } = render(<AnalyticsScreen />);
    // EmptyState renders "NO DATA\nYET."
    expect(getByText('NO DATA\nYET.')).toBeTruthy();
  });

  it('renders summary cards when data is loaded', () => {
    useAnalyticsStore.setState({
      isLoading: false,
      summary: {
        totals: { opens: 100, uniqueOpens: 80, clicks: 50, uniqueClicks: 40 },
        dailySeries: [{ day: '2026-02-20', opens: 10, clicks: 5 }],
        topLinks: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
        deviceBreakdown: [{ name: 'mobile', count: 60 }],
        emailClientBreakdown: [{ name: 'Gmail', count: 45 }],
        geoBreakdown: [],
        bannerPerformance: [],
      },
    });
    const { getByText } = render(<AnalyticsScreen />);
    // Stat component renders the value directly
    expect(getByText('100')).toBeTruthy();
    expect(getByText('50')).toBeTruthy();
    // Labels rendered by Stat
    expect(getByText('OPENS')).toBeTruthy();
    expect(getByText('CLICKS')).toBeTruthy();
  });

  it('renders error state', () => {
    useAnalyticsStore.setState({ isLoading: false, summary: null, error: 'Something went wrong' });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText('Analytics failed to load')).toBeTruthy();
    expect(getByText('Something went wrong')).toBeTruthy();
  });

  it('renders geo breakdown section', () => {
    useAnalyticsStore.setState({
      isLoading: false,
      summary: {
        totals: { opens: 10, uniqueOpens: 8, clicks: 5, uniqueClicks: 4 },
        dailySeries: [{ day: '2026-03-01', opens: 10, clicks: 5 }],
        topLinks: [],
        deviceBreakdown: [],
        emailClientBreakdown: [],
        geoBreakdown: [
          { name: 'US', count: 50 },
          { name: 'UK', count: 20 },
        ],
        bannerPerformance: [],
      },
    });
    const { getByText } = render(<AnalyticsScreen />);
    // Section label is "GEOGRAPHIC" in the screen
    expect(getByText('GEOGRAPHIC')).toBeTruthy();
    // ListItem renders item.name.toUpperCase()
    expect(getByText('US')).toBeTruthy();
    expect(getByText('UK')).toBeTruthy();
  });

  it('renders banner performance section', () => {
    useAnalyticsStore.setState({
      isLoading: false,
      summary: {
        totals: { opens: 10, uniqueOpens: 8, clicks: 5, uniqueClicks: 4 },
        dailySeries: [{ day: '2026-03-01', opens: 10, clicks: 5 }],
        topLinks: [],
        deviceBreakdown: [],
        emailClientBreakdown: [],
        geoBreakdown: [],
        bannerPerformance: [
          { id: 'b1', prompt: 'Sunset banner', impressions: 200, clicks: 10, ctr: 5 },
        ],
      },
    });
    const { getByText } = render(<AnalyticsScreen />);
    // Section label is "BANNER PERFORMANCE" in the screen
    expect(getByText('BANNER PERFORMANCE')).toBeTruthy();
    expect(getByText('Sunset banner')).toBeTruthy();
    // rightText is `${banner.ctr}%` rendered by ListItem
    expect(getByText('5%')).toBeTruthy();
  });

  it('renders export action in header', () => {
    useAnalyticsStore.setState({
      isLoading: false,
      summary: {
        totals: { opens: 10, uniqueOpens: 8, clicks: 5, uniqueClicks: 4 },
        dailySeries: [],
        topLinks: [],
        deviceBreakdown: [],
        emailClientBreakdown: [],
        geoBreakdown: [],
        bannerPerformance: [],
      },
    });
    const { getByText } = render(<AnalyticsScreen />);
    // ScreenHeader renders action.label.toUpperCase() → "EXPORT"
    expect(getByText('EXPORT')).toBeTruthy();
  });

  it('renders inline insights error state when AI insights fail', () => {
    useAnalyticsStore.setState({
      isLoading: false,
      summary: {
        totals: { opens: 10, uniqueOpens: 8, clicks: 5, uniqueClicks: 4 },
        dailySeries: [],
        topLinks: [],
        deviceBreakdown: [],
        emailClientBreakdown: [],
        geoBreakdown: [],
        bannerPerformance: [],
      },
    });
    useAnalyticsInsightsStore.setState({
      error: 'insights offline',
    });

    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText('Insights generation failed')).toBeTruthy();
    expect(getByText('insights offline')).toBeTruthy();
  });

  it('shows inline insights retry state when generation action throws', async () => {
    useAnalyticsStore.setState({
      isLoading: false,
      summary: {
        totals: { opens: 10, uniqueOpens: 8, clicks: 5, uniqueClicks: 4 },
        dailySeries: [],
        topLinks: [],
        deviceBreakdown: [],
        emailClientBreakdown: [],
        geoBreakdown: [],
        bannerPerformance: [],
      },
    });
    const generateInsights = jest.fn().mockRejectedValue(new Error('fail'));
    useAnalyticsInsightsStore.setState({
      generateInsights,
    });

    const { getByText } = render(<AnalyticsScreen />);
    fireEvent.press(getByText('GENERATE'));

    await waitFor(() => {
      expect(getByText('Insights generation failed')).toBeTruthy();
    });
  });
});
