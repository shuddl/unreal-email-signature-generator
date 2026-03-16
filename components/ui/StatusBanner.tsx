import { StyleSheet, View } from 'react-native';
import { Button } from './Button';
import { Text } from './Text';
import { colors, spacing } from '../../lib/constants/design';

type Variant = 'error' | 'success' | 'info';

interface Props {
  variant?: Variant;
  eyebrow?: string;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

const palette = {
  error: {
    accent: colors.coral,
    background: colors.coralMuted,
  },
  success: {
    accent: colors.success,
    background: colors.successMuted,
  },
  info: {
    accent: colors.warning,
    background: colors.warningMuted,
  },
} as const;

export function StatusBanner({
  variant = 'info',
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
  testID,
}: Props) {
  const tone = palette[variant];

  return (
    <View
      testID={testID}
      style={[styles.banner, { backgroundColor: tone.background, borderColor: tone.accent }]}
      accessibilityLabel={[eyebrow, title, body].filter(Boolean).join('. ')}
    >
      {eyebrow ? (
        <Text variant="caption" color={tone.accent} style={styles.eyebrow}>
          {eyebrow}
        </Text>
      ) : null}
      <Text variant="title" color={colors.fg} style={styles.title}>
        {title}
      </Text>
      {body ? (
        <Text variant="body" color={colors.fgSecondary} style={styles.body}>
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={styles.actionWrap}>
          <Button label={actionLabel} onPress={onAction} mode="secondary" fullWidth={false} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  eyebrow: {
    marginBottom: spacing.xs,
  },
  title: {
    marginBottom: spacing.xs,
  },
  body: {
    marginTop: spacing.xs,
  },
  actionWrap: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
  },
});
