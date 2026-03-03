let mockSummaryResponse: any = null;
let mockShouldError = false;

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: 'test-token' } },
      }),
    },
    functions: {
      invoke: jest.fn().mockImplementation(() => {
        if (mockShouldError) {
          return Promise.resolve({ data: null, error: { message: 'Function error' } });
        }
        return Promise.resolve({ data: mockSummaryResponse, error: null });
      }),
    },
  },
}));

import { useAnalyticsStore } from '../../lib/stores/analytics';

beforeEach(() => {
  mockSummaryResponse = {
    totals: { opens: 100, uniqueOpens: 80, clicks: 50, uniqueClicks: 40 },
    dailySeries: [{ day: '2026-02-20', opens: 10, clicks: 5 }],
    topLinks: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
    deviceBreakdown: [{ name: 'mobile', count: 60 }],
    emailClientBreakdown: [{ name: 'Gmail', count: 45 }],
    geoBreakdown: [{ name: 'US', count: 50 }],
    bannerPerformance: [],
  };
  mockShouldError = false;

  useAnalyticsStore.setState({
    summary: null,
    selectedSignatureId: null,
    dateRange: 30,
    isLoading: false,
    error: null,
  });
});

describe('analytics store', () => {
  describe('initial state', () => {
    it('starts with null summary', () => {
      expect(useAnalyticsStore.getState().summary).toBeNull();
    });

    it('starts with 30-day date range', () => {
      expect(useAnalyticsStore.getState().dateRange).toBe(30);
    });

    it('starts with no signature filter', () => {
      expect(useAnalyticsStore.getState().selectedSignatureId).toBeNull();
    });
  });

  describe('loadSummary', () => {
    it('loads analytics summary from edge function', async () => {
      await useAnalyticsStore.getState().loadSummary();

      const state = useAnalyticsStore.getState();
      expect(state.summary).not.toBeNull();
      expect(state.summary!.totals.opens).toBe(100);
      expect(state.summary!.dailySeries).toHaveLength(1);
      expect(state.summary!.topLinks).toHaveLength(1);
      expect(state.isLoading).toBe(false);
    });

    it('sets error on failure', async () => {
      mockShouldError = true;
      await useAnalyticsStore.getState().loadSummary();

      expect(useAnalyticsStore.getState().error).toBe('Function error');
      expect(useAnalyticsStore.getState().summary).toBeNull();
    });

    it('sets error when not authenticated', async () => {
      const { supabase } = require('../../lib/supabase');
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: null },
      });

      await useAnalyticsStore.getState().loadSummary();
      expect(useAnalyticsStore.getState().error).toBe('Not authenticated');
    });
  });

  describe('setSignatureFilter', () => {
    it('sets selected signature id', () => {
      useAnalyticsStore.getState().setSignatureFilter('sig_123');
      expect(useAnalyticsStore.getState().selectedSignatureId).toBe('sig_123');
    });

    it('clears filter with null', () => {
      useAnalyticsStore.getState().setSignatureFilter('sig_123');
      useAnalyticsStore.getState().setSignatureFilter(null);
      expect(useAnalyticsStore.getState().selectedSignatureId).toBeNull();
    });
  });

  describe('setDateRange', () => {
    it('sets date range', () => {
      useAnalyticsStore.getState().setDateRange(7);
      expect(useAnalyticsStore.getState().dateRange).toBe(7);
    });
  });
});
