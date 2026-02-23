import { View, StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface FormProps {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function IdentityForm({ config, onChange }: FormProps) {
  return (
    <View style={styles.container}>
      <TextInput
        label="Full Name *"
        value={String(config.fullName ?? '')}
        onChangeText={(v) => onChange({ fullName: v })}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Title"
        value={String(config.title ?? '')}
        onChangeText={(v) => onChange({ title: v })}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Company"
        value={String(config.company ?? '')}
        onChangeText={(v) => onChange({ company: v })}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Pronouns"
        value={String(config.pronouns ?? '')}
        onChangeText={(v) => onChange({ pronouns: v })}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Credentials"
        value={String(config.credentials ?? '')}
        onChangeText={(v) => onChange({ credentials: v })}
        mode="outlined"
        dense
        style={styles.input}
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
