import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { colors, spacing } from '../../../constants/design';
import { editorFormStyles } from './shared';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

const SHAPE_OPTIONS = [
  { value: 'circle', label: 'Circle' },
  { value: 'rounded-square', label: 'Rounded' },
  { value: 'square', label: 'Square' },
];

export function HeadshotForm({ config, onChange }: FormProps) {
  const shape = String(config.shape ?? 'circle');

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Image URL</Text>
        <TextInput
          value={String(config.imageUrl ?? '')}
          onChangeText={(v) => onChange({ imageUrl: v })}
          style={styles.input}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="https://example.com/photo.jpg"
          placeholderTextColor={colors.fgSecondary}
        />
      </View>

      <View style={styles.segmentSection}>
        <Text style={styles.label}>Shape</Text>
        <View style={styles.segmentRow}>
          {SHAPE_OPTIONS.map((opt) => {
            const isActive = shape === opt.value;
            return (
              <Pressable
                key={opt.value}
                testID={`headshot-form-shape-${opt.value}`}
                style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                onPress={() => onChange({ shape: opt.value })}
              >
                <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Size</Text>
        <TextInput
          value={String(config.size ?? '')}
          onChangeText={(v) => onChange({ size: Number(v) || 0 })}
          style={styles.input}
          keyboardType="numeric"
          placeholder="80"
          placeholderTextColor={colors.fgSecondary}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Alt Text</Text>
        <TextInput
          value={String(config.altText ?? '')}
          onChangeText={(v) => onChange({ altText: v })}
          style={styles.input}
          placeholder="Profile photo"
          placeholderTextColor={colors.fgSecondary}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: editorFormStyles.container,
  field: editorFormStyles.field,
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
});
