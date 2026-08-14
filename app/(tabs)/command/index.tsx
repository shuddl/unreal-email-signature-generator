import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader, ListItem, Divider } from '../../../components/ui';
import { colors } from '../../../lib/constants/design';
import { Features } from '../../../lib/constants/features';

export default function CommandScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="COMMAND." />
      <Divider />
      {Features.agent && (
        <ListItem
          title="Agent"
          subtitle="AI operations hub"
          onPress={() => router.push('/agent/dashboard')}
        />
      )}
      {Features.analytics && (
        <ListItem
          title="Analytics"
          subtitle="Opens, clicks, performance"
          onPress={() => router.push('/analytics')}
        />
      )}
      {Features.deliverability && (
        <ListItem
          title="Deliverability"
          subtitle="SPF, DKIM, DMARC health + ramp plan"
          onPress={() => router.push('/deliverability')}
        />
      )}
      {Features.campaigns && (
        <ListItem
          title="Campaigns"
          subtitle="Scheduled email campaigns"
          onPress={() => router.push('/campaigns')}
        />
      )}
      {Features.automations && (
        <ListItem
          title="Automations"
          subtitle="Trigger-based rules"
          onPress={() => router.push('/automations')}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
});
