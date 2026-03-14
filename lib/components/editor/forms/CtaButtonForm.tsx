import { View, Text, TextInput, StyleSheet } from 'react-native';
import { colors } from '../../../constants/design';
import { editorFormStyles } from './shared';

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
          testID="cta-button-form-text"
          value={String(config.text ?? '')}
          onChangeText={(v) => onChange({ text: v })}
          style={styles.input}
          placeholder="Book a Call"
          placeholderTextColor={colors.fgSecondary}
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
          placeholderTextColor={colors.fgSecondary}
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
          placeholderTextColor={colors.fgSecondary}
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
          placeholderTextColor={colors.fgSecondary}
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
