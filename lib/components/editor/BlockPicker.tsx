import { useCallback, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import type { BlockType } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { useEditorStore } from '../../stores/editor';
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

// ─── Category Config ──────────────────────────────────────────────────────────

const CATEGORY_ORDER = ['essential', 'actions', 'content', 'utility'] as const;

const CATEGORY_LABELS: Record<string, string> = {
  essential: 'Essential',
  actions: 'Actions',
  content: 'Content',
  utility: 'Utility',
};

// ─── Component ───────────────────────────────────────────────────────────────

export function BlockPicker() {
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ['60%', '90%'], []);

  const isBlockPickerOpen = useEditorStore((s) => s.isBlockPickerOpen);
  const closeBlockPicker = useEditorStore((s) => s.closeBlockPicker);
  const addBlock = useEditorStore((s) => s.addBlock);
  const selectBlock = useEditorStore((s) => s.selectBlock);
  const openInspector = useEditorStore((s) => s.openInspector);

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
      setTimeout(() => {
        const currentDraft = useEditorStore.getState().draft;
        if (currentDraft && currentDraft.blocks.length > 0) {
          const newBlock = currentDraft.blocks[currentDraft.blocks.length - 1];
          selectBlock(newBlock.id);
          openInspector();
        }
      }, 50);
    },
    [addBlock, closeBlockPicker, selectBlock, openInspector]
  );

  const handleClose = useCallback(() => {
    closeBlockPicker();
  }, [closeBlockPicker]);

  if (!isBlockPickerOpen) return null;

  return (
    <View testID="block-picker-sheet" style={styles.sheetShell}>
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
          <Text style={styles.title}>Add Block</Text>

          {CATEGORY_ORDER.map((category) => (
            <View key={category} style={styles.categorySection}>
              <Text style={styles.categoryLabel}>{CATEGORY_LABELS[category]}</Text>
              <View style={styles.grid}>
                {groupedBlocks[category].map((block) => (
                  <TouchableOpacity
                    key={block.type}
                    testID={`block-picker-item-${block.type}`}
                    style={styles.gridItem}
                    onPress={() => handleSelect(block.type)}
                    activeOpacity={0.7}
                  >
                    <View
                      testID={`block-picker-item-icon-${block.type}`}
                      style={styles.iconContainer}
                    >
                      <Text style={styles.iconEmoji}>{BLOCK_ICONS[block.icon] ?? '•'}</Text>
                    </View>
                    <Text style={styles.itemLabel} numberOfLines={2}>
                      {block.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </BottomSheetScrollView>
      </BottomSheet>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  sheetShell: {
    backgroundColor: colors.surface,
  },
  sheetBackground: {
    backgroundColor: colors.surface,
  },
  handleIndicator: {
    backgroundColor: colors.border,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  title: {
    ...type.title,
    fontWeight: '600',
    marginBottom: spacing.md,
    color: colors.fg,
  },
  categorySection: {
    marginBottom: spacing.lg,
  },
  categoryLabel: {
    ...type.caption,
    color: colors.fgSecondary,
    marginBottom: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  gridItem: {
    width: 80,
    alignItems: 'center',
    minHeight: touchTarget.min * 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
    backgroundColor: colors.coralMuted,
  },
  iconEmoji: {
    fontSize: 22,
  },
  itemLabel: {
    textAlign: 'center',
    ...type.caption,
    color: colors.fg,
  },
});
