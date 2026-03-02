import { useCallback, useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { TextInput, SegmentedButtons, Text, IconButton } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

interface SocialLink {
  platform: string;
  url: string;
}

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
        <Text variant="labelMedium" style={styles.segmentLabel}>
          Icon Style
        </Text>
        <SegmentedButtons
          value={iconStyle}
          onValueChange={(v) => onChange({ iconStyle: v })}
          buttons={[
            { value: 'filled', label: 'Filled' },
            { value: 'outline', label: 'Outline' },
            { value: 'brand-color', label: 'Brand' },
          ]}
          density="small"
        />
      </View>

      <View style={styles.linksSection}>
        <View style={styles.linksHeader}>
          <Text variant="labelMedium" style={styles.segmentLabel}>
            Links
          </Text>
          <TouchableOpacity onPress={addLink}>
            <Text variant="labelMedium" style={styles.addButton}>
              + Add Link
            </Text>
          </TouchableOpacity>
        </View>

        {links.map((link, index) => (
          <View key={index} style={styles.linkRow}>
            <View style={styles.linkInputs}>
              <TextInput
                label="Platform"
                value={link.platform}
                onChangeText={(v) => updateLink(index, 'platform', v)}
                mode="outlined"
                dense
                style={[styles.input, styles.platformInput]}
                placeholder="e.g. linkedin"
              />
              <TextInput
                label="URL"
                value={link.url}
                onChangeText={(v) => updateLink(index, 'url', v)}
                mode="outlined"
                dense
                keyboardType="url"
                autoCapitalize="none"
                style={[styles.input, styles.urlInput]}
                placeholder="https://..."
              />
            </View>
            <IconButton
              icon="close-circle"
              size={20}
              onPress={() => removeLink(index)}
              style={styles.removeButton}
            />
          </View>
        ))}

        {links.length === 0 && (
          <Text variant="bodySmall" style={styles.emptyText}>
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
  input: {
    backgroundColor: '#FFFFFF',
  },
  segmentSection: {
    gap: spacing.xs,
  },
  segmentLabel: {
    color: '#64748B',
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
    color: '#2563EB',
    fontWeight: '600',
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
  },
  emptyText: {
    color: '#94A3B8',
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
});
