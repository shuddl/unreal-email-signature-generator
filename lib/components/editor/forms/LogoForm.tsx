import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { colors, spacing } from '../../../constants/design';
import { editorFormStyles } from './shared';
import { useAnimatedLogoStore } from '../../../stores/animated-logo';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

const PRESETS = [
  { value: 'shimmer', label: 'Shimmer' },
  { value: 'fade', label: 'Fade' },
  { value: 'pulse', label: 'Pulse' },
  { value: 'reveal', label: 'Reveal' },
] as const;

export function LogoForm({ config, onChange }: FormProps) {
  const [prompt, setPrompt] = useState('');
  const [preset, setPreset] = useState<string>('shimmer');
  const { generate, isGenerating, error } = useAnimatedLogoStore();

  const imageUrl = String(config.imageUrl ?? '');
  const animatedImageUrl = config.animatedImageUrl ? String(config.animatedImageUrl) : '';
  const isAnimated = animatedImageUrl.length > 0 && config.animationMode !== 'static';

  const onAnimate = async () => {
    const trimmedPrompt = prompt.trim();
    const result = await generate({
      prompt: trimmedPrompt || undefined,
      sourceImageUrl: !trimmedPrompt && imageUrl ? imageUrl : undefined,
      animationPreset: preset,
      width: config.width ? Number(config.width) : undefined,
      altText: config.altText ? String(config.altText) : undefined,
      linkUrl: config.linkUrl ? String(config.linkUrl) : undefined,
    });
    if (result) {
      onChange({
        assetId: result.assetId,
        animatedImageUrl: result.animatedImageUrl,
        staticFallbackUrl: result.staticFallbackUrl,
        animationMode: 'animated',
        imageUrl: imageUrl || result.staticFallbackUrl,
        width: result.width,
      });
    }
  };

  const onRemoveAnimation = () => {
    onChange({ animatedImageUrl: undefined, assetId: undefined, animationMode: 'static' });
  };

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Image URL</Text>
        <TextInput
          value={imageUrl}
          onChangeText={(v) => onChange({ imageUrl: v })}
          style={styles.input}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="https://example.com/logo.png"
          placeholderTextColor={colors.fgSecondary}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Link URL</Text>
        <TextInput
          value={String(config.linkUrl ?? '')}
          onChangeText={(v) => onChange({ linkUrl: v })}
          style={styles.input}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="https://example.com"
          placeholderTextColor={colors.fgSecondary}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Width</Text>
        <TextInput
          value={String(config.width ?? '')}
          onChangeText={(v) => onChange({ width: Number(v) || 0 })}
          style={styles.input}
          keyboardType="numeric"
          placeholder="120"
          placeholderTextColor={colors.fgSecondary}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Alt Text</Text>
        <TextInput
          value={String(config.altText ?? '')}
          onChangeText={(v) => onChange({ altText: v })}
          style={styles.input}
          placeholder="Company logo"
          placeholderTextColor={colors.fgSecondary}
        />
      </View>

      {/* ─── Animated logo ─────────────────────────────────────────────── */}
      <View style={styles.animateSection}>
        <Text style={styles.sectionTitle}>Animated logo</Text>
        <Text style={styles.hint}>
          Generate an email-safe animated GIF. Outlook automatically gets a static fallback.
        </Text>

        {isAnimated ? (
          <View style={styles.previewRow}>
            <Image
              testID="logo-form-animated-preview"
              source={{ uri: animatedImageUrl }}
              style={styles.preview}
              resizeMode="contain"
            />
            <TouchableOpacity
              testID="logo-form-remove-animation"
              onPress={onRemoveAnimation}
              style={styles.removeButton}
              accessibilityLabel="Remove animation"
            >
              <Text style={styles.removeIcon}>✕</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={styles.label}>Describe the logo (or animate the image above)</Text>
          <TextInput
            testID="logo-form-prompt"
            value={prompt}
            onChangeText={setPrompt}
            style={styles.input}
            placeholder="e.g. minimalist rocket mark for Acme"
            placeholderTextColor={colors.fgSecondary}
          />
        </View>

        <View style={styles.segmentSection}>
          <Text style={styles.label}>Animation</Text>
          <View style={styles.segmentRow}>
            {PRESETS.map((opt) => {
              const isActive = preset === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  testID={`logo-form-preset-${opt.value}`}
                  style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                  onPress={() => setPreset(opt.value)}
                >
                  <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {error ? (
          <Text testID="logo-form-animate-error" style={styles.errorText}>
            {error}
          </Text>
        ) : null}

        <TouchableOpacity
          testID="logo-form-animate"
          onPress={onAnimate}
          disabled={isGenerating}
          style={[styles.animateButton, isGenerating && styles.animateButtonDisabled]}
          accessibilityLabel={isAnimated ? 'Regenerate animation' : 'Animate logo'}
        >
          {isGenerating ? (
            <ActivityIndicator testID="logo-form-animate-loading" color={colors.white} />
          ) : (
            <Text style={styles.animateButtonText}>
              {isAnimated ? 'Regenerate animation' : 'Animate logo'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: editorFormStyles.container,
  field: editorFormStyles.field,
  label: editorFormStyles.label,
  input: editorFormStyles.input,
  segmentSection: { gap: spacing.xs },
  segmentRow: editorFormStyles.segmentRow,
  segmentBtn: editorFormStyles.segmentBtn,
  segmentBtnActive: editorFormStyles.segmentBtnActive,
  segmentText: editorFormStyles.segmentText,
  segmentTextActive: editorFormStyles.segmentTextActive,
  animateSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.fg,
  },
  hint: {
    fontSize: 12,
    color: colors.fgSecondary,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  preview: {
    width: 120,
    height: 60,
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  removeButton: editorFormStyles.removeButton,
  removeIcon: editorFormStyles.removeIcon,
  errorText: {
    fontSize: 13,
    color: colors.coral,
  },
  animateButton: {
    backgroundColor: colors.coral,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  animateButtonDisabled: {
    opacity: 0.6,
  },
  animateButtonText: {
    color: colors.white,
    fontWeight: '600',
    fontSize: 15,
  },
});
