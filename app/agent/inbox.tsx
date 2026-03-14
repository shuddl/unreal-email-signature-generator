import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import type { AgentTask } from '../../lib/stores/agent-tasks';
import {
  Text,
  ScreenHeader,
  Card,
  Button,
  Divider,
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
        <Text variant="caption" color={colors.coral}>{eyebrow}</Text>
      </View>
      <Text variant="headline" style={styles.routeStateTitle}>{title}</Text>
      <Text variant="body" color={colors.fgSecondary} style={styles.routeStateBody}>{body}</Text>
      <View style={styles.routeStateActionWrap}>
        <Button label={actionLabel} mode="primary" onPress={onAction} />
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentInboxScreen() {
  const router = useRouter();
  const { tasks, pendingCount, isLoading, error, loadTasks, approveTask, rejectTask } =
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

  if (error && tasks.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="INBOX" showBack={true} />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Inbox failed to load"
          body="We could not restore your approval queue. Retry to reload pending actions and completed task history."
          actionLabel="Retry inbox"
          onAction={() => {
            void loadTasks();
          }}
        />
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
          <RouteStatePanel
            eyebrow="All clear"
            title="Inbox is clear"
            body="There is nothing waiting for approval right now. Jump back to the dashboard to review agent activity and recent wins."
            actionLabel="Open dashboard"
            onAction={() => router.push('/agent/dashboard')}
          />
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
