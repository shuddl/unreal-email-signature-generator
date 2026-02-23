import { useCallback, useMemo, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BlockType } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { useEditorStore } from '../../stores/editor';
import { spacing, borderRadius } from '../../constants/theme';

// ─── Category Config ─────────────────────────────────────────────────────────

const CATEGORY_ORDER = ['essential', 'actions', 'content', 'utility'] as const;

const CATEGORY_LABELS: Record<string, string> = {
  essential: 'Essential',
  actions: 'Actions',
  content: 'Content',
  utility: 'Utility',
};

// ─── Component ───────────────────────────────────────────────────────────────

export function BlockPicker() {
  const theme = useTheme();
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ['60%', '90%'], []);

  const isBlockPickerOpen = useEditorStore((s) => s.isBlockPickerOpen);
  const closeBlockPicker = useEditorStore((s) => s.closeBlockPicker);
  const addBlock = useEditorStore((s) => s.addBlock);
  const selectBlock = useEditorStore((s) => s.selectBlock);
  const openInspector = useEditorStore((s) => s.openInspector);
  const draft = useEditorStore((s) => s.draft);

  // Group blocks by category
  const groupedBlocks = useMemo(() => {
    const groups: Record<string, { type: BlockType; label: string; icon: string }[]> = {};

    for (const category of CATEGORY_ORDER) {
      groups[category] = [];
    }

    for (const [type, meta] of Object.entries(BLOCK_METADATA)) {
      const blockType = type as BlockType;
      if (groups[meta.category]) {
        groups[meta.category].push({
          type: blockType,
          label: meta.label,
          icon: meta.icon,
        });
      }
    }

    return groups;
  }, []);

  const handleSelect = useCallback(
    (type: BlockType) => {
      addBlock(type);
      closeBlockPicker();

      // Select the newly added block and open inspector
      // The new block will be at the end of the blocks array
      setTimeout(() => {
        const currentDraft = useEditorStore.getState().draft;
        if (currentDraft && currentDraft.blocks.length > 0) {
          const newBlock = currentDraft.blocks[currentDraft.blocks.length - 1];
          selectBlock(newBlock.id);
          openInspector();
        }
      }, 50);
    },
    [addBlock, closeBlockPicker, selectBlock, openInspector],
  );

  const handleClose = useCallback(() => {
    closeBlockPicker();
  }, [closeBlockPicker]);

  if (!isBlockPickerOpen) return null;

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={0}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={handleClose}
      backgroundStyle={styles.sheetBackground}
      handleIndicatorStyle={styles.handleIndicator}
    >
      <BottomSheetScrollView contentContainerStyle={styles.scrollContent}>
        <Text variant="titleMedium" style={styles.title}>
          Add Block
        </Text>

        {CATEGORY_ORDER.map((category) => (
          <View key={category} style={styles.categorySection}>
            <Text variant="labelMedium" style={styles.categoryLabel}>
              {CATEGORY_LABELS[category]}
            </Text>
            <View style={styles.grid}>
              {groupedBlocks[category].map((block) => (
                <TouchableOpacity
                  key={block.type}
                  style={styles.gridItem}
                  onPress={() => handleSelect(block.type)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      { backgroundColor: theme.colors.primaryContainer },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={block.icon as any}
                      size={24}
                      color={theme.colors.primary}
                    />
                  </View>
                  <Text variant="labelSmall" style={styles.itemLabel} numberOfLines={2}>
                    {block.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  sheetBackground: {
    backgroundColor: '#FFFFFF',
  },
  handleIndicator: {
    backgroundColor: '#CBD5E1',
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  title: {
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  categorySection: {
    marginBottom: spacing.lg,
  },
  categoryLabel: {
    color: '#64748B',
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  gridItem: {
    width: 80,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  itemLabel: {
    textAlign: 'center',
    color: '#334155',
  },
});
