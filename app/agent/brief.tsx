import { useEffect, useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useAnalyticsStore } from '../../lib/stores/analytics';
import { generateDailyBrief, type DailyBrief, type BriefBullet } from '../../lib/agent/daily-brief';
import { appTheme } from '../../lib/theme';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Bullet type config ────────────────────────────────────────────────────────

type BulletType = BriefBullet['type'];

const BULLET_ACCENT: Record<BulletType, string> = {
  win: '#10B981',       // emerald
  loss: '#FF4D6A',      // red
  change: '#06B6D4',    // cyan
  action: '#7C3AED',    // violet
  experiment: '#F59E0B', // amber
};

const BULLET_ICON: Record<BulletType, keyof typeof MaterialCommunityIcons.glyphMap> = {
  win: 'check-circle-outline',
  loss: 'alert-circle-outline',
  change: 'arrow-right-circle-outline',
  action: 'lightning-bolt-circle',
  experiment: 'flask-outline',
};

const BULLET_LABEL: Record<BulletType, string> = {
  win: 'WIN',
  loss: 'LOSS',
  change: 'CHANGE',
  action: 'ACTION',
  experiment: 'EXPERIMENT',
};

// ─── Bullet card ──────────────────────────────────────────────────────────────

function BulletCard({ bullet }: { bullet: BriefBullet }) {
  const accent = BULLET_ACCENT[bullet.type];
  const icon = BULLET_ICON[bullet.type];
  const label = BULLET_LABEL[bullet.type];

  return (
    <View style={[styles.bulletCard, { borderLeftColor: accent }]}>
      {/* Type pill row */}
      <View style={styles.bulletHeader}>
        <MaterialCommunityIcons name={icon} size={15} color={accent} />
        <Text style={[styles.bulletTypeLabel, { color: accent }]}>{label}</Text>
      </View>

      {/* Bullet text */}
      <Text style={styles.bulletText}>{bullet.text}</Text>

      {/* Optional metric delta chip */}
      {bullet.delta !== undefined && bullet.delta !== 0 && (
        <View
          style={[
            styles.deltaChip,
            {
              backgroundColor:
                bullet.delta > 0
                  ? appTheme.colors.tertiaryContainer
                  : appTheme.colors.errorContainer,
            },
          ]}
        >
          <Text
            style={[
              styles.deltaText,
              {
                color:
                  bullet.delta > 0 ? appTheme.colors.tertiary : appTheme.colors.error,
              },
            ]}
          >
            {bullet.delta > 0 ? '+' : ''}
            {bullet.delta} clicks
          </Text>
        </View>
      )}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function DailyBriefScreen() {
  const { profile, loadProfile } = useAgentProfileStore();
  const { summary, loadSummary, isLoading: analyticsLoading } = useAnalyticsStore();
  const [brief, setBrief] = useState<DailyBrief | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const buildBrief = useCallback(() => {
    const series = summary?.dailySeries ?? [];
    const sortedDesc = [...series].sort(
      (a, b) => new Date(b.day).getTime() - new Date(a.day).getTime()
    );
    const clicksLast24h = sortedDesc[0]?.clicks ?? 0;
    const clicksPrev24h = sortedDesc[1]?.clicks ?? 0;

    const totals = summary?.totals;
    let openRate: number | null = null;
    if (totals && totals.clicks > 0) {
      openRate = totals.uniqueOpens / totals.clicks;
    }

    const topLink = summary?.topLinks?.[0];
    const topVariantName = topLink?.label ?? null;

    const generated = generateDailyBrief({
      clicksLast24h,
      clicksPrev24h,
      topVariantName,
      openRate,
      pendingTasks: 0,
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

  // Format the date header
  const today = new Date();
  const dateLabel = today.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={appTheme.colors.primary}
            colors={[appTheme.colors.primary]}
          />
        }
      >
        {/* ── Date header ──────────────────────────────────────────────────── */}
        <View style={styles.dateHeader}>
          <View style={styles.dateHeaderLeft}>
            <Text style={styles.dateLabel}>{dateLabel}</Text>
            <Text style={styles.briefHeading}>Daily Brief</Text>
          </View>
          <View style={styles.dateHeaderRight}>
            <MaterialCommunityIcons
              name="lightning-bolt"
              size={22}
              color={appTheme.colors.secondary}
            />
          </View>
        </View>

        {/* Agent label */}
        {profile && (
          <Text style={styles.agentLabel}>
            {profile.roleTitle} — {profile.tone} tone
          </Text>
        )}

        {/* ── Loading ──────────────────────────────────────────────────────── */}
        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={appTheme.colors.primary} />
            <Text style={styles.loadingText}>Generating brief...</Text>
          </View>
        )}

        {/* ── Bullets ──────────────────────────────────────────────────────── */}
        {!isLoading && brief && (
          <>
            {brief.bullets.map((bullet, index) => (
              <BulletCard key={`${bullet.type}-${index}`} bullet={bullet} />
            ))}

            {/* Recommended action card */}
            {brief.recommendedAction && (
              <View style={styles.recommendedCard}>
                <View style={styles.recommendedHeader}>
                  <MaterialCommunityIcons
                    name="lightbulb-outline"
                    size={15}
                    color={appTheme.colors.warning}
                  />
                  <Text style={styles.recommendedLabel}>RECOMMENDED ACTION</Text>
                </View>
                <Text style={styles.recommendedText}>{brief.recommendedAction}</Text>
              </View>
            )}
          </>
        )}

        {/* ── Empty ────────────────────────────────────────────────────────── */}
        {!isLoading && !brief && (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons
              name="weather-cloudy"
              size={36}
              color={appTheme.colors.onSurfaceVariant}
            />
            <Text style={styles.emptyText}>No brief available yet.</Text>
            <Text style={styles.emptyHint}>Pull down to refresh.</Text>
          </View>
        )}

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        {brief && (
          <View style={styles.footer}>
            <MaterialCommunityIcons
              name="chart-line"
              size={12}
              color={appTheme.colors.textTertiary}
            />
            <Text style={styles.footerText}>
              Powered by your analytics · Last updated{' '}
              {new Date(brief.generatedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: appTheme.colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },

  // Date header
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: spacing.xs,
  },
  dateHeaderLeft: {
    gap: 2,
  },
  dateHeaderRight: {
    width: 40,
    borderRadius: 20,
    backgroundColor: `${appTheme.colors.secondary}22`,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  dateLabel: {
    fontSize: 12,
    color: appTheme.colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '500',
  },
  briefHeading: {
    fontSize: 24,
    fontWeight: '700',
    color: appTheme.colors.onSurface,
    letterSpacing: 0.3,
  },
  agentLabel: {
    fontSize: 12,
    color: appTheme.colors.textTertiary,
    marginTop: -spacing.xs,
  },

  // Loading
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  loadingText: {
    fontSize: 14,
    color: appTheme.colors.onSurfaceVariant,
  },

  // Bullet card
  bulletCard: {
    backgroundColor: appTheme.colors.surfaceVariant,
    borderRadius: borderRadius.md,
    borderLeftWidth: 3,
    padding: spacing.md,
    gap: spacing.sm,
  },
  bulletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  bulletTypeLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  bulletText: {
    fontSize: 14,
    color: appTheme.colors.onSurface,
    lineHeight: 22,
  },
  deltaChip: {
    alignSelf: 'flex-start',
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  deltaText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Recommended action
  recommendedCard: {
    backgroundColor: `${appTheme.colors.warning}18`,
    borderRadius: borderRadius.md,
    borderLeftWidth: 3,
    borderLeftColor: appTheme.colors.warning,
    padding: spacing.md,
    gap: spacing.sm,
  },
  recommendedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  recommendedLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: appTheme.colors.warning,
    letterSpacing: 1,
  },
  recommendedText: {
    fontSize: 14,
    color: appTheme.colors.onSurface,
    lineHeight: 22,
  },

  // Empty state
  emptyCard: {
    backgroundColor: appTheme.colors.surfaceVariant,
    borderRadius: borderRadius.md,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600',
    color: appTheme.colors.onSurface,
  },
  emptyHint: {
    fontSize: 13,
    color: appTheme.colors.onSurfaceVariant,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    justifyContent: 'center',
    paddingTop: spacing.xs,
  },
  footerText: {
    fontSize: 11,
    color: appTheme.colors.textTertiary,
    textAlign: 'center',
  },
});
