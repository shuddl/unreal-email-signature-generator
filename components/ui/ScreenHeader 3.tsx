import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, type, spacing } from '../../lib/constants/design';

interface Props {
  title: string;
  showBack?: boolean;
  action?: { label: string; onPress: () => void };
}

export function ScreenHeader({ title, showBack, action }: Props) {
  const router = useRouter();
  return (
    <View style={styles.container}>
      {showBack && (
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>{'< BACK'}</Text>
        </Pressable>
      )}
      <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit={false}>{title}</Text>
      {action && (
        <Pressable onPress={action.onPress}>
          <Text style={styles.action}>{action.label.toUpperCase()}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    gap: spacing.xs,
    backgroundColor: colors.bg,
  },
  back: { marginBottom: spacing.xs },
  backText: { ...type.caption, color: colors.fgSecondary },
  title: { fontFamily: 'Syne_800ExtraBold', fontSize: 56, lineHeight: 60, letterSpacing: -2, color: colors.fg },
  action: { ...type.caption, color: colors.coral },
});
