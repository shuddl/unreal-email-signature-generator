import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSignatureStore } from '../../lib/stores/signatures';
import { useEditorStore } from '../../lib/stores/editor';
import { EditorCanvas } from '../../lib/components/editor/EditorCanvas';
import { BlockList } from '../../lib/components/editor/BlockList';
import { BlockPicker } from '../../lib/components/editor/BlockPicker';
import { BlockInspector } from '../../lib/components/editor/BlockInspector';
import { StylePanel } from '../../lib/components/editor/StylePanel';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Text } from '../../components/ui/Text';
import { Button, Card } from '../../components/ui';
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
  const openBlockPicker = useEditorStore((s) => s.openBlockPicker);
  const openStylePanel = useEditorStore((s) => s.openStylePanel);

  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const signature = signatures.find((entry) => entry.id === id);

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

  const handleAddBlock = useCallback(() => {
    openBlockPicker();
  }, [openBlockPicker]);

  const handleInstall = useCallback(async () => {
    if (!id) return;
    await handleSave();
    router.push(`/signature/${id}/install`);
  }, [handleSave, id, router]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader
        title="EDITOR"
        showBack={true}
        fallbackHref="/(tabs)/signatures"
        action={{ label: isSaving ? 'SAVING' : isDirty ? 'SAVE*' : 'SAVE', onPress: handleSave }}
      />
      <Divider />

      <View style={styles.summaryWrap}>
        <Card padding={spacing.lg}>
          <Text variant="caption" color={colors.coral}>
            ACTIVE DRAFT
          </Text>
          <Text variant="headline" color={colors.fg} style={styles.summaryTitle}>
            {(name || signature?.name || 'UNTITLED SIGNATURE').toUpperCase()}
          </Text>
          <Text variant="body" color={colors.fgSecondary} style={styles.summaryBody}>
            {isDirty
              ? 'You have unsaved changes. Save before install so the latest draft is what ships into email clients.'
              : 'Your preview is synced. Continue refining blocks, then install when you are ready.'}
          </Text>
        </Card>
      </View>

      <View style={styles.sectionHeader}>
        <Text variant="caption" color={colors.coral}>
          LIVE PREVIEW
        </Text>
        <Text variant="caption" color={colors.fgSecondary}>
          {(draft?.layout ?? 'stacked').toUpperCase()}
        </Text>
      </View>

      {/* Canvas preview area */}
      <View style={styles.canvas}>
        <EditorCanvas config={draft} />
      </View>

      <Divider />

      <View style={styles.sectionHeader}>
        <Text variant="caption" color={colors.coral}>
          BLOCK STACK
        </Text>
        <Text variant="caption" color={colors.fgSecondary}>
          {(draft?.blocks.length ?? 0).toString()} BLOCKS
        </Text>
      </View>

      {/* Block list — keeps draggable FlatList from existing component */}
      <View style={styles.blockList}>
        <BlockList blocks={draft?.blocks ?? []} selectedBlockId={selectedBlockId} />
      </View>

      <Divider />

      <View style={styles.actionRail}>
        <Button label="INSTALL SIGNATURE" onPress={() => void handleInstall()} mode="primary" />
        <View style={styles.secondaryActions}>
          <View style={styles.secondaryAction}>
            <Button label="ADD BLOCK" onPress={handleAddBlock} mode="ghost" />
          </View>
          <View style={styles.secondaryAction}>
            <Button label="STYLE PANEL" onPress={openStylePanel} mode="secondary" />
          </View>
        </View>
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
  summaryWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  summaryTitle: {
    marginTop: spacing.sm,
  },
  summaryBody: {
    marginTop: spacing.sm,
    maxWidth: 320,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  canvas: {
    flex: 2,
  },
  blockList: {
    flex: 3,
  },
  actionRail: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  secondaryAction: {
    flex: 1,
  },
});
