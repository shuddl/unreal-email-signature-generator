import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Chip,
  Switch,
  Appbar,
  Snackbar,
  Divider,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useOrganizationStore } from '../../lib/stores/organization';
import type { BrandKit } from '../../lib/types/organization';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

const BLOCK_OPTIONS = [
  'identity',
  'contact',
  'logo',
  'social',
  'disclaimer',
  'cta',
  'headshot',
  'banner',
  'testimonial',
  'countdown',
];

export default function BrandKitScreen() {
  const router = useRouter();
  const { org, updateBrandKit } = useOrganizationStore();

  const existing = org?.brandKit;

  const [requiredBlocks, setRequiredBlocks] = useState<string[]>(existing?.requiredBlocks ?? []);
  const [prohibitedBlocks, setProhibitedBlocks] = useState<string[]>(
    existing?.prohibitedBlocks ?? []
  );
  const [primaryColors, setPrimaryColors] = useState(
    (existing?.allowedColors?.primary ?? []).join(', ')
  );
  const [fonts, setFonts] = useState((existing?.allowedFonts ?? []).join(', '));
  const [bannerApproval, setBannerApproval] = useState(existing?.bannerApprovalRequired ?? false);
  const [customCta, setCustomCta] = useState(existing?.customCtaAllowed ?? true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const toggleBlock = useCallback(
    (block: string, list: string[], setList: (v: string[]) => void) => {
      setList(list.includes(block) ? list.filter((b) => b !== block) : [...list, block]);
    },
    []
  );

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setError(null);
    setSaved(false);

    const colors = primaryColors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const fontList = fonts
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);

    const brandKit: BrandKit = {
      requiredBlocks: requiredBlocks.length > 0 ? requiredBlocks : undefined,
      prohibitedBlocks: prohibitedBlocks.length > 0 ? prohibitedBlocks : undefined,
      allowedColors: colors.length > 0 ? { primary: colors } : undefined,
      allowedFonts: fontList.length > 0 ? fontList : undefined,
      bannerApprovalRequired: bannerApproval,
      customCtaAllowed: customCta,
    };

    try {
      await updateBrandKit(brandKit);
      setSaved(true);
    } catch (err: any) {
      setError(err.message ?? 'Failed to save brand kit');
    } finally {
      setIsSaving(false);
    }
  }, [
    requiredBlocks,
    prohibitedBlocks,
    primaryColors,
    fonts,
    bannerApproval,
    customCta,
    updateBrandKit,
  ]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Brand Kit" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Required Blocks */}
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Required Blocks
        </Text>
        <Text variant="bodySmall" style={styles.hint}>
          Members must include these in their signature
        </Text>
        <View style={styles.chipRow}>
          {BLOCK_OPTIONS.map((b) => (
            <Chip
              key={`req-${b}`}
              selected={requiredBlocks.includes(b)}
              onPress={() => toggleBlock(b, requiredBlocks, setRequiredBlocks)}
              style={styles.chip}
              disabled={prohibitedBlocks.includes(b)}
            >
              {b}
            </Chip>
          ))}
        </View>

        <Divider style={styles.divider} />

        {/* Prohibited Blocks */}
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Prohibited Blocks
        </Text>
        <Text variant="bodySmall" style={styles.hint}>
          Members cannot use these blocks
        </Text>
        <View style={styles.chipRow}>
          {BLOCK_OPTIONS.map((b) => (
            <Chip
              key={`pro-${b}`}
              selected={prohibitedBlocks.includes(b)}
              onPress={() => toggleBlock(b, prohibitedBlocks, setProhibitedBlocks)}
              style={styles.chip}
              disabled={requiredBlocks.includes(b)}
            >
              {b}
            </Chip>
          ))}
        </View>

        <Divider style={styles.divider} />

        {/* Colors */}
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Primary Colors
        </Text>
        <TextInput
          mode="outlined"
          placeholder="#6C63FF, #FF6B6B"
          value={primaryColors}
          onChangeText={setPrimaryColors}
          autoCapitalize="none"
          style={styles.input}
        />

        {/* Fonts */}
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Allowed Fonts
        </Text>
        <TextInput
          mode="outlined"
          placeholder="Arial, Helvetica, Inter"
          value={fonts}
          onChangeText={setFonts}
          autoCapitalize="none"
          style={styles.input}
        />

        <Divider style={styles.divider} />

        {/* Toggles */}
        <View style={styles.toggleRow}>
          <View style={styles.toggleLabel}>
            <Text variant="titleSmall">Banner Approval Required</Text>
            <Text variant="bodySmall" style={styles.hint}>
              Admins must approve new banner campaigns
            </Text>
          </View>
          <Switch value={bannerApproval} onValueChange={setBannerApproval} />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleLabel}>
            <Text variant="titleSmall">Allow Custom CTAs</Text>
            <Text variant="bodySmall" style={styles.hint}>
              Members can create custom CTA buttons
            </Text>
          </View>
          <Switch value={customCta} onValueChange={setCustomCta} />
        </View>

        <Button
          mode="contained"
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving}
          style={styles.saveBtn}
          contentStyle={styles.saveBtnContent}
        >
          {isSaving ? 'Saving...' : 'Save Brand Kit'}
        </Button>
      </ScrollView>

      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
        {error}
      </Snackbar>
      <Snackbar visible={saved} onDismiss={() => setSaved(false)} duration={3000}>
        Brand kit saved successfully
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.xs },
  hint: { color: appTheme.colors.textSecondary, marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  input: { marginBottom: 0 },
  divider: { marginVertical: spacing.md },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  toggleLabel: { flex: 1, marginRight: spacing.md },
  saveBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  saveBtnContent: { paddingVertical: spacing.xs },
});
