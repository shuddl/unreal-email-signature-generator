import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  FlatList,
  Pressable,
  StyleSheet,
  Alert,
  Linking,
  TextInput,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { useIntegrationStore } from '../../lib/stores/integrations';
import { Config } from '../../lib/constants/config';
import {
  isProviderConfigured,
  OAuthConfigError,
  type OAuthProvider,
} from '../../lib/integrations/oauth-urls';
import { FeatureGate } from '../../lib/navigation/feature-gate';
import {
  INTEGRATIONS,
  type IntegrationRecord,
  type IntegrationMeta,
  type IntegrationProvider,
  type CrmConfig,
  type EnrichmentConfig,
  type CalendarConfig,
} from '../../lib/types/integration';
import { ScreenHeader, Text, Divider, Button, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { emitRouteEvent } from '../../lib/analytics/route-events';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const OAUTH_PROVIDERS = new Set<IntegrationProvider>(['hubspot', 'salesforce', 'google_calendar']);

function isOAuthProvider(provider: IntegrationProvider): boolean {
  return OAUTH_PROVIDERS.has(provider);
}

function isOAuthConnected(config: CrmConfig): boolean {
  return !!config.oauthTokens?.accessToken;
}

// ─── Row item union ───────────────────────────────────────────────────────────

type RowItem =
  | { kind: 'connected'; record: IntegrationRecord; meta: IntegrationMeta }
  | { kind: 'available'; meta: IntegrationMeta };

function RouteStatePanel({
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.routeState}>
      <View style={styles.routeStateBadge}>
        <Text variant="caption" color={colors.coral}>
          {eyebrow}
        </Text>
      </View>
      <Text variant="headline" color={colors.fg} style={styles.routeStateTitle}>
        {title}
      </Text>
      <Text variant="body" color={colors.fgSecondary} style={styles.routeStateBody}>
        {body}
      </Text>
      {actionLabel && onAction ? (
        <View style={styles.routeStateActionWrap}>
          <Button label={actionLabel} onPress={onAction} mode="primary" />
        </View>
      ) : null}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function IntegrationsScreen() {
  // Integrations are gated for v1 — until vendor OAuth apps are registered
  // and the flow is verified end-to-end on a real device, this screen is
  // hidden behind feature flags and any direct deep link redirects.
  return (
    <FeatureGate flag={['crmIntegrations']} fallbackHref="/(tabs)/settings">
      <IntegrationsScreenInner />
    </FeatureGate>
  );
}

function IntegrationsScreenInner() {
  const {
    integrations,
    isLoading,
    error,
    loadIntegrations,
    addIntegration,
    updateConfig,
    toggleIntegration,
    removeIntegration,
    testConnection,
    startOAuthFlow,
    completeOAuthFlow,
    syncEvents,
  } = useIntegrationStore();

  const pendingOAuthProvider = useRef<OAuthProvider | null>(null);

  const [enrichmentModal, setEnrichmentModal] = useState<{
    provider: 'linkedin' | 'clearbit';
    existingId?: string;
    existingConfig?: EnrichmentConfig;
  } | null>(null);

  const [calendlyModal, setCalendlyModal] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    variant: 'error' | 'success' | 'info';
    eyebrow: string;
    title: string;
    body: string;
  } | null>(null);

  useEffect(() => {
    emitRouteEvent({ name: 'integrations_view', route: '/integrations' });
    loadIntegrations();
  }, [loadIntegrations]);

  // Handle OAuth deep-link callback: emailsiggy://oauth-callback?code={code}&provider={provider}
  useEffect(() => {
    const handleUrl = async ({ url }: { url: string }) => {
      const parsed = new URL(url);
      if (parsed.hostname !== 'oauth-callback') return;

      const code = parsed.searchParams.get('code');
      const provider = parsed.searchParams.get('provider') as OAuthProvider | null;
      const resolvedProvider = provider ?? pendingOAuthProvider.current;
      if (!code || !resolvedProvider) return;

      pendingOAuthProvider.current = null;
      try {
        await completeOAuthFlow(resolvedProvider, code);
        const label =
          resolvedProvider === 'hubspot'
            ? 'HubSpot'
            : resolvedProvider === 'salesforce'
              ? 'Salesforce'
              : 'Google Calendar';
        setStatusBanner({
          variant: 'success',
          eyebrow: 'Connected',
          title: `${label} connected`,
          body: 'The OAuth flow completed and this integration is ready for use.',
        });
      } catch {
        // Error surfaces via store.error
      }
    };

    const subscription = Linking.addEventListener('url', handleUrl);
    return () => subscription.remove();
  }, [completeOAuthFlow]);

  const handleOAuthConnect = useCallback(
    async (provider: OAuthProvider) => {
      // Pre-flight: refuse to open a flow that will land on an empty client_id.
      if (!isProviderConfigured(provider)) {
        setStatusBanner({
          variant: 'error',
          eyebrow: 'Not configured',
          title: `${provider} OAuth client ID is missing`,
          body: `Set EXPO_PUBLIC_${provider.toUpperCase()}_CLIENT_ID in the build environment, then rebuild. See docs/LAUNCH_CHECKLIST.md for the full setup.`,
        });
        return;
      }

      pendingOAuthProvider.current = provider;

      let authorizeUrl: string;
      try {
        authorizeUrl = startOAuthFlow(provider);
      } catch (err) {
        const message = err instanceof OAuthConfigError ? err.message : 'Unable to build OAuth URL';
        setStatusBanner({
          variant: 'error',
          eyebrow: 'OAuth issue',
          title: 'Cannot start sign-in flow',
          body: message,
        });
        return;
      }

      // openAuthSessionAsync opens an in-app SFAuthenticationSession on iOS
      // and resolves when the OAuth provider redirects back to redirectUri.
      // This is the correct pattern — Linking.openURL leaves the app and
      // relies on a deep link to bounce back, which is fragile and leaks
      // session cookies to the system browser.
      try {
        const result = await WebBrowser.openAuthSessionAsync(
          authorizeUrl,
          Config.oauth.redirectUri,
        );

        if (result.type !== 'success' || !result.url) {
          // User cancelled or browser returned without a URL — silently no-op.
          pendingOAuthProvider.current = null;
          return;
        }

        const parsed = new URL(result.url);
        const code = parsed.searchParams.get('code');
        const error = parsed.searchParams.get('error');

        if (error) {
          setStatusBanner({
            variant: 'error',
            eyebrow: 'Authorization denied',
            title: `${provider} declined`,
            body: parsed.searchParams.get('error_description') ?? error,
          });
          pendingOAuthProvider.current = null;
          return;
        }

        if (!code) {
          setStatusBanner({
            variant: 'error',
            eyebrow: 'OAuth issue',
            title: 'Missing authorization code',
            body: 'Provider returned without an authorization code. Retry the connection.',
          });
          pendingOAuthProvider.current = null;
          return;
        }

        await completeOAuthFlow(provider, code);
        pendingOAuthProvider.current = null;
        const label =
          provider === 'hubspot'
            ? 'HubSpot'
            : provider === 'salesforce'
              ? 'Salesforce'
              : 'Google Calendar';
        setStatusBanner({
          variant: 'success',
          eyebrow: 'Connected',
          title: `${label} connected`,
          body: 'The OAuth flow completed and this integration is ready for use.',
        });
      } catch (err) {
        pendingOAuthProvider.current = null;
        setStatusBanner({
          variant: 'error',
          eyebrow: 'OAuth issue',
          title: 'Sign-in flow failed',
          body: err instanceof Error ? err.message : 'Retry the connection.',
        });
      }
    },
    [startOAuthFlow, completeOAuthFlow],
  );

  const handleSyncNow = useCallback(
    async (item: IntegrationRecord) => {
      try {
        await syncEvents(item.id, [
          { type: 'open', signatureId: 'manual-sync-test', timestamp: new Date().toISOString() },
        ]);
        setStatusBanner({
          variant: 'success',
          eyebrow: 'Sync complete',
          title: 'Test event sent',
          body: 'The integration received a fresh sync event so you can validate the downstream connection.',
        });
      } catch (issue) {
        setStatusBanner({
          variant: 'error',
          eyebrow: 'Sync issue',
          title: 'Integration sync failed',
          body: issue instanceof Error ? issue.message : 'Retry after reconnecting the integration.',
        });
      }
    },
    [syncEvents],
  );

  const handleCalendarSetup = useCallback(
    (provider: 'google_calendar' | 'calendly') => {
      if (provider === 'google_calendar') {
        Alert.alert(
          'GOOGLE CALENDAR',
          'Connect Google Calendar to get smart banner and signature suggestions before your meetings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'CONNECT', onPress: () => handleOAuthConnect('google_calendar') },
          ],
        );
      } else {
        setCalendlyModal(true);
      }
    },
    [handleOAuthConnect],
  );

  const handlePressConnected = useCallback(
    (item: RowItem & { kind: 'connected' }) => {
      const { record, meta } = item;
      const crmConfig = record.config as CrmConfig;
      const oauthConnected = isOAuthProvider(record.provider) && isOAuthConnected(crmConfig);

      Alert.alert(
        meta.label.toUpperCase(),
        `Status: ${record.status.toUpperCase()}${record.lastSyncAt ? `\nLast sync: ${new Date(record.lastSyncAt).toLocaleDateString()}` : ''}`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'TEST CONNECTION',
            onPress: () => testConnection(record.id),
          },
          {
            text: record.status === 'active' ? 'PAUSE' : 'RESUME',
            onPress: () =>
              toggleIntegration(record.id, record.status === 'active' ? 'inactive' : 'active'),
          },
          ...(oauthConnected && record.status === 'active'
            ? [{ text: 'SYNC NOW', onPress: () => handleSyncNow(record) }]
            : []),
          {
            text: 'DISCONNECT',
            style: 'destructive' as const,
            onPress: () =>
              Alert.alert('Disconnect', `Disconnect ${meta.label}?`, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Disconnect',
                  style: 'destructive',
                  onPress: () => removeIntegration(record.id),
                },
              ]),
          },
        ],
      );
    },
    [testConnection, toggleIntegration, handleSyncNow, removeIntegration],
  );

  const handlePressAvailable = useCallback(
    (item: RowItem & { kind: 'available' }) => {
      const { meta } = item;
      if (isOAuthProvider(meta.provider)) {
        Alert.alert(
          meta.label.toUpperCase(),
          `Connect via OAuth to ${meta.description.toLowerCase()}`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'CONNECT',
              onPress: () =>
                handleOAuthConnect(meta.provider as OAuthProvider),
            },
          ],
        );
      } else if (meta.provider === 'linkedin' || meta.provider === 'clearbit') {
        setEnrichmentModal({ provider: meta.provider });
      } else if (meta.provider === 'google_calendar') {
        handleCalendarSetup('google_calendar');
      } else if (meta.provider === 'calendly') {
        handleCalendarSetup('calendly');
      } else {
        setStatusBanner({
          variant: 'info',
          eyebrow: 'Setup pending',
          title: `${meta.label} is not configurable here yet`,
          body: meta.description,
        });
      }
    },
    [handleOAuthConnect, handleCalendarSetup],
  );

  const connectedSet = new Set(integrations.map((i) => i.provider));

  const rows: RowItem[] = [
    ...integrations
      .map((record) => {
        const meta = INTEGRATIONS.find((m) => m.provider === record.provider);
        if (!meta) return null;
        return { kind: 'connected' as const, record, meta };
      })
      .filter((r): r is { kind: 'connected'; record: IntegrationRecord; meta: IntegrationMeta } =>
        r !== null,
      ),
    ...INTEGRATIONS.filter((m) => !connectedSet.has(m.provider)).map((meta) => ({
      kind: 'available' as const,
      meta,
    })),
  ];

  const renderRow = useCallback(
    ({ item }: { item: RowItem }) => {
      const isConnected = item.kind === 'connected';
      const name = item.meta.label.toUpperCase();
      const category = item.meta.category.toUpperCase();
      const rightLabel = isConnected ? 'CONNECTED' : '\u2014';
      const rightColor = isConnected ? colors.coral : colors.fgSecondary;

      return (
        <View>
          <Pressable
            onPress={() =>
              isConnected
                ? handlePressConnected(item as RowItem & { kind: 'connected' })
                : handlePressAvailable(item as RowItem & { kind: 'available' })
            }
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${category}, ${isConnected ? 'connected' : 'not connected'}`}
          >
            <View style={styles.rowLeft}>
              <Text variant="title" color={colors.fg}>
                {name}
              </Text>
              <Text variant="caption" color={colors.fgSecondary}>
                {category}
              </Text>
            </View>
            <Text variant="caption" color={rightColor}>
              {rightLabel}
            </Text>
          </Pressable>
          <Divider />
        </View>
      );
    },
    [handlePressConnected, handlePressAvailable],
  );

  if (isLoading && integrations.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="INTEGRATIONS" showBack fallbackHref="/settings" />
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text variant="caption" color={colors.fgSecondary} style={styles.loadingLabel}>
            LOADING INTEGRATIONS...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && integrations.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="INTEGRATIONS" showBack fallbackHref="/settings" />
        <Divider />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Integrations failed to load"
          body="We could not restore your connected tools. Retry to load your CRM, messaging, calendar, and enrichment connections before making changes."
          actionLabel="RETRY INTEGRATIONS"
          onAction={() => {
            void loadIntegrations();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={rows}
        keyExtractor={(item) =>
          item.kind === 'connected' ? item.record.id : `avail-${item.meta.provider}`
        }
        renderItem={renderRow}
        ListHeaderComponent={
          <>
            <ScreenHeader title="INTEGRATIONS" showBack fallbackHref="/settings" />
            <Divider />
            {statusBanner ? (
              <View style={styles.statusWrap}>
                <StatusBanner
                  variant={statusBanner.variant}
                  eyebrow={statusBanner.eyebrow}
                  title={statusBanner.title}
                  body={statusBanner.body}
                />
              </View>
            ) : null}
          </>
        }
        contentContainerStyle={styles.listContent}
      />

      {enrichmentModal && (
        <EnrichmentConfigModal
          provider={enrichmentModal.provider}
          existingId={enrichmentModal.existingId}
          existingConfig={enrichmentModal.existingConfig}
          onSave={async (existingId, config) => {
            if (existingId) {
              await updateConfig(existingId, config);
            } else {
              await addIntegration({ provider: enrichmentModal.provider, config });
            }
          }}
          onClose={() => setEnrichmentModal(null)}
        />
      )}

      {calendlyModal && (
        <CalendlyConfigModal
          onSave={async (config) => {
            await addIntegration({ provider: 'calendly', config });
          }}
          onClose={() => setCalendlyModal(false)}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Enrichment Config Modal ──────────────────────────────────────────────────

interface EnrichmentConfigModalProps {
  provider: 'linkedin' | 'clearbit';
  existingId?: string;
  existingConfig?: EnrichmentConfig;
  onSave: (existingId: string | undefined, config: EnrichmentConfig) => Promise<void>;
  onClose: () => void;
}

function EnrichmentConfigModal({
  provider,
  existingId,
  existingConfig,
  onSave,
  onClose,
}: EnrichmentConfigModalProps) {
  const [apiKey, setApiKey] = useState(existingConfig?.apiKey ?? '');
  const [autoEnrich, setAutoEnrich] = useState(existingConfig?.autoEnrich ?? false);
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const label = provider === 'linkedin' ? 'LinkedIn' : 'Clearbit';

  const handleSave = async () => {
    if (!apiKey.trim()) {
      setValidationError(`Enter your ${label} API key to continue.`);
      return;
    }
    setValidationError(null);
    setIsSaving(true);
    try {
      await onSave(existingId, { apiKey: apiKey.trim(), autoEnrich });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.sheet}>
        <Text variant="title" color={colors.fg}>
          {label.toUpperCase()} SETUP
        </Text>
        <Text variant="caption" color={colors.fgSecondary} style={{ marginTop: spacing.sm }}>
          {provider === 'linkedin'
            ? 'Enter your LinkedIn API access token.'
            : 'Enter your Clearbit Secret API key.'}
        </Text>

        {validationError ? (
          <View style={modalStyles.statusWrap}>
            <StatusBanner
              variant="info"
              eyebrow="Missing credential"
              title="API key required"
              body={validationError}
            />
          </View>
        ) : null}

        <TextInput
          style={modalStyles.input}
          placeholder="API Key"
          placeholderTextColor={colors.fgSecondary}
          value={apiKey}
          onChangeText={setApiKey}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />

        <View style={modalStyles.toggleRow}>
          <Text variant="body" color={colors.fg}>
            Auto-enrich on open
          </Text>
          <Switch
            value={autoEnrich}
            onValueChange={setAutoEnrich}
            trackColor={{ true: colors.coral }}
          />
        </View>

        <Text variant="caption" color={colors.fgSecondary} style={{ marginBottom: spacing.md }}>
          When on, contacts are enriched automatically as they open your emails.
        </Text>

        <Button label={isSaving ? 'SAVING...' : 'SAVE'} onPress={handleSave} disabled={isSaving} />
        <Button label="CANCEL" mode="ghost" onPress={onClose} />
      </View>
    </View>
  );
}

// ─── Calendly Config Modal ────────────────────────────────────────────────────

interface CalendlyConfigModalProps {
  onSave: (config: CalendarConfig) => Promise<void>;
  onClose: () => void;
}

function CalendlyConfigModal({ onSave, onClose }: CalendlyConfigModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!apiKey.trim()) {
      setValidationError('Enter your Calendly Personal Access Token to continue.');
      return;
    }
    setValidationError(null);
    setIsSaving(true);
    try {
      await onSave({ accessToken: apiKey.trim() });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.sheet}>
        <Text variant="title" color={colors.fg}>
          CALENDLY SETUP
        </Text>
        <Text variant="caption" color={colors.fgSecondary} style={{ marginTop: spacing.sm }}>
          Enter your Calendly Personal Access Token. Find it at calendly.com → Integrations → API &
          Webhooks.
        </Text>

        {validationError ? (
          <View style={modalStyles.statusWrap}>
            <StatusBanner
              variant="info"
              eyebrow="Missing credential"
              title="Calendly token required"
              body={validationError}
            />
          </View>
        ) : null}

        <TextInput
          style={modalStyles.input}
          placeholder="Personal Access Token"
          placeholderTextColor={colors.fgSecondary}
          value={apiKey}
          onChangeText={setApiKey}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Button label={isSaving ? 'SAVING...' : 'SAVE'} onPress={handleSave} disabled={isSaving} />
        <Button label="CANCEL" mode="ghost" onPress={onClose} />
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  statusWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bg,
  },
  rowPressed: {
    backgroundColor: colors.surface,
  },
  rowLeft: {
    flex: 1,
    gap: 2,
  },
  loadingLabel: {
    letterSpacing: 0.6,
  },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  routeStateBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  routeStateTitle: {
    marginBottom: spacing.sm,
  },
  routeStateBody: {
    maxWidth: 320,
  },
  routeStateActionWrap: {
    marginTop: spacing.lg,
    alignSelf: 'flex-start',
  },
});

const modalStyles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  statusWrap: {
    marginTop: spacing.md,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.md,
    color: colors.fg,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    fontFamily: 'SpaceMono-Regular',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
});
