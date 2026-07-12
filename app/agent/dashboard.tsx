import { useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import type { AgentTask } from '../../lib/stores/agent-tasks';
import { ScreenHeader, Stat, Divider, ListItem } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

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
        <Text style={styles.routeStateBadgeText}>{eyebrow}</Text>
      </View>
      <Text style={styles.routeStateTitle}>{title}</Text>
      <Text style={styles.routeStateBody}>{body}</Text>
      <TouchableOpacity
        style={styles.routeStateAction}
        onPress={onAction}
        accessibilityLabel={actionLabel}
      >
        <Text style={styles.routeStateActionText}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'TODAY';
  if (diffDays === 1) return 'YESTERDAY';
  if (diffDays < 7) return `${diffDays}D AGO`;
  return date.toLocaleDateString().toUpperCase();
}

function getTopVariantName(tasks: AgentTask[]): string {
  const variants = tasks.filter((t) => t.type === 'variant_rollout' && t.status === 'completed');
  if (variants.length === 0) return '—';
  const sorted = [...variants].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  return String(sorted[0]?.payload?.variantName ?? '—')
    .toUpperCase()
    .slice(0, 12);
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentDashboardScreen() {
  const {
    profile,
    isLoading: profileLoading,
    error: profileError,
    loadProfile,
  } = useAgentProfileStore();
  const {
    tasks,
    pendingCount,
    isLoading: tasksLoading,
    error: tasksError,
    loadTasks,
  } = useAgentTasksStore();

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

  const lastBriefDate = lastBriefTask ? formatDate(lastBriefTask.updatedAt) : 'NEVER';
  const topVariant = getTopVariantName(tasks);

  if (isLoading && !profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  if ((profileError || tasksError) && !profile && tasks.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="AGENT" showBack={true} fallbackHref="/agent" />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Agent dashboard failed to load"
          body="We could not restore your agent overview. Retry to reload profile context, task counts, and the navigation shortcuts."
          actionLabel="Retry dashboard"
          onAction={() => {
            void loadProfile();
            void loadTasks();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="AGENT" showBack={true} fallbackHref="/agent" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* ── Stats row ─────────────────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <View style={styles.statWrap}>
            <Stat value={pendingCount} label="PENDING" coral={true} />
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statWrap}>
            <Stat value={lastBriefDate} label="LAST BRIEF" />
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statWrap}>
            <Stat value={topVariant} label="TOP VARIANT" />
          </View>
        </View>

        <Divider />

        {/* ── Navigation list ───────────────────────────────────────────── */}
        <ListItem
          title="INBOX"
          subtitle={pendingCount > 0 ? `${pendingCount} PENDING` : undefined}
          rightText={pendingCount > 0 ? String(pendingCount) : undefined}
          onPress={() => router.push('/agent/inbox')}
          showArrow
        />
        <Divider />
        <ListItem title="DAILY BRIEF" onPress={() => router.push('/agent/brief')} showArrow />
        <Divider />
        <ListItem
          title="SIGNATURE LAB"
          onPress={() => router.push('/agent/signature-lab')}
          showArrow
        />
        <Divider />
        <ListItem title="PROFILE" onPress={() => router.push('/agent/profile')} showArrow />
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: 999,
    backgroundColor: colors.coralMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateBadgeText: {
    color: colors.coral,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  routeStateTitle: {
    color: colors.fg,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700',
    textAlign: 'center',
  },
  routeStateBody: {
    color: colors.fgSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateAction: {
    marginTop: spacing.sm,
    minHeight: 44,
    backgroundColor: colors.fg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  routeStateActionText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  statWrap: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 40,
    backgroundColor: colors.border,
  },
});
