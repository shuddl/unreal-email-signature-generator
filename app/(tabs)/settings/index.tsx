import { View, StyleSheet } from 'react-native';
import { Text, Button, Divider, List, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../lib/stores/auth';
import { useNotificationStore } from '../../../lib/stores/notifications';
import { usePlanStore } from '../../../lib/stores/plan';
import { spacing } from '../../../lib/constants/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const plan = usePlanStore((s) => s.plan);

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text variant="headlineSmall">Settings</Text>
      <Text variant="bodyMedium" style={[styles.email, { color: colors.onSurfaceVariant }]}>
        {user?.email}
      </Text>
      <Divider style={styles.divider} />

      <List.Section>
        <List.Item
          title="Profile"
          description="Edit your name, company, and contact info"
          left={(props) => <List.Icon {...props} icon="account-outline" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => router.push('/profile')}
        />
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
        <List.Item
          title="Integrations"
          description="Connect CRM, Slack, and more"
          left={(props) => <List.Icon {...props} icon="puzzle-outline" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => router.push('/integrations')}
        />
        <List.Item
          title="Organization"
          description="Team management and brand kit"
          left={(props) => <List.Icon {...props} icon="office-building-outline" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => router.push('/org')}
        />
        <List.Item
          title="Subscription"
          description={`Current plan: ${plan.charAt(0).toUpperCase() + plan.slice(1)}`}
          left={(props) => <List.Icon {...props} icon="crown-outline" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => router.push('/paywall')}
        />
      </List.Section>

      <Divider style={styles.divider} />
      <Button
        mode="outlined"
        onPress={handleSignOut}
        style={styles.button}
        accessibilityLabel="Sign out of your account"
      >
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
    marginTop: spacing.sm,
  },
  divider: {
    marginVertical: spacing.lg,
  },
  button: {
    borderRadius: 8,
  },
});
