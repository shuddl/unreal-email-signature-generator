import { useCallback, useEffect, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Pressable,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import { useSignatureStore } from '../../lib/stores/signatures';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { Stat } from '../../components/ui/Stat';
import { colors, spacing } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

export default function BannerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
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

  // Find eligible banners for starting a new A/B test (active, not already in a test)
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
          goBackOrFallback(router, '/banners');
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
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="BANNER" showBack={true} fallbackHref="/banners" />
        <Divider />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.fg} />
        </View>
      </SafeAreaView>
    );
  }

  const ctr =
    banner.impressions > 0 ? ((banner.clicks / banner.impressions) * 100).toFixed(1) : '0';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="BANNER" showBack={true} fallbackHref="/banners" />
      <Divider />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Banner image */}
        {banner.imageUrl ? (
          <Image
            source={{ uri: banner.imageUrl }}
            style={styles.bannerImage}
            resizeMode="cover"
            accessibilityLabel="Banner image"
          />
        ) : null}

        <Divider />

        {/* Prompt and meta */}
        <View style={styles.section}>
          <Text variant="title">{banner.prompt}</Text>
          <View style={styles.metaRow}>
            <Text variant="caption" color={colors.fgSecondary}>
              {banner.dimensions.replace('x', ' × ')}
            </Text>
            <Text variant="caption" color={colors.fgSecondary}>
              ·
            </Text>
            <Text variant="caption" color={colors.fgSecondary}>
              {banner.stylePreset.toUpperCase()}
            </Text>
            <Text variant="caption" color={colors.fgSecondary}>
              ·
            </Text>
            <Text variant="caption" color={banner.isActive ? colors.coral : colors.fgSecondary}>
              {banner.isActive ? 'ACTIVE' : 'INACTIVE'}
            </Text>
            {banner.abVariant && (
              <>
                <Text variant="caption" color={colors.fgSecondary}>
                  ·
                </Text>
                <Text variant="caption" color={colors.fgSecondary}>
                  VARIANT {banner.abVariant}
                </Text>
              </>
            )}
          </View>
        </View>

        <Divider />

        {/* Stats row */}
        <View style={styles.statsRow}>
          <Stat value={banner.impressions} label="Impressions" />
          <Stat value={banner.clicks} label="Clicks" />
          <Stat value={`${ctr}%`} label="CTR" coral />
        </View>

        <Divider />

        {/* A/B Test — active test comparison */}
        {banner.abTestId && abPartner && (
          <View style={styles.section}>
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              A/B TEST
            </Text>
            <Card padding={spacing.md} style={styles.abCard}>
              <View style={styles.abCompare}>
                <View style={styles.abSide}>
                  <Text variant="caption" color={colors.coral}>
                    VARIANT {banner.abVariant}
                  </Text>
                  <Text variant="body">{banner.impressions} imp</Text>
                  <Text variant="body">{ctr}% CTR</Text>
                </View>
                <Text variant="title" color={colors.fgSecondary}>
                  VS
                </Text>
                <View style={styles.abSide}>
                  <Text variant="caption" color={colors.fgSecondary}>
                    VARIANT {abPartner.abVariant}
                  </Text>
                  <Text variant="body">{abPartner.impressions} imp</Text>
                  <Text variant="body">
                    {abPartner.impressions > 0
                      ? ((abPartner.clicks / abPartner.impressions) * 100).toFixed(1)
                      : '0'}
                    % CTR
                  </Text>
                </View>
              </View>
            </Card>
            <Button
              label={isResolving ? 'CHECKING...' : 'CHECK FOR WINNER'}
              onPress={handleResolveWinner}
              mode="ghost"
              disabled={isResolving}
            />
          </View>
        )}

        {/* A/B Test — start new test */}
        {!banner.abTestId && abCandidates.length > 0 && (
          <>
            <Divider />
            <View style={styles.section}>
              <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
                START A/B TEST
              </Text>
              <Text variant="body" color={colors.fgSecondary}>
                Choose a banner to test against this one. Traffic will be split 50/50.
              </Text>
              <View style={styles.chipRow}>
                {abCandidates.map((candidate) => (
                  <Pressable
                    key={candidate.id}
                    onPress={() => handleCreateABTest(candidate.id)}
                    style={styles.chip}
                    accessibilityRole="button"
                  >
                    <Text variant="caption" color={colors.fg}>
                      {candidate.prompt.slice(0, 30)}
                      {candidate.prompt.length > 30 ? '...' : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}

        {/* Assign to Signature */}
        {signatures.length > 0 && (
          <>
            <Divider />
            <View style={styles.section}>
              <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
                ASSIGN TO SIGNATURE
              </Text>
              <View style={styles.chipRow}>
                {signatures.map((sig) => (
                  <Pressable
                    key={sig.id}
                    onPress={() => handleAssign(sig.id)}
                    style={[styles.chip, banner.signatureId === sig.id && styles.chipSelected]}
                    accessibilityRole="button"
                    accessibilityLabel={sig.name}
                  >
                    <Text
                      variant="caption"
                      color={banner.signatureId === sig.id ? colors.bg : colors.fg}
                    >
                      {sig.name.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}

        {/* Snackbar substitute — inline feedback */}
        {snackbar && (
          <Pressable
            onPress={() => setSnackbar(null)}
            style={styles.snackbar}
            accessibilityRole="button"
            accessibilityLabel={`${snackbar}. Tap to dismiss`}
          >
            <Text variant="caption" color={colors.bg}>
              {snackbar.toUpperCase()}
            </Text>
          </Pressable>
        )}

        <Divider />

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            label={banner.isActive ? 'DEACTIVATE' : 'ACTIVATE'}
            onPress={handleToggle}
            mode="ghost"
          />
          <Button label="DELETE BANNER" onPress={handleDelete} mode="destructive" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  bannerImage: {
    width: '100%',
    height: 200,
  },
  section: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionLabel: {
    letterSpacing: 1.5,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    padding: spacing.lg,
    gap: spacing.xl,
  },
  abCard: {
    gap: spacing.sm,
  },
  abCompare: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  abSide: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  chipSelected: {
    backgroundColor: colors.fg,
    borderColor: colors.fg,
  },
  snackbar: {
    margin: spacing.lg,
    backgroundColor: colors.fg,
    padding: spacing.md,
    alignItems: 'center',
  },
  actions: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
});
