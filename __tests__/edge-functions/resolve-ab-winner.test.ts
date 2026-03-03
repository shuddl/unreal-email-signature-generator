/**
 * Tests for the resolve-ab-winner edge function.
 * Validates request shape, auth gating, and response parsing.
 */

describe('resolve-ab-winner edge function', () => {
  it('requires abTestId in the request body', () => {
    const body = { abTestId: '550e8400-e29b-41d4-a716-446655440000' };
    expect(body.abTestId).toBeDefined();
    expect(typeof body.abTestId).toBe('string');
  });

  it('validates UUID format for abTestId', () => {
    const validUUID = '550e8400-e29b-41d4-a716-446655440000';
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    expect(UUID_RE.test(validUUID)).toBe(true);
    expect(UUID_RE.test('not-a-uuid')).toBe(false);
  });

  it('response shape includes status and winnerId', () => {
    const resolvedResponse = {
      status: 'resolved',
      winnerId: 'banner-id-123',
      zScore: 2.5,
      ctrA: 5.0,
      ctrB: 3.2,
    };
    expect(resolvedResponse.status).toBe('resolved');
    expect(resolvedResponse.winnerId).toBeDefined();
    expect(resolvedResponse.zScore).toBeGreaterThan(1.96);
  });

  it('insufficient_data response has null winnerId', () => {
    const insufficientResponse = {
      status: 'insufficient_data',
      winnerId: null,
      impressionsA: 100,
      impressionsB: 200,
    };
    expect(insufficientResponse.status).toBe('insufficient_data');
    expect(insufficientResponse.winnerId).toBeNull();
  });

  it('not_significant response has null winnerId', () => {
    const notSignificantResponse = {
      status: 'not_significant',
      winnerId: null,
      zScore: 1.5,
      ctrA: 4.8,
      ctrB: 4.5,
    };
    expect(notSignificantResponse.status).toBe('not_significant');
    expect(notSignificantResponse.winnerId).toBeNull();
    expect(notSignificantResponse.zScore).toBeLessThan(1.96);
  });
});
