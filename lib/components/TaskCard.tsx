import { FC } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Button, Chip } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { AgentTask, AgentTaskType } from '../stores/agent-tasks';
import { appTheme } from '../theme';
import { spacing, borderRadius } from '../constants/theme';

// ─── Type display config ───────────────────────────────────────────────────────

const TYPE_LABELS: Record<AgentTaskType, string> = {
  signature_update: 'Signature',
  campaign_draft: 'Campaign',
  brief: 'Brief',
  experiment: 'Experiment',
  recommendation: 'Recommendation',
};

const TYPE_ICONS: Record<AgentTaskType, keyof typeof MaterialCommunityIcons.glyphMap> = {
  signature_update: 'email-edit-outline',
  campaign_draft: 'calendar-clock',
  brief: 'lightning-bolt-outline',
  experiment: 'test-tube',
  recommendation: 'lightbulb-outline',
};

/** Left-border + badge accent for each task type */
const TYPE_ACCENT: Record<AgentTaskType, string> = {
  signature_update: '#7C3AED', // violet
  campaign_draft: '#06B6D4',  // cyan
  brief: '#A855F7',            // purple
  experiment: '#F59E0B',       // amber
  recommendation: '#10B981',  // emerald
};

const PRIORITY_DOT: Record<number, string> = {
  1: '#555577',  // low  — muted
  2: '#555577',
  3: '#F59E0B',  // medium — amber
  4: '#F59E0B',
  5: '#FF4D6A',  // high — red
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
  const typeIcon = TYPE_ICONS[task.type] ?? 'circle-outline';
  const accentColor = TYPE_ACCENT[task.type] ?? appTheme.colors.primary;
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
      {/* Checkmark overlay for approved tasks */}
      {isApproved && (
        <View style={styles.statusOverlay} pointerEvents="none">
          <MaterialCommunityIcons name="check-circle" size={18} color={appTheme.colors.tertiary} />
          <Text style={styles.overlayText}>Approved</Text>
        </View>
      )}
      {isRejected && (
        <View style={styles.statusOverlay} pointerEvents="none">
          <MaterialCommunityIcons name="close-circle" size={18} color={appTheme.colors.error} />
          <Text style={[styles.overlayText, { color: appTheme.colors.error }]}>Rejected</Text>
        </View>
      )}

      {/* Header: type chip + priority dot */}
      <View style={styles.header}>
        <Chip
          icon={() => (
            <MaterialCommunityIcons name={typeIcon} size={13} color={accentColor} />
          )}
          style={[styles.typeBadge, { borderColor: accentColor }]}
          textStyle={[styles.typeBadgeText, { color: accentColor }]}
          compact
        >
          {typeLabel}
        </Chip>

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
          <Button
            mode="outlined"
            compact
            onPress={() => onReject(task.id)}
            textColor={appTheme.colors.error}
            style={[styles.rejectBtn, { borderColor: appTheme.colors.error }]}
            accessibilityLabel={`Reject task: ${task.title}`}
          >
            Reject
          </Button>
          <Button
            mode="contained"
            compact
            onPress={() => onApprove(task.id)}
            buttonColor={appTheme.colors.tertiary}
            style={styles.approveBtn}
            accessibilityLabel={`Approve task: ${task.title}`}
          >
            Approve
          </Button>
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
    backgroundColor: appTheme.colors.surfaceVariant,
    borderRadius: borderRadius.md,
    borderLeftWidth: 3,
    padding: spacing.md,
    gap: spacing.sm,
  },
  dimmed: {
    opacity: 0.55,
  },
  statusOverlay: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  overlayText: {
    fontSize: 11,
    fontWeight: '600',
    color: appTheme.colors.tertiary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeBadge: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    height: 26,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  priorityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  priorityDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  priorityLabel: {
    fontSize: 11,
    color: appTheme.colors.onSurfaceVariant,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: appTheme.colors.onSurface,
    lineHeight: 20,
  },
  description: {
    fontSize: 13,
    color: appTheme.colors.onSurfaceVariant,
    lineHeight: 19,
  },
  timestamp: {
    fontSize: 11,
    color: appTheme.colors.textTertiary,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  rejectBtn: {
    flex: 1,
  },
  approveBtn: {
    flex: 1,
  },
});
