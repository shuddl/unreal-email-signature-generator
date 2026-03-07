import { useCallback, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { spacing } from '../../../constants/theme';

// ─── Color palette ────────────────────────────────────────────────────────────

const C = {
  primary: '#7C3AED',
  inputBorder: '#CBD5E1',
  inputText: '#0F172A',
  labelColor: '#64748B',
  addButtonColor: '#2563EB',
  removeColor: '#FF4D6A',
  emptyText: '#94A3B8',
  segmentBg: '#F1F5F9',
  segmentActiveBg: '#FFFFFF',
  segmentActiveBorder: '#7C3AED',
  segmentText: '#64748B',
} as const;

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
          <TouchableOpacity onPress={addLink}>
            <Text style={styles.addButton}>+ Add Link</Text>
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
                placeholderTextColor={C.labelColor}
              />
              <TextInput
                value={link.url}
                onChangeText={(v) => updateLink(index, 'url', v)}
                style={[styles.input, styles.urlInput]}
                keyboardType="url"
                autoCapitalize="none"
                placeholder="https://..."
                placeholderTextColor={C.labelColor}
              />
            </View>
            <TouchableOpacity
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
    gap: spacing.md,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: C.labelColor,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.inputBorder,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: C.inputText,
  },
  segmentSection: {
    gap: spacing.xs,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: C.segmentBg,
    borderRadius: 8,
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
    fontSize: 12,
    fontWeight: '500',
    color: C.segmentText,
  },
  segmentTextActive: {
    color: C.primary,
    fontWeight: '700',
  },
  linksSection: {
    gap: spacing.sm,
  },
  linksHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addButton: {
    fontSize: 13,
    fontWeight: '600',
    color: C.addButtonColor,
  },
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
    marginLeft: spacing.xs,
    padding: spacing.xs,
  },
  removeIcon: {
    fontSize: 14,
    color: C.removeColor,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    color: C.emptyText,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
});
