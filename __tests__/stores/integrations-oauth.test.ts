// Real client IDs are required because the OAuth URL builder now refuses
// to construct a URL with an empty client_id. lib/constants/config.ts
// captures process.env at module load, so the values must be set before
// require() runs the chain.
process.env.EXPO_PUBLIC_HUBSPOT_CLIENT_ID = 'test-hubspot-client-id';
process.env.EXPO_PUBLIC_SALESFORCE_CLIENT_ID = 'test-salesforce-client-id';
process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = 'test-google-client-id';

const { useIntegrationStore } =
  require('../../lib/stores/integrations') as typeof import('../../lib/stores/integrations');
const { supabase } = require('../../lib/supabase') as typeof import('../../lib/supabase');
import type { CrmConfig, OAuthTokens } from '../../lib/types/integration';

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    functions: { invoke: jest.fn() },
    auth: { getUser: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockInvoke = supabase.functions.invoke as jest.Mock;
const mockGetUser = supabase.auth.getUser as jest.Mock;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const sampleOAuthTokens: OAuthTokens = {
  accessToken: 'hs-access-token',
  refreshToken: 'hs-refresh-token',
  expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
};

const sampleCrmConfig: CrmConfig = {
  oauthTokens: sampleOAuthTokens,
  syncEvents: ['open', 'click'],
};

const sampleHubSpotRow = {
  id: 'int-hs-1',
  provider: 'hubspot',
  status: 'active',
  config: sampleCrmConfig,
  last_sync_at: null,
  error_message: null,
  created_at: '2026-03-04T00:00:00Z',
};

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  useIntegrationStore.setState({
    integrations: [],
    isLoading: false,
    error: null,
  });
  jest.clearAllMocks();
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('IntegrationStore — OAuth', () => {
  // ── startOAuthFlow ─────────────────────────────────────────────────────────

  describe('startOAuthFlow', () => {
    it('returns a HubSpot authorization URL containing the correct base and scope', () => {
      const url = useIntegrationStore.getState().startOAuthFlow('hubspot');

      expect(url).toContain('app.hubspot.com/oauth/authorize');
      expect(url).toContain('crm.objects.contacts.write');
      expect(url).toContain('crm.objects.contacts.read');
      // Deep-link redirect is embedded.
      expect(url).toContain(encodeURIComponent('emailsiggy://oauth-callback'));
    });

    it('returns a Salesforce authorization URL containing the correct base and scope', () => {
      const url = useIntegrationStore.getState().startOAuthFlow('salesforce');

      expect(url).toContain('login.salesforce.com/services/oauth2/authorize');
      expect(url).toContain('response_type=code');
      expect(url).toContain(encodeURIComponent('emailsiggy://oauth-callback'));
      expect(url).toContain('scope=api');
    });

    it('returns different URLs for hubspot vs salesforce', () => {
      const hsUrl = useIntegrationStore.getState().startOAuthFlow('hubspot');
      const sfUrl = useIntegrationStore.getState().startOAuthFlow('salesforce');

      expect(hsUrl).not.toBe(sfUrl);
    });
  });

  // ── completeOAuthFlow ──────────────────────────────────────────────────────

  describe('completeOAuthFlow', () => {
    it('calls the oauth-callback edge function with the correct payload', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockInvoke.mockResolvedValue({
        data: { success: true, integrationId: 'int-hs-1' },
        error: null,
      });

      // loadIntegrations is called after a successful OAuth — mock its chain.
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [sampleHubSpotRow], error: null }),
        }),
      });

      await useIntegrationStore.getState().completeOAuthFlow('hubspot', 'auth-code-123');

      expect(mockInvoke).toHaveBeenCalledWith('oauth-callback', {
        body: { provider: 'hubspot', code: 'auth-code-123', userId: 'user-1' },
      });
    });

    it('reloads integrations after a successful OAuth exchange', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockInvoke.mockResolvedValue({
        data: { success: true, integrationId: 'int-hs-1' },
        error: null,
      });

      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [sampleHubSpotRow], error: null }),
        }),
      });

      await useIntegrationStore.getState().completeOAuthFlow('hubspot', 'auth-code-123');

      // loadIntegrations populates the store.
      const { integrations } = useIntegrationStore.getState();
      expect(integrations).toHaveLength(1);
      expect(integrations[0].provider).toBe('hubspot');
    });

    it('sets error when not authenticated', async () => {
      mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

      await useIntegrationStore.getState().completeOAuthFlow('hubspot', 'auth-code-123');

      expect(useIntegrationStore.getState().error).toBe('Not authenticated');
      expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('sets error when the edge function returns a failure', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockInvoke.mockResolvedValue({
        data: { success: false, error: 'Invalid OAuth code' },
        error: null,
      });

      await useIntegrationStore.getState().completeOAuthFlow('salesforce', 'bad-code');

      expect(useIntegrationStore.getState().error).toBe('Invalid OAuth code');
    });

    it('sets error when the edge function invocation itself fails', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockInvoke.mockResolvedValue({ data: null, error: { message: 'Network error' } });

      await useIntegrationStore.getState().completeOAuthFlow('hubspot', 'auth-code-123');

      expect(useIntegrationStore.getState().error).toBe('Network error');
    });
  });

  // ── syncEvents ─────────────────────────────────────────────────────────────

  describe('syncEvents', () => {
    const seedIntegration = () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'int-hs-1',
            provider: 'hubspot',
            status: 'active',
            config: sampleCrmConfig,
            lastSyncAt: null,
            errorMessage: null,
            createdAt: '2026-03-04T00:00:00Z',
          },
        ],
      });
    };

    it('calls the sync-crm-events edge function with the correct payload', async () => {
      seedIntegration();
      mockInvoke.mockResolvedValue({ data: { success: true, synced: 1 }, error: null });

      const events = [
        { type: 'open' as const, signatureId: 'sig-1', timestamp: '2026-03-04T10:00:00Z' },
      ];

      await useIntegrationStore.getState().syncEvents('int-hs-1', events);

      expect(mockInvoke).toHaveBeenCalledWith('sync-crm-events', {
        body: { integrationId: 'int-hs-1', events },
      });
    });

    it('updates lastSyncAt in state after a successful sync', async () => {
      seedIntegration();
      mockInvoke.mockResolvedValue({ data: { success: true, synced: 2 }, error: null });

      const before = useIntegrationStore.getState().integrations[0].lastSyncAt;
      expect(before).toBeNull();

      await useIntegrationStore
        .getState()
        .syncEvents('int-hs-1', [
          { type: 'click' as const, signatureId: 'sig-2', timestamp: '2026-03-04T11:00:00Z' },
        ]);

      const after = useIntegrationStore.getState().integrations[0].lastSyncAt;
      expect(after).not.toBeNull();
      expect(new Date(after!).getTime()).toBeGreaterThan(Date.now() - 5000);
    });

    it('sets error when sync invocation fails', async () => {
      seedIntegration();
      mockInvoke.mockResolvedValue({ data: null, error: { message: 'Timeout' } });

      await useIntegrationStore
        .getState()
        .syncEvents('int-hs-1', [
          { type: 'open' as const, signatureId: 'sig-3', timestamp: '2026-03-04T12:00:00Z' },
        ]);

      expect(useIntegrationStore.getState().error).toBe('Timeout');
    });

    it('does not update lastSyncAt when sync response is not successful', async () => {
      seedIntegration();
      mockInvoke.mockResolvedValue({ data: { success: false, synced: 0 }, error: null });

      await useIntegrationStore
        .getState()
        .syncEvents('int-hs-1', [
          { type: 'open' as const, signatureId: 'sig-4', timestamp: '2026-03-04T13:00:00Z' },
        ]);

      // lastSyncAt unchanged — still null.
      expect(useIntegrationStore.getState().integrations[0].lastSyncAt).toBeNull();
    });
  });

  // ── CrmConfig stores OAuth tokens ──────────────────────────────────────────

  describe('CrmConfig OAuth token storage', () => {
    it('integration record reflects oauthTokens after load', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [sampleHubSpotRow], error: null }),
        }),
      });

      await useIntegrationStore.getState().loadIntegrations();

      const record = useIntegrationStore.getState().integrations[0];
      const config = record.config as CrmConfig;

      expect(config.oauthTokens).toBeDefined();
      expect(config.oauthTokens?.accessToken).toBe('hs-access-token');
      expect(config.oauthTokens?.refreshToken).toBe('hs-refresh-token');
    });

    it('isOAuthConnected is true when oauthTokens.accessToken is present', () => {
      const config: CrmConfig = {
        oauthTokens: sampleOAuthTokens,
        syncEvents: ['open'],
      };
      // Inline the helper logic the screen uses — no import needed.
      expect(!!config.oauthTokens?.accessToken).toBe(true);
    });

    it('isOAuthConnected is false when oauthTokens is absent (legacy API key record)', () => {
      const config: CrmConfig = {
        apiKey: 'legacy-key',
        syncEvents: ['open'],
      };
      expect(!!config.oauthTokens?.accessToken).toBe(false);
    });

    it('CrmConfig supports instanceUrl inside oauthTokens for Salesforce', () => {
      const sfTokens: OAuthTokens = {
        ...sampleOAuthTokens,
        instanceUrl: 'https://myorg.salesforce.com',
      };
      const sfConfig: CrmConfig = {
        oauthTokens: sfTokens,
        syncEvents: ['open', 'click'],
      };
      expect(sfConfig.oauthTokens?.instanceUrl).toBe('https://myorg.salesforce.com');
    });
  });
});

