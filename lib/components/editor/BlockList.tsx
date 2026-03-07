import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SignatureBlock } from '../../html-generator/types';
import { BlockListItem } from './BlockListItem';
import { useEditorStore } from '../../stores/editor';
import { spacing } from '../../constants/theme';

// ─── Color palette ────────────────────────────────────────────────────────────

const C = {
  primary: '#7C3AED',
  textSecondary: '#64748B',
  emptyText: '#94A3B8',
} as const;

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
        <TouchableOpacity onPress={openBlockPicker} style={styles.addButton}>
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
    fontSize: 11,
    fontWeight: '600',
    color: C.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  addButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: C.primary,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    fontSize: 14,
    color: C.emptyText,
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: spacing.md,
  },
});
