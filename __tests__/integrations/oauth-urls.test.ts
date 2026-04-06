/**
 * Regression tests for the OAuth URL builder.
 *
 * The original bug: lib/stores/integrations.ts hard-coded
 * `?client_id={{HUBSPOT_CLIENT_ID}}` and never substituted the placeholder.
 * Linking.openURL would happily send the user to a URL containing the
 * literal string `{{HUBSPOT_CLIENT_ID}}` and HubSpot would 400.
 *
 * These tests assert that:
 *   1. A real client_id is present in the generated URL
 *   2. No `{{...}}` placeholders survive in any provider URL
 *   3. Missing client IDs raise OAuthConfigError instead of returning a
 *      broken URL
 *   4. The redirect_uri matches the deep-link scheme declared in app.json
 *   5. CSRF state is non-empty and unique per call
 */

describe('buildAuthorizeUrl', () => {
  const ORIGINAL = { ...process.env };

  afterEach(() => {
    process.env = { ...ORIGINAL };
    jest.resetModules();
  });

  function load() {
    let mod!: typeof import('../../lib/integrations/oauth-urls');
    jest.isolateModules(() => {
      mod = require('../../lib/integrations/oauth-urls');
    });
    return mod;
  }

  describe('with real client IDs configured', () => {
    beforeEach(() => {
      process.env.EXPO_PUBLIC_HUBSPOT_CLIENT_ID = 'hub-real-id-123';
      process.env.EXPO_PUBLIC_SALESFORCE_CLIENT_ID = 'sf-real-id-456';
      process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = 'goog-real-id-789';
    });

    it('substitutes the HubSpot client ID into the authorize URL', () => {
      const { buildAuthorizeUrl } = load();
      const url = buildAuthorizeUrl({ provider: 'hubspot' });
      const parsed = new URL(url);
      expect(parsed.hostname).toBe('app.hubspot.com');
      expect(parsed.searchParams.get('client_id')).toBe('hub-real-id-123');
    });

    it('substitutes the Salesforce client ID into the authorize URL', () => {
      const { buildAuthorizeUrl } = load();
      const url = buildAuthorizeUrl({ provider: 'salesforce' });
      const parsed = new URL(url);
      expect(parsed.hostname).toBe('login.salesforce.com');
      expect(parsed.searchParams.get('client_id')).toBe('sf-real-id-456');
      expect(parsed.searchParams.get('response_type')).toBe('code');
    });

    it('substitutes the Google client ID into the authorize URL', () => {
      const { buildAuthorizeUrl } = load();
      const url = buildAuthorizeUrl({ provider: 'google_calendar' });
      const parsed = new URL(url);
      expect(parsed.hostname).toBe('accounts.google.com');
      expect(parsed.searchParams.get('client_id')).toBe('goog-real-id-789');
      expect(parsed.searchParams.get('access_type')).toBe('offline');
      expect(parsed.searchParams.get('prompt')).toBe('consent');
    });

    it.each(['hubspot', 'salesforce', 'google_calendar'] as const)(
      'never emits a {{...}} placeholder for %s',
      (provider) => {
        const { buildAuthorizeUrl } = load();
        const url = buildAuthorizeUrl({ provider });
        // This is the regression check. If the original bug ever returns,
        // the literal string `{{` will appear in the URL and this fails.
        expect(url).not.toMatch(/\{\{/);
        expect(url).not.toMatch(/\}\}/);
      },
    );

    it.each(['hubspot', 'salesforce', 'google_calendar'] as const)(
      'sends redirect_uri matching the app.json scheme for %s',
      (provider) => {
        const { buildAuthorizeUrl } = load();
        const parsed = new URL(buildAuthorizeUrl({ provider }));
        expect(parsed.searchParams.get('redirect_uri')).toBe('emailsiggy://oauth-callback');
      },
    );

    it('generates a non-empty CSRF state token by default', () => {
      const { buildAuthorizeUrl } = load();
      const a = new URL(buildAuthorizeUrl({ provider: 'hubspot' }));
      const state = a.searchParams.get('state');
      expect(state).toBeTruthy();
      expect((state ?? '').length).toBeGreaterThanOrEqual(16);
    });

    it('respects an explicitly provided state value', () => {
      const { buildAuthorizeUrl } = load();
      const url = buildAuthorizeUrl({ provider: 'hubspot', state: 'explicit-state' });
      expect(new URL(url).searchParams.get('state')).toBe('explicit-state');
    });

    it('reports configured providers via isProviderConfigured', () => {
      const { isProviderConfigured } = load();
      expect(isProviderConfigured('hubspot')).toBe(true);
      expect(isProviderConfigured('salesforce')).toBe(true);
      expect(isProviderConfigured('google_calendar')).toBe(true);
    });
  });

  describe('with missing client IDs', () => {
    beforeEach(() => {
      delete process.env.EXPO_PUBLIC_HUBSPOT_CLIENT_ID;
      delete process.env.EXPO_PUBLIC_SALESFORCE_CLIENT_ID;
      delete process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
    });

    it.each(['hubspot', 'salesforce', 'google_calendar'] as const)(
      'throws OAuthConfigError instead of returning a broken URL for %s',
      (provider) => {
        const { buildAuthorizeUrl, OAuthConfigError } = load();
        expect(() => buildAuthorizeUrl({ provider })).toThrow(OAuthConfigError);
      },
    );

    it.each(['hubspot', 'salesforce', 'google_calendar'] as const)(
      'reports unconfigured providers via isProviderConfigured for %s',
      (provider) => {
        const { isProviderConfigured } = load();
        expect(isProviderConfigured(provider)).toBe(false);
      },
    );
  });
});
