import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, type, spacing, touchTarget } from '../../lib/constants/design';
import { Divider } from './Divider';

interface Props {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  rightText?: string;
  showArrow?: boolean;
}

export function ListItem({ title, subtitle, onPress, rightText, showArrow = true }: Props) {
  // Compose a VoiceOver-friendly label from the title and subtitle so
  // every list row announces itself without needing per-call config.
  const a11yLabel = subtitle ? `${title}. ${subtitle}` : title;
  return (
    <>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
      >
        <View style={styles.content}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={styles.trailing}>
          {rightText ? <Text style={styles.rightText}>{rightText}</Text> : null}
          {showArrow ? <Text style={styles.arrow}>{'>'}</Text> : null}
        </View>
      </Pressable>
      <Divider />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'stretch',
    width: '100%',
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.bg,
  },
  pressed: { backgroundColor: colors.surface },
  content: { flex: 1, minWidth: 0, gap: spacing.xs / 2 },
  trailing: {
    marginLeft: spacing.md,
    minWidth: 28,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  title: { ...type.title, color: colors.fg },
  subtitle: { ...type.caption, color: colors.fgSecondary },
  rightText: { ...type.caption, color: colors.fgSecondary },
  arrow: { ...type.caption, color: colors.fgSecondary, letterSpacing: 0 },
});
