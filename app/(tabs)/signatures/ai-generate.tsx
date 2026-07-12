// Assumption: This screen is navigated to as a full-screen route, not a modal,
// because the existing router uses file-based routing without a dedicated modal layout.
// The ScreenHeader "< BACK" button handles dismissal.
// If modal presentation is preferred in future, add presentation: 'modal' to the route config.

import { useState, useCallback } from 'react';
import { View, ScrollView, TextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAiSignatureGeneratorStore } from '../../../lib/stores/ai-signature-generator';
import { useSignatureStore } from '../../../lib/stores/signatures';
import { Text, Button, Divider, ScreenHeader, StatusBanner } from '../../../components/ui';
import { colors, spacing, type } from '../../../lib/constants/design';

// Minimum brief length to enable the generate button.
// Assumption: 20 chars is enough for a meaningful brief (e.g. "VP Sales at Acme Corp").
const MIN_BRIEF_LENGTH = 20;

export default function AiGenerateScreen() {
  const router = useRouter();
  const { generatedConfig, reasoning, isLoading, error, brief, setBrief, generate, clear } =
    useAiSignatureGeneratorStore();
  const { createSignature, updateSignature } = useSignatureStore();

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    setSaveError(null);
    await generate();
  }, [generate]);

  const handleSave = useCallback(async () => {
    if (!generatedConfig) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      // createSignature creates a blank signature, then we immediately update it
      // with the AI-generated config. Two calls are required because createSignature
      // doesn't accept a config parameter — keeping single-responsibility in the store.
      // Performance note: this is intentional — users must review before saving.
      const id = await createSignature('AI Generated Signature');
      await updateSignature(id, generatedConfig);

      clear();
      router.replace(`/editor/${id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save signature';
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  }, [generatedConfig, createSignature, updateSignature, clear, router]);

  const handleRegenerate = useCallback(async () => {
    setSaveError(null);
    await generate();
  }, [generate]);

  const handleClear = useCallback(() => {
    clear();
  }, [clear]);

  const canGenerate = brief.trim().length >= MIN_BRIEF_LENGTH && !isLoading;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="AI GENERATE" showBack fallbackHref="/(tabs)/signatures" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Brief input section */}
        <View style={styles.section}>
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            DESCRIBE YOUR SIGNATURE
          </Text>
          <TextInput
            style={styles.briefInput}
            multiline
            numberOfLines={5}
            placeholder={`Describe yourself and what you want.\n\ne.g. "I'm a VP of Sales at Acme Corp. Add a CTA to book a demo call on Calendly."`}
            placeholderTextColor={colors.fgSecondary}
            value={brief}
            onChangeText={setBrief}
            editable={!isLoading}
            textAlignVertical="top"
            returnKeyType="default"
            accessibilityLabel="Signature brief input"
            accessibilityHint="Describe yourself and what you want in your email signature"
          />
          <Text variant="caption" color={colors.fgSecondary} style={styles.charCount}>
            {brief.trim().length} / {MIN_BRIEF_LENGTH} min chars
          </Text>
          {!isLoading && brief.trim().length > 0 && brief.trim().length < MIN_BRIEF_LENGTH ? (
            <Text variant="caption" color={colors.fgSecondary}>
              Add a few more details so the generator has enough context.
            </Text>
          ) : null}
        </View>

        <Divider />

        {/* Generate / loading state */}
        <View style={styles.section}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.fg} />
              <Text variant="caption" color={colors.fgSecondary} style={styles.loadingText}>
                CRAFTING YOUR SIGNATURE...
              </Text>
            </View>
          ) : (
            <Button
              label="GENERATE SIGNATURE"
              onPress={handleGenerate}
              mode="primary"
              disabled={!canGenerate}
            />
          )}
        </View>

        {/* Error state */}
        {error && !isLoading && (
          <>
            <Divider />
            <View style={styles.section}>
              <StatusBanner
                variant="error"
                eyebrow="Generation issue"
                title="AI generation failed"
                body={error}
                actionLabel="RETRY"
                onAction={handleGenerate}
              />
            </View>
          </>
        )}

        {/* Success / preview state */}
        {generatedConfig && !isLoading && (
          <>
            <Divider />
            <View style={styles.section}>
              <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
                GENERATED PREVIEW
              </Text>

              {/* Reasoning pill */}
              {reasoning && (
                <View style={styles.reasoningBadge}>
                  <Text variant="caption" color={colors.fgSecondary}>
                    {reasoning}
                  </Text>
                </View>
              )}

              {/* Config summary — block list for clarity */}
              <View style={styles.configSummary}>
                <View style={styles.summaryRow}>
                  <Text variant="caption" color={colors.fgSecondary} style={styles.summaryKey}>
                    LAYOUT
                  </Text>
                  <Text variant="caption" color={colors.fg}>
                    {generatedConfig.layout.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text variant="caption" color={colors.fgSecondary} style={styles.summaryKey}>
                    BLOCKS
                  </Text>
                  <Text variant="caption" color={colors.fg}>
                    {generatedConfig.blocks.length}
                  </Text>
                </View>
                {generatedConfig.blocks.map((block, idx) => (
                  <View key={block.id} style={styles.blockRow}>
                    <Text variant="caption" color={colors.fgSecondary} style={styles.blockIndex}>
                      {idx + 1}.
                    </Text>
                    <Text variant="caption" color={colors.fg} style={styles.blockType}>
                      {block.type.toUpperCase().replace('_', ' ')}
                    </Text>
                    <BlockSummary block={block} />
                  </View>
                ))}

                <View style={[styles.summaryRow, styles.colorRow]}>
                  <Text variant="caption" color={colors.fgSecondary} style={styles.summaryKey}>
                    PRIMARY
                  </Text>
                  <View
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: generatedConfig.styles.primaryColor },
                    ]}
                  />
                  <Text variant="caption" color={colors.fg}>
                    {generatedConfig.styles.primaryColor}
                  </Text>
                </View>
              </View>
            </View>

            <Divider />

            {/* Action buttons */}
            <View style={styles.section}>
              {saveError ? (
                <StatusBanner
                  variant="error"
                  eyebrow="Save issue"
                  title="Signature save failed"
                  body={saveError}
                />
              ) : null}
              <Button
                label={isSaving ? 'SAVING...' : 'SAVE SIGNATURE'}
                onPress={handleSave}
                mode="primary"
                disabled={isSaving}
              />
              <View style={styles.secondaryActions}>
                <View style={styles.buttonFlex}>
                  <Button
                    label="REGENERATE"
                    onPress={handleRegenerate}
                    mode="ghost"
                    disabled={isLoading || isSaving}
                  />
                </View>
                <View style={styles.buttonGap} />
                <View style={styles.buttonFlex}>
                  <Button
                    label="CLEAR"
                    onPress={handleClear}
                    mode="ghost"
                    disabled={isLoading || isSaving}
                  />
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── BlockSummary ─────────────────────────────────────────────────────────────
// Inline helper — shows one meaningful field from each block config for the preview.

function BlockSummary({ block }: { block: { type: string; config: Record<string, unknown> } }) {
  const { type: blockType, config } = block;
  let summary = '';

  if (blockType === 'identity') {
    summary = typeof config.fullName === 'string' ? config.fullName : '';
  } else if (blockType === 'contact') {
    summary =
      typeof config.email === 'string'
        ? config.email
        : typeof config.phone === 'string'
          ? config.phone
          : '';
  } else if (blockType === 'cta_button') {
    summary = typeof config.text === 'string' ? config.text : '';
  } else if (blockType === 'social') {
    const links = Array.isArray(config.links) ? config.links : [];
    summary = links.map((l: { platform?: string }) => l.platform ?? '').join(', ');
  } else if (blockType === 'disclaimer' || blockType === 'announcement') {
    const text = typeof config.text === 'string' ? config.text : '';
    summary = text.length > 40 ? text.slice(0, 40) + '...' : text;
  }

  if (!summary) return null;

  return (
    <Text variant="caption" color={colors.fgSecondary} style={blockSummaryStyle}>
      {' — '}
      {summary}
    </Text>
  );
}

const blockSummaryStyle = { flex: 1 };

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  section: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
  sectionLabel: {
    marginBottom: spacing.xs,
  },
  briefInput: {
    ...type.body,
    color: colors.fg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  charCount: {
    textAlign: 'right',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
  loadingText: {
    textAlign: 'center',
  },
  reasoningBadge: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  buttonFlex: {
    flex: 1,
  },
  configSummary: {
    borderWidth: 0.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryKey: {
    width: 70,
  },
  colorRow: {
    marginTop: spacing.xs,
  },
  colorSwatch: {
    width: 14,
    height: 14,
    borderRadius: 2,
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    paddingLeft: spacing.md,
  },
  blockIndex: {
    width: 16,
  },
  blockType: {
    // fixed width so summaries align
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  buttonGap: {
    width: spacing.sm,
  },
});
