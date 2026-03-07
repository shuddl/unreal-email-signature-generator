import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { spacing } from '../../../constants/theme';

// ─── Color palette ────────────────────────────────────────────────────────────

const C = {
  primary: '#7C3AED',
  inputBorder: '#CBD5E1',
  inputText: '#0F172A',
  labelColor: '#64748B',
  segmentBg: '#F1F5F9',
  segmentActiveBg: '#FFFFFF',
  segmentActiveBorder: '#7C3AED',
  segmentText: '#64748B',
} as const;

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
          placeholderTextColor={C.labelColor}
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
          placeholderTextColor={C.labelColor}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Alt Text</Text>
        <TextInput
          value={String(config.altText ?? '')}
          onChangeText={(v) => onChange({ altText: v })}
          style={styles.input}
          placeholder="Profile photo"
          placeholderTextColor={C.labelColor}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  field: {
    gap: 4,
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
});
