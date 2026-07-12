/**
 * Tests for the worker banner handler (workers/src/routes/banner.ts).
 * Covers: 404 missing, 404 inactive, 302 redirect, open redirect protection,
 * lookup failure, cache-control header, and A/B variant resolution.
 */
import { handleBanner } from '../../workers/src/routes/banner';
import { logEvent } from '../../workers/src/utils/log-event';

// Mock dependencies
jest.mock('../../workers/src/utils/parse-user-agent', () => ({
  parseUserAgent: () => ({ emailClient: 'unknown', deviceType: 'desktop' }),
}));
jest.mock('../../workers/src/utils/extract-geo', () => ({
  extractGeo: () => ({ country: 'US', city: 'Test' }),
}));
jest.mock('../../workers/src/utils/log-event', () => ({
  logEvent: jest.fn(() => Promise.resolve()),
}));

const mockEnv = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_KEY: 'test-key',
  KV: {} as any,
  ASSETS: {} as any,
  UPLOAD_SECRET: 'test-upload-secret',
};

function makeRequest(): Request {
  return new Request('https://worker.test/b/test-id', {
    headers: { 'User-Agent': 'TestAgent' },
  });
}

// Save original fetch
const originalFetch = global.fetch;

let fetchCallIndex = 0;
let fetchResponses: { ok: boolean; status: number; data: any }[] = [];

beforeEach(() => {
  fetchCallIndex = 0;
  fetchResponses = [];
  (logEvent as jest.Mock).mockClear();
  global.fetch = jest.fn().mockImplementation(() => {
    const resp = fetchResponses[fetchCallIndex] ?? { ok: true, status: 200, data: [] };
    fetchCallIndex++;
    return Promise.resolve({
      ok: resp.ok,
      status: resp.status,
      json: () => Promise.resolve(resp.data),
      text: () => Promise.resolve(''),
    });
  });
});

afterEach(() => {
  global.fetch = originalFetch;
});

function mockLookup(rows: any[], ok = true) {
  fetchResponses = [{ ok, status: ok ? 200 : 500, data: rows }];
}

function mockLookupThenABVariants(primaryRows: any[], abRows: any[]) {
  fetchResponses = [
    { ok: true, status: 200, data: primaryRows },
    { ok: true, status: 200, data: abRows },
  ];
}

