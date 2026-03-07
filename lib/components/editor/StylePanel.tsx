import { useCallback, useMemo, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import type { LayoutType } from '../../html-generator/types';
import { useEditorStore } from '../../stores/editor';
import { spacing, borderRadius } from '../../constants/theme';
import { BRAND_PALETTES, EMAIL_SAFE_FONTS } from '../../constants/brand';

// ─── Color palette ────────────────────────────────────────────────────────────

const C = {
  primary: '#7C3AED',
  primaryContainer: '#1E0A3C',
  onSurface: '#0F172A',
  textSecondary: '#64748B',
  inputBorder: '#CBD5E1',
  segmentBg: '#F1F5F9',
  segmentActiveBg: '#FFFFFF',
  segmentActiveText: '#0F172A',
  segmentText: '#64748B',
  segmentBorder: '#E2E8F0',
  segmentActiveBorder: '#7C3AED',
} as const;

// ─── Layout options ───────────────────────────────────────────────────────────

const LAYOUT_OPTIONS: { value: LayoutType; label: string }[] = [
  { value: 'vertical', label: 'Vert' },
  { value: 'horizontal', label: 'Horiz' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'two_column', label: '2-Col' },
  { value: 'card', label: 'Card' },
];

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
        <Text style={panelStyles.title}>Signature Style</Text>

        {/* Layout */}
        <View style={panelStyles.section}>
          <Text style={panelStyles.sectionLabel}>Layout</Text>
          <View style={panelStyles.segmentRow}>
            {LAYOUT_OPTIONS.map((opt) => {
              const isActive = layout === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  style={[panelStyles.segmentBtn, isActive && panelStyles.segmentBtnActive]}
                  onPress={() => setLayout(opt.value)}
                >
                  <Text style={[panelStyles.segmentText, isActive && panelStyles.segmentTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Preset Palettes */}
        <View style={panelStyles.section}>
          <Text style={panelStyles.sectionLabel}>Preset Palettes</Text>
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
                <Text style={panelStyles.paletteName}>{palette.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Font */}
        <View style={panelStyles.section}>
          <Text style={panelStyles.sectionLabel}>Font</Text>
          <View style={panelStyles.segmentRow}>
            {EMAIL_SAFE_FONTS.map((font) => {
              const isActive = globalStyles.fontFamily === font.value;
              return (
                <Pressable
                  key={font.value}
                  style={[panelStyles.segmentBtn, isActive && panelStyles.segmentBtnActive]}
                  onPress={() => updateStyles({ fontFamily: font.value })}
                >
                  <Text style={[panelStyles.segmentText, isActive && panelStyles.segmentTextActive]}>
                    {font.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Colors */}
        <View style={panelStyles.section}>
          <Text style={panelStyles.sectionLabel}>Colors</Text>
          <View style={panelStyles.fieldWrapper}>
            <Text style={panelStyles.fieldLabel}>Primary Color</Text>
            <TextInput
              value={globalStyles.primaryColor}
              onChangeText={(v) => updateStyles({ primaryColor: v })}
              style={panelStyles.input}
              autoCapitalize="none"
              placeholder="#2563EB"
              placeholderTextColor={C.textSecondary}
            />
          </View>
          <View style={panelStyles.fieldWrapper}>
            <Text style={panelStyles.fieldLabel}>Secondary Color</Text>
            <TextInput
              value={globalStyles.secondaryColor}
              onChangeText={(v) => updateStyles({ secondaryColor: v })}
              style={panelStyles.input}
              autoCapitalize="none"
              placeholder="#64748B"
              placeholderTextColor={C.textSecondary}
            />
          </View>
          <View style={panelStyles.fieldWrapper}>
            <Text style={panelStyles.fieldLabel}>Link Color</Text>
            <TextInput
              value={globalStyles.linkColor}
              onChangeText={(v) => updateStyles({ linkColor: v })}
              style={panelStyles.input}
              autoCapitalize="none"
              placeholder="#2563EB"
              placeholderTextColor={C.textSecondary}
            />
          </View>
        </View>

        {/* Typography */}
        <View style={panelStyles.section}>
          <Text style={panelStyles.sectionLabel}>Typography</Text>
          <View style={panelStyles.fieldWrapper}>
            <Text style={panelStyles.fieldLabel}>Font Size</Text>
            <TextInput
              value={String(globalStyles.fontSize)}
              onChangeText={(v) => updateStyles({ fontSize: Number(v) || 0 })}
              style={panelStyles.input}
              keyboardType="numeric"
              placeholder="14"
              placeholderTextColor={C.textSecondary}
            />
          </View>
          <View style={panelStyles.fieldWrapper}>
            <Text style={panelStyles.fieldLabel}>Max Width</Text>
            <TextInput
              value={String(globalStyles.maxWidth)}
              onChangeText={(v) => updateStyles({ maxWidth: Number(v) || 0 })}
              style={panelStyles.input}
              keyboardType="numeric"
              placeholder="600"
              placeholderTextColor={C.textSecondary}
            />
          </View>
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
    fontSize: 16,
    fontWeight: '600',
    marginBottom: spacing.md,
    color: C.onSurface,
  },
  section: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: C.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: C.segmentBg,
    borderRadius: borderRadius.sm,
    padding: 2,
    gap: 2,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 6,
  },
  segmentBtnActive: {
    backgroundColor: C.segmentActiveBg,
    borderWidth: 1,
    borderColor: C.segmentActiveBorder,
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '500',
    color: C.segmentText,
  },
  segmentTextActive: {
    color: C.primary,
    fontWeight: '700',
  },
  fieldWrapper: {
    gap: 4,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: C.textSecondary,
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.inputBorder,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: C.onSurface,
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
    color: C.textSecondary,
    fontSize: 10,
  },
});
