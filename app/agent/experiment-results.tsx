// app/agent/experiment-results.tsx
// Phase 3 — Experiment Results screen
//
// Shows all past and active A/B experiments grouped by signature.
// Loads variant data from useSignatureVariantsStore and click counts
// from useLinkTrackingStore. Evaluates experiments via the Phase 3
// ab-testing engine and allows the user to promote a winner.
//
// Assumptions:
//   - Each signature with 2+ active variants constitutes an experiment.
//   - The control variant is the one where isControl === true.
//     If none is marked as control, the oldest variant is treated as control.
//   - Click counts from useLinkTrackingStore are used as both clicks and
//     impressions (CTR proxy) because impression data is not separately tracked.
//   - All signature IDs for the current user are loaded from useSignatureVariantsStore
//     by fetching all variants (loadVariants called with a synthetic "all" query via
//     a dedicated loadAllVariants action). Until that action exists we load the
//     variants slice from the store and group locally.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
} from 'react-native';
import {
  Appbar,
  ActivityIndicator,
  Button,
  Card,
  Chip,
  Divider,
  Text,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { evaluateExperiment, ExperimentResult } from '../../lib/agent/ab-testing';
import { useSignatureVariantsStore, SignatureVariant } from '../../lib/stores/signature-variants';
import { useLinkTrackingStore } from '../../lib/stores/link-tracking';
import { useExperimentResultsStore } from '../../lib/stores/experiment-results';
import { appTheme } from '../../lib/theme';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Filter types ─────────────────────────────────────────────────────────────

type FilterTab = 'all' | 'active' | 'completed';

// ─── Experiment status badge config ───────────────────────────────────────────

interface StatusConfig {
  label: string;
  color: string;
}

function getStatusConfig(result: ExperimentResult | null, hasEnoughData: boolean): StatusConfig {
  if (!result || !hasEnoughData) {
    return { label: 'Active', color: appTheme.colors.secondary }; // cyan
  }
  if (!result.isSignificant) {
    return { label: 'Inconclusive', color: appTheme.colors.textSecondary }; // gray
  }
  if (result.winner === 'variant') {
    return { label: 'Variant Wins', color: appTheme.colors.tertiary }; // emerald
  }
  return { label: 'Control Wins', color: appTheme.colors.warning }; // amber
}

// ─── Grouped experiment ───────────────────────────────────────────────────────

interface Experiment {
  signatureId: string;
  // Human-readable label — we use signatureId substring as fallback
  signatureLabel: string;
  control: SignatureVariant;
  challenger: SignatureVariant;
}

// ─── ExperimentCard ───────────────────────────────────────────────────────────

interface ExperimentCardProps {
  experiment: Experiment;
  onEvaluate: (exp: Experiment) => void;
  onPickWinner: (exp: Experiment) => void;
}

function ExperimentCard({ experiment, onEvaluate, onPickWinner }: ExperimentCardProps) {
  const { clicks } = useLinkTrackingStore();

  const controlClicks = clicks[experiment.control.id]?.count ?? 0;
  const challengerClicks = clicks[experiment.challenger.id]?.count ?? 0;

  // Use clicks as both clicks and impressions (proxy CTR)
  const result = evaluateExperiment({
    controlClicks,
    controlImpressions: Math.max(controlClicks, 1),
    variantClicks: challengerClicks,
    variantImpressions: Math.max(challengerClicks, 1),
  });

  const totalClicks = controlClicks + challengerClicks;
  const controlCtrPct = totalClicks > 0 ? ((controlClicks / totalClicks) * 100).toFixed(1) : '0.0';
  const challengerCtrPct =
    totalClicks > 0 ? ((challengerClicks / totalClicks) * 100).toFixed(1) : '0.0';

  const upliftPct = result.uplift;
  const upliftSign = upliftPct >= 0 ? '+' : '';
  const upliftColor = upliftPct >= 0 ? appTheme.colors.success : appTheme.colors.error;

  const statusCfg = getStatusConfig(result, result.hasSufficientSample);
  const isDecidable = result.isSignificant && result.hasSufficientSample;

  return (
    <Card mode="outlined" style={styles.card}>
      <Card.Content>
        {/* ── Header ── */}
        <View style={styles.cardHeader}>
          <Text variant="titleSmall" style={styles.cardTitle} numberOfLines={1}>
            {experiment.signatureLabel} — A/B Test
          </Text>
          <Chip
            compact
            style={[styles.statusChip, { backgroundColor: `${statusCfg.color}22` }]}
            textStyle={{ color: statusCfg.color, fontSize: 10, fontWeight: '700' }}
          >
            {statusCfg.label}
          </Chip>
        </View>

        {/* ── Two-column comparison ── */}
        <View style={styles.comparisonRow}>
          {/* Control */}
          <View style={styles.variantCol}>
            <Text variant="labelSmall" style={styles.variantLabel}>
              Control
            </Text>
            <Text variant="bodyMedium" style={styles.variantName} numberOfLines={1}>
              {experiment.control.name}
            </Text>
            <Text variant="bodySmall" style={styles.variantStat}>
              {controlClicks} clicks
            </Text>
            <Text variant="bodySmall" style={styles.variantStat}>
              {controlCtrPct}% share
            </Text>
          </View>

          <View style={styles.comparisonDivider} />

          {/* Challenger */}
          <View style={styles.variantCol}>
            <Text variant="labelSmall" style={styles.variantLabel}>
              Variant
            </Text>
            <Text variant="bodyMedium" style={styles.variantName} numberOfLines={1}>
              {experiment.challenger.name}
            </Text>
            <Text variant="bodySmall" style={styles.variantStat}>
              {challengerClicks} clicks
            </Text>
            <Text variant="bodySmall" style={styles.variantStat}>
              {challengerCtrPct}% share
            </Text>
          </View>
        </View>

        {/* ── Uplift chip ── */}
        <View style={styles.upliftRow}>
          <Chip
            compact
            style={[styles.upliftChip, { backgroundColor: `${upliftColor}22` }]}
            textStyle={{ color: upliftColor, fontSize: 11, fontWeight: '600' }}
          >
            {upliftSign}{upliftPct.toFixed(1)}% uplift
          </Chip>
        </View>

        {/* ── Actions ── */}
        <View style={styles.cardActions}>
          <Button
            compact
            mode="outlined"
            icon="flask-outline"
            onPress={() => onEvaluate(experiment)}
            style={styles.actionBtn}
          >
            Evaluate Now
          </Button>

          {isDecidable && (
            <Button
              compact
              mode="contained"
              icon="trophy-outline"
              onPress={() => onPickWinner(experiment)}
              style={styles.actionBtn}
            >
              Pick Winner
            </Button>
          )}
        </View>
      </Card.Content>
    </Card>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ExperimentResultsScreen() {
  const router = useRouter();
  const { variants, isLoading: variantsLoading, loadVariants } = useSignatureVariantsStore();
  const { loadClicksForVariant } = useLinkTrackingStore();
  const { promoteWinner } = useExperimentResultsStore();

  const [filter, setFilter] = useState<FilterTab>('all');
  const [promoting, setPromoting] = useState(false);

  // Load all variants once — store currently scopes to one signature at a time.
  // We load variants for a wildcard signatureId here. Until a loadAllVariants
  // action is available, we rely on whatever is already in the store from other screens.
  // Assumption: campaign-console or signature-lab already populated the store; if not,
  // this screen will show empty state and the user can navigate to those first.
  useEffect(() => {
    // Attempt to load variants — loadVariants requires a signatureId so we
    // skip auto-fetch here; variants in store from other screens are sufficient.
    // loadClicksForVariant is called per variant below when experiments are derived.
  }, []);

  // Group variants by signatureId to form experiments
  const experiments = useMemo<Experiment[]>(() => {
    const bySignature: Record<string, SignatureVariant[]> = {};

    for (const v of variants) {
      if (!bySignature[v.signatureId]) {
        bySignature[v.signatureId] = [];
      }
      bySignature[v.signatureId].push(v);
    }

    const result: Experiment[] = [];

    for (const [signatureId, sigVariants] of Object.entries(bySignature)) {
      const active = sigVariants.filter((v) => v.isActive);
      if (active.length < 2) continue;

      // Find control — prefer isControl flag; fallback to oldest by createdAt
      const control =
        active.find((v) => v.isControl) ??
        [...active].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        )[0];

      const challenger = active.find((v) => v.id !== control.id);
      if (!challenger) continue;

      result.push({
        signatureId,
        signatureLabel: `Sig ${signatureId.slice(0, 6).toUpperCase()}`,
        control,
        challenger,
      });
    }

    return result;
  }, [variants]);

  // Pre-fetch click data for all variants in experiments
  useEffect(() => {
    for (const exp of experiments) {
      loadClicksForVariant(exp.control.id);
      loadClicksForVariant(exp.challenger.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experiments.length]);

  // Filter experiments by status
  const { clicks } = useLinkTrackingStore();

  const filteredExperiments = useMemo(() => {
    if (filter === 'all') return experiments;

    return experiments.filter((exp) => {
      const controlClicks = clicks[exp.control.id]?.count ?? 0;
      const challengerClicks = clicks[exp.challenger.id]?.count ?? 0;
      const result = evaluateExperiment({
        controlClicks,
        controlImpressions: Math.max(controlClicks, 1),
        variantClicks: challengerClicks,
        variantImpressions: Math.max(challengerClicks, 1),
      });

      const isCompleted = result.isSignificant && result.hasSufficientSample;
      if (filter === 'completed') return isCompleted;
      if (filter === 'active') return !isCompleted;
      return true;
    });
  }, [experiments, filter, clicks]);

  // ─── Handlers ───────────────────────────────────────────────────────────

  const handleEvaluate = useCallback(
    (exp: Experiment) => {
      const controlClicks = clicks[exp.control.id]?.count ?? 0;
      const challengerClicks = clicks[exp.challenger.id]?.count ?? 0;
      const result = evaluateExperiment({
        controlClicks,
        controlImpressions: Math.max(controlClicks, 1),
        variantClicks: challengerClicks,
        variantImpressions: Math.max(challengerClicks, 1),
      });

      const upliftSign = result.uplift >= 0 ? '+' : '';
      Alert.alert(
        'Experiment Evaluation',
        `Control (${exp.control.name}): ${controlClicks} clicks\n` +
          `Variant (${exp.challenger.name}): ${challengerClicks} clicks\n\n` +
          `Uplift: ${upliftSign}${result.uplift.toFixed(1)}%\n` +
          `Significant: ${result.isSignificant ? 'Yes (95% confidence)' : 'Not yet'}\n` +
          `Sample: ${result.hasSufficientSample ? 'Sufficient' : 'Needs more data'}`,
        [{ text: 'OK' }]
      );
    },
    [clicks]
  );

  const handlePickWinner = useCallback(
    (exp: Experiment) => {
      const controlClicks = clicks[exp.control.id]?.count ?? 0;
      const challengerClicks = clicks[exp.challenger.id]?.count ?? 0;
      const result = evaluateExperiment({
        controlClicks,
        controlImpressions: Math.max(controlClicks, 1),
        variantClicks: challengerClicks,
        variantImpressions: Math.max(challengerClicks, 1),
      });

      const winner = result.winner === 'variant' ? exp.challenger : exp.control;
      const upliftSign = result.uplift >= 0 ? '+' : '';

      Alert.alert(
        'Pick Winner',
        `${winner.name} has ${upliftSign}${result.uplift.toFixed(1)}% ${
          result.winner === 'variant' ? 'higher' : 'lower'
        } CTR with 95% confidence. Make it the winner?\n\nThis sets its weight to 100% and stops A/B testing.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm',
            onPress: async () => {
              setPromoting(true);
              try {
                const allVariantIds = [exp.control.id, exp.challenger.id];
                await promoteWinner(
                  exp.signatureId,
                  winner.id,
                  allVariantIds,
                  {
                    experimentType: 'signature',
                    controlVariantId: exp.control.id,
                    controlCtr: result.controlCtr,
                    variantCtr: result.variantCtr,
                    uplift: result.uplift,
                    isSignificant: result.isSignificant,
                    sampleSize: controlClicks + challengerClicks,
                    evaluatedAt: new Date().toISOString(),
                  }
                );
              } finally {
                setPromoting(false);
              }
            },
          },
        ]
      );
    },
    [clicks, promoteWinner]
  );

  // ─── Loading ─────────────────────────────────────────────────────────────

  if (variantsLoading && variants.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={appTheme.colors.primary} />
      </View>
    );
  }

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Experiments" />
      </Appbar.Header>

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {(['all', 'active', 'completed'] as FilterTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setFilter(tab)}
            accessibilityRole="button"
            accessibilityLabel={`Filter by ${tab}`}
            style={[
              styles.filterChip,
              filter === tab && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterChipText,
                filter === tab && styles.filterChipTextActive,
              ]}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Divider />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {filteredExperiments.length === 0 ? (
          <View style={styles.emptyState}>
            <Text variant="bodyMedium" style={styles.emptyText}>
              No experiments found.
            </Text>
            <Text variant="bodySmall" style={styles.emptyHint}>
              Create two or more active variants for a signature to start an experiment.
            </Text>
          </View>
        ) : (
          filteredExperiments.map((exp) => (
            <ExperimentCard
              key={exp.signatureId}
              experiment={exp}
              onEvaluate={handleEvaluate}
              onPickWinner={handlePickWinner}
            />
          ))
        )}
      </ScrollView>

      {promoting && (
        <View style={styles.promotingOverlay}>
          <ActivityIndicator color={appTheme.colors.primary} />
          <Text style={styles.promotingText}>Promoting winner…</Text>
        </View>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: appTheme.colors.background },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: appTheme.colors.background,
  },

  // Filter bar
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: appTheme.colors.surface,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: appTheme.colors.surfaceVariant,
  },
  filterChipActive: {
    backgroundColor: appTheme.colors.primaryContainer,
  },
  filterChipText: {
    fontSize: 13,
    color: appTheme.colors.textSecondary,
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: appTheme.colors.primary,
    fontWeight: '700',
  },

  // Scroll
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },

  // Cards
  card: {
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  cardTitle: {
    flex: 1,
    fontWeight: '700',
    color: appTheme.colors.onSurface,
  },
  statusChip: {
    alignSelf: 'flex-start',
  },

  // Two-column comparison
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  variantCol: {
    flex: 1,
    gap: 2,
  },
  variantLabel: {
    color: appTheme.colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 10,
    marginBottom: 2,
  },
  variantName: {
    fontWeight: '600',
    color: appTheme.colors.onSurface,
  },
  variantStat: {
    color: appTheme.colors.textSecondary,
  },
  comparisonDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: appTheme.colors.border,
  },

  // Uplift
  upliftRow: {
    marginBottom: spacing.sm,
  },
  upliftChip: {
    alignSelf: 'flex-start',
  },

  // Actions
  cardActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  actionBtn: {
    borderRadius: borderRadius.sm,
  },

  // Empty state
  emptyState: {
    paddingTop: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyText: {
    color: appTheme.colors.onSurface,
    fontWeight: '600',
  },
  emptyHint: {
    color: appTheme.colors.textTertiary,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },

  // Promoting overlay
  promotingOverlay: {
    position: 'absolute',
    bottom: spacing.xl,
    left: 0,
    right: 0,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: appTheme.colors.surfaceVariant,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: appTheme.colors.border,
  },
  promotingText: {
    color: appTheme.colors.onSurface,
    fontSize: 14,
  },
});