describe('handleBanner', () => {
  it('returns 404 when no banner rows found', async () => {
    mockLookup([]);
    const res = await handleBanner(makeRequest(), 'missing-id', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('returns 404 when banner is inactive', async () => {
    mockLookup([
      {
        id: 'b1',
        image_url: 'https://cdn.test/banner.png',
        is_active: false,
        signature_id: null,
        ab_variant: null,
        ab_test_id: null,
      },
    ]);
    const res = await handleBanner(makeRequest(), 'b1', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('returns 302 redirect with valid image URL', async () => {
    mockLookup([
      {
        id: 'b2',
        image_url: 'https://cdn.test/banner.png',
        is_active: true,
        signature_id: 'sig-1',
        ab_variant: null,
        ab_test_id: null,
      },
    ]);
    const res = await handleBanner(makeRequest(), 'b2', mockEnv as any);
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://cdn.test/banner.png');
  });

  it('returns 404 for javascript: protocol URL (open redirect protection)', async () => {
    mockLookup([
      {
        id: 'b3',
        image_url: 'javascript:alert(1)',
        is_active: true,
        signature_id: null,
        ab_variant: null,
        ab_test_id: null,
      },
    ]);
    const res = await handleBanner(makeRequest(), 'b3', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('returns 404 when lookup request fails', async () => {
    mockLookup([], false);
    const res = await handleBanner(makeRequest(), 'b4', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('sets Cache-Control header on 302 redirect', async () => {
    mockLookup([
      {
        id: 'b5',
        image_url: 'https://cdn.test/cached.png',
        is_active: true,
        signature_id: null,
        ab_variant: null,
        ab_test_id: null,
      },
    ]);
    const res = await handleBanner(makeRequest(), 'b5', mockEnv as any);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
  });

  it('resolves A/B variant when banner has ab_test_id', async () => {
    const variantA = {
      id: 'ba',
      image_url: 'https://cdn.test/variant-a.png',
      is_active: true,
      signature_id: null,
      ab_variant: 'A',
      ab_test_id: 'ab-test-1',
    };
    const variantB = {
      id: 'bb',
      image_url: 'https://cdn.test/variant-b.png',
      is_active: true,
      signature_id: null,
      ab_variant: 'B',
      ab_test_id: 'ab-test-1',
    };

    mockLookupThenABVariants([variantA], [variantA, variantB]);

    const res = await handleBanner(makeRequest(), 'ba', mockEnv as any);
    expect(res.status).toBe(302);
    // Should redirect to one of the two variants
    const location = res.headers.get('Location');
    expect(
      location === 'https://cdn.test/variant-a.png' ||
        location === 'https://cdn.test/variant-b.png'
    ).toBe(true);
  });

  it('falls back to original banner when A/B lookup fails', async () => {
    const bannerWithAB = {
      id: 'bx',
      image_url: 'https://cdn.test/original.png',
      is_active: true,
      signature_id: null,
      ab_variant: 'A',
      ab_test_id: 'ab-test-2',
    };

    fetchResponses = [
      { ok: true, status: 200, data: [bannerWithAB] },
      { ok: false, status: 500, data: [] }, // A/B lookup fails
    ];

    const res = await handleBanner(makeRequest(), 'bx', mockEnv as any);
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://cdn.test/original.png');
  });

  it('increments banner impressions via the increment_banner_impressions RPC', async () => {
    mockLookup([
      {
        id: 'b5',
        image_url: 'https://cdn.test/banner.png',
        is_active: true,
        signature_id: null,
        ab_variant: null,
        ab_test_id: null,
      },
    ]);

    await handleBanner(makeRequest(), 'b5', mockEnv as any);

    const calls = (global.fetch as jest.Mock).mock.calls;
    const rpcCall = calls.find(([url]) =>
      String(url).includes('/rest/v1/rpc/increment_banner_impressions')
    );
    expect(rpcCall).toBeDefined();
    expect(rpcCall![1].method).toBe('POST');
    expect(JSON.parse(rpcCall![1].body)).toEqual({ banner_id: 'b5' });
  });

  it('logs a banner_impression analytics event', async () => {
    mockLookup([
      {
        id: 'b5',
        image_url: 'https://cdn.test/banner.png',
        is_active: true,
        signature_id: 'sig-9',
        ab_variant: null,
        ab_test_id: null,
      },
    ]);

    await handleBanner(makeRequest(), 'b5', mockEnv as any);

    expect(logEvent).toHaveBeenCalledWith(
      mockEnv,
      expect.objectContaining({ eventType: 'banner_impression', bannerId: 'b5' })
    );
  });

  it('applies a scheduled campaign banner override without reinstall', async () => {
    fetchResponses = [
      // 1. original banner lookup
      {
        ok: true,
        status: 200,
        data: [
          {
            id: 'b6',
            image_url: 'https://cdn.test/original.png',
            is_active: true,
            signature_id: 'sig-1',
            ab_variant: null,
            ab_test_id: null,
          },
        ],
      },
      // 2. campaigns: an active one_time banner campaign pointing at b7
      {
        ok: true,
        status: 200,
        data: [
          {
            id: 'camp-1',
            content_type: 'banner',
            content_config: { bannerId: 'b7' },
            schedule_type: 'one_time',
            schedule_rules: {
              startDate: '2000-01-01T00:00:00Z',
              endDate: '2999-12-31T00:00:00Z',
            },
            status: 'active',
          },
        ],
      },
      // 3. scheduled banner b7 lookup
      {
        ok: true,
        status: 200,
        data: [
          {
            id: 'b7',
            image_url: 'https://cdn.test/scheduled.png',
            is_active: true,
            signature_id: 'sig-1',
            ab_variant: null,
            ab_test_id: null,
          },
        ],
      },
    ];

    const res = await handleBanner(makeRequest(), 'b6', mockEnv as any);

    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://cdn.test/scheduled.png');
  });
});
