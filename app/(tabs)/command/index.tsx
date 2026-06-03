import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader, ListItem, Divider } from '../../../components/ui';
import { colors } from '../../../lib/constants/design';

export default function CommandScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="COMMAND." />
      <Divider />
      <ListItem
        title="Agent"
        subtitle="AI operations hub"
        onPress={() => router.push('/agent/dashboard')}
      />
      <ListItem
        title="Analytics"
        subtitle="Opens, clicks, performance"
        onPress={() => router.push('/analytics')}
      />
      <ListItem
        title="Campaigns"
        subtitle="Scheduled email campaigns"
        onPress={() => router.push('/campaigns')}
      />
      <ListItem
        title="Automations"
        subtitle="Trigger-based rules"
        onPress={() => router.push('/automations')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
});
