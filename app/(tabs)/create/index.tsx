import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader, ListItem, Divider, StatusBanner } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';
import { useSignatureStore } from '../../../lib/stores/signatures';

export default function CreateScreen() {
  const router = useRouter();
  const createSignature = useSignatureStore((s) => s.createSignature);
  const [isCreatingEditor, setIsCreatingEditor] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const handleOpenEditor = useCallback(async () => {
    if (isCreatingEditor) return;

    setIsCreatingEditor(true);
    setRouteError(null);

    try {
      const id = await createSignature('My Signature');
      if (!id) {
        throw new Error('Failed to create signature');
      }
      router.push(`/editor/${id}`);
    } catch {
      setRouteError("We couldn't open the editor. Retry after your workspace finishes syncing.");
    } finally {
      setIsCreatingEditor(false);
    }
  }, [createSignature, isCreatingEditor, router]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="CREATE." />
      <Divider />
      {routeError ? (
        <View style={styles.bannerWrap}>
          <StatusBanner
            variant="error"
            eyebrow="Editor issue"
            title="Editor route failed"
            body={routeError}
          />
        </View>
      ) : null}
      <ListItem
        title={isCreatingEditor ? 'Opening Editor...' : 'Editor'}
        subtitle="Build a signature from blocks"
        onPress={() => {
          void handleOpenEditor();
        }}
      />
      <ListItem
        title="Banners"
        subtitle="Promotional image banners"
        onPress={() => router.push('/banners')}
      />
      <ListItem
        title="Dynamic Blocks"
        subtitle="QR codes, countdowns, live content"
        onPress={() => router.push('/dynamic')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  bannerWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
});
