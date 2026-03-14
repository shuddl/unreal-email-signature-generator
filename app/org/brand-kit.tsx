import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useOrganizationStore } from '../../lib/stores/organization';
import type { BrandKit } from '../../lib/types/organization';
import { ScreenHeader, Text, Input, Button, Divider, ListItem } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { emitRouteEvent } from '../../lib/analytics/route-events';

export default function BrandKitScreen() {
  const router = useRouter();
  const { org, updateBrandKit } = useOrganizationStore();

  const existing = org?.brandKit;

  // Colors stored as comma-separated hex string for easy editing
  const [primaryColors, setPrimaryColors] = useState(
    (existing?.allowedColors?.primary ?? []).join(', ')
  );
  // Fonts stored as comma-separated string
  const [fonts, setFonts] = useState((existing?.allowedFonts ?? []).join(', '));
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    emitRouteEvent({ name: 'org_brand_kit_view', route: '/org/brand-kit' });
  }, []);

  // Derive parsed arrays for swatch/font list previews
  const colorList = primaryColors
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  const fontList = fonts
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  const handleSave = useCallback(async () => {
    setIsSaving(true);

    const brandKit: BrandKit = {
      ...existing,
      allowedColors: colorList.length > 0 ? { primary: colorList } : existing?.allowedColors,
      allowedFonts: fontList.length > 0 ? fontList : existing?.allowedFonts,
    };

    try {
      await updateBrandKit(brandKit);
      Alert.alert('Saved', 'Brand kit updated successfully.');
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to save brand kit.');
    } finally {
      setIsSaving(false);
    }
  }, [colorList, fontList, existing, updateBrandKit]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader title="BRAND KIT" showBack />
        <Divider />

        {/* Brand Colors section */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          BRAND COLORS
        </Text>

        {/* Color swatches preview — 48×48 filled squares, no border radius */}
        {colorList.length > 0 ? (
          <View style={styles.swatchRow}>
            {colorList.map((hex, i) => (
              <View
                key={`${hex}-${i}`}
                style={[styles.swatch, { backgroundColor: hex }]}
                accessibilityLabel={`Brand color: ${hex}`}
              />
            ))}
          </View>
        ) : (
          <Text variant="caption" color={colors.fgSecondary} style={styles.emptyHint}>
            NO COLORS DEFINED
          </Text>
        )}

        <View style={styles.inputWrapper}>
          <Input
            label="HEX VALUES (COMMA SEPARATED)"
            value={primaryColors}
            onChangeText={setPrimaryColors}
            autoCapitalize="none"
            placeholder="#E8614A, #0A0A0A"
            accessibilityLabel="Primary brand colors"
          />
        </View>

        <View style={styles.addColorWrapper}>
          <Button
            mode="ghost"
            label="ADD COLOR"
            onPress={() => {
              // Append an empty placeholder the user can fill in
              setPrimaryColors((prev) => (prev.trim() ? prev + ', #' : '#'));
            }}
            fullWidth={false}
          />
        </View>

        <Divider />

        {/* Fonts section */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          FONTS
        </Text>

        {fontList.length > 0 ? (
          fontList.map((fontName, i) => (
            <ListItem
              key={`${fontName}-${i}`}
              title={fontName.toUpperCase()}
              showArrow={false}
            />
          ))
        ) : (
          <Text variant="caption" color={colors.fgSecondary} style={styles.emptyHint}>
            NO FONTS DEFINED
          </Text>
        )}

        <View style={styles.inputWrapper}>
          <Input
            label="FONT NAMES (COMMA SEPARATED)"
            value={fonts}
            onChangeText={setFonts}
            autoCapitalize="none"
            placeholder="Arial, Helvetica, Inter"
            accessibilityLabel="Allowed fonts"
          />
        </View>

        <Divider />

        <View style={styles.saveWrapper}>
          <Button
            mode="primary"
            label={isSaving ? 'SAVING...' : 'SAVE BRAND KIT'}
            onPress={handleSave}
            disabled={isSaving}
            fullWidth
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  sectionLabel: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  swatch: {
    width: 48,
    height: 48,
    borderWidth: 0.5,
    borderColor: colors.border,
    // No border radius — per design system
  },
  emptyHint: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  inputWrapper: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  addColorWrapper: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    alignItems: 'flex-start',
  },
  saveWrapper: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
});
