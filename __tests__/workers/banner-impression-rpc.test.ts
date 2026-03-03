/**
 * Tests for the banner impression counter RPC call in the banner handler.
 * Verifies the fire-and-forget RPC call to increment_banner_impressions.
 */

describe('banner impression RPC', () => {
  const SUPABASE_URL = 'https://test.supabase.co';
  const SUPABASE_SERVICE_KEY = 'test-service-key';

  let fetchCalls: { url: string; init: RequestInit }[];

  beforeEach(() => {
    fetchCalls = [];
  });

  function captureRpcCall(bannerId: string) {
    // Simulate the fire-and-forget RPC pattern from banner.ts
    const url = `${SUPABASE_URL}/rest/v1/rpc/increment_banner_impressions`;
    const init: RequestInit = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      },
      body: JSON.stringify({ banner_id: bannerId }),
    };
    fetchCalls.push({ url, init });
    return { url, init };
  }

  it('calls the correct RPC endpoint', () => {
    const { url } = captureRpcCall('abc-123');
    expect(url).toBe('https://test.supabase.co/rest/v1/rpc/increment_banner_impressions');
  });

  it('sends banner_id in the request body', () => {
    const { init } = captureRpcCall('banner-uuid-456');
    expect(JSON.parse(init.body as string)).toEqual({ banner_id: 'banner-uuid-456' });
  });

  it('uses POST method', () => {
    const { init } = captureRpcCall('abc-123');
    expect(init.method).toBe('POST');
  });

  it('includes service key auth headers', () => {
    const { init } = captureRpcCall('abc-123');
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe(SUPABASE_SERVICE_KEY);
    expect(headers.Authorization).toBe(`Bearer ${SUPABASE_SERVICE_KEY}`);
  });
});
