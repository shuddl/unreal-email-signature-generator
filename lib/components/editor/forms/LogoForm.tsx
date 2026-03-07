import { View, Text, TextInput, StyleSheet } from 'react-native';
import { spacing } from '../../../constants/theme';

// ─── Color palette ────────────────────────────────────────────────────────────

const C = {
  inputBorder: '#CBD5E1',
  inputText: '#0F172A',
  labelColor: '#64748B',
} as const;

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function LogoForm({ config, onChange }: FormProps) {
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
          placeholder="https://example.com/logo.png"
          placeholderTextColor={C.labelColor}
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
          placeholderTextColor={C.labelColor}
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
          placeholderTextColor={C.labelColor}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Alt Text</Text>
        <TextInput
          value={String(config.altText ?? '')}
          onChangeText={(v) => onChange({ altText: v })}
          style={styles.input}
          placeholder="Company logo"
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
});
