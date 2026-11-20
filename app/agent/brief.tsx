import { useEffect, useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useAnalyticsStore } from '../../lib/stores/analytics';
import { generateDailyBrief, type DailyBrief, type BriefBullet } from '../../lib/agent/daily-brief';
import { Text, ScreenHeader, Divider, Button } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

// ─── Bullet type labels ────────────────────────────────────────────────────────

type BulletType = BriefBullet['type'];

const BULLET_LABEL: Record<BulletType, string> = {
  win: 'WIN',
  loss: 'LOSS',
  change: 'CHANGE',
  action: 'ACTION',
  experiment: 'EXPERIMENT',
};

// ─── Bullet row ───────────────────────────────────────────────────────────────

function BulletRow({ bullet }: { bullet: BriefBullet }) {
  const label = BULLET_LABEL[bullet.type];
  const isAction = bullet.type === 'action';

  return (
    <View style={styles.bulletRow}>
      <Text variant="caption" color={isAction ? colors.coral : colors.fgSecondary}>
        {label}
      </Text>
      <Text variant="body" style={styles.bulletText}>
        {'— '}
        {bullet.text}
      </Text>
      {bullet.delta !== undefined && bullet.delta !== 0 && (
        <Text variant="caption" color={bullet.delta > 0 ? colors.fg : colors.fgSecondary}>
          {bullet.delta > 0 ? '+' : ''}
          {bullet.delta} CLICKS
        </Text>
      )}
    </View>
  );
}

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
        <Button label={actionLabel} mode="primary" onPress={onAction} />
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function DailyBriefScreen() {
  const { profile, error: profileError, loadProfile } = useAgentProfileStore();
  const {
    summary,
    error: analyticsError,
    loadSummary,
    isLoading: analyticsLoading,
  } = useAnalyticsStore();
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
  const routeError = analyticsError || profileError;

  // Date header — Syne headline
  const today = new Date();
  const dateLabel = today
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
    .toUpperCase();

  // Group bullets by section (wins/losses, changes, actions, experiments)
  const winsAndLosses = brief?.bullets.filter((b) => b.type === 'win' || b.type === 'loss') ?? [];
  const changes = brief?.bullets.filter((b) => b.type === 'change') ?? [];
  const actionsAndExperiments =
    brief?.bullets.filter((b) => b.type === 'action' || b.type === 'experiment') ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="BRIEF" showBack={true} fallbackHref="/agent" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.coral} />
        }
      >
        {/* ── Date ──────────────────────────────────────────────────────── */}
        <Text variant="headline" style={styles.dateLabel}>
          {dateLabel}
        </Text>

        {profile && (
          <Text variant="caption" color={colors.fgSecondary} style={styles.agentLabel}>
            {profile.roleTitle.toUpperCase()} — {profile.tone.toUpperCase()} TONE
          </Text>
        )}

        {/* ── Loading ───────────────────────────────────────────────────── */}
        {isLoading && (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={colors.coral} />
            <Text variant="caption" color={colors.fgSecondary} style={styles.loadingText}>
              GENERATING...
            </Text>
          </View>
        )}

        {!isLoading && !brief && routeError && (
          <RouteStatePanel
            eyebrow="Load issue"
            title="Daily brief failed to load"
            body="We could not generate your latest summary. Retry to reload analytics context and rebuild the brief."
            actionLabel="Retry brief"
            onAction={() => {
              void onRefresh();
            }}
          />
        )}

        {/* ── Empty ─────────────────────────────────────────────────────── */}
        {!isLoading && !brief && !routeError && (
          <RouteStatePanel
            eyebrow="No brief yet"
            title="No daily brief available"
            body="There is not enough recent activity to generate a useful summary yet. Refresh after more signature traffic lands."
            actionLabel="Refresh brief"
            onAction={() => {
              void onRefresh();
            }}
          />
        )}

        {/* ── Bullets ───────────────────────────────────────────────────── */}
        {!isLoading && brief && (
          <>
            {winsAndLosses.length > 0 && (
              <>
                <Divider />
                <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
                  PERFORMANCE
                </Text>
                {winsAndLosses.map((bullet, i) => (
                  <BulletRow key={`${bullet.type}-${i}`} bullet={bullet} />
                ))}
              </>
            )}

            {changes.length > 0 && (
              <>
                <Divider />
                <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
                  CHANGES
                </Text>
                {changes.map((bullet, i) => (
                  <BulletRow key={`change-${i}`} bullet={bullet} />
                ))}
              </>
            )}

            {actionsAndExperiments.length > 0 && (
              <>
                <Divider />
                <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
                  ACTIONS
                </Text>
                {actionsAndExperiments.map((bullet, i) => (
                  <BulletRow key={`action-${i}`} bullet={bullet} />
                ))}
              </>
            )}

            {/* Recommended action */}
            {brief.recommendedAction && (
              <>
                <Divider />
                <Text variant="caption" color={colors.coral} style={styles.sectionLabel}>
                  RECOMMENDED
                </Text>
                <Text variant="body" style={styles.recommendedText}>
                  {'— '}
                  {brief.recommendedAction}
                </Text>
              </>
            )}

            <Divider />
            <Text variant="caption" color={colors.fgSecondary} style={styles.footer}>
              GENERATED{' '}
              {new Date(brief.generatedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  dateLabel: {
    marginBottom: spacing.xs,
  },
  agentLabel: {
    marginBottom: spacing.md,
  },
  centered: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  routeState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: 999,
    backgroundColor: colors.coralMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateTitle: {
    textAlign: 'center',
  },
  routeStateBody: {
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateActionWrap: {
    marginTop: spacing.sm,
    width: '100%',
  },
  loadingText: {
    marginTop: spacing.sm,
  },
  sectionLabel: {
    paddingVertical: spacing.sm,
  },
  bulletRow: {
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  bulletText: {
    lineHeight: 22,
  },
  recommendedText: {
    paddingVertical: spacing.sm,
    lineHeight: 22,
  },
  footer: {
    paddingTop: spacing.sm,
    textAlign: 'center',
  },
});
