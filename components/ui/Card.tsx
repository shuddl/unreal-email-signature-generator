import { View, StyleSheet, ViewProps } from 'react-native';
import { colors, spacing } from '../../lib/constants/design';

interface Props extends ViewProps {
  padding?: number;
  highlighted?: boolean;
}

export function Card({ padding = spacing.md, highlighted, style, children, ...props }: Props) {
  return (
    <View style={[styles.card, highlighted && styles.highlighted, { padding }, style]} {...props}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 0.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  highlighted: {
    borderColor: colors.coral,
  },
});
