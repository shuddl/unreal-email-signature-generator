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

const LAYOUT_OPTIONS = [
  { value: 'horizontal', label: 'Horizontal' },
  { value: 'vertical', label: 'Vertical' },
];

export function ContactForm({ config, onChange }: FormProps) {
  const layout = String(config.layout ?? 'horizontal');

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          value={String(config.email ?? '')}
          onChangeText={(v) => onChange({ email: v })}
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Phone</Text>
        <TextInput
          value={String(config.phone ?? '')}
          onChangeText={(v) => onChange({ phone: v })}
          style={styles.input}
          keyboardType="phone-pad"
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Address</Text>
        <TextInput
          value={String(config.address ?? '')}
          onChangeText={(v) => onChange({ address: v })}
          style={styles.input}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Website</Text>
        <TextInput
          value={String(config.website ?? '')}
          onChangeText={(v) => onChange({ website: v })}
          style={styles.input}
          keyboardType="url"
          autoCapitalize="none"
        />
      </View>

      <View style={styles.segmentSection}>
        <Text style={styles.label}>Layout</Text>
        <View style={styles.segmentRow}>
          {LAYOUT_OPTIONS.map((opt) => {
            const isActive = layout === opt.value;
            return (
              <Pressable
                key={opt.value}
                style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                onPress={() => onChange({ layout: opt.value })}
              >
                <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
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
    marginTop: spacing.xs,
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
