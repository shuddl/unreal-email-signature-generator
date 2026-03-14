import {
  buildCacheExpiryIso,
  isBlockedDomain,
  isCacheValid,
  parseEnrichRequestBody,
} from '../../supabase/functions/enrich/contracts';

describe('enrich contracts', () => {
  describe('isBlockedDomain', () => {
    it('blocks private and localhost-style domains', () => {
      expect(isBlockedDomain('localhost')).toBe(true);
      expect(isBlockedDomain('127.0.0.1.nip.io')).toBe(true);
      expect(isBlockedDomain('10.0.0.12')).toBe(true);
      expect(isBlockedDomain('192.168.1.100')).toBe(true);
    });

    it('allows public domains', () => {
      expect(isBlockedDomain('example.com')).toBe(false);
      expect(isBlockedDomain('subdomain.company.io')).toBe(false);
    });
  });

  describe('parseEnrichRequestBody', () => {
    it('returns INVALID_EMAIL when body is missing/invalid', () => {
      expect(parseEnrichRequestBody(null)).toEqual({
        error: 'Invalid email',
        code: 'INVALID_EMAIL',
        status: 400,
      });
      expect(parseEnrichRequestBody({ email: 'bad-email' })).toEqual({
        error: 'Invalid email',
        code: 'INVALID_EMAIL',
        status: 400,
      });
    });

    it('returns BLOCKED_DOMAIN for blocked domains', () => {
      expect(parseEnrichRequestBody({ email: 'user@127.0.0.1.nip.io' })).toEqual({
        error: 'Invalid domain',
        code: 'BLOCKED_DOMAIN',
        status: 400,
      });
    });

    it('returns normalized body for valid emails', () => {
      expect(parseEnrichRequestBody({ email: '  USER@Example.com  ' })).toEqual({
        email: 'user@example.com',
        domain: 'example.com',
        baseUrl: 'https://example.com',
      });
    });
  });

  describe('cache helpers', () => {
    it('validates unexpired timestamps and rejects expired/invalid values', () => {
      const now = new Date('2026-03-12T00:00:00.000Z');
      expect(isCacheValid('2026-03-13T00:00:00.000Z', now)).toBe(true);
      expect(isCacheValid('2026-03-11T00:00:00.000Z', now)).toBe(false);
      expect(isCacheValid('not-a-date', now)).toBe(false);
      expect(isCacheValid(undefined, now)).toBe(false);
    });

    it('builds expected 30-day cache expiry', () => {
      const now = new Date('2026-03-12T00:00:00.000Z');
      expect(buildCacheExpiryIso(now, 30)).toBe('2026-04-11T00:00:00.000Z');
      expect(buildCacheExpiryIso(now, 1)).toBe('2026-03-13T00:00:00.000Z');
    });
  });
});
