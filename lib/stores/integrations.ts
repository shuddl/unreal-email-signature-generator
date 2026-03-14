import { create } from 'zustand';
import { supabase } from '../supabase';
import type {
  IntegrationRecord,
  IntegrationProvider,
  IntegrationStatus,
  IntegrationConfig,
  CreateIntegrationInput,
  CRMEvent,
  EnrichmentConfig,
} from '../types/integration';
import type { Json } from '../types/database';

// ─── OAuth Config ────────────────────────────────────────────────────────────

const OAUTH_REDIRECT_URI = 'emailsiggy://oauth-callback';

const HUBSPOT_AUTH_URL =
  'https://app.hubspot.com/oauth/authorize' +
  '?client_id={{HUBSPOT_CLIENT_ID}}' +
  '&scope=crm.objects.contacts.write%20crm.objects.contacts.read' +
  `&redirect_uri=${encodeURIComponent(OAUTH_REDIRECT_URI)}` +
  '&state=hubspot';

const SALESFORCE_AUTH_URL =
  'https://login.salesforce.com/services/oauth2/authorize' +
  '?response_type=code' +
  '&client_id={{SALESFORCE_CLIENT_ID}}' +
  `&redirect_uri=${encodeURIComponent(OAUTH_REDIRECT_URI)}` +
  '&scope=api' +
  '&state=salesforce';

const GOOGLE_CALENDAR_AUTH_URL =
  'https://accounts.google.com/o/oauth2/v2/auth' +
  '?client_id={{GOOGLE_CLIENT_ID}}' +
  '&response_type=code' +
  '&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcalendar.readonly' +
  `&redirect_uri=${encodeURIComponent(OAUTH_REDIRECT_URI)}` +
  '&access_type=offline' +
  '&prompt=consent' +
  '&state=google_calendar';

// ─── Row Types ──────────────────────────────────────────────────────────────

interface IntegrationRow {
  id: string;
  provider: string;
  status: string;
  config: Json;
  last_sync_at: string | null;
  error_message: string | null;
  created_at: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRecord(row: IntegrationRow): IntegrationRecord {
  const config = row.config && typeof row.config === 'object' && !Array.isArray(row.config)
    ? (row.config as unknown as IntegrationConfig)
    : ({} as IntegrationConfig);

  return {
    id: row.id,
    provider: row.provider as IntegrationProvider,
    status: row.status as IntegrationStatus,
    config,
    lastSyncAt: row.last_sync_at,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  };
}

// ─── Calendar Types ──────────────────────────────────────────────────────────

export interface CalendarSuggestion {
  eventName: string;
  eventStartTime: string;
  eventProvider: 'google_calendar' | 'calendly';
  suggestedBannerId?: string;
  suggestedBannerName?: string;
  suggestedSignatureId?: string;
  suggestedSignatureName?: string;
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface IntegrationStore {
  integrations: IntegrationRecord[];
  isLoading: boolean;
  error: string | null;

  loadIntegrations: () => Promise<void>;
  addIntegration: (input: CreateIntegrationInput) => Promise<string>;
  updateConfig: (id: string, config: IntegrationConfig) => Promise<void>;
  toggleIntegration: (id: string, status: IntegrationStatus) => Promise<void>;
  removeIntegration: (id: string) => Promise<void>;
  testConnection: (id: string) => Promise<boolean>;

  // ── OAuth actions ────────────────────────────────────────────────────────
  /** Returns the authorization URL to open in the browser for the given provider. */
  startOAuthFlow: (provider: 'hubspot' | 'salesforce' | 'google_calendar') => string;
  /**
   * Exchanges the OAuth authorization code for tokens by calling the
   * oauth-callback edge function, then reloads integrations.
   */
  completeOAuthFlow: (provider: 'hubspot' | 'salesforce' | 'google_calendar', code: string) => Promise<void>;
  /**
   * Pushes CRM engagement events to the CRM via the sync-crm-events edge function.
   * One round-trip per call — batch events before calling when possible.
   */
  syncEvents: (integrationId: string, events: CRMEvent[]) => Promise<void>;
  /**
   * Auto-enrich a contact by calling active LinkedIn/Clearbit integrations.
   * Only fires if the user has at least one active enrichment integration with autoEnrich = true.
   * Safe to call speculatively — returns early if no matching integration exists.
   */
  autoEnrichContact: (recipientEmail: string) => Promise<void>;
  /**
   * Fetches upcoming events from connected calendar integrations and returns
   * suggestions with fuzzy-matched banners and signatures.
   */
  checkCalendarEvents: () => Promise<CalendarSuggestion[]>;
  /**
   * Checks upcoming calendar events and sends a push notification for each one
   * with the best-matched banner and signature suggestion.
   */
  sendCalendarSuggestionNotifications: () => Promise<void>;
}

export const useIntegrationStore = create<IntegrationStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  integrations: [],
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadIntegrations: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('integrations')
      .select()
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      integrations: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  addIntegration: async (input: CreateIntegrationInput) => {
    set({ error: null });

    const { data, error } = await supabase
      .from('integrations')
      .insert({
        provider: input.provider,
        config: input.config as unknown as Json,
        status: 'active',
      })
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to add integration';
      set({ error: msg });
      throw new Error(msg);
    }

