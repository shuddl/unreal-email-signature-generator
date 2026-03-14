import {
  buildQueueRows,
  isValidIsoTimestamp,
  parseEvents,
  sanitizeEmail,
} from '../../supabase/functions/sync-crm-events/contracts';

describe('sync-crm-events contract helpers', () => {
  describe('sanitizeEmail', () => {
    it('normalizes email to lowercase and trims whitespace', () => {
      expect(sanitizeEmail('  User.Name+tag@Example.COM  ')).toBe('user.name+tag@example.com');
    });

    it('rejects invalid email values', () => {
      expect(sanitizeEmail('not-an-email')).toBeNull();
      expect(sanitizeEmail('')).toBeNull();
      expect(sanitizeEmail(undefined)).toBeNull();
    });
  });

  describe('isValidIsoTimestamp', () => {
    it('accepts valid timestamp strings', () => {
      expect(isValidIsoTimestamp('2026-03-12T08:00:00.000Z')).toBe(true);
    });

    it('rejects invalid timestamp values', () => {
      expect(isValidIsoTimestamp('not-a-date')).toBe(false);
      expect(isValidIsoTimestamp(undefined)).toBe(false);
    });
  });

  describe('parseEvents', () => {
    it('returns rejected when events is not an array', () => {
      const parsed = parseEvents({ bad: true });
      expect(parsed.valid).toHaveLength(0);
      expect(parsed.rejected).toEqual([{ index: -1, reason: 'events must be an array' }]);
    });

    it('parses valid events and normalizes fields', () => {
      const parsed = parseEvents([
        {
          type: 'open',
          signatureId: ' sig-1 ',
          recipientEmail: '  TEST@Example.com ',
          timestamp: '2026-03-12T00:00:00.000Z',
          linkUrl: 'https://example.com/path',
        },
        {
          type: 'click',
          signatureId: 'sig-2',
          timestamp: '2026-03-12T01:00:00.000Z',
          linkUrl: 'http://example.com/cta',
        },
      ]);

      expect(parsed.rejected).toHaveLength(0);
      expect(parsed.valid).toHaveLength(2);
      expect(parsed.valid[0]).toMatchObject({
        type: 'open',
        signatureId: 'sig-1',
        recipientEmail: 'test@example.com',
        linkUrl: 'https://example.com/path',
      });
      expect(parsed.valid[1]).toMatchObject({
        type: 'click',
        signatureId: 'sig-2',
        linkUrl: 'http://example.com/cta',
      });
      expect(parsed.valid[0].timestamp).toBe('2026-03-12T00:00:00.000Z');
    });

    it('rejects invalid recipientEmail and linkUrl', () => {
      const parsed = parseEvents([
        {
          type: 'open',
          signatureId: 'sig-1',
          recipientEmail: 'invalid',
          timestamp: '2026-03-12T00:00:00.000Z',
        },
        {
          type: 'click',
          signatureId: 'sig-2',
          timestamp: '2026-03-12T01:00:00.000Z',
          linkUrl: 'javascript:alert(1)',
        },
      ]);

      expect(parsed.valid).toHaveLength(0);
      expect(parsed.rejected).toEqual([
        { index: 0, reason: 'recipientEmail is invalid' },
        { index: 1, reason: 'linkUrl must be a valid http(s) URL' },
      ]);
    });

    it('rejects non-object events and missing required fields', () => {
      const parsed = parseEvents([
        null,
        { type: 'open', timestamp: '2026-03-12T00:00:00.000Z' },
        { type: 'click', signatureId: 'sig-3', timestamp: 'bad' },
      ]);

      expect(parsed.valid).toHaveLength(0);
      expect(parsed.rejected).toEqual([
        { index: 0, reason: 'event must be an object' },
        { index: 1, reason: 'signatureId is required' },
        { index: 2, reason: 'timestamp must be a valid ISO date string' },
      ]);
    });
  });

  describe('buildQueueRows', () => {
    it('maps validated events to pending queue rows', () => {
      const rows = buildQueueRows('user-1', 'integration-1', [
        {
          type: 'open',
          signatureId: 'sig-1',
          timestamp: '2026-03-12T00:00:00.000Z',
        },
      ]);

      expect(rows).toEqual([
        {
          user_id: 'user-1',
          integration_id: 'integration-1',
          event_type: 'open',
          payload: {
            type: 'open',
            signatureId: 'sig-1',
            timestamp: '2026-03-12T00:00:00.000Z',
          },
          status: 'pending',
        },
      ]);
    });
  });
});
