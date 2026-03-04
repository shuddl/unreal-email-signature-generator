import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, Image, Pressable, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  HelperText,
  Snackbar,
  useTheme,
  IconButton,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import {
  STYLE_PRESETS,
  BANNER_DIMENSIONS,
  type StylePreset,
  type BannerDimension,
  type BannerRecord,
} from '../../lib/types/banner';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

type Phase = 'form' | 'preview';

export default function BannerCreateScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { isGenerating, generateBannerOptions, selectBannerOption, clearPreviewOptions } =
    useBannerStore();

  const [phase, setPhase] = useState<Phase>('form');
  const [prompt, setPrompt] = useState('');
  const [stylePreset, setStylePreset] = useState<StylePreset>('professional');
  const [dimensions, setDimensions] = useState<BannerDimension>('600x200');
  const [linkUrl, setLinkUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<BannerRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [generatedCount, setGeneratedCount] = useState(0);

  const PROMPT_MAX_LENGTH = 500;

  // Clean up draft banners on unmount if user leaves without selecting
  useEffect(() => {
    return () => {
      if (phase === 'preview' && !selectedId) {
        clearPreviewOptions();
      }
    };
  }, [phase, selectedId, clearPreviewOptions]);

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() || prompt.trim().length > PROMPT_MAX_LENGTH) return;
    setError(null);

    try {
      const records = await generateBannerOptions(prompt.trim(), {
        stylePreset,
        dimensions,
        linkUrl: linkUrl.trim() || undefined,
      });
      setOptions(records);
      setGeneratedCount(records.length);
      setPhase('preview');
    } catch (err: any) {
      setError(err.message ?? 'Generation failed');
    }
  }, [prompt, stylePreset, dimensions, linkUrl, generateBannerOptions]);

  const handleSelect = useCallback(
    async (id: string) => {
      setSelectedId(id);
      try {
        await selectBannerOption(id);
        router.replace(`/banner/${id}`);
      } catch (err: any) {
        setError(err.message ?? 'Selection failed');
        setSelectedId(null);
      }
    },
    [selectBannerOption, router]
  );

  const handleBackToForm = useCallback(() => {
    clearPreviewOptions();
    setOptions([]);
    setSelectedId(null);
    setPhase('form');
  }, [clearPreviewOptions]);

  // ── Form Phase ──────────────────────────────────────────────────────────────

  if (phase === 'form') {
    return (
      <View style={styles.container}>
        <Appbar.Header>
          <Appbar.BackAction onPress={() => router.back()} />
          <Appbar.Content title="Create Banner" />
        </Appbar.Header>

        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Describe your banner
          </Text>
          <TextInput
            mode="outlined"
            placeholder="e.g., Summer sale 50% off all products"
            value={prompt}
            onChangeText={setPrompt}
            maxLength={PROMPT_MAX_LENGTH}
            multiline
            numberOfLines={3}
            style={styles.input}
          />
          <HelperText type="info" style={styles.charCounter}>
            {prompt.length}/{PROMPT_MAX_LENGTH}
          </HelperText>

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Style
          </Text>
          <View style={styles.chipRow}>
            {STYLE_PRESETS.map((preset) => (
              <Chip
                key={preset.value}
                selected={stylePreset === preset.value}
                onPress={() => setStylePreset(preset.value)}
                style={styles.chip}
              >
                {preset.label}
              </Chip>
            ))}
          </View>

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Size
          </Text>
          <View style={styles.chipRow}>
            {BANNER_DIMENSIONS.map((dim) => (
              <Chip
                key={dim.value}
                selected={dimensions === dim.value}
                onPress={() => setDimensions(dim.value)}
                style={styles.chip}
              >
                {dim.label}
              </Chip>
            ))}
          </View>

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Link URL (optional)
          </Text>
          <TextInput
            mode="outlined"
            placeholder="https://example.com"
            value={linkUrl}
            onChangeText={setLinkUrl}
            keyboardType="url"
            autoCapitalize="none"
            style={styles.input}
          />

          <Button
            mode="contained"
            onPress={handleGenerate}
            disabled={!prompt.trim() || isGenerating}
            style={styles.generateBtn}
            contentStyle={styles.generateBtnContent}
          >
            {isGenerating ? 'Generating 4 Options...' : 'Generate 4 Options'}
          </Button>

          {isGenerating && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" />
              <Text variant="bodySmall" style={styles.loadingText}>
                Generating 4 creative options... This may take 15-30 seconds.
              </Text>
            </View>
          )}
        </ScrollView>

        <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
          {error}
        </Snackbar>
      </View>
    );
  }

  // ── Preview Phase (4-option grid) ───────────────────────────────────────────

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={handleBackToForm} />
        <Appbar.Content title="Pick Your Banner" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="bodyMedium" style={styles.previewSubtitle}>
          {generatedCount} options generated. Tap to select your favorite.
        </Text>

        <View style={styles.optionsGrid}>
          {options.map((option, index) => (
            <Pressable
              key={option.id}
              onPress={() => handleSelect(option.id)}
              disabled={!!selectedId}
              style={[
                styles.optionCard,
                selectedId === option.id && {
                  borderColor: theme.colors.primary,
                  borderWidth: 3,
                },
              ]}
            >
              <View style={styles.optionLabel}>
                <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
                  Option {index + 1}
                </Text>
                {selectedId === option.id && (
                  <IconButton icon="check-circle" size={20} iconColor={theme.colors.primary} />
                )}
              </View>
              <Image
                source={{ uri: option.imageUrl }}
                style={styles.optionImage}
                resizeMode="cover"
              />
            </Pressable>
          ))}
        </View>

        {selectedId && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" />
            <Text variant="bodySmall" style={styles.loadingText}>
              Saving your selection...
            </Text>
          </View>
        )}

        <Button
          mode="outlined"
          onPress={handleBackToForm}
          disabled={!!selectedId}
          style={styles.regenerateBtn}
        >
          Regenerate Options
        </Button>
      </ScrollView>

      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.sm },
  input: { marginBottom: 0 },
  charCounter: { textAlign: 'right', marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  generateBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  generateBtnContent: { paddingVertical: spacing.xs },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  loadingText: { color: appTheme.colors.textSecondary },
  previewSubtitle: { marginBottom: spacing.md, color: appTheme.colors.textSecondary },
  optionsGrid: { gap: spacing.md },
  optionCard: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: appTheme.colors.border,
    overflow: 'hidden',
    backgroundColor: appTheme.colors.surface,
  },
  optionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  optionImage: {
    width: '100%',
    height: 160,
  },
  regenerateBtn: { marginTop: spacing.lg },
});
