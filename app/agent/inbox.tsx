import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import {
  Appbar,
  Card,
  Text,
  Button,
  Chip,
  ActivityIndicator,
  Snackbar,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import type { AgentTask, AgentTaskType } from '../../lib/stores/agent-tasks';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Task type display config ─────────────────────────────────────────────────

const TYPE_LABELS: Record<AgentTaskType, string> = {
  signature_update: 'Signature',
  campaign_draft: 'Campaign',
  brief: 'Brief',
  experiment: 'Experiment',
  recommendation: 'Recommendation',
};

const TYPE_ICONS: Record<AgentTaskType, string> = {
  signature_update: 'email-edit-outline',
  campaign_draft: 'calendar-clock',
  brief: 'lightning-bolt-outline',
  experiment: 'test-tube',
  recommendation: 'lightbulb-outline',
};

const TYPE_COLORS: Record<AgentTaskType, string> = {
  signature_update: '#DBEAFE',
  campaign_draft: '#FEF3C7',
  brief: '#E0F2FE',
  experiment: '#F3E8FF',
  recommendation: '#DCFCE7',
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentInboxScreen() {
  const { tasks, pendingCount, isLoading, error, loadTasks, approveTask, rejectTask } =
    useAgentTasksStore();

  useEffect(() => {
    loadTasks();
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

  const renderItem = useCallback(
    ({ item }: { item: AgentTask }) => (
      <TaskCard task={item} onApprove={handleApprove} onReject={handleReject} />
    ),
    [handleApprove, handleReject]
  );

  if (isLoading && tasks.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content
          title="Work Inbox"
          subtitle={pendingCount > 0 ? `${pendingCount} pending` : 'All caught up'}
        />
        <Appbar.Action
          icon="refresh"
          onPress={loadTasks}
          accessibilityLabel="Refresh tasks"
        />
      </Appbar.Header>

      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState />}
      />

      <Snackbar visible={!!error} onDismiss={() => {}} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

// ─── Task card ────────────────────────────────────────────────────────────────

interface TaskCardProps {
  task: AgentTask;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

function TaskCard({ task, onApprove, onReject }: TaskCardProps) {
  const isPending = task.status === 'pending';
  const isApproved = task.status === 'approved';
  const isRejected = task.status === 'rejected';

  const typeLabel = TYPE_LABELS[task.type] ?? task.type;
  const typeIcon = TYPE_ICONS[task.type] ?? 'circle-outline';
  const typeBgColor = TYPE_COLORS[task.type] ?? '#F1F5F9';

  return (
    <Card
      mode="outlined"
      style={[
        styles.card,
        isApproved && styles.approvedCard,
        isRejected && styles.rejectedCard,
      ]}
      accessibilityLabel={`Task: ${task.title}, status: ${task.status}`}
    >
      <Card.Content style={styles.cardContent}>
        {/* Header row: type badge + status icon */}
        <View style={styles.cardHeader}>
          <Chip
            icon={() => (
              <MaterialCommunityIcons
                name={typeIcon as keyof typeof MaterialCommunityIcons.glyphMap}
                size={14}
                color="#475569"
              />
            )}
            style={[styles.typeBadge, { backgroundColor: typeBgColor }]}
            textStyle={styles.typeBadgeText}
            compact
          >
            {typeLabel}
          </Chip>

          {isApproved && (
            <View style={styles.statusBadge} accessibilityLabel="Approved">
              <MaterialCommunityIcons name="check-circle" size={20} color="#22C55E" />
              <Text variant="labelSmall" style={styles.approvedText}>
                Approved
              </Text>
            </View>
          )}
          {isRejected && (
            <View style={styles.statusBadge} accessibilityLabel="Rejected">
              <MaterialCommunityIcons name="close-circle" size={20} color="#EF4444" />
              <Text variant="labelSmall" style={styles.rejectedText}>
                Rejected
              </Text>
            </View>
          )}
        </View>

        {/* Task title */}
        <Text variant="titleSmall" style={styles.taskTitle}>
          {task.title}
        </Text>

        {/* Task description */}
        {task.description && (
          <Text variant="bodySmall" style={styles.taskDescription}>
            {task.description}
          </Text>
        )}

        {/* Metadata row */}
        <View style={styles.metaRow}>
          <Text variant="labelSmall" style={styles.metaText}>
            Priority {task.priority}
          </Text>
          <Text variant="labelSmall" style={styles.metaText}>
            {formatTime(task.createdAt)}
          </Text>
        </View>
      </Card.Content>

      {/* Approve / Reject actions (only when pending) */}
      {isPending && (
        <Card.Actions style={styles.cardActions}>
          <Button
            mode="outlined"
            onPress={() => onReject(task.id)}
            textColor="#EF4444"
            style={styles.rejectButton}
            accessibilityLabel={`Reject task: ${task.title}`}
          >
            Reject
          </Button>
          <Button
            mode="contained"
            onPress={() => onApprove(task.id)}
            style={styles.approveButton}
            accessibilityLabel={`Approve task: ${task.title}`}
          >
            Approve
          </Button>
        </Card.Actions>
      )}
    </Card>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <View style={styles.empty}>
      <MaterialCommunityIcons name="inbox-outline" size={48} color="#CBD5E1" />
      <Text variant="titleMedium" style={styles.emptyTitle}>
        Inbox is empty
      </Text>
      <Text variant="bodySmall" style={styles.emptyHint}>
        Your agent will propose tasks as it learns your patterns
      </Text>
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? 'Yesterday' : `${diffDays}d ago`;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.sm },

  // Task card
  card: { borderRadius: borderRadius.md },
  approvedCard: { borderLeftWidth: 3, borderLeftColor: '#22C55E' },
  rejectedCard: { borderLeftWidth: 3, borderLeftColor: '#EF4444', opacity: 0.7 },
  cardContent: { gap: spacing.sm },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeBadge: { borderRadius: borderRadius.full },
  typeBadgeText: { fontSize: 11 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  approvedText: { color: '#22C55E', fontWeight: '600' },
  rejectedText: { color: '#EF4444', fontWeight: '600' },
  taskTitle: { fontWeight: '600', color: '#0F172A' },
  taskDescription: { color: '#475569', lineHeight: 20 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  metaText: { color: '#94A3B8' },
  cardActions: { paddingTop: 0, gap: spacing.sm },
  rejectButton: { flex: 1, borderColor: '#EF4444' },
  approveButton: { flex: 1 },

  // Empty state
  empty: {
    alignItems: 'center',
    paddingTop: spacing.xxl,
    gap: spacing.sm,
  },
  emptyTitle: { color: '#64748B', fontWeight: '600' },
  emptyHint: { color: '#94A3B8', textAlign: 'center', maxWidth: 240 },
});