    const record = toRecord(data);
    set((state) => ({ integrations: [record, ...state.integrations] }));
    return record.id;
  },

  updateConfig: async (id: string, config: IntegrationConfig) => {
    set({ error: null });

    const { error } = await supabase
      .from('integrations')
      .update({ config: config as unknown as Json })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      integrations: state.integrations.map((i) => (i.id === id ? { ...i, config } : i)),
    }));
  },

  toggleIntegration: async (id: string, status: IntegrationStatus) => {
    set({ error: null });

    const { error } = await supabase.from('integrations').update({ status }).eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      integrations: state.integrations.map((i) => (i.id === id ? { ...i, status } : i)),
    }));
  },

  removeIntegration: async (id: string) => {
    set({ error: null });

    const { error } = await supabase.from('integrations').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      integrations: state.integrations.filter((i) => i.id !== id),
    }));
  },

  testConnection: async (id: string) => {
    set({ error: null });

    const { data, error } = await supabase.functions.invoke('test-integration', {
      body: { integrationId: id },
    });

    if (error) {
      set({ error: error.message });
      return false;
    }

    if (data?.success) {
      set((state) => ({
        integrations: state.integrations.map((i) =>
          i.id === id
            ? {
                ...i,
                status: 'active' as const,
                errorMessage: null,
                lastSyncAt: new Date().toISOString(),
              }
            : i
        ),
      }));
      return true;
    }

    set((state) => ({
      integrations: state.integrations.map((i) =>
        i.id === id
          ? {
              ...i,
              status: 'error' as const,
              errorMessage: data?.error ?? 'Connection test failed',
            }
          : i
      ),
    }));
    return false;
  },

  // ── OAuth Actions ──────────────────────────────────────────────────────────

  startOAuthFlow: (provider: 'hubspot' | 'salesforce' | 'google_calendar'): string => {
    // Assumption: client IDs are baked into the template strings above.
    // In production these would come from a remote config fetch or build-time env.
    if (provider === 'hubspot') return HUBSPOT_AUTH_URL;
    if (provider === 'google_calendar') return GOOGLE_CALENDAR_AUTH_URL;
    return SALESFORCE_AUTH_URL;
  },

  completeOAuthFlow: async (provider: 'hubspot' | 'salesforce' | 'google_calendar', code: string) => {
    set({ error: null });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      set({ error: 'Not authenticated' });
      return;
    }

    const { data, error } = await supabase.functions.invoke('oauth-callback', {
      body: { provider, code, userId: user.id },
    });

    if (error) {
      set({ error: error.message });
      return;
    }

    if (!data?.success) {
      set({ error: data?.error ?? 'OAuth flow failed' });
      return;
    }

    // Reload so the new integration record (with OAuth tokens) appears in state.
    await get().loadIntegrations();
  },

  autoEnrichContact: async (recipientEmail: string) => {
    const { integrations } = get();
    const hasAutoEnrich = integrations.some(
      (i) =>
        (i.provider === 'linkedin' || i.provider === 'clearbit') &&
        i.status === 'active' &&
        (i.config as EnrichmentConfig).autoEnrich === true,
    );

    if (!hasAutoEnrich) return;

    // Fire and forget — enrichment failure should not surface to the user
    try {
      await supabase.functions.invoke('enrich-contact', {
        body: { recipientEmail },
      });
    } catch {
      // Silently ignore — enrichment is best-effort
    }
  },

  checkCalendarEvents: async (): Promise<CalendarSuggestion[]> => {
    const { data, error } = await supabase.functions.invoke('check-calendar-events', {
      body: {},
    });

    if (error || !data?.events) return [];

    const events = data.events as Array<{
      id: string;
      name: string;
      startTime: string;
      provider: 'google_calendar' | 'calendly';
    }>;

    if (events.length === 0) return [];

    // Fetch banners and signatures for keyword matching
    const [bannersRes, signaturesRes] = await Promise.all([
      supabase.from('banners').select('id, name').eq('status', 'active'),
      supabase.from('signatures').select('id, name').eq('is_active', true),
    ]);

    const banners: Array<{ id: string; name: string | null }> = bannersRes.data ?? [];
    const signatures: Array<{ id: string; name: string }> = signaturesRes.data ?? [];

    /** Returns true if any word (>3 chars) in eventTitle appears in contentName. */
    function keywordMatch(eventTitle: string, contentName: string): boolean {
      const eventWords = eventTitle
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, '')
        .split(' ')
        .filter((w) => w.length > 3);
      const contentLower = contentName.toLowerCase().replace(/[^a-z0-9 ]/g, '');
      return eventWords.some((word) => contentLower.includes(word));
    }

    return events.map((event) => {
      const matchedBanner = banners.find((b) => b.name && keywordMatch(event.name, b.name));
      const matchedSignature = signatures.find((s) => keywordMatch(event.name, s.name));

      // Fallback to first available if no keyword match
      const banner = matchedBanner ?? banners[0];
      const signature = matchedSignature ?? signatures[0];

      return {
        eventName: event.name,
        eventStartTime: event.startTime,
        eventProvider: event.provider,
        suggestedBannerId: banner?.id,
        suggestedBannerName: banner?.name ?? undefined,
        suggestedSignatureId: signature?.id,
        suggestedSignatureName: signature?.name,
      };
    });
  },

  sendCalendarSuggestionNotifications: async () => {
    const suggestions = await get().checkCalendarEvents();
    if (suggestions.length === 0) return;

    // Lazy import so tests don't require native module
    let Notifications: typeof import('expo-notifications') | undefined;
    try {
      Notifications = await import('expo-notifications');
    } catch {
      return; // Not in a native environment
    }

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    for (const suggestion of suggestions) {
      const eventDate = new Date(suggestion.eventStartTime);
      const bannerPart = suggestion.suggestedBannerName
        ? `'${suggestion.suggestedBannerName}' banner`
        : 'your banner';
      const signaturePart = suggestion.suggestedSignatureName
        ? ` + '${suggestion.suggestedSignatureName}' signature`
        : '';

      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Upcoming: ${suggestion.eventName}`,
          body: `Activate your ${bannerPart}${signaturePart} for ${eventDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}?`,
          data: {
            action: 'smart-suggest',
            bannerId: suggestion.suggestedBannerId,
            signatureId: suggestion.suggestedSignatureId,
          },
        },
        trigger: null, // immediate
      });
    }
  },

  syncEvents: async (integrationId: string, events: CRMEvent[]) => {
    set({ error: null });

    const { data, error } = await supabase.functions.invoke('sync-crm-events', {
      body: { integrationId, events },
    });

    if (error) {
      set({ error: error.message });
      return;
    }

    if (data?.success) {
      // Update lastSyncAt in local state so the UI reflects the sync time immediately.
      set((state) => ({
        integrations: state.integrations.map((i) =>
          i.id === integrationId
            ? { ...i, lastSyncAt: new Date().toISOString() }
            : i
        ),
      }));
    }
  },
}));
