import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../constants/design';

interface Props {
  message: string;
}

/**
 * Full-screen fallback shown when required runtime configuration is missing
 * (e.g. the developer hasn't created a `.env` from `.env.example`).
 *
 * Rendered before any auth or data-fetching is attempted, so the user sees
 * an actionable explanation instead of mysterious "network error" toasts.
 */
export function ConfigErrorScreen({ message }: Props) {
  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        accessibilityRole="alert"
      >
        <Text style={styles.title}>App not configured</Text>
        <Text style={styles.body}>{message}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  title: {
    ...type.headline,
    color: colors.fg,
    marginBottom: spacing.md,
  },
  body: {
    ...type.mono,
    color: colors.fgSecondary,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
  },
});
