import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import OnboardingScreen from '../../app/onboarding/index';
import { useSignatureStore } from '../../lib/stores/signatures';
import { useInstallStore } from '../../lib/stores/install';
import { useAnalyticsStore } from '../../lib/stores/analytics';
import { logEvent } from '../../workers/src/utils/log-event';
import * as Clipboard from 'expo-clipboard';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

jest.mock('../../lib/stores/plan', () => ({
  usePlanStore: {
    getState: jest.fn().mockReturnValue({
      canCreateSignature: jest.fn().mockReturnValue(true),
    }),
  },
}));

// A worker URL must be configured so signatures are tracked by default, which
// the launch-critical journey requires (and the install guard enforces).
jest.mock('../../lib/constants/config', () => ({
  Config: {
    supabase: { url: 'https://test.supabase.co', anonKey: 'test-anon' },
    cloudflare: { workerUrl: 'https://t.test.workers.dev' },
    revenueCat: { apiKey: 'test' },
    cdn: { iconsBase: 'https://cdn.test/icons' },
  },
}));

jest.mock('../../lib/supabase', () => {
  const mockSignatureRows: Record<string, unknown>[] = [];
  const mockAnalyticsEvents: Record<string, unknown>[] = [];
  let authSession: { access_token: string } | null = { access_token: 'session-token' };
  let authUser: { id: string } | null = { id: 'user_123' };
  const invokeErrorByFunction: Record<string, { message: string } | null> = {};
  const tableErrorByName: Record<string, { message: string } | null> = {};

  const buildSummary = (events: Record<string, unknown>[]) => {
    const opens = events.filter((e) => e.event_type === 'open');
    const clicks = events.filter((e) => e.event_type === 'click');
    const day = new Date().toISOString().slice(0, 10);

    return {
      totals: {
        opens: opens.length,
        uniqueOpens: opens.length,
        clicks: clicks.length,
        uniqueClicks: clicks.length,
      },
      dailySeries: [{ day, opens: opens.length, clicks: clicks.length }],
      topLinks: [{ url: 'https://example.com', label: 'Example', clicks: clicks.length }],
      deviceBreakdown: [{ name: 'desktop', count: events.length }],
      emailClientBreakdown: [{ name: 'Gmail', count: events.length }],
      geoBreakdown: [{ name: 'US', count: events.length }],
      bannerPerformance: [],
    };
  };

  const buildDailyRows = (events: Record<string, unknown>[], signatureId?: string | null) => {
    if (events.length === 0) return [];

    const summary = buildSummary(events);
    const day = new Date().toISOString().slice(0, 10);
    return [
      {
        day,
        signature_id: signatureId ?? String(events[0].signature_id),
        user_id: 'user_123',
        org_id: null,
        opens: summary.totals.opens,
        unique_opens: summary.totals.uniqueOpens,
        clicks: summary.totals.clicks,
        unique_clicks: summary.totals.uniqueClicks,
        banner_impressions: 0,
        dynamic_impressions: 0,
        top_links: summary.topLinks,
        device_breakdown: summary.deviceBreakdown,
        email_client_breakdown: summary.emailClientBreakdown,
        geo_breakdown: summary.geoBreakdown,
        banner_performance: [],
        raw_event_count: events.length,
        recomputed_at: new Date().toISOString(),
      },
    ];
  };

  const createAnalyticsBuilder = (
    table: string,
    resolveRows: (signatureId: string | null) => Record<string, unknown>[]
  ) => {
    type MockAnalyticsQueryResult = {
      data: Record<string, unknown>[] | null;
      error: { message: string } | null;
    };
    type MockAnalyticsBuilder = {
      select: jest.Mock<MockAnalyticsBuilder, []>;
      gte: jest.Mock<MockAnalyticsBuilder, [string, string]>;
      lte: jest.Mock<MockAnalyticsBuilder, [string, string]>;
      lt: jest.Mock<MockAnalyticsBuilder, [string, string]>;
      order: jest.Mock<MockAnalyticsBuilder, [string, { ascending: boolean }]>;
      limit: jest.Mock<MockAnalyticsBuilder, [number]>;
      eq: jest.Mock<MockAnalyticsBuilder, [string, string]>;
      then: Promise<MockAnalyticsQueryResult>['then'];
      catch: Promise<MockAnalyticsQueryResult>['catch'];
    };

    let signatureId: string | null = null;
    const builder = {} as MockAnalyticsBuilder;
    builder.select = jest.fn(() => builder);
    builder.gte = jest.fn((_column: string, _value: string) => builder);
    builder.lte = jest.fn((_column: string, _value: string) => builder);
    builder.lt = jest.fn((_column: string, _value: string) => builder);
    builder.order = jest.fn((_column: string, _options: { ascending: boolean }) => builder);
    builder.limit = jest.fn((_limit: number) => builder);
    builder.eq = jest.fn((column: string, value: string) => {
      if (column === 'signature_id') signatureId = value;
      return builder;
    });
    builder.then = (onFulfilled, onRejected) => {
      const tableError = tableErrorByName[table] ?? null;
      return Promise.resolve({
        data: tableError ? null : resolveRows(signatureId),
        error: tableError,
      }).then(onFulfilled, onRejected);
    };
    builder.catch = (onRejected) =>
      Promise.resolve({
        data: resolveRows(signatureId),
        error: tableErrorByName[table] ?? null,
      }).catch(onRejected);

    return builder;
  };

  return {
    supabase: {
      from: jest.fn((table: string) => {
        if (table === 'daily_signature_stats') {
          return createAnalyticsBuilder(table, (signatureId) => {
            const events = signatureId
              ? mockAnalyticsEvents.filter((e) => e.signature_id === signatureId)
              : mockAnalyticsEvents;
            return buildDailyRows(events, signatureId);
          });
        }

        if (
          table === 'analytics_events' ||
          table === 'signature_analytics_events' ||
          table === 'signature_events'
        ) {
          return createAnalyticsBuilder(table, (signatureId) =>
            signatureId
              ? mockAnalyticsEvents.filter((e) => e.signature_id === signatureId)
              : [...mockAnalyticsEvents]
          );
        }

        if (table === 'signature_versions') {
          return {
            insert: jest.fn().mockResolvedValue({ error: null }),
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                order: jest.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
            delete: jest.fn().mockReturnValue({
              in: jest.fn().mockResolvedValue({ error: null }),
            }),
          };
        }

        if (table === 'tracked_links') {
          return {
            upsert: jest.fn().mockResolvedValue({ error: null }),
          };
        }

        if (table === 'signatures') {
          return {
            insert: jest.fn().mockImplementation((row: Record<string, unknown>) => {
              const newRow = {
                id: `sig_${mockSignatureRows.length + 1}`,
                user_id: 'user_123',
                name: row.name ?? 'Untitled Signature',
                config: row.config,
                html: row.html ?? null,
                version: 1,
                is_default: false,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };
              mockSignatureRows.push(newRow);

              return {
                select: jest.fn().mockReturnValue({
                  single: jest.fn().mockResolvedValue({ data: newRow, error: null }),
                }),
              };
            }),
            select: jest.fn().mockReturnValue({
              order: jest.fn().mockResolvedValue({ data: [...mockSignatureRows], error: null }),
            }),
            update: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({ error: null }),
            }),
            delete: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({ error: null }),
            }),
          };
        }

        return {
          select: jest.fn().mockReturnValue({
            order: jest.fn().mockResolvedValue({ data: [], error: null }),
          }),
          insert: jest.fn().mockResolvedValue({ data: null, error: null }),
          update: jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({ error: null }),
          }),
          delete: jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({ error: null }),
          }),
        };
      }),
      auth: {
        getSession: jest.fn().mockImplementation(async () => ({ data: { session: authSession } })),
        getUser: jest.fn().mockImplementation(async () => ({
          data: { user: authUser },
          error: authSession ? null : { message: 'Not authenticated' },
        })),
      },
      functions: {
        invoke: jest.fn().mockImplementation((name: string, _payload?: { body?: unknown }) => {
          const invokeError = invokeErrorByFunction[name];
          if (invokeError) {
            return Promise.resolve({ data: null, error: invokeError });
          }

          if (name === 'send-test-email') {
            return Promise.resolve({ data: { success: true }, error: null });
          }

          if (name === 'compute-daily-agg') {
            return Promise.resolve({
              data: { ok: true, aggregate_rows_upserted: mockAnalyticsEvents.length },
              error: null,
            });
          }

          return Promise.resolve({ data: {}, error: null });
        }),
      },
    },
    __mock: {
      mockAnalyticsEvents,
      mockSignatureRows,
      setSession: (session: { access_token: string } | null) => {
        authSession = session;
        authUser = session ? { id: 'user_123' } : null;
      },
      setInvokeError: (name: string, message: string | null) => {
        invokeErrorByFunction[name] = message ? { message } : null;
      },
      clearInvokeErrors: () => {
        Object.keys(invokeErrorByFunction).forEach((name) => {
          invokeErrorByFunction[name] = null;
        });
      },
      setTableError: (name: string, message: string | null) => {
        tableErrorByName[name] = message ? { message } : null;
      },
      clearTableErrors: () => {
        Object.keys(tableErrorByName).forEach((name) => {
          tableErrorByName[name] = null;
        });
      },
    },
  };
});

