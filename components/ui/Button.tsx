import { Pressable, Text, StyleSheet } from 'react-native';
import { colors, radius, touchTarget, type, spacing } from '../../lib/constants/design';

type Mode = 'primary' | 'secondary' | 'ghost' | 'destructive';

interface Props {
  label: string;
  onPress: () => void;
  mode?: Mode;
  fullWidth?: boolean;
  disabled?: boolean;
  testID?: string;
}

export function Button({ label, onPress, mode = 'primary', fullWidth = true, disabled, testID }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        styles[mode],
        fullWidth && styles.full,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, styles[`${mode}Label` as keyof typeof styles]]}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touchTarget.min,
    borderRadius: radius.none,
  },
  full: { width: '100%' },
  primary: { backgroundColor: colors.fg },
  secondary: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: colors.fg },
  ghost: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: colors.border },
  destructive: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: colors.coral },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.45 },
  label: { ...type.caption, letterSpacing: 2 },
  primaryLabel: { color: colors.white },
  secondaryLabel: { color: colors.fg },
  ghostLabel: { color: colors.fg },
  destructiveLabel: { color: colors.coral },
});
