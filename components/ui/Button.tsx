import { Pressable, Text, StyleSheet, View } from 'react-native';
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

export function Button({
  label,
  onPress,
  mode = 'primary',
  fullWidth = true,
  disabled,
  testID,
}: Props) {
  const normalizedLabel = label.toUpperCase();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      style={({ pressed }) =>
        StyleSheet.flatten([
          fullWidth && styles.full,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ])
      }
    >
      <View
        testID={testID ? `${testID}-surface` : undefined}
        style={StyleSheet.flatten([styles.base, styles[mode]])}
      >
        <Text
          style={StyleSheet.flatten([styles.label, styles[`${mode}Label` as keyof typeof styles]])}
        >
          {normalizedLabel}
        </Text>
      </View>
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
