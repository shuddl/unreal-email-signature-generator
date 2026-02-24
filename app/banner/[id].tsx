import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  Snackbar,
  useTheme,
} from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import { useSignatureStore } from '../../lib/stores/signatures';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function BannerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { banners, loadBanners, toggleActive, assignToSignature, deleteBanner } =
    useBannerStore();
  const { signatures, loadSignatures } = useSignatureStore();
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    loadBanners();
    loadSignatures();
  }, [loadBanners, loadSignatures]);

  const banner = banners.find((b) => b.id === id);

  const handleToggle = useCallback(async () => {
    if (!banner) return;
    await toggleActive(banner.id, !banner.isActive);
    setSnackbar(banner.isActive ? 'Banner deactivated' : 'Banner activated');
  }, [banner, toggleActive]);

  const handleAssign = useCallback(
    (signatureId: string) => {
      if (!banner) return;
      assignToSignature(banner.id, signatureId);
      setSnackbar('Banner assigned to signature');
    },
    [banner, assignToSignature]
  );

  const handleDelete = useCallback(() => {
    if (!banner) return;
    Alert.alert('Delete Banner', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBanner(banner.id);
          router.back();
        },
      },
    ]);
  }, [banner, deleteBanner, router]);

  if (!banner) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Banner Detail" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.imageCard} mode="outlined">
          <Card.Cover source={{ uri: banner.imageUrl }} style={styles.cover} />
        </Card>

        <Text variant="titleMedium" style={styles.prompt}>
          {banner.prompt}
        </Text>

        <View style={styles.metaRow}>
          <Chip>{banner.dimensions}</Chip>
          <Chip>{banner.stylePreset}</Chip>
          <Chip icon={banner.isActive ? 'check-circle' : 'close-circle'}>
            {banner.isActive ? 'Active' : 'Inactive'}
          </Chip>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {banner.impressions}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Impressions
            </Text>
          </View>
          <View style={styles.stat}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {banner.clicks}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Clicks
            </Text>
          </View>
        </View>

        {signatures.length > 0 && (
          <>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Assign to Signature
            </Text>
            <View style={styles.chipRow}>
              {signatures.map((sig) => (
                <Chip
                  key={sig.id}
                  selected={banner.signatureId === sig.id}
                  onPress={() => handleAssign(sig.id)}
                  style={styles.sigChip}
                >
                  {sig.name}
                </Chip>
              ))}
            </View>
          </>
        )}

        <View style={styles.actions}>
          <Button
            mode="outlined"
            onPress={handleToggle}
            style={styles.actionBtn}
          >
            {banner.isActive ? 'Deactivate' : 'Activate'}
          </Button>
          <Button
            mode="outlined"
            onPress={handleDelete}
            textColor={theme.colors.error}
            style={styles.actionBtn}
          >
            Delete
          </Button>
        </View>
      </ScrollView>

      <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar(null)} duration={3000}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  imageCard: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  cover: {
    height: 200,
    borderRadius: borderRadius.md,
  },
  prompt: { marginBottom: spacing.sm },
  metaRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.md },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.lg,
    paddingVertical: spacing.md,
  },
  stat: { alignItems: 'center' },
  sectionTitle: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.lg },
  sigChip: { marginBottom: spacing.xs },
  actions: { gap: spacing.sm },
  actionBtn: { borderRadius: borderRadius.md },
});
