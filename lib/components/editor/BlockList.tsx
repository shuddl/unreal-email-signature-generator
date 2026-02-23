import { View, StyleSheet } from 'react-native';
import { Button, Text } from 'react-native-paper';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SignatureBlock } from '../../html-generator/types';
import { BlockListItem } from './BlockListItem';
import { useEditorStore } from '../../stores/editor';
import { spacing } from '../../constants/theme';

interface BlockListProps {
  blocks: SignatureBlock[];
  selectedBlockId: string | null;
}

export function BlockList({ blocks, selectedBlockId }: BlockListProps) {
  const {
    moveBlock,
    toggleBlock,
    removeBlock,
    selectBlock,
    openInspector,
    openBlockPicker,
  } = useEditorStore();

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
        <Text variant="labelMedium" style={styles.headerLabel}>
          Blocks ({blocks.length})
        </Text>
        <Button
          mode="text"
          icon="plus"
          compact
          onPress={openBlockPicker}
        >
          Add
        </Button>
      </View>
      {blocks.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="bodyMedium" style={styles.emptyText}>
            No blocks yet. Tap "Add" to get started.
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
    color: '#64748B',
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    color: '#94A3B8',
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: spacing.md,
  },
});
