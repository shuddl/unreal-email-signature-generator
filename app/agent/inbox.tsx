import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import type { AgentTask } from '../../lib/stores/agent-tasks';
import {
  Text,
  ScreenHeader,
  Card,
  Button,
  Divider,
  EmptyState,
} from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

// ─── Task card ────────────────────────────────────────────────────────────────

function TaskCard({
  task,
  onApprove,
  onReject,
}: {
  task: AgentTask;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}) {
  const isPending = task.status === 'pending';

  const timestamp = new Date(task.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).toUpperCase();

  return (
    <Card padding={spacing.md} style={styles.taskCard}>
      <Text variant="body">{String(task.payload?.description ?? task.type)}</Text>
      <Text variant="caption" color={colors.fgSecondary} style={styles.timestamp}>
        {timestamp}
      </Text>
      {isPending && (
        <>
          <Divider />
          <View style={styles.actionRow}>
            <View style={styles.actionBtn}>
              <Button
                label="APPROVE"
                mode="primary"
                onPress={() => onApprove(task.id)}
              />
            </View>
            <View style={styles.actionBtn}>
              <Button
                label="REJECT"
                mode="destructive"
                onPress={() => onReject(task.id)}
              />
            </View>
          </View>
        </>
      )}
      {!isPending && (
        <Text variant="caption" color={colors.fgSecondary} style={styles.statusLabel}>
          {task.status.toUpperCase()}
        </Text>
      )}
    </Card>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text variant="caption" color={colors.fgSecondary}>{title}</Text>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentInboxScreen() {
  const { tasks, pendingCount, isLoading, loadTasks, approveTask, rejectTask } =
    useAgentTasksStore();

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApprove = useCallback(
    (id: string) => { approveTask(id); },
    [approveTask]
  );

  const handleReject = useCallback(
    (id: string) => { rejectTask(id); },
    [rejectTask]
  );

  const pending = tasks.filter((t) => t.status === 'pending');
  const completed = tasks.filter((t) => t.status !== 'pending');

  // Build a flat data array with section separators
  type ListItem =
    | { kind: 'header'; title: string; key: string }
    | { kind: 'task'; task: AgentTask; key: string };

  const listData: ListItem[] = [];
  if (pending.length > 0) {
    listData.push({ kind: 'header', title: `PENDING (${pendingCount})`, key: 'header-pending' });
    pending.forEach((t) => listData.push({ kind: 'task', task: t, key: t.id }));
  }
  if (completed.length > 0) {
    listData.push({ kind: 'header', title: 'COMPLETED', key: 'header-completed' });
    completed.forEach((t) => listData.push({ kind: 'task', task: t, key: t.id }));
  }

  if (isLoading && tasks.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="INBOX" showBack={true} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="INBOX" showBack={true} />
      <FlatList
        data={listData}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState message={'INBOX\nCLEAR.'} />
        }
        renderItem={({ item }) => {
          if (item.kind === 'header') {
            return <SectionHeader title={item.title} />;
          }
          return (
            <TaskCard
              task={item.task}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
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
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  taskCard: {
    gap: spacing.sm,
  },
  timestamp: {
    marginTop: spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
  statusLabel: {
    marginTop: spacing.xs,
  },
  sectionHeader: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  separator: {
    height: spacing.xs,
  },
});
