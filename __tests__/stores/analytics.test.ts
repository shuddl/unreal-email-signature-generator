type QueryResult = {
  data: Record<string, unknown>[] | null;
  error: { message: string } | null;
};

type QueryBuilder = {
  select: jest.Mock;
  gte: jest.Mock;
  lte: jest.Mock;
  lt: jest.Mock;
  eq: jest.Mock;
  order: jest.Mock;
  limit: jest.Mock;
  then: Promise<QueryResult>['then'];
  catch: Promise<QueryResult>['catch'];
};

let mockSession: { access_token: string } | null = { access_token: 'test-token' };
let mockInvokeError: { message: string } | null = null;
let mockTableResults: Record<string, QueryResult> = {};
let mockBuilders: Record<string, QueryBuilder[]> = {};

function mockCreateBuilder(result: QueryResult): QueryBuilder {
  const promise = Promise.resolve(result);
  const builder = {
    select: jest.fn(() => builder),
    gte: jest.fn(() => builder),
    lte: jest.fn(() => builder),
    lt: jest.fn(() => builder),
    eq: jest.fn(() => builder),
    order: jest.fn(() => builder),
    limit: jest.fn(() => builder),
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
  } as QueryBuilder;

  return builder;
}

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockImplementation(async () => ({
        data: { session: mockSession },
      })),
    },
    from: jest.fn().mockImplementation((table: string) => {
      const builder = mockCreateBuilder(
        mockTableResults[table] ?? {
          data: [],
          error: null,
        }
      );

      mockBuilders[table] = [...(mockBuilders[table] ?? []), builder];
      return builder;
    }),
    functions: {
      invoke: jest.fn().mockImplementation(() => {
        if (mockInvokeError) {
          return Promise.resolve({ data: null, error: mockInvokeError });
        }

        return Promise.resolve({
          data: { ok: true, aggregate_rows_upserted: 1 },
          error: null,
        });
      }),
    },
  },
}));

import { useAnalyticsStore } from '../../lib/stores/analytics';
import { supabase } from '../../lib/supabase';

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date('2026-07-12T16:00:00.000Z'));
  mockSession = { access_token: 'test-token' };
  mockInvokeError = null;
  mockBuilders = {};
  mockTableResults = {
    daily_signature_stats: {
      data: [
        {
          day: '2026-07-12',
          signature_id: 'sig_123',
          opens: 100,
          unique_opens: 80,
          clicks: 50,
          unique_clicks: 40,
          banner_impressions: 12,
          dynamic_impressions: 7,
          top_links: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
          device_breakdown: [{ name: 'mobile', count: 60 }],
          email_client_breakdown: [{ name: 'Gmail', count: 45 }],
          geo_breakdown: [{ name: 'US', count: 50 }],
          banner_performance: [
            { id: 'banner_1', prompt: 'Launch banner', impressions: 200, clicks: 20, ctr: 10 },
          ],
          recomputed_at: '2026-07-12T08:00:00.000Z',
        },
      ],
      error: null,
    },
    analytics_events: {
      data: [
        {
          id: 'evt_1',
          signature_id: 'sig_123',
          event_type: 'open',
          created_at: '2026-07-12T10:00:00.000Z',
          recipient_hash: 'open_1',
          device_type: 'desktop',
          email_client: 'Gmail',
          country: 'US',
        },
        {
          id: 'evt_2',
          signature_id: 'sig_123',
          event_type: 'click',
          created_at: '2026-07-12T10:05:00.000Z',
          recipient_hash: 'click_1',
          device_type: 'desktop',
          email_client: 'Gmail',
          country: 'US',
          destination_url: 'https://example.com',
        },
      ],
      error: null,
    },
  };

  jest.clearAllMocks();
  useAnalyticsStore.setState({
    summary: null,
    selectedSignatureId: null,
    dateRange: 30,
    isLoading: false,
    error: null,
  });
});

afterEach(() => {
  jest.useRealTimers();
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
    it('invokes daily aggregation and loads summary from daily_signature_stats', async () => {
      useAnalyticsStore.getState().setSignatureFilter('sig_123');

      await useAnalyticsStore.getState().loadSummary();

      expect(supabase.functions.invoke).toHaveBeenCalledWith('compute-daily-agg', {
        body: {
          start_date: '2026-06-13',
          end_date: '2026-07-12',
          signature_id: 'sig_123',
        },
      });
      expect(supabase.from).toHaveBeenCalledWith('daily_signature_stats');
      expect(mockBuilders.daily_signature_stats[0].eq).toHaveBeenCalledWith(
        'signature_id',
        'sig_123'
      );

      const state = useAnalyticsStore.getState();
      expect(state.error).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.summary).not.toBeNull();
      expect(state.summary!.totals).toMatchObject({
        opens: 100,
        uniqueOpens: 80,
        clicks: 50,
        uniqueClicks: 40,
        bannerImpressions: 12,
        dynamicImpressions: 7,
      });
      expect(state.summary!.topLinks).toEqual([
        { url: 'https://example.com', label: 'Example', clicks: 25 },
      ]);
      expect(state.summary!.reconciliation).toMatchObject({
        source: 'daily_signature_stats',
        rangeStart: '2026-06-13',
        rangeEnd: '2026-07-12',
        aggregateRows: 1,
        lastComputedAt: '2026-07-12T08:00:00.000Z',
      });
    });

    it('falls back to raw analytics events when aggregate reads fail', async () => {
      mockTableResults.daily_signature_stats = {
        data: null,
        error: { message: 'daily stats unavailable' },
      };

      await useAnalyticsStore.getState().loadSummary();

      expect(supabase.functions.invoke).toHaveBeenCalledWith('compute-daily-agg', {
        body: {
          start_date: '2026-06-13',
          end_date: '2026-07-12',
          signature_id: null,
        },
      });
      expect(supabase.from).toHaveBeenCalledWith('analytics_events');

      const state = useAnalyticsStore.getState();
      expect(state.error).toBeNull();
      expect(state.summary!.totals).toMatchObject({
        opens: 1,
        uniqueOpens: 1,
        clicks: 1,
        uniqueClicks: 1,
      });
      expect(state.summary!.reconciliation).toMatchObject({
        source: 'raw_events',
        rawEventRows: 2,
      });
      expect(state.summary!.reconciliation!.note).toContain('daily stats unavailable');
    });

    it('sets error when not authenticated', async () => {
      mockSession = null;

      await useAnalyticsStore.getState().loadSummary();

      expect(useAnalyticsStore.getState().error).toBe('Not authenticated');
      expect(useAnalyticsStore.getState().summary).toBeNull();
      expect(supabase.functions.invoke).not.toHaveBeenCalled();
    });

    it('sets error when aggregate and raw fallback reads both fail', async () => {
      mockTableResults.daily_signature_stats = {
        data: null,
        error: { message: 'daily stats unavailable' },
      };
      mockTableResults.analytics_events = {
        data: null,
        error: { message: 'raw events unavailable' },
      };
      mockTableResults.signature_analytics_events = {
        data: null,
        error: { message: 'signature analytics unavailable' },
      };
      mockTableResults.signature_events = {
        data: null,
        error: { message: 'signature events unavailable' },
      };

      await useAnalyticsStore.getState().loadSummary();

      expect(useAnalyticsStore.getState().summary).toBeNull();
      expect(useAnalyticsStore.getState().error).toContain('daily stats unavailable');
      expect(useAnalyticsStore.getState().error).toContain('signature events unavailable');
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
