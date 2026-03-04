import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  Card,
  Button,
  Chip,
  Appbar,
  Snackbar,
  Divider,
  Banner,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';
import { usePlanStore } from '../../lib/stores/plan';
import {
  initRevenueCat,
  isRevenueCatConfigured,
  getOfferings,
} from '../../lib/services/revenuecat';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

interface PlanTier {
  id: 'free' | 'pro' | 'business' | 'enterprise';
  name: string;
  price: string;
  period: string;
  features: string[];
  highlighted?: boolean;
  rcPackage?: PurchasesPackage;
}

const BASE_PLANS: PlanTier[] = [
  {
    id: 'free',
    name: 'Free',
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
    name: 'Pro',
    price: '$9.99',
    period: '/month',
    highlighted: true,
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
    name: 'Business',
    price: '$24.99',
    period: '/user/month',
    features: [
      'Everything in Pro',
      'Organization command center',
      'Brand kit enforcement',
      'Mass deployment',
      'CRM integrations',
      'Slack/Teams alerts',
      'Compliance monitoring',
      'Team analytics',
      'Priority support',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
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

export default function PaywallScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { plan: currentPlan, setPlan, syncWithRevenueCat } = usePlanStore();

  const [plans, setPlans] = useState<PlanTier[]>(BASE_PLANS);
  const [isProcessing, setIsProcessing] = useState(false);
  const [snackbar, setSnackbar] = useState<{ message: string; type: 'success' | 'error' } | null>(
    null
  );
  const [purchasesAvailable, setPurchasesAvailable] = useState<boolean | null>(null);

  // ---- Initialise RevenueCat and fetch offerings on mount ----
  useEffect(() => {
    let cancelled = false;

    async function loadOfferings() {
      const ready = await initRevenueCat();
      if (cancelled) return;

      if (!ready) {
        setPurchasesAvailable(false);
        return;
      }

      setPurchasesAvailable(true);

      // Sync local plan with RevenueCat entitlements
      await syncWithRevenueCat();

      const offerings = await getOfferings();
      if (cancelled || !offerings?.current) return;

      const packages = offerings.current.availablePackages;

      // Merge RevenueCat packages into the base plan definitions
      const merged = BASE_PLANS.map((tier) => {
        const pkg = packages.find((p) => {
          const id = p.identifier?.replace('$rc_', '').toLowerCase();
          return RC_IDENTIFIER_TO_PLAN[id ?? ''] === tier.id;
        });

        if (pkg) {
          return {
            ...tier,
            price: pkg.product.priceString,
            rcPackage: pkg,
          };
        }
        return tier;
      });

      if (!cancelled) setPlans(merged);
    }

    loadOfferings();
    return () => {
      cancelled = true;
    };
  }, [syncWithRevenueCat]);

  // ---- Handle plan selection ----
  const handleSelectPlan = useCallback(
    async (planId: string) => {
      if (planId === currentPlan) return;

      // Enterprise: would open a contact form or URL
      if (planId === 'enterprise') return;

      setIsProcessing(true);
      setSnackbar(null);

      try {
        // Free plan: no purchase needed
        if (planId === 'free') {
          setPlan('free');
          setSnackbar({ message: 'Switched to Free plan', type: 'success' });
          setTimeout(() => router.back(), 600);
          return;
        }

        // Paid plans require RevenueCat
        if (!isRevenueCatConfigured()) {
          setSnackbar({
            message: 'In-app purchases not available in development mode.',
            type: 'error',
          });
          return;
        }

        // Find the matching package
        const tier = plans.find((p) => p.id === planId);
        if (!tier?.rcPackage) {
          setSnackbar({
            message: 'This plan is not available for purchase right now.',
            type: 'error',
          });
          return;
        }

        // Trigger Apple IAP sheet via RevenueCat
        const { customerInfo } = await Purchases.purchasePackage(tier.rcPackage);

        // Determine the new plan from active entitlements
        const entitlements = customerInfo.entitlements.active;
        let newPlan: 'free' | 'pro' | 'business' | 'enterprise' = 'free';
        if ('enterprise' in entitlements) newPlan = 'enterprise';
        else if ('business' in entitlements) newPlan = 'business';
        else if ('pro' in entitlements) newPlan = 'pro';

        setPlan(newPlan);
        setSnackbar({
          message: `Successfully upgraded to ${tier.name}!`,
          type: 'success',
        });
        setTimeout(() => router.back(), 600);
      } catch (err: any) {
        // RevenueCat wraps user cancellation in an error with userCancelled flag
        const isCancelled = err?.userCancelled === true;
        if (!isCancelled) {
          setSnackbar({
            message: err?.message ?? 'Failed to process subscription',
            type: 'error',
          });
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [currentPlan, plans, router, setPlan]
  );

  // ---- Handle restore purchases ----
  const handleRestore = useCallback(async () => {
    if (!isRevenueCatConfigured()) return;

    setIsProcessing(true);
    try {
      await syncWithRevenueCat();
      setSnackbar({ message: 'Purchases restored', type: 'success' });
    } catch {
      setSnackbar({ message: 'Failed to restore purchases', type: 'error' });
    } finally {
      setIsProcessing(false);
    }
  }, [syncWithRevenueCat]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} accessibilityLabel="Go back" />
        <Appbar.Content title="Choose Your Plan" />
        {purchasesAvailable && (
          <Appbar.Action
            icon="restore"
            onPress={handleRestore}
            accessibilityLabel="Restore purchases"
          />
        )}
      </Appbar.Header>

      {purchasesAvailable === false && (
        <Banner visible icon="information-outline" actions={[]}>
          In-app purchases not available in development mode.
        </Banner>
      )}

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Unlock premium features to supercharge your email signatures
        </Text>

        {plans.map((tier) => (
          <Card
            key={tier.id}
            style={[
              styles.planCard,
              tier.highlighted && {
                borderColor: theme.colors.primary,
                borderWidth: 2,
              },
            ]}
            mode="outlined"
            accessibilityLabel={`${tier.name} plan, ${tier.price}${tier.period}, ${tier.features.length} features`}
          >
            <Card.Content>
              <View style={styles.planHeader}>
                <View>
                  <Text variant="titleMedium">{tier.name}</Text>
                  <View style={styles.priceRow}>
                    <Text variant="headlineSmall" style={styles.price}>
                      {tier.price}
                    </Text>
                    {tier.period ? (
                      <Text variant="bodySmall" style={styles.period}>
                        {tier.period}
                      </Text>
                    ) : null}
                  </View>
                </View>
                {tier.id === currentPlan && (
                  <Chip compact style={styles.currentChip}>
                    Current
                  </Chip>
                )}
                {tier.highlighted && tier.id !== currentPlan && (
                  <Chip compact style={styles.popularChip} textStyle={styles.popularText}>
                    Most Popular
                  </Chip>
                )}
              </View>

              <Divider style={styles.planDivider} />

              {tier.features.map((feature, i) => (
                <Text key={i} variant="bodySmall" style={styles.feature}>
                  {feature}
                </Text>
              ))}

              {tier.id !== currentPlan && (
                <Button
                  mode={tier.highlighted ? 'contained' : 'outlined'}
                  onPress={() => handleSelectPlan(tier.id)}
                  loading={isProcessing}
                  disabled={isProcessing}
                  style={styles.selectBtn}
                  compact
                >
                  {tier.id === 'enterprise'
                    ? 'Contact Sales'
                    : tier.id === 'free'
                      ? 'Downgrade'
                      : 'Upgrade'}
                </Button>
              )}
            </Card.Content>
          </Card>
        ))}

        <Text variant="bodySmall" style={styles.disclaimer}>
          Annual billing saves 20%. Cancel anytime. Prices in USD.
        </Text>
      </ScrollView>

      <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar(null)} duration={4000}>
        {snackbar?.message ?? ''}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  subtitle: { color: appTheme.colors.textSecondary, marginBottom: spacing.lg, textAlign: 'center' },
  planCard: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  price: { fontWeight: '700' },
  period: { color: appTheme.colors.textSecondary },
  currentChip: { backgroundColor: appTheme.colors.accentLight },
  popularChip: { backgroundColor: appTheme.colors.accent },
  popularText: { color: appTheme.colors.onPrimary },
  planDivider: { marginVertical: spacing.sm },
  feature: { color: appTheme.colors.onSurfaceVariant, paddingVertical: 2, paddingLeft: spacing.sm },
  selectBtn: { marginTop: spacing.sm, borderRadius: borderRadius.sm },
  disclaimer: { color: appTheme.colors.textTertiary, textAlign: 'center', marginTop: spacing.md },
});
