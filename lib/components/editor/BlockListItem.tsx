import { StyleSheet, Switch, Text, TouchableOpacity } from 'react-native';
import type { SignatureBlock } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { colors, radius, spacing, touchTarget, type } from '../../constants/design';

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
      testID="block-list-item"
      onPress={onPress}
      onLongPress={drag}
      delayLongPress={150}
      style={[
        styles.container,
        isSelected && { borderColor: colors.coral, borderWidth: 2 },
        isActive && { backgroundColor: colors.coralMuted },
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
        testID="block-list-item-delete"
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
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dragHandle: {
    fontSize: 18,
    color: colors.fgTertiary,
    marginRight: spacing.sm,
  },
  blockIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  label: {
    flex: 1,
    ...type.body,
    color: colors.fg,
  },
  toggle: {
    marginHorizontal: spacing.xs,
  },
  deleteButton: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.xs,
    borderRadius: radius.sm,
  },
  deleteIcon: {
    fontSize: 14,
    color: colors.coral,
    fontWeight: '700',
  },
});
