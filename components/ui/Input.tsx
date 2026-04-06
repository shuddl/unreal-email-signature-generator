import { View, TextInput, Text, StyleSheet, TextInputProps } from 'react-native';
import { colors, radius, type, spacing } from '../../lib/constants/design';

interface Props extends TextInputProps {
  label: string;
  error?: string;
}

export function Input({
  label,
  error,
  style,
  accessibilityLabel,
  accessibilityHint,
  ...props
}: Props) {
  // Forward the visible label as the VoiceOver label so screen readers
  // announce the field name. The visual `<Text>` above is decorative
  // from an a11y POV — TextInput needs its own label or VoiceOver
  // reads "text field, double tap to edit" with no context.
  const a11yLabel = accessibilityLabel ?? label;
  const a11yHint = accessibilityHint ?? (error ? `Error: ${error}` : undefined);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        style={[styles.input, error ? styles.inputError : undefined, style]}
        placeholderTextColor={colors.fgSecondary}
        accessibilityLabel={a11yLabel}
        accessibilityHint={a11yHint}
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
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: radius.none,
  },
  inputError: { borderColor: colors.coral },
  error: { ...type.caption, color: colors.coral },
});
