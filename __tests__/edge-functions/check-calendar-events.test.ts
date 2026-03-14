import {
  buildWindow,
  normalizeCalendarIntegrations,
  normalizeCalendlyItems,
  normalizeGoogleCalendarItems,
} from '../../supabase/functions/check-calendar-events/contracts';

describe('check-calendar-events contracts', () => {
  describe('buildWindow', () => {
    it('builds a default 48-hour ISO window', () => {
      const now = new Date('2026-03-12T00:00:00.000Z');
      const window = buildWindow(now);
      expect(window.minIso).toBe('2026-03-12T00:00:00.000Z');
      expect(window.maxIso).toBe('2026-03-14T00:00:00.000Z');
    });

    it('supports custom hour windows', () => {
      const now = new Date('2026-03-12T00:00:00.000Z');
      const window = buildWindow(now, 24);
      expect(window.maxIso).toBe('2026-03-13T00:00:00.000Z');
    });
  });

  describe('normalizeGoogleCalendarItems', () => {
    it('filters unnamed events and maps provider-specific shape', () => {
      const nowIso = '2026-03-12T00:00:00.000Z';
      const events = normalizeGoogleCalendarItems(
        [
          {
            id: 'evt-1',
            summary: 'Demo Call',
            start: { dateTime: '2026-03-12T10:00:00.000Z' },
          },
          {
            summary: 'All-day Event',
            start: { date: '2026-03-13' },
          },
          {
            id: 'missing-summary',
            start: { dateTime: '2026-03-13T12:00:00.000Z' },
          },
        ],
        nowIso,
        () => 'generated-id'
      );

      expect(events).toEqual([
        {
          id: 'evt-1',
          name: 'Demo Call',
          startTime: '2026-03-12T10:00:00.000Z',
          provider: 'google_calendar',
        },
        {
          id: 'generated-id',
          name: 'All-day Event',
          startTime: '2026-03-13',
          provider: 'google_calendar',
        },
      ]);
    });
  });

  describe('normalizeCalendlyItems', () => {
    it('filters unnamed events and maps provider-specific shape', () => {
      const nowIso = '2026-03-12T00:00:00.000Z';
      const events = normalizeCalendlyItems(
        [
          {
            uri: 'https://api.calendly.com/scheduled_events/1',
            name: 'Intro Meeting',
            start_time: '2026-03-12T18:00:00.000Z',
          },
          {
            name: 'Fallback Start',
          },
          {
            uri: 'missing-name',
          },
        ],
        nowIso,
        () => 'generated-calendly-id'
      );

      expect(events).toEqual([
        {
          id: 'https://api.calendly.com/scheduled_events/1',
          name: 'Intro Meeting',
          startTime: '2026-03-12T18:00:00.000Z',
          provider: 'calendly',
        },
        {
          id: 'generated-calendly-id',
          name: 'Fallback Start',
          startTime: '2026-03-12T00:00:00.000Z',
          provider: 'calendly',
        },
      ]);
    });
  });

  describe('normalizeCalendarIntegrations', () => {
    it('keeps only integrations with valid provider and access token', () => {
      const rows = normalizeCalendarIntegrations([
        {
          id: 'int-1',
          provider: 'google_calendar',
          config: {
            accessToken: 'token-1',
            refreshToken: 'refresh-1',
            expiresAt: '2026-03-12T00:00:00.000Z',
          },
        },
        {
          id: 'int-2',
          provider: 'calendly',
          config: {
            accessToken: 'token-2',
          },
        },
        {
          id: 'bad-provider',
          provider: 'hubspot',
          config: { accessToken: 'x' },
        },
        {
          id: 'missing-token',
          provider: 'google_calendar',
          config: {},
        },
      ]);

      expect(rows).toEqual([
        {
          id: 'int-1',
          provider: 'google_calendar',
          accessToken: 'token-1',
          refreshToken: 'refresh-1',
          expiresAt: '2026-03-12T00:00:00.000Z',
        },
        {
          id: 'int-2',
          provider: 'calendly',
          accessToken: 'token-2',
          refreshToken: null,
          expiresAt: null,
        },
      ]);
    });
  });
});
