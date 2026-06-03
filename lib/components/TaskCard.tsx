import { FC } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import type { AgentTask, AgentTaskType } from '../stores/agent-tasks';
import { colors, radius, spacing, touchTarget, type } from '../constants/design';

// ─── Type display config ───────────────────────────────────────────────────────

const TYPE_LABELS: Record<AgentTaskType, string> = {
  signature_update: 'Signature',
  campaign_draft: 'Campaign',
  variant_rollout: 'Variant',
  brief: 'Brief',
  experiment: 'Experiment',
  recommendation: 'Recommendation',
};

const TYPE_EMOJIS: Record<AgentTaskType, string> = {
  signature_update: '✉',
  campaign_draft: '📅',
  variant_rollout: '🔄',
  brief: '⚡',
  experiment: '🧪',
  recommendation: '💡',
};

const TYPE_ACCENT: Record<AgentTaskType, string> = {
  signature_update: colors.coral,
  campaign_draft: colors.fg,
  variant_rollout: colors.pink,
  brief: colors.purple,
  experiment: colors.warning,
  recommendation: colors.success,
};

const PRIORITY_DOT: Record<number, string> = {
  1: colors.fgTertiary,
  2: colors.fgTertiary,
  3: colors.warning,
  4: colors.warning,
  5: colors.coral,
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TaskCardProps {
  task: AgentTask;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  testID?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const TaskCard: FC<TaskCardProps> = ({
  task,
  onApprove,
  onReject,
  testID = 'task-card',
}) => {
  const isPending = task.status === 'pending';
  const isApproved = task.status === 'approved';
  const isRejected = task.status === 'rejected';

  const typeLabel = TYPE_LABELS[task.type] ?? task.type;
  const typeEmoji = TYPE_EMOJIS[task.type] ?? '•';
  const accentColor = TYPE_ACCENT[task.type] ?? colors.coral;
  const priorityColor = PRIORITY_DOT[task.priority] ?? colors.fgTertiary;

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        { borderLeftColor: accentColor },
        (isApproved || isRejected) && styles.dimmed,
      ]}
      accessibilityLabel={`Task: ${task.title}, status: ${task.status}`}
    >
      {/* Status overlay for approved/rejected */}
      {isApproved && (
        <View style={styles.statusOverlay} pointerEvents="none">
          <Text style={styles.statusIcon}>✓</Text>
          <Text style={styles.overlayText}>Approved</Text>
        </View>
      )}
      {isRejected && (
        <View style={styles.statusOverlay} pointerEvents="none">
          <Text style={[styles.statusIcon, { color: colors.coral }]}>✕</Text>
          <Text style={[styles.overlayText, { color: colors.coral }]}>Rejected</Text>
        </View>
      )}

      {/* Header: type chip + priority dot */}
      <View style={styles.header}>
        <View style={[styles.typeBadge, { borderColor: accentColor }]}>
          <Text style={styles.typeEmoji}>{typeEmoji}</Text>
          <Text style={[styles.typeBadgeText, { color: accentColor }]}>{typeLabel}</Text>
        </View>

        <View style={styles.priorityRow}>
          <View style={[styles.priorityDot, { backgroundColor: priorityColor }]} />
          <Text style={styles.priorityLabel}>
            {task.priority >= 5 ? 'High' : task.priority >= 3 ? 'Medium' : 'Low'}
          </Text>
        </View>
      </View>

      {/* Task title */}
      <Text style={styles.title}>{task.title}</Text>

      {/* Task description */}
      {task.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {task.description}
        </Text>
      ) : null}

      {/* Meta row: timestamp */}
      <Text style={styles.timestamp}>{formatTime(task.createdAt)}</Text>

      {/* Actions (pending only) */}
      {isPending && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.rejectBtn]}
            onPress={() => onReject(task.id)}
            accessibilityLabel={`Reject task: ${task.title}`}
          >
            <Text style={[styles.btnText, { color: colors.coral }]}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.approveBtn, { backgroundColor: colors.success }]}
            onPress={() => onApprove(task.id)}
            accessibilityLabel={`Approve task: ${task.title}`}
          >
            <Text style={[styles.btnText, { color: colors.white }]}>Approve</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    padding: spacing.md,
    gap: spacing.sm,
  },
  dimmed: { opacity: 0.55 },
  statusOverlay: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusIcon: { fontSize: 14, color: colors.success, fontWeight: '700' },
  overlayText: { fontSize: 11, fontWeight: '600', color: colors.success },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  typeEmoji: { fontSize: 11 },
  typeBadgeText: { fontSize: 11, fontWeight: '600' },
  priorityRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  priorityDot: { width: 7, height: 7, borderRadius: 3.5 },
  priorityLabel: { ...type.caption, color: colors.fgSecondary },
  title: { ...type.body, fontWeight: '600', color: colors.fg },
  description: { ...type.body, color: colors.fgSecondary, lineHeight: 19 },
  timestamp: { ...type.caption, color: colors.fgTertiary },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  rejectBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.coral,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveBtn: {
    flex: 1,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnText: { ...type.body, fontWeight: '700' },
});
