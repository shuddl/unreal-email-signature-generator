import { View, Text, StyleSheet } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';
import { Button } from './Button';

interface Props {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ message, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} mode="ghost" fullWidth={false} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg, gap: spacing.xl },
  message: { fontFamily: 'Syne_800ExtraBold', fontSize: 48, color: colors.fg, lineHeight: 52, letterSpacing: -1 },
});
