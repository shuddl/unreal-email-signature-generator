import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSignatureStore } from '../../lib/stores/signatures';
import { useEditorStore } from '../../lib/stores/editor';
import { useInstallStore } from '../../lib/stores/install';
import { EditorHeader } from '../../lib/components/editor/EditorHeader';
import { EditorCanvas } from '../../lib/components/editor/EditorCanvas';
import { BlockList } from '../../lib/components/editor/BlockList';
import { BlockPicker } from '../../lib/components/editor/BlockPicker';
import { BlockInspector } from '../../lib/components/editor/BlockInspector';
import { StylePanel } from '../../lib/components/editor/StylePanel';
import { spacing, theme as appTheme } from '../../lib/constants/theme';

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

    const savedConfig = saveDraft();
    if (!savedConfig) return;

    await updateSignature(id, savedConfig);

    // Check if name changed and update
    const signature = signatures.find((s) => s.id === id);
    if (signature && signature.name !== name) {
      await renameSignature(id, name);
    }
  }, [id, name, saveDraft, updateSignature, renameSignature, signatures]);

  const handleCopy = useCallback(async () => {
    if (!id) return;
    await copySignatureHTML(id);
  }, [id, copySignatureHTML]);

  const handleHistory = useCallback(() => {
    if (!id) return;
    router.push(`/signature/${id}/versions`);
  }, [id, router]);

  return (
    <View style={styles.container}>
      <EditorHeader
        name={name}
        onNameChange={setName}
        onSave={handleSave}
        isDirty={isDirty || false}
        onStylePress={() => openStylePanel()}
        onCopyPress={handleCopy}
        onHistoryPress={handleHistory}
      />
      <View style={styles.canvas}>
        <EditorCanvas config={draft} />
      </View>
      <View style={styles.separator} />
      <View style={styles.blockList}>
        <BlockList blocks={draft?.blocks ?? []} selectedBlockId={selectedBlockId} />
      </View>

      <BlockPicker />
      <BlockInspector />
      <StylePanel />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: appTheme.colors.surfaceLight,
  },
  canvas: {
    flex: 2,
  },
  separator: {
    height: 1,
    backgroundColor: appTheme.colors.border,
    marginHorizontal: spacing.md,
  },
  blockList: {
    flex: 3,
  },
});
