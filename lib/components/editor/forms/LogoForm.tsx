import { View, StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function LogoForm({ config, onChange }: FormProps) {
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
        placeholder="https://example.com/logo.png"
      />
      <TextInput
        label="Link URL"
        value={String(config.linkUrl ?? '')}
        onChangeText={(v) => onChange({ linkUrl: v })}
        mode="outlined"
        dense
        keyboardType="url"
        autoCapitalize="none"
        style={styles.input}
        placeholder="https://example.com"
      />
      <TextInput
        label="Width"
        value={String(config.width ?? '')}
        onChangeText={(v) => onChange({ width: Number(v) || 0 })}
        mode="outlined"
        dense
        keyboardType="numeric"
        style={styles.input}
        placeholder="120"
      />
      <TextInput
        label="Alt Text"
        value={String(config.altText ?? '')}
        onChangeText={(v) => onChange({ altText: v })}
        mode="outlined"
        dense
        style={styles.input}
        placeholder="Company logo"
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
