import { View, StyleSheet } from 'react-native';
import { TextInput, SegmentedButtons, Text } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function HeadshotForm({ config, onChange }: FormProps) {
  const shape = String(config.shape ?? 'circle');

  return (
    <View style={styles.container}>
      <TextInput
        label="Image URL"
        value={String(config.imageUrl ?? '')}
        onChangeText={(v) => onChange({ imageUrl: v })}
        mode="outlined"
        dense
        keyboardType="url"
        autoCapitalize="none"
        style={styles.input}
        placeholder="https://example.com/photo.jpg"
      />

      <View style={styles.segmentSection}>
        <Text variant="labelMedium" style={styles.segmentLabel}>
          Shape
        </Text>
        <SegmentedButtons
          value={shape}
          onValueChange={(v) => onChange({ shape: v })}
          buttons={[
            { value: 'circle', label: 'Circle' },
            { value: 'rounded-square', label: 'Rounded' },
            { value: 'square', label: 'Square' },
          ]}
          density="small"
        />
      </View>

      <TextInput
        label="Size"
        value={String(config.size ?? '')}
        onChangeText={(v) => onChange({ size: Number(v) || 0 })}
        mode="outlined"
        dense
        keyboardType="numeric"
        style={styles.input}
        placeholder="80"
      />
      <TextInput
        label="Alt Text"
        value={String(config.altText ?? '')}
        onChangeText={(v) => onChange({ altText: v })}
        mode="outlined"
        dense
        style={styles.input}
        placeholder="Profile photo"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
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
});
