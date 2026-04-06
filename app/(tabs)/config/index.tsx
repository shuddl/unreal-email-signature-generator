import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader, ListItem, Divider } from '../../../components/ui';
import { colors } from '../../../lib/constants/design';
import { Features } from '../../../lib/constants/features';

export default function ConfigScreen() {
  const router = useRouter();
  const showIntegrations = Features.crmIntegrations || Features.calendarIntegration;
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="CONFIG." />
      <Divider />
      <ListItem title="Settings" onPress={() => router.push('/settings')} />
      {Features.organizations && <ListItem title="Organization" onPress={() => router.push('/org')} />}
      {showIntegrations && (
        <ListItem title="Integrations" onPress={() => router.push('/integrations')} />
      )}
      <ListItem title="Profile" onPress={() => router.push('/profile')} />
      <ListItem title="Notifications" onPress={() => router.push('/notifications')} />
      {Features.paywall && <ListItem title="Upgrade" onPress={() => router.push('/paywall')} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
});
