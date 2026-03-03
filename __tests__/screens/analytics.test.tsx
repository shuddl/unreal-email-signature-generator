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
      },
    });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText('100')).toBeTruthy();
    expect(getByText('50')).toBeTruthy();
  });

  it('renders error state', () => {
    useAnalyticsStore.setState({ isLoading: false, summary: null, error: 'Something went wrong' });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText(/something went wrong/i)).toBeTruthy();
  });
});
