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

export function IdentityForm({ config, onChange }: FormProps) {
  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          value={String(config.fullName ?? '')}
          onChangeText={(v) => onChange({ fullName: v })}
          style={styles.input}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Title</Text>
        <TextInput
          value={String(config.title ?? '')}
          onChangeText={(v) => onChange({ title: v })}
          style={styles.input}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Company</Text>
        <TextInput
          value={String(config.company ?? '')}
          onChangeText={(v) => onChange({ company: v })}
          style={styles.input}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Pronouns</Text>
        <TextInput
          value={String(config.pronouns ?? '')}
          onChangeText={(v) => onChange({ pronouns: v })}
          style={styles.input}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Credentials</Text>
        <TextInput
          value={String(config.credentials ?? '')}
          onChangeText={(v) => onChange({ credentials: v })}
          style={styles.input}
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
