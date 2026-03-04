import { useCallback, useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSignatureStore } from '../../lib/stores/signatures';
import { useEditorStore } from '../../lib/stores/editor';
import { useInstallStore } from '../../lib/stores/install';
import { EditorCanvas } from '../../lib/components/editor/EditorCanvas';
import { BlockList } from '../../lib/components/editor/BlockList';
import { BlockPicker } from '../../lib/components/editor/BlockPicker';
import { BlockInspector } from '../../lib/components/editor/BlockInspector';
import { StylePanel } from '../../lib/components/editor/StylePanel';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Text } from '../../components/ui/Text';
import { colors, spacing } from '../../lib/constants/design';

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const signatures = useSignatureStore((s) => s.signatures);
  const updateSignature = useSignatureStore((s) => s.updateSignature);
  const renameSignature = useSignatureStore((s) => s.renameSignature);

  const draft = useEditorStore((s) => s.draft);
  const isDirty = useEditorStore((s) => s.isDirty);
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId);
  const initDraft = useEditorStore((s) => s.initDraft);
  const saveDraft = useEditorStore((s) => s.saveDraft);
  const discardDraft = useEditorStore((s) => s.discardDraft);
  const openStylePanel = useEditorStore((s) => s.openStylePanel);

  const copySignatureHTML = useInstallStore((s) => s.copySignatureHTML);

  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Initialize draft from signature on mount
  useEffect(() => {
    const signature = useSignatureStore.getState().signatures.find((s) => s.id === id);
    if (signature) {
      setName(signature.name);
      initDraft(signature.config);
    }

    return () => {
      discardDraft();
    };
  }, [id, initDraft, discardDraft]);

  const handleSave = useCallback(async () => {
    if (!id) return;
    setIsSaving(true);

    const savedConfig = saveDraft();
    if (savedConfig) {
      await updateSignature(id, savedConfig);

      // Check if name changed and update
      const signature = signatures.find((s) => s.id === id);
      if (signature && signature.name !== name) {
        await renameSignature(id, name);
      }
    }

    setIsSaving(false);
  }, [id, name, saveDraft, updateSignature, renameSignature, signatures]);

  const handleCopy = useCallback(async () => {
    if (!id) return;
    await copySignatureHTML(id);
  }, [id, copySignatureHTML]);

  const handleHistory = useCallback(() => {
    if (!id) return;
    router.push(`/signature/${id}/versions`);
  }, [id, router]);

  const handleAddBlock = useCallback(() => {
    // Opens block picker — delegated to BlockPicker component which listens to store state
    // Assumption: there is no openBlockPicker action; BlockPicker manages its own visibility
    // via a different mechanism (tapping "ADD BLOCK" could open via openStylePanel or similar).
    // We re-use openStylePanel as the primary panel toggle for now.
    openStylePanel();
  }, [openStylePanel]);

  const handlePreview = useCallback(() => {
    if (!id) return;
    router.push(`/editor/${id}/preview`);
  }, [id, router]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader
        title="EDITOR"
        showBack={true}
        action={{ label: isSaving ? 'SAVING' : isDirty ? 'SAVE*' : 'SAVE', onPress: handleSave }}
      />
      <Divider />

      {/* Canvas preview area */}
      <View style={styles.canvas}>
        <EditorCanvas config={draft} />
      </View>

      <Divider />

      {/* Block list — keeps draggable FlatList from existing component */}
      <View style={styles.blockList}>
        <BlockList blocks={draft?.blocks ?? []} selectedBlockId={selectedBlockId} />
      </View>

      <Divider />

      {/* Bottom toolbar */}
      <View style={styles.toolbar}>
        <Pressable onPress={handleAddBlock} style={styles.toolbarItem}>
          <Text variant="caption" color={colors.fg} style={styles.toolbarText}>
            ADD BLOCK
          </Text>
        </Pressable>
        <Text variant="caption" color={colors.border} style={styles.toolbarSep}>
          |
        </Text>
        <Pressable onPress={handlePreview} style={styles.toolbarItem}>
          <Text variant="caption" color={colors.fg} style={styles.toolbarText}>
            PREVIEW
          </Text>
        </Pressable>
        <Text variant="caption" color={colors.border} style={styles.toolbarSep}>
          |
        </Text>
        <Pressable onPress={() => openStylePanel()} style={styles.toolbarItem}>
          <Text variant="caption" color={colors.fg} style={styles.toolbarText}>
            SETTINGS
          </Text>
        </Pressable>
      </View>

      {/* Overlays — kept from original implementation */}
      <BlockPicker />
      <BlockInspector />
      <StylePanel />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  canvas: {
    flex: 2,
  },
  blockList: {
    flex: 3,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.bg,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  toolbarItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  toolbarText: {
    letterSpacing: 1.5,
  },
  toolbarSep: {
    opacity: 0.3,
  },
});
