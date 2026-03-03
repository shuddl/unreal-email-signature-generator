import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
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
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import {
  STYLE_PRESETS,
  BANNER_DIMENSIONS,
  type StylePreset,
  type BannerDimension,
} from '../../lib/types/banner';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function BannerCreateScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { isGenerating, generateBanner } = useBannerStore();

  const [prompt, setPrompt] = useState('');
  const [stylePreset, setStylePreset] = useState<StylePreset>('professional');
  const [dimensions, setDimensions] = useState<BannerDimension>('600x200');
  const [linkUrl, setLinkUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const PROMPT_MAX_LENGTH = 500;

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() || prompt.trim().length > PROMPT_MAX_LENGTH) return;
    setError(null);

    try {
      const id = await generateBanner(prompt.trim(), {
        stylePreset,
        dimensions,
        linkUrl: linkUrl.trim() || undefined,
      });
      router.replace(`/banner/${id}`);
    } catch (err: any) {
      setError(err.message ?? 'Generation failed');
    }
  }, [prompt, stylePreset, dimensions, linkUrl, generateBanner, router]);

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
          {isGenerating ? 'Generating...' : 'Generate Banner'}
        </Button>

        {isGenerating && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" />
            <Text variant="bodySmall" style={styles.loadingText}>
              This may take 10-30 seconds...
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
  loadingText: { color: '#64748B' },
});
