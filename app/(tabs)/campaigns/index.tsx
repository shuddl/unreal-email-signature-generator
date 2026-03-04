import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  FAB,
  Chip,
  ActivityIndicator,
  SegmentedButtons,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useCampaignStore } from '../../../lib/stores/campaigns';
import { spacing, borderRadius, theme as appTheme } from '../../../lib/constants/theme';
import type { CampaignRecord, CampaignStatus } from '../../../lib/types/campaign';

type FilterTab = 'active' | 'scheduled' | 'completed';

const STATUS_MAP: Record<FilterTab, CampaignStatus[]> = {
  active: ['active'],
  scheduled: ['scheduled', 'draft'],
  completed: ['completed', 'paused'],
};

export default function CampaignsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { campaigns, isLoading, error, loadCampaigns, deleteCampaign } = useCampaignStore();
  const [tab, setTab] = useState<FilterTab>('active');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const filtered = useMemo(
    () => campaigns.filter((c) => STATUS_MAP[tab].includes(c.status)),
    [campaigns, tab]
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadCampaigns();
    setRefreshing(false);
  }, [loadCampaigns]);

  const handleCreate = useCallback(() => {
    router.push('/campaign/create');
  }, [router]);

  const handlePress = useCallback(
    (id: string) => {
      router.push(`/campaign/${id}`);
    },
    [router]
  );

  const handleDelete = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Campaign', `Delete "${name}"? This cannot be undone.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteCampaign(id) },
      ]);
    },
    [deleteCampaign]
  );

  const statusColor = (status: CampaignStatus) => {
    switch (status) {
      case 'active':
        return appTheme.colors.successDark;
      case 'scheduled':
        return appTheme.colors.primary;
      case 'completed':
        return appTheme.colors.textSecondary;
      case 'paused':
        return appTheme.colors.warning;
      default:
        return appTheme.colors.textTertiary;
    }
  };

  const renderItem = useCallback(
    ({ item }: { item: CampaignRecord }) => (
      <Card
        style={styles.card}
        onPress={() => handlePress(item.id)}
        onLongPress={() => handleDelete(item.id, item.name)}
        mode="outlined"
      >
        <Card.Content>
          <Text variant="titleSmall" numberOfLines={1}>
            {item.name}
          </Text>
          {item.description && (
            <Text variant="bodySmall" numberOfLines={1} style={styles.desc}>
              {item.description}
            </Text>
          )}
          <View style={styles.metaRow}>
            <Chip compact textStyle={styles.chipText}>
              {item.contentType}
            </Chip>
            <Chip compact textStyle={styles.chipText}>
              {item.scheduleType.replace('_', ' ')}
            </Chip>
            <Chip
              compact
              textStyle={[styles.chipText, { color: statusColor(item.status) }]}
              style={{ borderColor: statusColor(item.status) }}
              mode="outlined"
            >
              {item.status}
            </Chip>
          </View>
        </Card.Content>
      </Card>
    ),
    [handlePress, handleDelete]
  );

  if (isLoading && campaigns.length === 0) {
    return (
      <View style={styles.centered} testID="campaigns-loading">
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error && campaigns.length === 0) {
    return (
      <View style={styles.centered}>
        <Text variant="bodyLarge" style={{ color: theme.colors.error }}>
          {error}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.tabBar}>
        <SegmentedButtons
          value={tab}
          onValueChange={(v) => setTab(v as FilterTab)}
          buttons={[
            { value: 'active', label: 'Active' },
            { value: 'scheduled', label: 'Scheduled' },
            { value: 'completed', label: 'Completed' },
          ]}
        />
      </View>

      {filtered.length === 0 ? (
        <View style={styles.centered}>
          <Text variant="headlineSmall" style={styles.emptyTitle}>
            No {tab} campaigns
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
            {tab === 'active'
              ? 'Create a campaign to start scheduling.'
              : `No ${tab} campaigns yet.`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={handleRefresh}
        />
      )}

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={handleCreate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyTitle: { marginBottom: spacing.sm },
  tabBar: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  list: { padding: spacing.md, paddingBottom: 80 },
  card: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  desc: { color: appTheme.colors.textSecondary, marginTop: 2 },
  metaRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  chipText: { fontSize: 11 },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    borderRadius: borderRadius.full,
  },
});
