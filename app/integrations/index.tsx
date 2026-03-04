import { useCallback, useEffect, useRef } from 'react';
import { View, FlatList, Pressable, StyleSheet, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIntegrationStore } from '../../lib/stores/integrations';
import {
  INTEGRATIONS,
  type IntegrationRecord,
  type IntegrationMeta,
  type IntegrationProvider,
  type CrmConfig,
} from '../../lib/types/integration';
import { ScreenHeader, Text, Divider, EmptyState, Button } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const OAUTH_PROVIDERS = new Set<IntegrationProvider>(['hubspot', 'salesforce']);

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

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function IntegrationsScreen() {
  const {
    integrations,
    isLoading,
    loadIntegrations,
    toggleIntegration,
    removeIntegration,
    testConnection,
    startOAuthFlow,
    completeOAuthFlow,
    syncEvents,
  } = useIntegrationStore();

  const pendingOAuthProvider = useRef<'hubspot' | 'salesforce' | null>(null);

  useEffect(() => {
    loadIntegrations();
  }, [loadIntegrations]);

  // Handle OAuth deep-link callback: emailsiggy://oauth-callback?code={code}&provider={provider}
  useEffect(() => {
    const handleUrl = async ({ url }: { url: string }) => {
      const parsed = new URL(url);
      if (parsed.hostname !== 'oauth-callback') return;

      const code = parsed.searchParams.get('code');
      const provider = parsed.searchParams.get('provider') as 'hubspot' | 'salesforce' | null;
      const resolvedProvider = provider ?? pendingOAuthProvider.current;
      if (!code || !resolvedProvider) return;

      pendingOAuthProvider.current = null;
      try {
        await completeOAuthFlow(resolvedProvider, code);
        Alert.alert('Connected', `${resolvedProvider === 'hubspot' ? 'HubSpot' : 'Salesforce'} connected.`);
      } catch {
        // Error surfaces via store -> rendered below
      }
    };

    const subscription = Linking.addEventListener('url', handleUrl);
    return () => subscription.remove();
  }, [completeOAuthFlow]);

  const handleOAuthConnect = useCallback(
    async (provider: 'hubspot' | 'salesforce') => {
      pendingOAuthProvider.current = provider;
      const url = startOAuthFlow(provider);
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Error', 'Cannot open authorization URL.');
      }
    },
    [startOAuthFlow]
  );

  const handleSyncNow = useCallback(
    async (item: IntegrationRecord) => {
      await syncEvents(item.id, [
        { type: 'open', signatureId: 'manual-sync-test', timestamp: new Date().toISOString() },
      ]);
      Alert.alert('Sync complete', 'Test event sent.');
    },
    [syncEvents]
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
              onPress: () => handleOAuthConnect(meta.provider as 'hubspot' | 'salesforce'),
            },
          ]
        );
      } else {
        Alert.alert(meta.label.toUpperCase(), `${meta.description}\n\nSetup coming soon.`, [
          { text: 'OK' },
        ]);
      }
    },
    [handleOAuthConnect]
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
              <Text variant="title" color={colors.fg}>{name}</Text>
              <Text variant="caption" color={colors.fgSecondary}>{category}</Text>
            </View>
            <Text variant="caption" color={rightColor}>{rightLabel}</Text>
          </Pressable>
          <Divider />
        </View>
      );
    },
    [handlePressConnected, handlePressAvailable]
  );

  if (!isLoading && rows.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="INTEGRATIONS" showBack />
        <Divider />
        <EmptyState message={'NO\nINTEGRATIONS.'} />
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
            <ScreenHeader title="INTEGRATIONS" showBack />
            <Divider />
          </>
        }
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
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
});
