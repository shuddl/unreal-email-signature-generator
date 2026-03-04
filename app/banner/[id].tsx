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
  Divider,
  useTheme,
} from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import { useSignatureStore } from '../../lib/stores/signatures';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

export default function BannerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const {
    banners,
    loadBanners,
    toggleActive,
    assignToSignature,
    deleteBanner,
    createABTest,
    resolveABWinner,
  } = useBannerStore();
  const { signatures, loadSignatures } = useSignatureStore();
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [isResolving, setIsResolving] = useState(false);

  useEffect(() => {
    loadBanners();
    loadSignatures();
  }, [loadBanners, loadSignatures]);

  const banner = banners.find((b) => b.id === id);

  // Find the paired A/B variant if this banner is in a test
  const abPartner = banner?.abTestId
    ? banners.find((b) => b.abTestId === banner.abTestId && b.id !== banner.id)
    : null;

  // Find eligible banners for starting a new A/B test (active, not already in a test, same user)
  const abCandidates = banner
    ? banners.filter((b) => b.id !== banner.id && !b.abTestId && b.isActive)
    : [];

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

  const handleCreateABTest = useCallback(
    async (partnerId: string) => {
      if (!banner) return;
      try {
        await createABTest(banner.id, partnerId);
        setSnackbar('A/B test created');
      } catch (err: any) {
        setSnackbar(err.message ?? 'Failed to create A/B test');
      }
    },
    [banner, createABTest]
  );

  const handleResolveWinner = useCallback(async () => {
    if (!banner?.abTestId) return;
    setIsResolving(true);
    try {
      const winnerId = await resolveABWinner(banner.abTestId);
      if (winnerId) {
        setSnackbar(winnerId === banner.id ? 'This banner won!' : 'The other variant won');
      } else {
        setSnackbar('Not enough data yet to declare a winner');
      }
    } catch (err: any) {
      setSnackbar(err.message ?? 'Failed to resolve');
    } finally {
      setIsResolving(false);
    }
  }, [banner, resolveABWinner]);

  if (!banner) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const ctr =
    banner.impressions > 0 ? ((banner.clicks / banner.impressions) * 100).toFixed(1) : '0';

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
          {banner.abVariant && (
            <Chip icon="ab-testing" mode="outlined">
              Variant {banner.abVariant}
            </Chip>
          )}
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
          <View style={styles.stat}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {ctr}%
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              CTR
            </Text>
          </View>
        </View>

        {/* ── A/B Test Section ──────────────────────────────────────────────── */}
        {banner.abTestId && abPartner && (
          <>
            <Divider style={styles.divider} />
            <Text variant="titleMedium" style={styles.sectionTitle}>
              A/B Test
            </Text>
            <Card style={styles.abCard} mode="outlined">
              <Card.Content>
                <View style={styles.abCompare}>
                  <View style={styles.abSide}>
                    <Chip mode="outlined" selected>
                      Variant {banner.abVariant}
                    </Chip>
                    <Text variant="bodySmall">{banner.impressions} imp</Text>
                    <Text variant="bodySmall">{ctr}% CTR</Text>
                  </View>
                  <Text variant="titleLarge" style={styles.abVs}>
                    vs
                  </Text>
                  <View style={styles.abSide}>
                    <Chip mode="outlined">Variant {abPartner.abVariant}</Chip>
                    <Text variant="bodySmall">{abPartner.impressions} imp</Text>
                    <Text variant="bodySmall">
                      {abPartner.impressions > 0
                        ? ((abPartner.clicks / abPartner.impressions) * 100).toFixed(1)
                        : '0'}
                      % CTR
                    </Text>
                  </View>
                </View>
              </Card.Content>
            </Card>
            <Button
              mode="contained"
              onPress={handleResolveWinner}
              loading={isResolving}
              disabled={isResolving}
              style={styles.resolveBtn}
              icon="trophy"
            >
              Check for Winner
            </Button>
          </>
        )}

        {/* ── Start A/B Test ────────────────────────────────────────────────── */}
        {!banner.abTestId && abCandidates.length > 0 && (
          <>
            <Divider style={styles.divider} />
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Start A/B Test
            </Text>
            <Text variant="bodySmall" style={styles.abHelp}>
              Choose a banner to test against this one. Traffic will be split 50/50.
            </Text>
            <View style={styles.chipRow}>
              {abCandidates.map((candidate) => (
                <Chip
                  key={candidate.id}
                  onPress={() => handleCreateABTest(candidate.id)}
                  icon="ab-testing"
                  style={styles.sigChip}
                >
                  {candidate.prompt.slice(0, 30)}
                  {candidate.prompt.length > 30 ? '...' : ''}
                </Chip>
              ))}
            </View>
          </>
        )}

        {signatures.length > 0 && (
          <>
            <Divider style={styles.divider} />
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
          <Button mode="outlined" onPress={handleToggle} style={styles.actionBtn}>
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
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.md,
    paddingVertical: spacing.md,
  },
  stat: { alignItems: 'center' },
  divider: { marginVertical: spacing.md },
  sectionTitle: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.lg },
  sigChip: { marginBottom: spacing.xs },
  actions: { gap: spacing.sm, marginTop: spacing.md },
  actionBtn: { borderRadius: borderRadius.md },
  abCard: { marginBottom: spacing.md },
  abCompare: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  abSide: { alignItems: 'center', gap: spacing.xs },
  abVs: { color: appTheme.colors.textTertiary, marginHorizontal: spacing.sm },
  abHelp: { color: appTheme.colors.textSecondary, marginBottom: spacing.sm },
  resolveBtn: { borderRadius: borderRadius.md },
});
