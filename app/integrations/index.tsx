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
import { useIntegrationStore } from '../../lib/stores/integrations';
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

  const pendingOAuthProvider = useRef<'hubspot' | 'salesforce' | 'google_calendar' | null>(null);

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
      const provider = parsed.searchParams.get('provider') as
        | 'hubspot'
        | 'salesforce'
        | 'google_calendar'
        | null;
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
    async (provider: 'hubspot' | 'salesforce' | 'google_calendar') => {
      pendingOAuthProvider.current = provider;
      const url = startOAuthFlow(provider);
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        setStatusBanner({
          variant: 'error',
          eyebrow: 'OAuth issue',
          title: 'Cannot open authorization URL',
          body: 'This device could not start the provider sign-in flow. Retry after checking available browser handlers.',
        });
      }
    },
    [startOAuthFlow]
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
          body:
            issue instanceof Error ? issue.message : 'Retry after reconnecting the integration.',
        });
      }
    },
    [syncEvents]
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
          ]
        );
      } else {
        setCalendlyModal(true);
      }
    },
    [handleOAuthConnect]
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
        ]
      );
    },
    [testConnection, toggleIntegration, handleSyncNow, removeIntegration]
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
                handleOAuthConnect(meta.provider as 'hubspot' | 'salesforce' | 'google_calendar'),
            },
          ]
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
    [handleOAuthConnect, handleCalendarSetup]
  );

  const connectedSet = new Set(integrations.map((i) => i.provider));

  const rows: RowItem[] = [
    ...integrations
      .map((record) => {
        const meta = INTEGRATIONS.find((m) => m.provider === record.provider);
        if (!meta) return null;
        return { kind: 'connected' as const, record, meta };
      })
      .filter(
        (r): r is { kind: 'connected'; record: IntegrationRecord; meta: IntegrationMeta } =>
          r !== null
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
    [handlePressConnected, handlePressAvailable]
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
