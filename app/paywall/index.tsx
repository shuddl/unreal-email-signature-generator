import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';
import { usePlanStore } from '../../lib/stores/plan';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import {
  initRevenueCat,
  isRevenueCatConfigured,
  getOfferings,
} from '../../lib/services/revenuecat';
import { ScreenHeader, Text, Button, Divider, Card, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

// ─── Plan tier definition ─────────────────────────────────────────────────────

interface PlanTier {
  id: 'free' | 'pro' | 'business' | 'enterprise';
  name: string;
  price: string;
  period: string;
  features: string[];
  rcPackage?: PurchasesPackage;
}

const BASE_PLANS: PlanTier[] = [
  {
    id: 'free',
    name: 'FREE',
    price: '$0',
    period: '',
    features: [
      '1 signature',
      '3 templates',
      'Basic analytics (7 days)',
      '1 banner',
      'Last 3 versions',
    ],
  },
  {
    id: 'pro',
    name: 'PRO',
    price: '$9.99',
    period: '/ MO',
    features: [
      'Unlimited signatures',
      'All templates',
      'Full analytics + export',
      'Unlimited banners + A/B testing',
      'Campaign scheduling',
      'Dynamic blocks',
      'Social enrichment',
      'Full version history',
      'Weekly digest',
    ],
  },
  {
    id: 'business',
    name: 'BUSINESS',
    price: '$24.99',
    period: '/ USER / MO',
    features: [
      'Everything in Pro',
      'Organization command center',
      'Brand kit enforcement',
      'Mass deployment',
      'CRM integrations',
      'Slack / Teams alerts',
      'Compliance monitoring',
      'Team analytics',
      'Priority support',
    ],
  },
  {
    id: 'enterprise',
    name: 'ENTERPRISE',
    price: 'CUSTOM',
    period: '',
    features: [
      'Everything in Business',
      'SSO / SAML',
      'API access',
      'Custom integrations',
      'White-label option',
      'Dedicated support',
      'SLA guarantee',
    ],
  },
];

/** Map a RevenueCat package identifier to a plan tier id. */
const RC_IDENTIFIER_TO_PLAN: Record<string, PlanTier['id']> = {
  pro: 'pro',
  business: 'business',
  enterprise: 'enterprise',
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function PaywallScreen() {
  const router = useRouter();
  const { plan: currentPlan, setPlan, syncWithRevenueCat } = usePlanStore();

  const [plans, setPlans] = useState<PlanTier[]>(BASE_PLANS);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanTier['id']>(
    currentPlan as PlanTier['id']
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [purchasesAvailable, setPurchasesAvailable] = useState<boolean | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    variant: 'error' | 'success' | 'info';
    eyebrow: string;
    title: string;
    body: string;
  } | null>(null);

  // Initialise RevenueCat and fetch live pricing
  useEffect(() => {
    emitRouteEvent({ name: 'paywall_view', route: '/paywall' });
    let cancelled = false;

    async function loadOfferings() {
      const ready = await initRevenueCat();
      if (cancelled) return;

      if (!ready) {
        setPurchasesAvailable(false);
        setStatusBanner({
          variant: 'info',
          eyebrow: 'Purchases unavailable',
          title: 'Subscriptions are not available in this build',
          body: 'You can still review the plans here, but upgrades and restores need a configured purchase environment.',
        });
        return;
      }

      setPurchasesAvailable(true);
      await syncWithRevenueCat();

      const offerings = await getOfferings();
      if (cancelled || !offerings?.current) return;

      const packages = offerings.current.availablePackages;
      const merged = BASE_PLANS.map((tier) => {
        const pkg = packages.find((p) => {
          const id = p.identifier?.replace('$rc_', '').toLowerCase();
          return RC_IDENTIFIER_TO_PLAN[id ?? ''] === tier.id;
        });
        return pkg ? { ...tier, price: pkg.product.priceString, rcPackage: pkg } : tier;
      });

      if (!cancelled) setPlans(merged);
    }

    loadOfferings();
    return () => {
      cancelled = true;
    };
  }, [syncWithRevenueCat]);

  const handleSubscribe = useCallback(async () => {
    if (selectedPlanId === currentPlan) {
      goBackOrFallback(router, '/settings');
      return;
    }

    if (selectedPlanId === 'enterprise') {
      setStatusBanner({
        variant: 'info',
        eyebrow: 'Enterprise',
        title: 'Contact sales to start enterprise setup',
        body: 'Enterprise rollout is handled directly with our team so we can align provisioning, compliance, and support.',
      });
      return;
    }

    setIsProcessing(true);
    try {
      if (selectedPlanId === 'free') {
        setPlan('free');
        goBackOrFallback(router, '/settings');
        return;
      }

      if (!isRevenueCatConfigured()) {
        setStatusBanner({
          variant: 'info',
          eyebrow: 'Purchases unavailable',
          title: 'In-app purchases are not available right now',
          body: 'This environment can preview plans, but checkout requires a configured RevenueCat purchase flow.',
        });
        return;
      }

      const tier = plans.find((p) => p.id === selectedPlanId);
      if (!tier?.rcPackage) {
        setStatusBanner({
          variant: 'error',
          eyebrow: 'Plan unavailable',
          title: 'This plan cannot be purchased right now',
          body: 'Refresh offerings or try again later if you expected live pricing here.',
        });
        return;
      }

      const { customerInfo } = await Purchases.purchasePackage(tier.rcPackage);
      const entitlements = customerInfo.entitlements.active;

      let newPlan: 'free' | 'pro' | 'business' | 'enterprise' = 'free';
      if ('enterprise' in entitlements) newPlan = 'enterprise';
      else if ('business' in entitlements) newPlan = 'business';
      else if ('pro' in entitlements) newPlan = 'pro';

      setPlan(newPlan);
      goBackOrFallback(router, '/settings');
    } catch (err: any) {
      if (!err?.userCancelled) {
        setStatusBanner({
          variant: 'error',
          eyebrow: 'Purchase issue',
          title: 'Subscription failed',
          body:
            err?.message ??
            'We couldn&apos;t process the subscription. Try again after the current purchase flow settles.',
        });
      }
    } finally {
      setIsProcessing(false);
    }
  }, [selectedPlanId, currentPlan, plans, setPlan, router]);

  const handleRestore = useCallback(async () => {
    if (!isRevenueCatConfigured()) {
      setStatusBanner({
        variant: 'info',
        eyebrow: 'Restore unavailable',
        title: 'Purchases cannot be restored in this build',
        body: 'Restore requires the same configured purchase environment as checkout.',
      });
      return;
    }
    setIsProcessing(true);
    try {
      await syncWithRevenueCat();
      setStatusBanner({
        variant: 'success',
        eyebrow: 'Restored',
        title: 'Purchases restored',
        body: 'Your entitlements have been refreshed for this account.',
      });
    } catch {
      setStatusBanner({
        variant: 'error',
        eyebrow: 'Restore issue',
        title: 'Restore failed',
        body: 'We couldn&apos;t restore purchases right now. Try again after reconnecting to the store.',
      });
    } finally {
      setIsProcessing(false);
    }
  }, [syncWithRevenueCat]);

  const selectedTier = plans.find((p) => p.id === selectedPlanId);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
        <ScreenHeader title="UPGRADE" showBack fallbackHref="/settings" size="compact" />
        <Divider />

        {/* Tagline */}
        <Text variant="body" color={colors.fgSecondary} style={styles.tagline}>
          Unlock premium features to supercharge your email signatures.
        </Text>

        <Divider />

        {/* Plan cards */}
        <View style={styles.cards}>
          {plans.map((tier) => {
            const isSelected = selectedPlanId === tier.id;
            const isCurrent = currentPlan === tier.id;

            return (
              <Pressable
                key={tier.id}
                onPress={() => setSelectedPlanId(tier.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${tier.name} plan, ${tier.price}${tier.period ? ' ' + tier.period : ''}`}
              >
                <Card highlighted={isSelected} style={styles.card}>
                  {/* Plan name + price row */}
                  <View style={styles.planHeader}>
                    <Text variant="headline" color={colors.fg}>
                      {tier.name}
                    </Text>
                    <View style={styles.priceRow}>
                      <Text variant="title" color={isSelected ? colors.coral : colors.fg}>
                        {tier.price}
                      </Text>
                      {tier.period ? (
                        <Text variant="caption" color={colors.fgSecondary}>
                          {' '}
                          {tier.period}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {isCurrent ? (
                    <Text variant="caption" color={colors.coral} style={styles.currentLabel}>
                      CURRENT PLAN
                    </Text>
                  ) : null}

                  {/* Feature list */}
                  <View style={styles.features}>
                    {tier.features.map((feature, i) => (
                      <Text key={i} variant="body" color={colors.fgSecondary}>
                        {'— '}
                        {feature}
                      </Text>
                    ))}
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>

        <Divider />

        {statusBanner ? (
          <View style={styles.bannerWrap}>
            <StatusBanner
              variant={statusBanner.variant}
              eyebrow={statusBanner.eyebrow}
              title={statusBanner.title}
              body={statusBanner.body}
            />
          </View>
        ) : null}

        {/* CTA */}
        <View style={styles.cta}>
          <Button
            mode="primary"
            label={
              isProcessing
                ? 'PROCESSING...'
                : selectedPlanId === currentPlan
                  ? 'CURRENT PLAN'
                  : `START ${selectedTier?.name ?? 'FREE'}`
            }
            onPress={handleSubscribe}
            disabled={isProcessing || selectedPlanId === currentPlan}
            fullWidth
          />

          {purchasesAvailable && (
            <View style={styles.restoreWrapper}>
              <Button
                mode="ghost"
                label="RESTORE PURCHASES"
                onPress={handleRestore}
                disabled={isProcessing}
                fullWidth
              />
            </View>
          )}

          <Text variant="caption" color={colors.fgSecondary} style={styles.disclaimer}>
            ANNUAL BILLING SAVES 20%. CANCEL ANYTIME.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  tagline: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  cards: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  card: {
    gap: spacing.sm,
  },
  planHeader: {
    gap: spacing.xs,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  currentLabel: {
    letterSpacing: 1.5,
  },
  features: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  cta: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  bannerWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  restoreWrapper: {
    paddingTop: spacing.xs,
  },
  disclaimer: {
    textAlign: 'center',
    paddingTop: spacing.sm,
  },
});
