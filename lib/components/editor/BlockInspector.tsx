import { useCallback, useMemo, useRef } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import type { BlockType } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { useEditorStore } from '../../stores/editor';
import { colors, radius, spacing, touchTarget, type } from '../../constants/design';
import { IdentityForm } from './forms/IdentityForm';
import { ContactForm } from './forms/ContactForm';
import { SocialForm } from './forms/SocialForm';
import { LogoForm } from './forms/LogoForm';
import { HeadshotForm } from './forms/HeadshotForm';
import { CtaButtonForm } from './forms/CtaButtonForm';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

function GenericForm({ config, onChange }: FormProps) {
  return (
    <View style={{ gap: spacing.sm }}>
      {Object.entries(config).map(([key, value]) => {
        if (typeof value === 'string' || typeof value === 'number') {
          return (
            <View key={key} style={genericStyles.fieldWrapper}>
              <Text style={genericStyles.label}>{key}</Text>
              <TextInput
                value={String(value)}
                onChangeText={(v) =>
                  onChange({ [key]: typeof value === 'number' ? Number(v) || 0 : v })
                }
                style={genericStyles.input}
                keyboardType={typeof value === 'number' ? 'numeric' : 'default'}
              />
            </View>
          );
        }
        return null;
      })}
    </View>
  );
}

const genericStyles = StyleSheet.create({
  fieldWrapper: {
    gap: spacing.xs,
  },
  label: {
    ...type.caption,
    color: colors.fgSecondary,
  },
  input: {
    ...type.body,
    minHeight: touchTarget.min,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.none,
    paddingHorizontal: 10,
    paddingVertical: spacing.sm,
    color: colors.fg,
  },
});

const FORM_REGISTRY: Partial<Record<BlockType, React.ComponentType<FormProps>>> = {
  identity: IdentityForm,
  contact: ContactForm,
  social: SocialForm,
  logo: LogoForm,
  headshot: HeadshotForm,
  cta_button: CtaButtonForm,
};

export function BlockInspector() {
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ['50%', '80%'], []);

  const isInspectorOpen = useEditorStore((s) => s.isInspectorOpen);
  const closeInspector = useEditorStore((s) => s.closeInspector);
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId);
  const draft = useEditorStore((s) => s.draft);
  const updateBlockConfig = useEditorStore((s) => s.updateBlockConfig);

  const selectedBlock = useMemo(() => {
    if (!draft || !selectedBlockId) return null;
    return draft.blocks.find((b) => b.id === selectedBlockId) ?? null;
  }, [draft, selectedBlockId]);

  const handleChange = useCallback(
    (partialConfig: Record<string, unknown>) => {
      if (selectedBlockId) {
        updateBlockConfig(selectedBlockId, partialConfig);
      }
    },
    [selectedBlockId, updateBlockConfig]
  );

  const handleClose = useCallback(() => {
    closeInspector();
  }, [closeInspector]);

  if (!isInspectorOpen || !selectedBlock) return null;

  const meta = BLOCK_METADATA[selectedBlock.type];
  const FormComponent = FORM_REGISTRY[selectedBlock.type] ?? GenericForm;

  return (
    <View testID="block-inspector-sheet" style={styles.sheetShell}>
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
          <Text style={styles.title}>{meta.label}</Text>
          <FormComponent config={selectedBlock.config} onChange={handleChange} />
        </BottomSheetScrollView>
      </BottomSheet>
    </View>
  );
}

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
});
