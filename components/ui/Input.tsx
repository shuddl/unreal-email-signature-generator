import { View, TextInput, Text, StyleSheet, TextInputProps } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';

interface Props extends TextInputProps {
  label: string;
  error?: string;
}

export function Input({ label, error, style, ...props }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        style={[styles.input, error ? styles.inputError : undefined, style]}
        placeholderTextColor={colors.fgSecondary}
        {...props}
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { ...type.caption, color: colors.fgSecondary },
  input: {
    ...type.body,
    color: colors.fg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
  },
  inputError: { borderBottomColor: colors.coral },
  error: { ...type.caption, color: colors.coral },
});
