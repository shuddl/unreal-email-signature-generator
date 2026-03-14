import {
  buildInsertIntegrationConfig,
  buildUpdatedIntegrationConfig,
  parseOAuthRequestBody,
} from '../../supabase/functions/oauth-callback/contracts';

describe('oauth-callback contracts', () => {
  describe('parseOAuthRequestBody', () => {
    it('rejects invalid body shapes', () => {
      expect(parseOAuthRequestBody(null)).toEqual({
        error: 'Missing required fields: provider, code, userId',
        code: 'INVALID_BODY',
        status: 400,
      });

      expect(parseOAuthRequestBody({ provider: 'hubspot', code: '', userId: 'u1' })).toEqual({
        error: 'Missing required fields: provider, code, userId',
        code: 'MISSING_REQUIRED_FIELDS',
        status: 400,
      });
    });

    it('rejects unsupported providers', () => {
      expect(
        parseOAuthRequestBody({ provider: 'not_supported', code: 'abc', userId: 'u1' })
      ).toEqual({
        error: 'Unsupported OAuth provider: not_supported',
        code: 'UNSUPPORTED_PROVIDER',
        status: 400,
      });
    });

    it('returns normalized payload for supported provider', () => {
      expect(
        parseOAuthRequestBody({
          provider: 'google_calendar',
          code: '  auth-code  ',
          userId: ' user-1 ',
        })
      ).toEqual({
        provider: 'google_calendar',
        code: 'auth-code',
        userId: 'user-1',
      });
    });
  });

  describe('buildUpdatedIntegrationConfig', () => {
    it('builds google calendar config with calendar fallback', () => {
      const config = buildUpdatedIntegrationConfig(
        'google_calendar',
        {},
        {
          accessToken: 'a',
          refreshToken: 'r',
          expiresAt: '2026-03-12T00:00:00.000Z',
        }
      );

      expect(config).toEqual({
        accessToken: 'a',
        refreshToken: 'r',
        expiresAt: '2026-03-12T00:00:00.000Z',
        calendarId: 'primary',
      });
    });

    it('builds CRM config with nested oauthTokens and optional instanceUrl', () => {
      const config = buildUpdatedIntegrationConfig(
        'salesforce',
        { existing: true },
        {
          accessToken: 'a',
          refreshToken: 'r',
          expiresAt: '2026-03-12T00:00:00.000Z',
          instanceUrl: 'https://example.my.salesforce.com',
        }
      );

      expect(config).toEqual({
        existing: true,
        oauthTokens: {
          accessToken: 'a',
          refreshToken: 'r',
          expiresAt: '2026-03-12T00:00:00.000Z',
          instanceUrl: 'https://example.my.salesforce.com',
        },
        instanceUrl: 'https://example.my.salesforce.com',
      });
    });
  });

  describe('buildInsertIntegrationConfig', () => {
    it('adds default syncEvents for CRM providers', () => {
      const insertConfig = buildInsertIntegrationConfig(
        'hubspot',
        { oauthTokens: { accessToken: 'a' } }
      );
      expect(insertConfig).toEqual({
        oauthTokens: { accessToken: 'a' },
        syncEvents: ['open', 'click'],
      });
    });

    it('preserves google calendar config unchanged', () => {
      const base = { accessToken: 'a', refreshToken: 'r', calendarId: 'primary' };
      expect(buildInsertIntegrationConfig('google_calendar', base)).toEqual(base);
    });
  });
});
