import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { spacing } from '../../../lib/constants/theme';

export default function AnalyticsScreen() {
  return (
    <View style={styles.container}>
      <Text variant="headlineSmall">Analytics</Text>
      <Text variant="bodyMedium" style={styles.subtext}>
        Analytics dashboard coming in Phase 5.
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
