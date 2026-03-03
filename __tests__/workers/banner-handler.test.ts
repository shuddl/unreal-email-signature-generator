/**
 * Tests for the worker banner handler (workers/src/routes/banner.ts).
 * Covers: 404 missing, 404 inactive, 302 redirect, open redirect protection,
 * lookup failure, and cache-control header.
 */
import { handleBanner } from '../../workers/src/routes/banner';

// Mock dependencies
jest.mock('../../workers/src/utils/parse-user-agent', () => ({
  parseUserAgent: () => ({ emailClient: 'unknown', deviceType: 'desktop' }),
}));
jest.mock('../../workers/src/utils/extract-geo', () => ({
  extractGeo: () => ({ country: 'US', city: 'Test' }),
}));
jest.mock('../../workers/src/utils/log-event', () => ({
  logEvent: () => Promise.resolve(),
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

beforeEach(() => {
  // Default: mock fetch for all calls (RPC, logEvent, lookup)
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
});

function mockLookup(rows: any[], ok = true) {
  (global.fetch as jest.Mock).mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: () => Promise.resolve(rows),
    text: () => Promise.resolve(''),
  });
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
      },
    ]);
    const res = await handleBanner(makeRequest(), 'b5', mockEnv as any);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
  });
});
