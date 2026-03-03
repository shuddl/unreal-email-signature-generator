import React from 'react';
import { render } from '@testing-library/react-native';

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

describe('AnalyticsScreen', () => {
  it('renders loading state', () => {
    useAnalyticsStore.setState({ isLoading: true });
    const { getByTestId } = render(<AnalyticsScreen />);
    expect(getByTestId('analytics-loading')).toBeTruthy();
  });

  it('renders empty state when no data', () => {
    useAnalyticsStore.setState({ isLoading: false, summary: null });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText(/no analytics data/i)).toBeTruthy();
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
    expect(getByText('100')).toBeTruthy();
    expect(getByText('50')).toBeTruthy();
    expect(getByText(/80 unique/)).toBeTruthy();
    expect(getByText(/40 unique/)).toBeTruthy();
  });

  it('renders error state', () => {
    useAnalyticsStore.setState({ isLoading: false, summary: null, error: 'Something went wrong' });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText(/something went wrong/i)).toBeTruthy();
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
    expect(getByText('Geographic Breakdown')).toBeTruthy();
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
    expect(getByText('Banner Performance')).toBeTruthy();
    expect(getByText('Sunset banner')).toBeTruthy();
    expect(getByText('5% CTR')).toBeTruthy();
  });

  it('renders export buttons', () => {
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
    expect(getByText('CSV')).toBeTruthy();
    expect(getByText('PDF')).toBeTruthy();
  });
});
