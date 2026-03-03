import { useCallback, useMemo, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, TextInput, SegmentedButtons } from 'react-native-paper';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import type { LayoutType } from '../../html-generator/types';
import { useEditorStore } from '../../stores/editor';
import { spacing } from '../../constants/theme';
import { BRAND_PALETTES, EMAIL_SAFE_FONTS } from '../../constants/brand';

// ─── Component ───────────────────────────────────────────────────────────────

export function StylePanel() {
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ['50%', '80%'], []);

  const isStylePanelOpen = useEditorStore((s) => s.isStylePanelOpen);
  const closeStylePanel = useEditorStore((s) => s.closeStylePanel);
  const draft = useEditorStore((s) => s.draft);
  const setLayout = useEditorStore((s) => s.setLayout);
  const updateStyles = useEditorStore((s) => s.updateStyles);

  const handleClose = useCallback(() => {
    closeStylePanel();
  }, [closeStylePanel]);

  if (!isStylePanelOpen || !draft) return null;

  const { layout, styles: globalStyles } = draft;

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={0}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={handleClose}
      backgroundStyle={panelStyles.sheetBackground}
      handleIndicatorStyle={panelStyles.handleIndicator}
    >
      <BottomSheetScrollView contentContainerStyle={panelStyles.scrollContent}>
        <Text variant="titleMedium" style={panelStyles.title}>
          Signature Style
        </Text>

        {/* Layout */}
        <View style={panelStyles.section}>
          <Text variant="labelMedium" style={panelStyles.sectionLabel}>
            Layout
          </Text>
          <SegmentedButtons
            value={layout}
            onValueChange={(v) => setLayout(v as LayoutType)}
            buttons={[
              { value: 'vertical', label: 'Vert' },
              { value: 'horizontal', label: 'Horiz' },
              { value: 'hybrid', label: 'Hybrid' },
              { value: 'two_column', label: '2-Col' },
              { value: 'card', label: 'Card' },
            ]}
            density="small"
          />
        </View>

        {/* Preset Palettes */}
        <View style={panelStyles.section}>
          <Text variant="labelMedium" style={panelStyles.sectionLabel}>
            Preset Palettes
          </Text>
          <View style={panelStyles.paletteGrid}>
            {BRAND_PALETTES.map((palette) => (
              <TouchableOpacity
                key={palette.name}
                style={panelStyles.paletteItem}
                onPress={() =>
                  updateStyles({
                    primaryColor: palette.primary,
                    secondaryColor: palette.secondary,
                    linkColor: palette.link,
                  })
                }
              >
                <View style={panelStyles.paletteSwatches}>
                  <View style={[panelStyles.swatch, { backgroundColor: palette.primary }]} />
                  <View style={[panelStyles.swatch, { backgroundColor: palette.secondary }]} />
                  <View style={[panelStyles.swatch, { backgroundColor: palette.link }]} />
                </View>
                <Text variant="labelSmall" style={panelStyles.paletteName}>
                  {palette.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Font */}
        <View style={panelStyles.section}>
          <Text variant="labelMedium" style={panelStyles.sectionLabel}>
            Font
          </Text>
          <SegmentedButtons
            value={globalStyles.fontFamily}
            onValueChange={(v) => updateStyles({ fontFamily: v })}
            buttons={EMAIL_SAFE_FONTS.map((font) => ({
              value: font.value,
              label: font.label,
            }))}
            density="small"
          />
        </View>

        {/* Colors */}
        <View style={panelStyles.section}>
          <Text variant="labelMedium" style={panelStyles.sectionLabel}>
            Colors
          </Text>
          <TextInput
            label="Primary Color"
            value={globalStyles.primaryColor}
            onChangeText={(v) => updateStyles({ primaryColor: v })}
            mode="outlined"
            dense
            autoCapitalize="none"
            style={panelStyles.input}
            placeholder="#2563EB"
          />
          <TextInput
            label="Secondary Color"
            value={globalStyles.secondaryColor}
            onChangeText={(v) => updateStyles({ secondaryColor: v })}
            mode="outlined"
            dense
            autoCapitalize="none"
            style={panelStyles.input}
            placeholder="#64748B"
          />
          <TextInput
            label="Link Color"
            value={globalStyles.linkColor}
            onChangeText={(v) => updateStyles({ linkColor: v })}
            mode="outlined"
            dense
            autoCapitalize="none"
            style={panelStyles.input}
            placeholder="#2563EB"
          />
        </View>

        {/* Typography */}
        <View style={panelStyles.section}>
          <Text variant="labelMedium" style={panelStyles.sectionLabel}>
            Typography
          </Text>
          <TextInput
            label="Font Size"
            value={String(globalStyles.fontSize)}
            onChangeText={(v) => updateStyles({ fontSize: Number(v) || 0 })}
            mode="outlined"
            dense
            keyboardType="numeric"
            style={panelStyles.input}
            placeholder="14"
          />
          <TextInput
            label="Max Width"
            value={String(globalStyles.maxWidth)}
            onChangeText={(v) => updateStyles({ maxWidth: Number(v) || 0 })}
            mode="outlined"
            dense
            keyboardType="numeric"
            style={panelStyles.input}
            placeholder="600"
          />
        </View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const panelStyles = StyleSheet.create({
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
  section: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  sectionLabel: {
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#FFFFFF',
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  paletteItem: {
    alignItems: 'center',
    width: 72,
  },
  paletteSwatches: {
    flexDirection: 'row',
    borderRadius: 6,
    overflow: 'hidden',
  },
  swatch: {
    width: 20,
    height: 28,
  },
  paletteName: {
    marginTop: 4,
    color: '#64748B',
    fontSize: 10,
  },
});
