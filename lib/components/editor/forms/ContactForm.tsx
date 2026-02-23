import { View, StyleSheet } from 'react-native';
import { TextInput, SegmentedButtons, Text } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function ContactForm({ config, onChange }: FormProps) {
  const layout = String(config.layout ?? 'horizontal');

  return (
    <View style={styles.container}>
      <TextInput
        label="Email"
        value={String(config.email ?? '')}
        onChangeText={(v) => onChange({ email: v })}
        mode="outlined"
        dense
        keyboardType="email-address"
        autoCapitalize="none"
        style={styles.input}
      />
      <TextInput
        label="Phone"
        value={String(config.phone ?? '')}
        onChangeText={(v) => onChange({ phone: v })}
        mode="outlined"
        dense
        keyboardType="phone-pad"
        style={styles.input}
      />
      <TextInput
        label="Address"
        value={String(config.address ?? '')}
        onChangeText={(v) => onChange({ address: v })}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Website"
        value={String(config.website ?? '')}
        onChangeText={(v) => onChange({ website: v })}
        mode="outlined"
        dense
        keyboardType="url"
        autoCapitalize="none"
        style={styles.input}
      />

      <View style={styles.segmentSection}>
        <Text variant="labelMedium" style={styles.segmentLabel}>
          Layout
        </Text>
        <SegmentedButtons
          value={layout}
          onValueChange={(v) => onChange({ layout: v })}
          buttons={[
            { value: 'horizontal', label: 'Horizontal' },
            { value: 'vertical', label: 'Vertical' },
          ]}
          density="small"
        />
      </View>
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
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  segmentLabel: {
    color: '#64748B',
  },
});
