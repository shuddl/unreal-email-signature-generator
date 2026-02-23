import { StyleSheet, TouchableOpacity } from 'react-native';
import { Text, Switch, IconButton, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { SignatureBlock } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { spacing, borderRadius } from '../../constants/theme';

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
  const theme = useTheme();
  const meta = BLOCK_METADATA[block.type];

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={drag}
      delayLongPress={150}
      style={[
        styles.container,
        isSelected && { borderColor: theme.colors.primary, borderWidth: 2 },
        isActive && { backgroundColor: theme.colors.primaryContainer },
      ]}
      activeOpacity={0.7}
    >
      <MaterialCommunityIcons
        name="drag"
        size={20}
        color="#94A3B8"
        style={styles.dragHandle}
      />
      <MaterialCommunityIcons
        name={meta.icon as keyof typeof MaterialCommunityIcons.glyphMap}
        size={20}
        color={theme.colors.primary}
        style={styles.blockIcon}
      />
      <Text variant="bodyMedium" style={styles.label} numberOfLines={1}>
        {meta.label}
      </Text>
      <Switch
        value={block.enabled}
        onValueChange={onToggle}
        style={styles.toggle}
      />
      <IconButton
        icon="delete-outline"
        size={20}
        onPress={onDelete}
        style={styles.deleteButton}
      />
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
    borderColor: '#E2E8F0',
  },
  dragHandle: {
    marginRight: spacing.sm,
  },
  blockIcon: {
    marginRight: spacing.sm,
  },
  label: {
    flex: 1,
  },
  toggle: {
    marginHorizontal: spacing.xs,
  },
  deleteButton: {
    margin: 0,
  },
});
