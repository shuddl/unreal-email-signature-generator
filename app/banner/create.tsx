import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, Image, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import {
  STYLE_PRESETS,
  BANNER_DIMENSIONS,
  type StylePreset,
  type BannerDimension,
  type BannerRecord,
} from '../../lib/types/banner';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { colors, spacing } from '../../lib/constants/design';

type Phase = 'form' | 'preview';

const PROMPT_MAX_LENGTH = 500;

export default function BannerCreateScreen() {
  const router = useRouter();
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

  // ── Form Phase ───────────────────────────────────────────────────────────────

  if (phase === 'form') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="NEW BANNER" showBack={true} />
        <Divider />

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Input
            label="Describe your banner"
            placeholder="e.g., Summer sale 50% off all products"
            value={prompt}
            onChangeText={setPrompt}
            maxLength={PROMPT_MAX_LENGTH}
            multiline
            numberOfLines={3}
          />
          <Text variant="caption" color={colors.fgSecondary} style={styles.charCounter}>
            {prompt.length}/{PROMPT_MAX_LENGTH}
          </Text>
          {!isGenerating && prompt.trim().length === 0 ? (
            <Text variant="caption" color={colors.fgSecondary}>
              Describe the goal, audience, or offer to unlock generation.
            </Text>
          ) : null}

          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            STYLE
          </Text>
          <View style={styles.chipRow}>
            {STYLE_PRESETS.map((preset) => (
              <Pressable
                key={preset.value}
                onPress={() => setStylePreset(preset.value)}
                style={[
                  styles.chip,
                  stylePreset === preset.value && styles.chipSelected,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: stylePreset === preset.value }}
                accessibilityLabel={`${preset.label} style`}
              >
                <Text
                  variant="caption"
                  color={stylePreset === preset.value ? colors.bg : colors.fg}
                >
                  {preset.label.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            SIZE
          </Text>
          <View style={styles.chipRow}>
            {BANNER_DIMENSIONS.map((dim) => (
              <Pressable
                key={dim.value}
                onPress={() => setDimensions(dim.value)}
                style={[
                  styles.chip,
                  dimensions === dim.value && styles.chipSelected,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: dimensions === dim.value }}
                accessibilityLabel={`${dim.label} dimensions`}
              >
                <Text
                  variant="caption"
                  color={dimensions === dim.value ? colors.bg : colors.fg}
                >
                  {dim.label.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <Input
            label="Link URL (optional)"
            placeholder="https://example.com"
            value={linkUrl}
            onChangeText={setLinkUrl}
            keyboardType="url"
            autoCapitalize="none"
          />

          {error ? (
            <StatusBanner
              variant="error"
              eyebrow="Generation issue"
              title="Banner generation failed"
              body={error}
            />
          ) : null}

          {isGenerating && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.fg} />
              <Text variant="caption" color={colors.fgSecondary}>
                GENERATING 4 OPTIONS... THIS MAY TAKE 15–30 SECONDS.
              </Text>
            </View>
          )}

          <View style={styles.buttonWrap}>
            <Button
              label={isGenerating ? 'GENERATING...' : 'GENERATE 4 OPTIONS'}
              onPress={handleGenerate}
              mode="primary"
              disabled={!prompt.trim() || isGenerating}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Preview Phase (4-option grid) ────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="PICK BANNER" showBack={true} action={{ label: 'BACK', onPress: handleBackToForm }} />
      <Divider />

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="caption" color={colors.fgSecondary} style={styles.previewSubtitle}>
          {generatedCount} OPTIONS GENERATED. TAP TO SELECT.
        </Text>

        <View style={styles.optionsGrid}>
          {options.map((option, index) => (
            <Pressable
              key={option.id}
              onPress={() => handleSelect(option.id)}
              disabled={!!selectedId}
              style={[
                styles.optionCard,
                selectedId === option.id && styles.optionCardSelected,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Option ${index + 1}`}
            >
              <View style={styles.optionLabelRow}>
                <Text
                  variant="caption"
                  color={selectedId === option.id ? colors.coral : colors.fgSecondary}
                >
                  OPTION {index + 1}
                  {selectedId === option.id ? ' — SELECTED' : ''}
                </Text>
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
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={colors.fg} />
            <Text variant="caption" color={colors.fgSecondary}>
              SAVING YOUR SELECTION...
            </Text>
          </View>
        )}

        {error ? (
          <StatusBanner
            variant="error"
            eyebrow="Selection issue"
            title="Banner selection failed"
            body={error}
          />
        ) : null}

        {!selectedId && options.length === 0 ? (
          <StatusBanner
            variant="info"
            eyebrow="No previews"
            title="No banner options are ready yet"
            body="Go back and regenerate to request a fresh set of banner concepts."
            actionLabel="BACK TO FORM"
            onAction={handleBackToForm}
          />
        ) : null}

        <View style={styles.buttonWrap}>
          <Button
            label="REGENERATE OPTIONS"
            onPress={handleBackToForm}
            mode="ghost"
            disabled={!!selectedId}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  charCounter: {
    textAlign: 'right',
  },
  sectionLabel: {
    letterSpacing: 1.5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  chipSelected: {
    backgroundColor: colors.fg,
    borderColor: colors.fg,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  buttonWrap: {
    paddingTop: spacing.sm,
  },
  previewSubtitle: {
    letterSpacing: 1.2,
  },
  optionsGrid: {
    gap: spacing.md,
  },
  optionCard: {
    borderWidth: 0.5,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  optionCardSelected: {
    borderColor: colors.coral,
    borderWidth: 1,
  },
  optionLabelRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  optionImage: {
    width: '100%',
    height: 160,
  },
});
