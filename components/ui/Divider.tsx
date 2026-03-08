import { View, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../lib/constants/design';

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[styles.divider, style]} />;
}

const styles = StyleSheet.create({
  divider: { height: 0.5, backgroundColor: colors.border, width: '100%' },
});
