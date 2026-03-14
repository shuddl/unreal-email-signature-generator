import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SignatureBlock } from '../../html-generator/types';
import { BlockListItem } from './BlockListItem';
import { useEditorStore } from '../../stores/editor';
import { colors, radius, spacing, touchTarget, type } from '../../constants/design';

interface BlockListProps {
  blocks: SignatureBlock[];
  selectedBlockId: string | null;
}

export function BlockList({ blocks, selectedBlockId }: BlockListProps) {
  const { moveBlock, toggleBlock, removeBlock, selectBlock, openInspector, openBlockPicker } =
    useEditorStore();

  const handleDragEnd = ({ from, to }: { from: number; to: number }) => {
    if (from !== to) {
      moveBlock(from, to);
    }
  };

  const handleItemPress = (id: string) => {
    selectBlock(id);
    openInspector();
  };

  const renderItem = ({ item, drag, isActive }: RenderItemParams<SignatureBlock>) => (
    <BlockListItem
      block={item}
      isSelected={item.id === selectedBlockId}
      onPress={() => handleItemPress(item.id)}
      onToggle={() => toggleBlock(item.id)}
      onDelete={() => removeBlock(item.id)}
      drag={drag}
      isActive={isActive}
    />
  );

  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerLabel}>Blocks ({blocks.length})</Text>
        <TouchableOpacity
          testID="block-list-add-button"
          onPress={openBlockPicker}
          style={styles.addButton}
        >
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>
      {blocks.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            No blocks yet. Tap &quot;Add&quot; to get started.
          </Text>
        </View>
      ) : (
        <DraggableFlatList
          data={blocks}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          onDragEnd={handleDragEnd}
          contentContainerStyle={styles.listContent}
        />
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  headerLabel: {
    ...type.caption,
    color: colors.fgSecondary,
  },
  addButton: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addButtonText: {
    ...type.body,
    fontWeight: '600',
    color: colors.coral,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    ...type.body,
    color: colors.fgSecondary,
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: spacing.md,
  },
});
