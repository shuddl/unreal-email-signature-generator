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

export function CtaButtonForm({ config, onChange }: FormProps) {
  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Button Text</Text>
        <TextInput
          value={String(config.text ?? '')}
          onChangeText={(v) => onChange({ text: v })}
          style={styles.input}
          placeholder="Book a Call"
          placeholderTextColor={C.labelColor}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>URL</Text>
        <TextInput
          value={String(config.url ?? '')}
          onChangeText={(v) => onChange({ url: v })}
          style={styles.input}
          keyboardType="url"
          autoCapitalize="none"
          placeholder="https://example.com/book"
          placeholderTextColor={C.labelColor}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Background Color</Text>
        <TextInput
          value={String(config.backgroundColor ?? '')}
          onChangeText={(v) => onChange({ backgroundColor: v })}
          style={styles.input}
          autoCapitalize="none"
          placeholder="#2563EB"
          placeholderTextColor={C.labelColor}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Text Color</Text>
        <TextInput
          value={String(config.textColor ?? '')}
          onChangeText={(v) => onChange({ textColor: v })}
          style={styles.input}
          autoCapitalize="none"
          placeholder="#FFFFFF"
          placeholderTextColor={C.labelColor}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Border Radius</Text>
        <TextInput
          value={String(config.borderRadius ?? '')}
          onChangeText={(v) => onChange({ borderRadius: Number(v) || 0 })}
          style={styles.input}
          keyboardType="numeric"
          placeholder="4"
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
