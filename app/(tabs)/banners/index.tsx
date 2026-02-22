import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { spacing } from '../../../lib/constants/theme';

export default function BannersScreen() {
  return (
    <View style={styles.container}>
      <Text variant="headlineSmall">Nano Banana</Text>
      <Text variant="bodyMedium" style={styles.subtext}>
        AI banner generation coming in Phase 4.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  subtext: {
    color: '#64748B',
    marginTop: spacing.sm,
  },
});
