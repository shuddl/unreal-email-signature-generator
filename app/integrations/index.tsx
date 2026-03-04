import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  Chip,
  Button,
  Appbar,
  ActivityIndicator,
  Snackbar,
  Divider,
  IconButton,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useIntegrationStore } from '../../lib/stores/integrations';
import {
  INTEGRATIONS,
  type IntegrationRecord,
  type IntegrationProvider,
} from '../../lib/types/integration';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

const STATUS_COLORS: Record<string, string> = {
  active: appTheme.colors.success,
  inactive: appTheme.colors.textTertiary,
  error: appTheme.colors.error,
};

export default function IntegrationHubScreen() {
  const router = useRouter();
  const {
    integrations,
    isLoading,
    error,
    loadIntegrations,
    toggleIntegration,
    removeIntegration,
    testConnection,
  } = useIntegrationStore();

  useEffect(() => {
    loadIntegrations();
  }, [loadIntegrations]);

  const connectedProviders = new Set(integrations.map((i) => i.provider));
  const availableIntegrations = INTEGRATIONS.filter((m) => !connectedProviders.has(m.provider));

  const handleRemove = useCallback(
    (id: string, label: string) => {
      Alert.alert('Remove Integration', `Disconnect ${label}?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeIntegration(id) },
      ]);
    },
    [removeIntegration]
  );

  const renderIntegration = useCallback(
    ({ item }: { item: IntegrationRecord }) => {
      const meta = INTEGRATIONS.find((m) => m.provider === item.provider);
      if (!meta) return null;

      return (
        <Card
          style={styles.card}
          mode="outlined"
          onLongPress={() => handleRemove(item.id, meta.label)}
        >
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardInfo}>
              <View style={styles.cardHeader}>
                <Text variant="titleSmall">{meta.label}</Text>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: STATUS_COLORS[item.status] ?? appTheme.colors.textTertiary },
                  ]}
                />
              </View>
              <Text variant="bodySmall" style={styles.subtitle}>
                {meta.description}
              </Text>
              {item.lastSyncAt && (
                <Text variant="bodySmall" style={styles.syncText}>
                  Last sync: {new Date(item.lastSyncAt).toLocaleDateString()}
                </Text>
              )}
              {item.errorMessage && (
                <Text variant="bodySmall" style={styles.errorText}>
                  {item.errorMessage}
                </Text>
              )}
            </View>
            <View style={styles.cardActions}>
              <IconButton icon="connection" size={18} onPress={() => testConnection(item.id)} />
              <IconButton
                icon={item.status === 'active' ? 'pause' : 'play'}
                size={18}
                onPress={() =>
                  toggleIntegration(item.id, item.status === 'active' ? 'inactive' : 'active')
                }
              />
            </View>
          </Card.Content>
        </Card>
      );
    },
    [handleRemove, toggleIntegration, testConnection]
  );

  if (isLoading && integrations.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Integrations" subtitle="Connect your tools" />
      </Appbar.Header>

      <FlatList
        data={integrations}
        keyExtractor={(item) => item.id}
        renderItem={renderIntegration}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          integrations.length > 0 ? (
            <Text variant="titleSmall" style={styles.sectionTitle}>
              Connected ({integrations.length})
            </Text>
          ) : null
        }
        ListFooterComponent={
          <>
            {availableIntegrations.length > 0 && (
              <>
                <Divider style={styles.divider} />
                <Text variant="titleSmall" style={styles.sectionTitle}>
                  Available Integrations
                </Text>
                {(['crm', 'messaging', 'automation', 'calendar', 'enrichment'] as const).map(
                  (cat) => {
                    const items = availableIntegrations.filter((m) => m.category === cat);
                    if (items.length === 0) return null;
                    return (
                      <View key={cat} style={styles.categorySection}>
                        <Text variant="labelMedium" style={styles.categoryLabel}>
                          {cat.toUpperCase()}
                        </Text>
                        <View style={styles.chipRow}>
                          {items.map((m) => (
                            <Chip
                              key={m.provider}
                              icon={m.direction === 'push' ? 'arrow-up' : 'arrow-down'}
                              onPress={() =>
                                router.push({ pathname: '/integrations/setup', params: { provider: m.provider } } as any)
                              }
                              style={styles.chip}
                            >
                              {m.label}
                            </Chip>
                          ))}
                        </View>
                      </View>
                    );
                  }
                )}
              </>
            )}
          </>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="bodyLarge">No integrations connected</Text>
            <Text variant="bodySmall" style={styles.emptyHint}>
              Connect your CRM, Slack, or other tools to sync analytics
            </Text>
          </View>
        }
      />

      <Snackbar visible={!!error} onDismiss={() => {}} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { marginBottom: spacing.sm },
  card: { marginBottom: spacing.sm, borderRadius: borderRadius.md },
  cardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  cardInfo: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  subtitle: { color: appTheme.colors.textSecondary, marginTop: 2 },
  syncText: { color: appTheme.colors.textTertiary, fontSize: 11, marginTop: 2 },
  errorText: { color: appTheme.colors.error, fontSize: 11, marginTop: 2 },
  cardActions: { flexDirection: 'row' },
  divider: { marginVertical: spacing.md },
  categorySection: { marginBottom: spacing.md },
  categoryLabel: { color: appTheme.colors.textSecondary, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  empty: { alignItems: 'center', paddingTop: spacing.xxl },
  emptyHint: { color: appTheme.colors.textSecondary, marginTop: spacing.xs },
});
