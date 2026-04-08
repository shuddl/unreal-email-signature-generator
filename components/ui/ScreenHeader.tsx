import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { colors, type, spacing } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

interface Props {
  title: string;
  showBack?: boolean;
  fallbackHref?: Href;
  action?: { label: string; onPress: () => void };
  size?: 'default' | 'compact';
}

export function ScreenHeader({
  title,
  showBack,
  fallbackHref,
  action,
  size = 'default',
}: Props) {
  const router = useRouter();
  return (
    <View style={styles.container}>
      {showBack && (
        <Pressable
          onPress={() => goBackOrFallback(router, fallbackHref)}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backText}>{'< BACK'}</Text>
        </Pressable>
      )}
      <Text
        style={[styles.title, size === 'compact' ? styles.titleCompact : undefined]}
        numberOfLines={size === 'compact' ? 1 : 2}
        adjustsFontSizeToFit={false}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {action && (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
        >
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
  title: { ...type.displayPage, color: colors.fg },
  titleCompact: { ...type.headline },
  action: { ...type.caption, color: colors.coral },
});
