import { useEffect } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import type { AgentTask } from '../../lib/stores/agent-tasks';
import {
  Text,
  ScreenHeader,
  Stat,
  Divider,
  ListItem,
} from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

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
  const variants = tasks.filter((t) => t.type === 'variant' && t.status === 'completed');
  if (variants.length === 0) return '—';
  const sorted = [...variants].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  return String(sorted[0]?.payload?.variantName ?? '—').toUpperCase().slice(0, 12);
}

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

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="AGENT" showBack={true} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
          onPress={() => router.push('/agent/inbox' as any)}
          showArrow
        />
        <Divider />
        <ListItem
          title="DAILY BRIEF"
          onPress={() => router.push('/agent/brief' as any)}
          showArrow
        />
        <Divider />
        <ListItem
          title="SIGNATURE LAB"
          onPress={() => router.push('/agent/signature-lab' as any)}
          showArrow
        />
        <Divider />
        <ListItem
          title="PROFILE"
          onPress={() => router.push('/agent/profile' as any)}
          showArrow
        />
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