// ─── Calendar Intelligence Tests ──────────────────────────────────────────────

describe('IntegrationStore — Calendar', () => {
  describe('startOAuthFlow — google_calendar', () => {
    it('returns a Google Calendar authorization URL with correct scope and redirect', () => {
      const url = useIntegrationStore.getState().startOAuthFlow('google_calendar');
      expect(url).toContain('accounts.google.com/o/oauth2/v2/auth');
      expect(url).toContain('calendar.readonly');
      expect(url).toContain(encodeURIComponent('emailsiggy://oauth-callback'));
      // CSRF state is now a random token, not a literal provider name —
      // assert presence and minimum length instead of an exact value.
      const state = new URL(url).searchParams.get('state');
      expect(state).toBeTruthy();
      expect((state ?? '').length).toBeGreaterThanOrEqual(16);
      expect(url).toContain('access_type=offline');
    });
  });

  describe('checkCalendarEvents', () => {
    it('returns empty array when edge function returns no events', async () => {
      mockInvoke.mockResolvedValue({ data: { events: [] }, error: null });

      const results = await useIntegrationStore.getState().checkCalendarEvents();
      expect(results).toEqual([]);
    });

    it('returns empty array when edge function errors', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: { message: 'Unauthorized' } });

      const results = await useIntegrationStore.getState().checkCalendarEvents();
      expect(results).toEqual([]);
    });

    it('returns suggestions with keyword-matched banner', async () => {
      mockInvoke.mockResolvedValue({
        data: {
          events: [
            {
              id: 'evt-1',
              name: 'Product Demo',
              startTime: '2026-03-07T10:00:00Z',
              provider: 'google_calendar',
            },
          ],
        },
        error: null,
      });

      // Mock banners query (status=active) then signatures query (is_active=true)
      let callCount = 0;
      mockFrom.mockImplementation(() => {
        callCount++;
        const data =
          callCount === 1
            ? [{ id: 'banner-1', prompt: 'Demo Banner' }]
            : [{ id: 'sig-1', name: 'Sales Signature' }];
        return {
          select: jest.fn().mockReturnThis(),
          eq: jest.fn().mockResolvedValue({ data, error: null }),
        };
      });

      const results = await useIntegrationStore.getState().checkCalendarEvents();
      expect(results).toHaveLength(1);
      expect(results[0].eventName).toBe('Product Demo');
      // 'demo' from 'Product Demo' matches 'Demo Banner'
      expect(results[0].suggestedBannerName).toBe('Demo Banner');
      expect(results[0].eventProvider).toBe('google_calendar');
    });

    it('falls back to first banner/signature when no keyword match', async () => {
      mockInvoke.mockResolvedValue({
        data: {
          events: [
            {
              id: 'evt-2',
              name: 'Team Standup',
              startTime: '2026-03-07T09:00:00Z',
              provider: 'calendly',
            },
          ],
        },
        error: null,
      });

      let callCount = 0;
      mockFrom.mockImplementation(() => {
        callCount++;
        const data =
          callCount === 1
            ? [{ id: 'banner-default', prompt: 'Professional Banner' }]
            : [{ id: 'sig-default', name: 'Standard Signature' }];
        return {
          select: jest.fn().mockReturnThis(),
          eq: jest.fn().mockResolvedValue({ data, error: null }),
        };
      });

      const results = await useIntegrationStore.getState().checkCalendarEvents();
      expect(results).toHaveLength(1);
      // No keyword match → falls back to first available
      expect(results[0].suggestedBannerId).toBe('banner-default');
      expect(results[0].suggestedSignatureId).toBe('sig-default');
    });
  });
});
