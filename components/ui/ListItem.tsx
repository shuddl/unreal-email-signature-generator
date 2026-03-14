import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';
import { Divider } from './Divider';

interface Props {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  rightText?: string;
  showArrow?: boolean;
}

export function ListItem({ title, subtitle, onPress, rightText, showArrow = true }: Props) {
  return (
    <>
      <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.left}>
          <Text style={styles.title}>{title}</Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
        <View style={styles.right}>
          {rightText && <Text style={styles.rightText}>{rightText}</Text>}
          {showArrow && <Text style={styles.arrow}>{'\u2192'}</Text>}
        </View>
      </Pressable>
      <Divider />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.bg,
  },
  pressed: { backgroundColor: colors.surface },
  left: { flex: 1, gap: spacing.xs / 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...type.title, color: colors.fg },
  subtitle: { ...type.caption, color: colors.fgSecondary },
  rightText: { ...type.caption, color: colors.fgSecondary },
  arrow: { ...type.body, color: colors.fgSecondary },
});
