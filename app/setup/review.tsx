import { useCallback, useEffect, useRef, useState } from 'react';
import { View, ScrollView, Image, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, Redirect } from 'expo-router';
import { useEnrichmentStore } from '../../lib/stores/enrichment';
import { useSignatureStore } from '../../lib/stores/signatures';
import { buildSignatureFromEnrichment } from '../../lib/enrichment/build-signature';
import { Text, Button, ScreenHeader, ListItem, Divider, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { emitOnboardingEvent } from '../../lib/analytics/onboarding-events';

export default function EnrichmentReviewScreen() {
  const router = useRouter();
  const result = useEnrichmentStore((s) => s.result);
  const enrichmentError = useEnrichmentStore((s) => s.error);
  const { createSignature, updateSignatureOrThrow } = useSignatureStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingSignatureId, setPendingSignatureId] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  useEffect(() => {
    emitOnboardingEvent({ name: 'setup_review_view', method: 'enrichment' });
  }, []);

  const handleCreateSignature = useCallback(async () => {
    if (!result || submitLockRef.current) return;

    submitLockRef.current = true;
    setSubmitError(null);
    setIsSubmitting(true);
    emitOnboardingEvent({ name: 'setup_review_submit', method: 'enrichment' });
    let signatureIdUsed: string | null = pendingSignatureId;

    try {
      const config = buildSignatureFromEnrichment(result);
      const sigName = result.company.name ? `${result.company.name} Signature` : 'My Signature';
      let id = signatureIdUsed;

      if (!id) {
        id = await createSignature(sigName);
        if (!id) {
          throw new Error('Failed to create signature');
        }
        signatureIdUsed = id;
        setPendingSignatureId(id);
      }

      await updateSignatureOrThrow(id, config);
      setPendingSignatureId(null);
      emitOnboardingEvent({ name: 'setup_review_success', method: 'enrichment' });
      router.replace(`/editor/${id}`);
    } catch {
      // If create succeeded but update failed, we keep the id and retry only update next time.
      setSubmitError("We couldn't finish setup. Please try again.");
      emitOnboardingEvent({
        name: 'setup_review_failure',
        method: 'enrichment',
        errorCode: signatureIdUsed ? 'update_failed_after_create' : 'unknown',
      });
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [result, pendingSignatureId, createSignature, updateSignatureOrThrow, router]);

  const handleSkip = useCallback(() => {
    if (isSubmitting) return;
    emitOnboardingEvent({ name: 'setup_review_skip', method: 'manual' });
    router.replace('/(tabs)/signatures');
  }, [isSubmitting, router]);

  if (!result) {
    return <Redirect href="/setup" />;
  }

  const { company, individual } = result;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader title="REVIEW" showBack />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {enrichmentError ? (
          <View style={styles.bannerWrap}>
            <StatusBanner
              variant="info"
              eyebrow="Limited setup data"
              title="We couldn't verify company details from your email"
              body="Review the draft, then continue into the editor to finish your signature manually."
            />
          </View>
        ) : null}

        {/* Company logo */}
        {company.logoUrl ? (
          <View style={styles.logoWrap}>
            <Image
              source={{ uri: company.logoUrl }}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Company logo"
            />
          </View>
        ) : null}

        {/* Company section */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          COMPANY
        </Text>
        <Divider />

        {company.name ? (
          <ListItem title="NAME" rightText={company.name} showArrow={false} />
        ) : null}
        {company.website ? (
          <ListItem title="WEBSITE" rightText={company.website} showArrow={false} />
        ) : null}
        {company.phone ? (
          <ListItem title="PHONE" rightText={company.phone} showArrow={false} />
        ) : null}
        {company.description ? (
          <ListItem title="TAGLINE" rightText={company.description} showArrow={false} />
        ) : null}

        {/* Social links section */}
        {company.socialLinks.length > 0 ? (
          <>
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              SOCIAL LINKS
            </Text>
            <Divider />
            {company.socialLinks.map((link) => (
              <ListItem
                key={`${link.platform}-${link.url}`}
                title={link.platform.toUpperCase()}
                rightText={link.url}
                showArrow={false}
              />
            ))}
          </>
        ) : null}

        {/* Personal section */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          PERSONAL
        </Text>
        <Divider />

        {individual.headshotUrl ? (
          <View style={styles.headshotWrap}>
            <Image
              source={{ uri: individual.headshotUrl }}
              style={styles.headshot}
              resizeMode="cover"
              accessibilityLabel="Profile photo"
            />
          </View>
        ) : null}
        <ListItem title="EMAIL" rightText={individual.email} showArrow={false} />

        {/* Brand colors section */}
        {company.brandColors.primary ? (
          <>
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              BRAND COLOR
            </Text>
            <Divider />
            <View style={styles.colorRow}>
              <View
                style={[styles.colorSwatch, { backgroundColor: company.brandColors.primary }]}
              />
              <Text variant="body" color={colors.fg}>
                {company.brandColors.primary}
              </Text>
            </View>
          </>
        ) : null}

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            label={isSubmitting ? 'CONFIRMING SETUP...' : 'CONFIRM SETUP'}
            mode="primary"
            onPress={handleCreateSignature}
            disabled={isSubmitting}
          />
          <View style={styles.skipWrap}>
            <Button
              label="EDIT MANUALLY INSTEAD"
              mode="ghost"
              onPress={handleSkip}
              disabled={isSubmitting}
            />
          </View>
          {submitError ? (
            <StatusBanner
              variant="error"
              eyebrow="Setup issue"
              title="We couldn&apos;t finish setup"
              body="Retry to keep this draft moving. If it still fails, edit the signature manually instead."
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  bannerWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  logoWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  logo: {
    width: 80,
    height: 80,
  },
  sectionLabel: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headshotWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  headshot: {
    width: 64,
    height: 64,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  colorSwatch: {
    width: 32,
    height: 32,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  actions: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    gap: spacing.sm,
  },
  skipWrap: {},
});
