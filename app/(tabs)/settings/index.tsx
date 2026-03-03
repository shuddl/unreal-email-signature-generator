import { View, StyleSheet } from 'react-native';
import { Text, Button, Divider, List } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../lib/stores/auth';
import { useNotificationStore } from '../../../lib/stores/notifications';
import { spacing } from '../../../lib/constants/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const unreadCount = useNotificationStore((s) => s.unreadCount);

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

      <List.Section>
        <List.Item
          title="Automations"
          description="Configure automation rules and alerts"
          left={(props) => <List.Icon {...props} icon="robot-outline" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => router.push('/automations')}
        />
        <List.Item
          title="Notifications"
          description={unreadCount > 0 ? `${unreadCount} unread` : 'View alerts and updates'}
          left={(props) => <List.Icon {...props} icon="bell-outline" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => router.push('/notifications')}
        />
      </List.Section>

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
