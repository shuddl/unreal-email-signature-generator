import { View, StyleSheet } from 'react-native';
import { Text, Button, FAB } from 'react-native-paper';
import { spacing } from '../../../lib/constants/theme';

export default function SignaturesScreen() {
  return (
    <View style={styles.container}>
      <Text variant="headlineSmall" style={styles.text}>
        Your Signatures
      </Text>
      <Text variant="bodyMedium" style={styles.subtext}>
        Create your first signature to get started.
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
  text: {
    marginBottom: spacing.sm,
  },
  subtext: {
    color: '#64748B',
  },
});
