import { View, StyleSheet } from 'react-native';
import { Text, Button, Divider } from 'react-native-paper';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../lib/stores/auth';
import { spacing } from '../../../lib/constants/theme';

export default function SettingsScreen() {
  const user = useAuthStore((s) => s.user);

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  return (
    <View style={styles.container}>
      <Text variant="headlineSmall">Settings</Text>
      <Text variant="bodyMedium" style={styles.email}>
        {user?.email}
      </Text>
      <Divider style={styles.divider} />
      <Button mode="outlined" onPress={handleSignOut} style={styles.button}>
        Sign Out
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
  },
  email: {
    color: '#64748B',
    marginTop: spacing.sm,
  },
  divider: {
    marginVertical: spacing.lg,
  },
  button: {
    borderRadius: 8,
  },
});
