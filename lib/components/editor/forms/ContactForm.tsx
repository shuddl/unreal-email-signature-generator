import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { editorFormStyles } from './shared';
import { spacing } from '../../../constants/design';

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
                testID={`contact-form-layout-${opt.value}`}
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
  container: editorFormStyles.container,
  field: editorFormStyles.field,
  label: editorFormStyles.label,
  input: editorFormStyles.input,
  segmentSection: {
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  segmentRow: editorFormStyles.segmentRow,
  segmentBtn: editorFormStyles.segmentBtn,
  segmentBtnActive: editorFormStyles.segmentBtnActive,
  segmentText: editorFormStyles.segmentText,
  segmentTextActive: editorFormStyles.segmentTextActive,
});
