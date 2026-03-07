import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import type { SignatureBlock } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { spacing, borderRadius } from '../../constants/theme';

// ─── Color palette ────────────────────────────────────────────────────────────

const C = {
  primary: '#7C3AED',
  primaryContainer: '#1E0A3C',
  onSurface: '#F0F0FF',
  border: '#E2E8F0',
  dragHandle: '#94A3B8',
  deleteColor: '#FF4D6A',
} as const;

// ─── Block icon emoji map ─────────────────────────────────────────────────────

const BLOCK_ICONS: Record<string, string> = {
  account: '👤',
  'card-account-phone': '📇',
  'share-variant': '🔗',
  image: '🖼',
  'account-circle': '🙂',
  'cursor-default-click': '👆',
  'calendar-clock': '📅',
  'cellphone-arrow-down': '📱',
  'image-area': '🏞',
  bullhorn: '📣',
  'format-quote-close': '💬',
  video: '🎬',
  minus: '—',
  'shield-alert-outline': '⚠️',
  circle: '🟢',
  qrcode: '⬛',
  'timer-sand': '⏳',
};

interface BlockListItemProps {
  block: SignatureBlock;
  isSelected: boolean;
  onPress: () => void;
  onToggle: () => void;
  onDelete: () => void;
  drag: () => void;
  isActive: boolean;
}

export function BlockListItem({
  block,
  isSelected,
  onPress,
  onToggle,
  onDelete,
  drag,
  isActive,
}: BlockListItemProps) {
  const meta = BLOCK_METADATA[block.type];
  const iconEmoji = BLOCK_ICONS[meta.icon] ?? '•';

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={drag}
      delayLongPress={150}
      style={[
        styles.container,
        isSelected && { borderColor: C.primary, borderWidth: 2 },
        isActive && { backgroundColor: C.primaryContainer },
      ]}
      activeOpacity={0.7}
    >
      <Text style={styles.dragHandle}>⠿</Text>
      <Text style={styles.blockIcon}>{iconEmoji}</Text>
      <Text style={styles.label} numberOfLines={1}>
        {meta.label}
      </Text>
      <Switch value={block.enabled} onValueChange={onToggle} style={styles.toggle} />
      <TouchableOpacity
        onPress={onDelete}
        style={styles.deleteButton}
        accessibilityLabel={`Delete ${meta.label} block`}
      >
        <Text style={styles.deleteIcon}>✕</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs / 2,
    borderRadius: borderRadius.sm,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
  },
  dragHandle: {
    fontSize: 18,
    color: C.dragHandle,
    marginRight: spacing.sm,
  },
  blockIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  label: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  toggle: {
    marginHorizontal: spacing.xs,
  },
  deleteButton: {
    padding: spacing.xs,
    margin: 0,
  },
  deleteIcon: {
    fontSize: 14,
    color: C.deleteColor,
    fontWeight: '700',
  },
});
