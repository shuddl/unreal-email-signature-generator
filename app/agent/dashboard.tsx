import { useEffect } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, Badge, ActivityIndicator, Chip } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import type { AgentTask } from '../../lib/stores/agent-tasks';
import { MetricCard } from '../../lib/components/MetricCard';
import { appTheme } from '../../lib/theme';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Action card config ────────────────────────────────────────────────────────

interface ActionCard {
  title: string;
  description: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  pathname: string;
  accentColor: string;
  badge?: number;
}

// ─── Tone badge colors ─────────────────────────────────────────────────────────

const TONE_COLORS: Record<string, string> = {
  professional: '#06B6D4',
  casual: '#10B981',
  bold: '#7C3AED',
  friendly: '#F59E0B',
};

// ─── Authority level display ───────────────────────────────────────────────────

const AUTHORITY_DESC: Record<string, string> = {
  suggest: 'Suggest only',
  'semi-auto': 'Semi-auto',
  auto: 'Full auto',
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentDashboardScreen() {
  const { profile, isLoading: profileLoading, loadProfile } = useAgentProfileStore();
  const { tasks, pendingCount, isLoading: tasksLoading, loadTasks } = useAgentTasksStore();

  useEffect(() => {
    loadProfile();
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isLoading = profileLoading || tasksLoading;

  // Most recent completed brief
  const lastBriefTask = tasks
    .filter((t) => t.type === 'brief' && t.status === 'completed')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];

  const lastBriefDate = lastBriefTask ? formatDate(lastBriefTask.updatedAt) : 'Not run yet';

  // Brief streak — consecutive days with completed briefs
  const briefStreak = computeBriefStreak(tasks);

  // Clicks today from task payloads
  const clicksToday = tasks
    .filter((t) => {
      const d = new Date(t.createdAt);
      const now = new Date();
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate() &&
        typeof t.payload?.clicksToday === 'number'
      );
    })
    .reduce((acc, t) => acc + (Number(t.payload?.clicksToday) || 0), 0);

  const toneColor = TONE_COLORS[profile?.tone ?? ''] ?? appTheme.colors.secondary;
  const authorityDesc = AUTHORITY_DESC[profile?.authorityLevel ?? ''] ?? 'Suggest only';

  const actionCards: ActionCard[] = [
    {
      title: 'Work Inbox',
      description: 'Review and approve proposals',
      icon: 'inbox-outline',
      pathname: '/agent/inbox',
      accentColor: '#7C3AED',
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      title: 'Daily Brief',
      description: 'Performance summary',
      icon: 'lightning-bolt-outline',
      pathname: '/agent/brief',
      accentColor: '#06B6D4',
    },
    {
      title: 'Signature Lab',
      description: 'A/B test variants',
      icon: 'test-tube',
      pathname: '/agent/signature-lab',
      accentColor: '#10B981',
    },
    {
      title: 'Agent Profile',
      description: 'Role, tone & authority',
      icon: 'account-cog-outline',
      pathname: '/agent/profile',
      accentColor: '#F59E0B',
    },
    {
      title: 'Experiments',
      description: 'A/B results & winners',
      icon: 'flask-outline',
      pathname: '/agent/experiment-results',
      accentColor: '#A855F7',
    },
  ];

  if (isLoading && !profile) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={appTheme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Agent header ─────────────────────────────────────────────────── */}
        <View style={styles.agentHeader}>
          <View style={styles.agentIconWrap}>
            <MaterialCommunityIcons
              name="robot-excited-outline"
              size={28}
              color={appTheme.colors.primary}
            />
          </View>
          <View style={styles.agentHeaderText}>
            <Text style={styles.agentName}>
              {profile?.roleTitle ?? 'Marketing Operations'}
            </Text>
            <View style={styles.agentBadgeRow}>
              {profile?.tone ? (
                <Chip
                  compact
                  style={[styles.toneBadge, { borderColor: toneColor }]}
                  textStyle={[styles.toneBadgeText, { color: toneColor }]}
                >
                  {profile.tone}
                </Chip>
              ) : null}
              <Chip
                compact
                style={styles.authorityChip}
                textStyle={styles.authorityChipText}
              >
                {authorityDesc}
              </Chip>
            </View>
          </View>
        </View>

        {/* ── Metric stats row ─────────────────────────────────────────────── */}
        <View style={styles.metricsRow}>
          <MetricCard
            label="Pending"
            value={pendingCount}
            accentColor="#FF4D6A"
          />
          <MetricCard
            label="Clicks today"
            value={clicksToday}
            accentColor="#06B6D4"
          />
          <MetricCard
            label="Brief streak"
            value={briefStreak}
            accentColor="#10B981"
          />
        </View>

        {/* ── Action grid 2×2 ─────────────────────────────────────────────── */}
        <View style={styles.actionGrid}>
          {actionCards.map((card) => (
            <TouchableOpacity
              key={card.pathname}
              style={[styles.actionCard, { borderLeftColor: card.accentColor }]}
              onPress={() => router.push({ pathname: card.pathname } as any)}
              activeOpacity={0.75}
              accessibilityLabel={`Navigate to ${card.title}`}
              accessibilityRole="button"
            >
              <View style={styles.actionCardTop}>
                <View
                  style={[
                    styles.actionIconWrap,
                    { backgroundColor: `${card.accentColor}22` },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={card.icon}
                    size={22}
                    color={card.accentColor}
                  />
                </View>
                {card.badge !== undefined && (
                  <Badge style={styles.actionBadge}>{card.badge}</Badge>
                )}
              </View>
              <Text style={styles.actionTitle}>{card.title}</Text>
              <Text style={styles.actionDesc} numberOfLines={2}>
                {card.description}
              </Text>
              <MaterialCommunityIcons
                name="chevron-right"
                size={16}
                color={appTheme.colors.textTertiary}
                style={styles.actionChevron}
              />
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Last brief preview ───────────────────────────────────────────── */}
        {lastBriefTask && (
          <View style={styles.briefPreview}>
            <View style={styles.briefPreviewHeader}>
              <MaterialCommunityIcons
                name="lightning-bolt"
                size={14}
                color={appTheme.colors.secondary}
              />
              <Text style={styles.briefPreviewLabel}>Last brief</Text>
              <Text style={styles.briefPreviewDate}>{lastBriefDate}</Text>
            </View>
            <Text style={styles.briefPreviewText} numberOfLines={2}>
              {String(lastBriefTask.payload?.firstBullet ?? 'No preview available')}
            </Text>
          </View>
        )}

      </ScrollView>
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function computeBriefStreak(tasks: AgentTask[]): number {
  const briefDays = new Set(
    tasks
      .filter((t) => t.type === 'brief' && t.status === 'completed')
      .map((t) => new Date(t.updatedAt).toDateString())
  );

  let streak = 0;
  const check = new Date();
  while (briefDays.has(check.toDateString())) {
    streak++;
    check.setDate(check.getDate() - 1);
  }
  return streak;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: appTheme.colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: appTheme.colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },

  // Agent header
  agentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  agentIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: appTheme.colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: `${appTheme.colors.primary}44`,
  },
  agentHeaderText: {
    flex: 1,
    gap: spacing.xs,
  },
  agentName: {
    fontSize: 18,
    fontWeight: '700',
    color: appTheme.colors.onSurface,
    letterSpacing: 0.2,
  },
  agentBadgeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  toneBadge: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    height: 22,
  },
  toneBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  authorityChip: {
    backgroundColor: appTheme.colors.surfaceVariant,
    height: 22,
  },
  authorityChipText: {
    fontSize: 10,
    color: appTheme.colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Metrics row
  metricsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },

  // Action grid
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionCard: {
    width: '47.5%',
    backgroundColor: appTheme.colors.surfaceVariant,
    borderRadius: borderRadius.md,
    borderLeftWidth: 3,
    padding: spacing.md,
    gap: spacing.xs,
    minHeight: 130,
  },
  actionCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  actionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBadge: {
    backgroundColor: '#FF4D6A',
    fontSize: 10,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: appTheme.colors.onSurface,
    letterSpacing: 0.1,
  },
  actionDesc: {
    fontSize: 11,
    color: appTheme.colors.onSurfaceVariant,
    lineHeight: 16,
  },
  actionChevron: {
    alignSelf: 'flex-end',
    marginTop: 'auto',
  },

  // Brief preview
  briefPreview: {
    backgroundColor: appTheme.colors.surfaceVariant,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: appTheme.colors.secondary,
    gap: spacing.xs,
  },
  briefPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  briefPreviewLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: appTheme.colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    flex: 1,
  },
  briefPreviewDate: {
    fontSize: 11,
    color: appTheme.colors.textTertiary,
  },
  briefPreviewText: {
    fontSize: 13,
    color: appTheme.colors.onSurfaceVariant,
    lineHeight: 19,
  },
});
