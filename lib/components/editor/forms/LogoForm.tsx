import { View, Text, TextInput, StyleSheet } from 'react-native';
import { colors } from '../../../constants/design';
import { editorFormStyles } from './shared';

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
          placeholderTextColor={colors.fgSecondary}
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
          placeholderTextColor={colors.fgSecondary}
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
          placeholderTextColor={colors.fgSecondary}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Alt Text</Text>
        <TextInput
          value={String(config.altText ?? '')}
          onChangeText={(v) => onChange({ altText: v })}
          style={styles.input}
          placeholder="Company logo"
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
});
