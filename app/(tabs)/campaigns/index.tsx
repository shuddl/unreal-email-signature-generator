import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, ActivityIndicator, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCampaignStore } from '../../../lib/stores/campaigns';
import { emitRouteEvent } from '../../../lib/analytics/route-events';
import {
  Text,
  ScreenHeader,
  Card,
  Divider,
  EmptyState,
} from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';
import { FeatureGate } from '../../../lib/navigation/feature-gate';
import type { CampaignRecord, CampaignStatus } from '../../../lib/types/campaign';

// ─── Filter tabs ──────────────────────────────────────────────────────────────

type FilterTab = 'active' | 'scheduled' | 'completed';

const STATUS_MAP: Record<FilterTab, CampaignStatus[]> = {
  active: ['active'],
  scheduled: ['scheduled', 'draft'],
  completed: ['completed', 'paused'],
};

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: 'active', label: 'ACTIVE' },
  { value: 'scheduled', label: 'SCHEDULED' },
  { value: 'completed', label: 'COMPLETED' },
];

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
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.routeState}>
      <View style={styles.routeStateBadge}>
        <Text variant="caption" color={colors.coral}>
          {eyebrow}
        </Text>
      </View>
      <Text variant="headline" style={styles.routeStateTitle}>
        {title}
      </Text>
      <Text variant="body" color={colors.fgSecondary} style={styles.routeStateBody}>
        {body}
      </Text>
      <View style={styles.routeStateActionWrap}>
        <Pressable onPress={onAction} accessibilityRole="button">
          <Text variant="title" color={colors.fg}>
            {actionLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

// ─── Campaign card ────────────────────────────────────────────────────────────

function CampaignCard({
  item,
  onPress,
  onLongPress,
}: {
  item: CampaignRecord;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const isScheduled = item.status === 'scheduled';

  const scheduleDate =
    (item.scheduleRules as any)?.startDate
      ? new Date((item.scheduleRules as any).startDate).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).toUpperCase()
      : null;

  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button">
      <Card padding={spacing.md}>
        <View style={styles.cardHeader}>
          <Text variant="title" style={styles.campaignName} numberOfLines={1}>
            {item.name.toUpperCase()}
          </Text>
          {isScheduled && (
            <Text variant="caption" color={colors.coral}>
              SCHEDULED
            </Text>
          )}
        </View>
        {scheduleDate && (
          <Text variant="caption" color={colors.fgSecondary} style={styles.schedDate}>
            {scheduleDate}
          </Text>
        )}
        {item.description ? (
          <Text variant="body" color={colors.fgSecondary} numberOfLines={1} style={styles.desc}>
            {item.description}
          </Text>
        ) : null}
        <Text variant="caption" color={colors.fgSecondary} style={styles.meta}>
          {item.contentType.toUpperCase()} · {item.scheduleType.replace('_', ' ').toUpperCase()}
        </Text>
      </Card>
    </Pressable>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function CampaignsScreen() {
  return (
    <FeatureGate flag="campaigns">
      <CampaignsScreenInner />
    </FeatureGate>
  );
}

function CampaignsScreenInner() {
  const router = useRouter();
  const { campaigns, isLoading, error, loadCampaigns, deleteCampaign } = useCampaignStore();
  const [tab, setTab] = useState<FilterTab>('active');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    emitRouteEvent({ name: 'campaign_list_view', route: '/campaigns' });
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

  const handleDelete = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Campaign', `Delete "${name}"? This cannot be undone.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteCampaign(id) },
      ]);
    },
    [deleteCampaign]
  );

  if (isLoading && campaigns.length === 0) {
    return (
      <SafeAreaView style={styles.safe} testID="campaigns-loading">
        <ScreenHeader
          title="CAMPAIGNS"
          showBack
          fallbackHref="/command"
          action={{ label: 'NEW', onPress: () => router.push('/campaign/create') }}
        />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text variant="caption" color={colors.fgSecondary} style={styles.loadingLabel}>
            LOADING CAMPAIGNS...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && campaigns.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          title="CAMPAIGNS"
          showBack
          fallbackHref="/command"
          action={{ label: 'NEW', onPress: () => router.push('/campaign/create') }}
        />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Campaigns failed to load"
          body="We could not restore your scheduled and active campaigns. Retry before making launch or delete decisions."
          actionLabel="RETRY CAMPAIGNS"
          onAction={() => {
            void loadCampaigns();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="CAMPAIGNS"
        showBack
        fallbackHref="/command"
        action={{ label: 'NEW', onPress: () => router.push('/campaign/create') }}
      />

      {/* ── Filter tabs ─────────────────────────────────────────────────── */}
      <View style={styles.tabRow}>
        {FILTER_TABS.map((t, i) => (
          <View key={t.value} style={styles.tabItem}>
            {i > 0 && (
              <Text variant="body" color={colors.fgSecondary}>{' · '}</Text>
            )}
            <Pressable onPress={() => setTab(t.value)} accessibilityRole="tab">
              <Text
                variant="body"
                color={tab === t.value ? colors.fg : colors.fgSecondary}
              >
                {t.label}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>

      <Divider />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <CampaignCard
            item={item}
            onPress={() => router.push(`/campaign/${item.id}`)}
            onLongPress={() => handleDelete(item.id, item.name)}
          />
        )}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <EmptyState message="NO CAMPAIGNS." />
        }
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  loadingLabel: {
    letterSpacing: 0.6,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  separator: {
    height: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  campaignName: {
    flex: 1,
    marginRight: spacing.sm,
  },
  schedDate: {
    marginBottom: spacing.xs,
  },
  desc: {
    marginBottom: spacing.xs,
  },
  meta: {
    marginTop: spacing.xs,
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