describe('critical path e2e harness: onboarding → signature → install → analytics', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockReplace.mockReset();

    const { __mock } = require('../../lib/supabase');
    __mock.mockAnalyticsEvents.length = 0;
    __mock.mockSignatureRows.length = 0;
    __mock.setSession({ access_token: 'session-token' });
    __mock.clearInvokeErrors();
    __mock.clearTableErrors();

    useSignatureStore.setState({
      signatures: [],
      currentId: null,
      isLoading: false,
      error: null,
    });

    useInstallStore.setState({
      isCopying: false,
      isSendingTest: false,
      copyError: null,
      testEmailError: null,
    });

    useAnalyticsStore.setState({
      summary: null,
      selectedSignatureId: null,
      dateRange: 30,
      isLoading: false,
      error: null,
    });

    global.fetch = jest.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes('/rest/v1/analytics_events') && init?.method === 'POST') {
        const { __mock } = require('../../lib/supabase');
        __mock.mockAnalyticsEvents.push(JSON.parse(String(init.body)));
      }
      return {
        ok: true,
        status: 201,
        json: async () => ({}),
        text: async () => '',
      } as Response;
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('executes the launch-critical path deterministically', async () => {
    const { getByText } = render(<OnboardingScreen />);

    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('GET STARTED'));
    expect(mockReplace).toHaveBeenCalledWith('/');

    const signatureId = await useSignatureStore.getState().createSignature('Critical Path Sig');
    expect(signatureId).toBeTruthy();
    expect(useSignatureStore.getState().signatures).toHaveLength(1);

    // Tracking is on by default: the installed signature carries the open pixel.
    const createdSig = useSignatureStore.getState().signatures.find((s) => s.id === signatureId);
    expect(createdSig?.config.tracking?.enablePixel).toBe(true);
    expect(createdSig?.html).toContain(`https://t.test.workers.dev/o/${signatureId}`);

    await useInstallStore.getState().copySignatureHTML(signatureId);
    expect(Clipboard.setStringAsync).toHaveBeenCalled();
    expect(useInstallStore.getState().copyError).toBeNull();

    await useInstallStore.getState().sendTestEmail(signatureId);
    expect(useInstallStore.getState().testEmailError).toBeNull();

    const workerEnv = {
      SUPABASE_URL: 'https://test.supabase.co',
      SUPABASE_SERVICE_KEY: 'service-key',
    };

    await logEvent(workerEnv as any, {
      eventType: 'open',
      signatureId,
      userAgent: 'Mozilla/5.0',
      deviceType: 'desktop',
      emailClient: 'Gmail',
      country: 'US',
      city: 'SF',
    });

    await logEvent(workerEnv as any, {
      eventType: 'click',
      signatureId,
      linkId: 'link-1',
      userAgent: 'Mozilla/5.0',
      deviceType: 'desktop',
      emailClient: 'Gmail',
      country: 'US',
      city: 'SF',
    });

    useAnalyticsStore.getState().setSignatureFilter(signatureId);
    await useAnalyticsStore.getState().loadSummary();

    const summary = useAnalyticsStore.getState().summary;
    expect(summary).not.toBeNull();
    expect(summary!.totals.opens).toBe(1);
    expect(summary!.totals.clicks).toBe(1);
    expect(summary!.dailySeries.find((day) => day.opens === 1 && day.clicks === 1)).toMatchObject({
      opens: 1,
      clicks: 1,
    });
  });

  it('reports auth failure deterministically for install and analytics', async () => {
    const signatureId = await useSignatureStore.getState().createSignature('Auth Failure Sig');
    expect(signatureId).toBeTruthy();

    const { __mock } = require('../../lib/supabase');
    __mock.setSession(null);

    await useInstallStore.getState().sendTestEmail(signatureId);
    const installState = useInstallStore.getState();
    expect(installState.testEmailError).toBe('Not authenticated');
    expect(installState.isSendingTest).toBe(false);

    useAnalyticsStore.getState().setSignatureFilter(signatureId);
    await useAnalyticsStore.getState().loadSummary();

    const analyticsState = useAnalyticsStore.getState();
    expect(analyticsState.error).toBe('Not authenticated');
    expect(analyticsState.isLoading).toBe(false);
    expect(analyticsState.summary).toBeNull();
  });

  it('reports degraded backend errors deterministically for install and analytics', async () => {
    const signatureId = await useSignatureStore.getState().createSignature('Backend Failure Sig');
    expect(signatureId).toBeTruthy();

    const { __mock } = require('../../lib/supabase');
    __mock.setInvokeError('send-test-email', 'Gateway timeout');
    __mock.setInvokeError('compute-daily-agg', 'Analytics backend unavailable');
    __mock.setTableError('daily_signature_stats', 'Analytics backend unavailable');
    __mock.setTableError('analytics_events', 'Raw analytics unavailable');
    __mock.setTableError('signature_analytics_events', 'Raw analytics unavailable');
    __mock.setTableError('signature_events', 'Raw analytics unavailable');

    await useInstallStore.getState().sendTestEmail(signatureId);
    const installState = useInstallStore.getState();
    expect(installState.testEmailError).toBe('Gateway timeout');
    expect(installState.isSendingTest).toBe(false);

    useAnalyticsStore.getState().setSignatureFilter(signatureId);
    await useAnalyticsStore.getState().loadSummary();

    const analyticsState = useAnalyticsStore.getState();
    expect(analyticsState.error).toContain('Analytics backend unavailable');
    expect(analyticsState.error).toContain('Raw analytics unavailable');
    expect(analyticsState.isLoading).toBe(false);
    expect(analyticsState.summary).toBeNull();
  });
});
