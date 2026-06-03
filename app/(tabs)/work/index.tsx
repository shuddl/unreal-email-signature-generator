import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader, ListItem, Divider } from '../../../components/ui';
import { colors } from '../../../lib/constants/design';

export default function WorkScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="WORK." />
      <Divider />
      <ListItem
        title="Signatures"
        subtitle="Manage your email signatures"
        onPress={() => router.push('/signatures')}
      />
      <ListItem
        title="Templates"
        subtitle="Browse and apply templates"
        onPress={() => router.push('/templates')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
});
