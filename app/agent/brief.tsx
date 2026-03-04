import { useEffect, useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { Appbar, Card, Text, ActivityIndicator } from 'react-native-paper';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useAnalyticsStore } from '../../lib/stores/analytics';
import { generateDailyBrief, type DailyBrief, type BriefBullet } from '../../lib/agent/daily-brief';

// Color mapping per bullet type
const BULLET_COLORS: Record<BriefBullet['type'], string> = {
  win: '#22c55e',       // green
  loss: '#ef4444',      // red
  change: '#3b82f6',    // blue
  action: '#f97316',    // orange
  experiment: '#a855f7', // purple
};

function BulletCard({ bullet }: { bullet: BriefBullet }) {
  const borderColor = BULLET_COLORS[bullet.type];
  return (
    <Card style={[styles.bulletCard, { borderLeftColor: borderColor }]}>
      <Card.Content style={styles.bulletContent}>
        <View style={[styles.typePill, { backgroundColor: borderColor }]}>
          <Text style={styles.typeLabel} variant="labelSmall">
            {bullet.type.toUpperCase()}
          </Text>
        </View>
        <Text variant="bodyMedium" style={styles.bulletText}>
          {bullet.text}
        </Text>
      </Card.Content>
    </Card>
  );
}

export default function DailyBriefScreen() {
  const { profile, loadProfile } = useAgentProfileStore();
  const { summary, loadSummary, isLoading: analyticsLoading } = useAnalyticsStore();
  const [brief, setBrief] = useState<DailyBrief | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const buildBrief = useCallback(() => {
    // Derive click data from analytics summary daily series
    const series = summary?.dailySeries ?? [];
    const sortedDesc = [...series].sort(
      (a, b) => new Date(b.day).getTime() - new Date(a.day).getTime()
    );
    const clicksLast24h = sortedDesc[0]?.clicks ?? 0;
    const clicksPrev24h = sortedDesc[1]?.clicks ?? 0;

    // Derive open rate: uniqueOpens / total if available
    const totals = summary?.totals;
    let openRate: number | null = null;
    if (totals && totals.clicks > 0) {
      // Use uniqueOpens / clicks as a proxy for open-through rate
      openRate = totals.uniqueOpens / totals.clicks;
    }

    // Top link as proxy for top variant
    const topLink = summary?.topLinks?.[0];
    const topVariantName = topLink?.label ?? null;

    const generated = generateDailyBrief({
      clicksLast24h,
      clicksPrev24h,
      topVariantName,
      openRate,
      pendingTasks: 0, // agent tasks store not loaded here for brevity
    });

    setBrief(generated);
  }, [summary]);

  const load = useCallback(async () => {
    await Promise.all([loadProfile(), loadSummary()]);
  }, [loadProfile, loadSummary]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (summary !== null) {
      buildBrief();
    }
  }, [summary, buildBrief]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const isLoading = analyticsLoading && !brief;

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Daily Brief" />
      </Appbar.Header>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {profile && (
          <Text variant="bodySmall" style={styles.agentLabel}>
            {profile.roleTitle} — {profile.tone} tone
          </Text>
        )}

        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" />
            <Text variant="bodyMedium" style={styles.loadingText}>
              Generating brief...
            </Text>
          </View>
        )}

        {!isLoading && brief && (
          <>
            {brief.bullets.map((bullet, index) => (
              <BulletCard key={`${bullet.type}-${index}`} bullet={bullet} />
            ))}

            {brief.recommendedAction && (
              <Card style={styles.recommendedCard}>
                <Card.Content>
                  <Text variant="labelMedium" style={styles.recommendedLabel}>
                    RECOMMENDED ACTION
                  </Text>
                  <Text variant="bodyMedium">{brief.recommendedAction}</Text>
                </Card.Content>
              </Card>
            )}

            <Text variant="bodySmall" style={styles.generatedAt}>
              Generated at {new Date(brief.generatedAt).toLocaleTimeString()}
            </Text>
          </>
        )}

        {!isLoading && !brief && (
          <Card>
            <Card.Content>
              <Text variant="bodyMedium">No brief available yet. Pull down to refresh.</Text>
            </Card.Content>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  agentLabel: {
    opacity: 0.6,
    marginBottom: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 16,
  },
  loadingText: {
    opacity: 0.6,
  },
  bulletCard: {
    borderLeftWidth: 4,
  },
  bulletContent: {
    gap: 8,
  },
  typePill: {
    alignSelf: 'flex-start',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  typeLabel: {
    color: '#ffffff',
    fontWeight: '700',
  },
  bulletText: {
    lineHeight: 22,
  },
  recommendedCard: {
    backgroundColor: '#fef9c3',
    marginTop: 4,
  },
  recommendedLabel: {
    opacity: 0.7,
    marginBottom: 4,
  },
  generatedAt: {
    textAlign: 'center',
    opacity: 0.5,
    marginTop: 8,
  },
});
