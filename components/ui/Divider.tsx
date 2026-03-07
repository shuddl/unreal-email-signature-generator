import { View, StyleSheet } from 'react-native';
import { colors } from '../../lib/constants/design';

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  divider: { height: 0.5, backgroundColor: colors.border, width: '100%' },
});
