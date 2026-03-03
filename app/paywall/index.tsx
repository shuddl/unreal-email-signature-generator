import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, Card, Button, Chip, Appbar, Snackbar, Divider, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { usePlanStore } from '../../lib/stores/plan';
import { spacing, borderRadius } from '../../lib/constants/theme';

interface PlanTier {
  id: 'free' | 'pro' | 'business' | 'enterprise';
  name: string;
  price: string;
  period: string;
  features: string[];
  highlighted?: boolean;
}

const PLANS: PlanTier[] = [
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

export default function PaywallScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { plan: currentPlan } = usePlanStore();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPlan = useCallback(
    async (planId: string) => {
      if (planId === currentPlan) return;
      if (planId === 'enterprise') {
        // Would open a contact form or URL
        return;
      }

      setIsProcessing(true);
      setError(null);

      try {
        // In production, this would call RevenueCat
        // For now, simulate the flow
        await new Promise((resolve) => setTimeout(resolve, 1000));
        router.back();
      } catch (err: any) {
        setError(err.message ?? 'Failed to process subscription');
      } finally {
        setIsProcessing(false);
      }
    },
    [currentPlan, router]
  );

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} accessibilityLabel="Go back" />
        <Appbar.Content title="Choose Your Plan" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Unlock premium features to supercharge your email signatures
        </Text>

        {PLANS.map((tier) => (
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

      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  subtitle: { color: '#64748B', marginBottom: spacing.lg, textAlign: 'center' },
  planCard: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  price: { fontWeight: '700' },
  period: { color: '#64748B' },
  currentChip: { backgroundColor: '#E0F2FE' },
  popularChip: { backgroundColor: '#6C63FF' },
  popularText: { color: '#FFFFFF' },
  planDivider: { marginVertical: spacing.sm },
  feature: { color: '#475569', paddingVertical: 2, paddingLeft: spacing.sm },
  selectBtn: { marginTop: spacing.sm, borderRadius: borderRadius.sm },
  disclaimer: { color: '#94A3B8', textAlign: 'center', marginTop: spacing.md },
});
