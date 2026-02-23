import { View, StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function CtaButtonForm({ config, onChange }: FormProps) {
  return (
    <View style={styles.container}>
      <TextInput
        label="Button Text"
        value={String(config.text ?? '')}
        onChangeText={(v) => onChange({ text: v })}
        mode="outlined"
        dense
        style={styles.input}
        placeholder="Book a Call"
      />
      <TextInput
        label="URL"
        value={String(config.url ?? '')}
        onChangeText={(v) => onChange({ url: v })}
        mode="outlined"
        dense
        keyboardType="url"
        autoCapitalize="none"
        style={styles.input}
        placeholder="https://example.com/book"
      />
      <TextInput
        label="Background Color"
        value={String(config.backgroundColor ?? '')}
        onChangeText={(v) => onChange({ backgroundColor: v })}
        mode="outlined"
        dense
        autoCapitalize="none"
        style={styles.input}
        placeholder="#2563EB"
      />
      <TextInput
        label="Text Color"
        value={String(config.textColor ?? '')}
        onChangeText={(v) => onChange({ textColor: v })}
        mode="outlined"
        dense
        autoCapitalize="none"
        style={styles.input}
        placeholder="#FFFFFF"
      />
      <TextInput
        label="Border Radius"
        value={String(config.borderRadius ?? '')}
        onChangeText={(v) => onChange({ borderRadius: Number(v) || 0 })}
        mode="outlined"
        dense
        keyboardType="numeric"
        style={styles.input}
        placeholder="4"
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
});
