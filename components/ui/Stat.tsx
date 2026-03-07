import { View, Text, StyleSheet } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';

interface Props {
  value: string | number;
  label: string;
  coral?: boolean;
}

export function Stat({ value, label, coral }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.value}>{value}</Text>
      <Text style={[styles.label, coral && styles.coralLabel]}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  value: { ...type.display, color: colors.fg },
  label: { ...type.caption, color: colors.fgSecondary },
  coralLabel: { color: colors.coral },
});
