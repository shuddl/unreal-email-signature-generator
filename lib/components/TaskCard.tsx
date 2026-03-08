import { FC } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Pressable } from 'react-native';
import type { AgentTask, AgentTaskType } from '../stores/agent-tasks';
import { spacing, borderRadius } from '../constants/theme';

// ─── Color palette ─────────────────────────────────────────────────────────────

const C = {
  surfaceVariant: '#1A1A2E',
  onSurface: '#F0F0FF',
  onSurfaceVariant: '#8888AA',
  textTertiary: '#555577',
  tertiary: '#10B981',
  error: '#FF4D6A',
  primary: '#7C3AED',
} as const;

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
  signature_update: '#7C3AED',
  campaign_draft: '#06B6D4',
  variant_rollout: '#EC4899',
  brief: '#A855F7',
  experiment: '#F59E0B',
  recommendation: '#10B981',
};

const PRIORITY_DOT: Record<number, string> = {
  1: '#555577',
  2: '#555577',
  3: '#F59E0B',
  4: '#F59E0B',
  5: '#FF4D6A',
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TaskCardProps {
  task: AgentTask;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const TaskCard: FC<TaskCardProps> = ({ task, onApprove, onReject }) => {
  const isPending = task.status === 'pending';
  const isApproved = task.status === 'approved';
  const isRejected = task.status === 'rejected';

  const typeLabel = TYPE_LABELS[task.type] ?? task.type;
  const typeEmoji = TYPE_EMOJIS[task.type] ?? '•';
  const accentColor = TYPE_ACCENT[task.type] ?? C.primary;
  const priorityColor = PRIORITY_DOT[task.priority] ?? '#555577';

  return (
    <View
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
          <Text style={[styles.statusIcon, { color: C.error }]}>✕</Text>
          <Text style={[styles.overlayText, { color: C.error }]}>Rejected</Text>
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
        <Text style={styles.description} numberOfLines={2}>{task.description}</Text>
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
            <Text style={[styles.btnText, { color: C.error }]}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.approveBtn, { backgroundColor: C.tertiary }]}
            onPress={() => onApprove(task.id)}
            accessibilityLabel={`Approve task: ${task.title}`}
          >
            <Text style={[styles.btnText, { color: '#FFFFFF' }]}>Approve</Text>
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
    backgroundColor: C.surfaceVariant,
    borderRadius: borderRadius.md,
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
  statusIcon: { fontSize: 14, color: C.tertiary, fontWeight: '700' },
  overlayText: { fontSize: 11, fontWeight: '600', color: C.tertiary },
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
    borderRadius: borderRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  typeEmoji: { fontSize: 11 },
  typeBadgeText: { fontSize: 11, fontWeight: '600' },
  priorityRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  priorityDot: { width: 7, height: 7, borderRadius: 3.5 },
  priorityLabel: { fontSize: 11, color: C.onSurfaceVariant },
  title: { fontSize: 14, fontWeight: '600', color: C.onSurface, lineHeight: 20 },
  description: { fontSize: 13, color: C.onSurfaceVariant, lineHeight: 19 },
  timestamp: { fontSize: 11, color: C.textTertiary },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  rejectBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.error,
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  approveBtn: {
    flex: 1,
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  btnText: { fontSize: 13, fontWeight: '700' },
});
