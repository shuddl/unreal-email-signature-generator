import { useCallback, useEffect } from 'react';
import { View, SectionList, StyleSheet } from 'react-native';
import { Text, ActivityIndicator, Snackbar } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import type { AgentTask } from '../../lib/stores/agent-tasks';
import { TaskCard } from '../../lib/components/TaskCard';
import { appTheme } from '../../lib/theme';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentInboxScreen() {
  const { tasks, pendingCount, isLoading, error, loadTasks, approveTask, rejectTask } =
    useAgentTasksStore();

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApprove = useCallback(
    (id: string) => {
      approveTask(id);
    },
    [approveTask]
  );

  const handleReject = useCallback(
    (id: string) => {
      rejectTask(id);
    },
    [rejectTask]
  );

  // Build sections: pending first, then completed/rejected
  const pending = tasks.filter((t) => t.status === 'pending');
  const completed = tasks.filter((t) => t.status !== 'pending');

  const sections: Array<{ title: string; data: AgentTask[] }> = [];
  if (pending.length > 0) {
    sections.push({ title: `Pending (${pendingCount})`, data: pending });
  }
  if (completed.length > 0) {
    sections.push({ title: 'Completed', data: completed });
  }

  const renderItem = useCallback(
    ({ item }: { item: AgentTask }) => (
      <TaskCard task={item} onApprove={handleApprove} onReject={handleReject} />
    ),
    [handleApprove, handleReject]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: { title: string } }) => (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <View style={styles.sectionDivider} />
      </View>
    ),
    []
  );

  if (isLoading && tasks.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={appTheme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Subtitle row */}
      <View style={styles.subtitleRow}>
        <Text style={styles.subtitle}>
          {pendingCount > 0 ? `${pendingCount} task${pendingCount !== 1 ? 's' : ''} awaiting review` : 'All caught up'}
        </Text>
        <MaterialCommunityIcons
          name="refresh"
          size={20}
          color={appTheme.colors.onSurfaceVariant}
          onPress={loadTasks}
          accessibilityLabel="Refresh tasks"
        />
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState />}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
      />

      <Snackbar visible={!!error} onDismiss={() => {}} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIconWrap}>
        <MaterialCommunityIcons name="inbox-outline" size={40} color={appTheme.colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>Inbox is empty</Text>
      <Text style={styles.emptyHint}>
        Your agent will propose tasks as it learns your patterns
      </Text>
    </View>
  );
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

  // Subtitle
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 13,
    color: appTheme.colors.onSurfaceVariant,
  },

  // List
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },

  // Section headers
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: appTheme.colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionDivider: {
    flex: 1,
    borderRadius: 1,
    backgroundColor: appTheme.colors.outline,
  },

  // Empty state
  empty: {
    alignItems: 'center',
    paddingTop: spacing.xxl,
    gap: spacing.md,
  },
  emptyIconWrap: {
    width: 72,
    borderRadius: 36,
    backgroundColor: appTheme.colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: appTheme.colors.onSurface,
  },
  emptyHint: {
    fontSize: 13,
    color: appTheme.colors.onSurfaceVariant,
    textAlign: 'center',
    maxWidth: 240,
    lineHeight: 19,
  },
});
