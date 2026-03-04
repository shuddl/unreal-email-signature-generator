import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader, ListItem, Divider } from '../../../components/ui';
import { colors } from '../../../lib/constants/design';

export default function CreateScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="CREATE." />
      <Divider />
      <ListItem title="Editor" subtitle="Build a signature from blocks" onPress={() => router.push('/editor/new')} />
      <ListItem title="Banners" subtitle="Promotional image banners" onPress={() => router.push('/(tabs)/banners/index')} />
      <ListItem title="Dynamic Blocks" subtitle="QR codes, countdowns, live content" onPress={() => router.push('/dynamic')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
});
