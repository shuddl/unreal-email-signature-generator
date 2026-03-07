import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader, ListItem, Divider } from '../../../components/ui';
import { colors } from '../../../lib/constants/design';

export default function ConfigScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="CONFIG." />
      <Divider />
      <ListItem title="Settings" onPress={() => router.push('/(tabs)/settings/index')} />
      <ListItem title="Organization" onPress={() => router.push('/org')} />
      <ListItem title="Integrations" onPress={() => router.push('/integrations')} />
      <ListItem title="Profile" onPress={() => router.push('/profile')} />
      <ListItem title="Notifications" onPress={() => router.push('/notifications')} />
      <ListItem title="Upgrade" onPress={() => router.push('/paywall')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
});
