import { View, Text, TextInput, StyleSheet } from 'react-native';
import { editorFormStyles } from './shared';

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
          testID="identity-form-full-name"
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
  container: editorFormStyles.container,
  field: editorFormStyles.field,
  label: editorFormStyles.label,
  input: editorFormStyles.input,
});
