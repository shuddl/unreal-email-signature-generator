import { useCallback, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { colors, spacing } from '../../../constants/design';
import { editorFormStyles } from './shared';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

interface SocialLink {
  platform: string;
  url: string;
}

const ICON_STYLE_OPTIONS = [
  { value: 'filled', label: 'Filled' },
  { value: 'outline', label: 'Outline' },
  { value: 'brand-color', label: 'Brand' },
];

export function SocialForm({ config, onChange }: FormProps) {
  const links = useMemo(() => (config.links as SocialLink[]) ?? [], [config.links]);
  const iconStyle = String(config.iconStyle ?? 'filled');

  const updateLink = useCallback(
    (index: number, field: 'platform' | 'url', value: string) => {
      const updated = links.map((link, i) => (i === index ? { ...link, [field]: value } : link));
      onChange({ links: updated });
    },
    [links, onChange]
  );

  const addLink = useCallback(() => {
    onChange({ links: [...links, { platform: '', url: '' }] });
  }, [links, onChange]);

  const removeLink = useCallback(
    (index: number) => {
      const updated = links.filter((_, i) => i !== index);
      onChange({ links: updated });
    },
    [links, onChange]
  );

  return (
    <View style={styles.container}>
      <View style={styles.segmentSection}>
        <Text style={styles.label}>Icon Style</Text>
        <View style={styles.segmentRow}>
          {ICON_STYLE_OPTIONS.map((opt) => {
            const isActive = iconStyle === opt.value;
            return (
              <Pressable
                key={opt.value}
                testID={`social-form-icon-style-${opt.value}`}
                style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                onPress={() => onChange({ iconStyle: opt.value })}
              >
                <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.linksSection}>
        <View style={styles.linksHeader}>
          <Text style={styles.label}>Links</Text>
          <TouchableOpacity
            testID="social-form-add-link"
            onPress={addLink}
            style={styles.addButton}
          >
            <Text style={styles.addButtonText}>+ Add Link</Text>
          </TouchableOpacity>
        </View>

        {links.map((link, index) => (
          <View key={index} style={styles.linkRow}>
            <View style={styles.linkInputs}>
              <TextInput
                value={link.platform}
                onChangeText={(v) => updateLink(index, 'platform', v)}
                style={[styles.input, styles.platformInput]}
                placeholder="e.g. linkedin"
                placeholderTextColor={colors.fgSecondary}
              />
              <TextInput
                value={link.url}
                onChangeText={(v) => updateLink(index, 'url', v)}
                style={[styles.input, styles.urlInput]}
                keyboardType="url"
                autoCapitalize="none"
                placeholder="https://..."
                placeholderTextColor={colors.fgSecondary}
              />
            </View>
            <TouchableOpacity
              testID={`social-form-remove-link-${index}`}
              onPress={() => removeLink(index)}
              style={styles.removeButton}
              accessibilityLabel="Remove link"
            >
              <Text style={styles.removeIcon}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}

        {links.length === 0 && (
          <Text style={styles.emptyText}>
            No links added yet. Tap &quot;+ Add Link&quot; to get started.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...editorFormStyles.container,
    gap: spacing.md,
  },
  label: editorFormStyles.label,
  input: editorFormStyles.input,
  segmentSection: {
    gap: spacing.xs,
  },
  segmentRow: editorFormStyles.segmentRow,
  segmentBtn: editorFormStyles.segmentBtn,
  segmentBtnActive: editorFormStyles.segmentBtnActive,
  segmentText: editorFormStyles.segmentText,
  segmentTextActive: editorFormStyles.segmentTextActive,
  linksSection: {
    gap: spacing.sm,
  },
  linksHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addButton: editorFormStyles.actionButton,
  addButtonText: editorFormStyles.actionButtonText,
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  linkInputs: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
  },
  platformInput: {
    flex: 1,
  },
  urlInput: {
    flex: 2,
  },
  removeButton: {
    ...editorFormStyles.removeButton,
    marginLeft: spacing.xs,
  },
  removeIcon: editorFormStyles.removeIcon,
  emptyText: editorFormStyles.emptyText,
});
