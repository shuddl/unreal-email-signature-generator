import {
  buildEnrichmentResult,
  normalizeEnrichmentIntegrations,
  parseRecipientEmail,
  sanitizeRecipientEmail,
  toCompanySize,
} from '../../supabase/functions/enrich-contact/contracts';

describe('enrich-contact contracts', () => {
  describe('sanitizeRecipientEmail', () => {
    it('normalizes a valid email to lowercase', () => {
      expect(sanitizeRecipientEmail('  USER.Name+tag@Example.COM ')).toBe(
        'user.name+tag@example.com'
      );
    });

    it('rejects invalid values', () => {
      expect(sanitizeRecipientEmail('not-an-email')).toBeNull();
      expect(sanitizeRecipientEmail('')).toBeNull();
      expect(sanitizeRecipientEmail(undefined)).toBeNull();
    });
  });

  describe('parseRecipientEmail', () => {
    it('returns INVALID_BODY when body is not an object', () => {
      const parsed = parseRecipientEmail(null);
      expect(parsed).toEqual({
        error: 'Invalid request body',
        code: 'INVALID_BODY',
        status: 400,
      });
    });

    it('returns INVALID_RECIPIENT_EMAIL when recipientEmail is invalid', () => {
      const parsed = parseRecipientEmail({ recipientEmail: 'invalid' });
      expect(parsed).toEqual({
        error: 'Invalid or missing recipientEmail',
        code: 'INVALID_RECIPIENT_EMAIL',
        status: 400,
      });
    });

    it('returns normalized recipientEmail when valid', () => {
      const parsed = parseRecipientEmail({ recipientEmail: '  TEST@Example.com ' });
      expect(parsed).toEqual({ recipientEmail: 'test@example.com' });
    });
  });

  describe('normalizeEnrichmentIntegrations', () => {
    it('returns normalized rows for linkedin and clearbit with apiKey', () => {
      const normalized = normalizeEnrichmentIntegrations([
        {
          provider: 'linkedin',
          config: { apiKey: ' key-1 ', autoEnrich: true },
        },
        {
          provider: 'clearbit',
          config: { apiKey: 'key-2' },
        },
      ]);

      expect(normalized).toEqual([
        { provider: 'linkedin', apiKey: 'key-1', autoEnrich: true },
        { provider: 'clearbit', apiKey: 'key-2', autoEnrich: false },
      ]);
    });

    it('filters unsupported providers and missing apiKey values', () => {
      const normalized = normalizeEnrichmentIntegrations([
        { provider: 'hubspot', config: { apiKey: 'x' } },
        { provider: 'linkedin', config: {} },
        { provider: 'clearbit', config: { apiKey: ' ' } },
        null,
      ]);

      expect(normalized).toEqual([]);
    });

    it('returns empty array for non-array inputs', () => {
      expect(normalizeEnrichmentIntegrations(null)).toEqual([]);
      expect(normalizeEnrichmentIntegrations({})).toEqual([]);
    });
  });

  describe('toCompanySize', () => {
    it('maps employee counts into expected buckets', () => {
      expect(toCompanySize(1)).toBe('1-10');
      expect(toCompanySize(10)).toBe('11-50');
      expect(toCompanySize(50)).toBe('51-200');
      expect(toCompanySize(200)).toBe('201-1000');
      expect(toCompanySize(1000)).toBe('1000+');
    });

    it('returns undefined for invalid values', () => {
      expect(toCompanySize(0)).toBeUndefined();
      expect(toCompanySize(-1)).toBeUndefined();
      expect(toCompanySize('100')).toBeUndefined();
      expect(toCompanySize(undefined)).toBeUndefined();
    });
  });

  describe('buildEnrichmentResult', () => {
    it('creates a stable response envelope', () => {
      const result = buildEnrichmentResult(
        'test@example.com',
        'linkedin',
        { fullName: 'Test User' },
        '2026-03-12T12:00:00.000Z'
      );

      expect(result).toEqual({
        email: 'test@example.com',
        provider: 'linkedin',
        enrichedAt: '2026-03-12T12:00:00.000Z',
        fullName: 'Test User',
      });
    });
  });
});
