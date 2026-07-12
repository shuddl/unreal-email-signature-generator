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

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { evaluateExperiment, ExperimentResult } from '../../lib/agent/ab-testing';
import { useSignatureVariantsStore, SignatureVariant } from '../../lib/stores/signature-variants';
import { useLinkTrackingStore } from '../../lib/stores/link-tracking';
import { useExperimentResultsStore } from '../../lib/stores/experiment-results';
import { colors, radius, spacing, touchTarget } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

// ─── Colors ───────────────────────────────────────────────────────────────────

const C = {
  bg: colors.bg,
  surface: colors.surface,
  surfaceVariant: colors.surface,
  card: colors.surface,
  border: colors.border,
  text: colors.fg,
  textMuted: colors.fgSecondary,
  textTertiary: colors.fgTertiary,
  primary: colors.fg,
  primaryContainer: colors.coralMuted,
  secondary: colors.coral,
  tertiary: colors.success,
  error: colors.coral,
  warning: colors.warning,
  success: colors.success,
  white: colors.white,
  onSurface: colors.fg,
} as const;

// ─── Filter types ─────────────────────────────────────────────────────────────

type FilterTab = 'all' | 'active' | 'completed';

// ─── Experiment status badge config ───────────────────────────────────────────

interface StatusConfig {
  label: string;
  color: string;
}

function getStatusConfig(result: ExperimentResult | null, hasEnoughData: boolean): StatusConfig {
  if (!result || !hasEnoughData) return { label: 'Active', color: C.secondary };
  if (!result.isSignificant) return { label: 'Inconclusive', color: C.textMuted };
  if (result.winner === 'variant') return { label: 'Variant Wins', color: C.tertiary };
  return { label: 'Control Wins', color: C.warning };
}

// ─── Grouped experiment ───────────────────────────────────────────────────────

interface Experiment {
  signatureId: string;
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

function RouteStatePanel({
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.routeState}>
      <View style={styles.routeStateBadge}>
        <Text style={styles.routeStateBadgeText}>{eyebrow}</Text>
      </View>
      <Text style={styles.routeStateTitle}>{title}</Text>
      <Text style={styles.routeStateBody}>{body}</Text>
      <TouchableOpacity
        style={styles.routeStateAction}
        onPress={onAction}
        accessibilityLabel={actionLabel}
      >
        <Text style={styles.routeStateActionText}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

function ExperimentCard({ experiment, onEvaluate, onPickWinner }: ExperimentCardProps) {
  const { clicks } = useLinkTrackingStore();

  const controlClicks = clicks[experiment.control.id]?.count ?? 0;
  const challengerClicks = clicks[experiment.challenger.id]?.count ?? 0;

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
  const upliftColor = upliftPct >= 0 ? C.success : C.error;

  const statusCfg = getStatusConfig(result, result.hasSufficientSample);
  const isDecidable = result.isSignificant && result.hasSufficientSample;

  return (
    <View style={styles.card} testID={`experiment-results-card-${experiment.signatureId}`}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {experiment.signatureLabel} — A/B Test
        </Text>
        <View style={[styles.statusChip, { backgroundColor: `${statusCfg.color}22` }]}>
          <Text style={[styles.statusChipText, { color: statusCfg.color }]}>{statusCfg.label}</Text>
        </View>
      </View>

      {/* Two-column comparison */}
      <View style={styles.comparisonRow}>
        <View style={styles.variantCol}>
          <Text style={styles.variantLabel}>Control</Text>
          <Text style={styles.variantName} numberOfLines={1}>
            {experiment.control.name}
          </Text>
          <Text style={styles.variantStat}>{controlClicks} clicks</Text>
          <Text style={styles.variantStat}>{controlCtrPct}% share</Text>
        </View>
        <View style={styles.comparisonDivider} />
        <View style={styles.variantCol}>
          <Text style={styles.variantLabel}>Variant</Text>
          <Text style={styles.variantName} numberOfLines={1}>
            {experiment.challenger.name}
          </Text>
          <Text style={styles.variantStat}>{challengerClicks} clicks</Text>
          <Text style={styles.variantStat}>{challengerCtrPct}% share</Text>
        </View>
      </View>

      {/* Uplift chip */}
      <View style={styles.upliftRow}>
        <View style={[styles.upliftChip, { backgroundColor: `${upliftColor}22` }]}>
          <Text style={[styles.upliftChipText, { color: upliftColor }]}>
            {upliftSign}
            {upliftPct.toFixed(1)}% uplift
          </Text>
        </View>
      </View>

      {/* Actions */}
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={styles.actionBtnOutline}
          onPress={() => onEvaluate(experiment)}
          accessibilityLabel="Evaluate experiment"
        >
          <Text style={styles.actionBtnText}>Evaluate Now</Text>
        </TouchableOpacity>
        {isDecidable && (
          <TouchableOpacity
            style={styles.actionBtnFilled}
            onPress={() => onPickWinner(experiment)}
            accessibilityLabel="Pick winner"
          >
            <Text style={[styles.actionBtnText, { color: C.white }]}>Pick Winner</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ExperimentResultsScreen() {
  const router = useRouter();
  const {
    variants,
    isLoading: variantsLoading,
    error: variantsError,
  } = useSignatureVariantsStore();
  const { loadClicksForVariant } = useLinkTrackingStore();
  const { promoteWinner } = useExperimentResultsStore();

  const [filter, setFilter] = useState<FilterTab>('all');
  const [promoting, setPromoting] = useState(false);
  const handleOpenSignatureLab = useCallback(() => {
    router.push('/agent/signature-lab');
  }, [router]);

  useEffect(() => {
    // loadVariants requires a signatureId — rely on store state populated by other screens
  }, []);

  const experiments = useMemo<Experiment[]>(() => {
    const bySignature: Record<string, SignatureVariant[]> = {};
    for (const v of variants) {
      if (!bySignature[v.signatureId]) bySignature[v.signatureId] = [];
      bySignature[v.signatureId].push(v);
    }
    const result: Experiment[] = [];
    for (const [signatureId, sigVariants] of Object.entries(bySignature)) {
      const active = sigVariants.filter((v) => v.isActive);
      if (active.length < 2) continue;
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

  useEffect(() => {
    for (const exp of experiments) {
      loadClicksForVariant(exp.control.id);
      loadClicksForVariant(exp.challenger.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experiments.length]);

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
                await promoteWinner(
                  exp.signatureId,
                  winner.id,
                  [exp.control.id, exp.challenger.id],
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

  if (variantsLoading && variants.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  if (variantsError && variants.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => goBackOrFallback(router, '/agent/signature-lab')}
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>{'<'} Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Experiments</Text>
          <View style={styles.backBtn} />
        </View>

        <RouteStatePanel
          eyebrow="Load issue"
          title="Experiments failed to load"
          body="Variant data did not come through. Open Signature Lab to re-enter the experiment flow from the source."
          actionLabel="Open Signature Lab"
          onAction={handleOpenSignatureLab}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBackOrFallback(router, '/agent/signature-lab')}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Experiments</Text>
        <View style={styles.backBtn} />
      </View>

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {(['all', 'active', 'completed'] as FilterTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setFilter(tab)}
            accessibilityRole="button"
            accessibilityLabel={`Filter by ${tab}`}
            style={[styles.filterChip, filter === tab && styles.filterChipActive]}
            testID={`experiment-results-filter-${tab}`}
          >
            <Text style={[styles.filterChipText, filter === tab && styles.filterChipTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.divider} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {filteredExperiments.length === 0 ? (
          experiments.length === 0 ? (
            <RouteStatePanel
              eyebrow="Experiment ready"
              title="No experiments running yet"
              body="Create two or more active variants for a signature, then compare winners from live click data."
              actionLabel="Open Signature Lab"
              onAction={handleOpenSignatureLab}
            />
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No {filter} experiments yet.</Text>
              <Text style={styles.emptyHint}>
                Try a different filter or keep collecting clicks until a winner is ready.
              </Text>
            </View>
          )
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
          <ActivityIndicator color={C.primary} />
          <Text style={styles.promotingText}>Promoting winner…</Text>
        </View>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.bg },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: radius.pill,
    backgroundColor: C.primaryContainer,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.coral,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  routeStateTitle: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700',
    color: C.text,
    textAlign: 'center',
  },
  routeStateBody: {
    fontSize: 15,
    lineHeight: 22,
    color: C.textMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateAction: {
    marginTop: spacing.sm,
    backgroundColor: C.primary,
    borderRadius: radius.none,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  routeStateActionText: { color: C.white, fontSize: 15, fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: { width: 60 },
  backText: { color: C.primary, fontSize: 15 },
  headerTitle: { fontSize: 17, fontWeight: '600', color: C.text },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: C.surface,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: C.surfaceVariant,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: C.primaryContainer },
  filterChipText: { fontSize: 13, color: C.textMuted, fontWeight: '500' },
  filterChipTextActive: { color: colors.coral, fontWeight: '700' },
  divider: { height: 1, backgroundColor: C.border },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.sm },
  card: {
    backgroundColor: C.card,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: C.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  cardTitle: { flex: 1, fontWeight: '700', color: C.onSurface, fontSize: 14 },
  statusChip: {
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusChipText: { fontSize: 10, fontWeight: '700' },
  comparisonRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  variantCol: { flex: 1, gap: 2 },
  variantLabel: {
    color: C.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 10,
    marginBottom: 2,
  },
  variantName: { fontWeight: '600', color: C.onSurface, fontSize: 13 },
  variantStat: { color: C.textMuted, fontSize: 12 },
  comparisonDivider: { width: 1, alignSelf: 'stretch', backgroundColor: C.border },
  upliftRow: { flexDirection: 'row' },
  upliftChip: {
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  upliftChipText: { fontSize: 11, fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  actionBtnOutline: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.none,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  actionBtnFilled: {
    backgroundColor: C.primary,
    borderRadius: radius.none,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  actionBtnText: { fontSize: 13, fontWeight: '600', color: C.text },
  emptyState: { paddingTop: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyText: { color: C.onSurface, fontWeight: '600', fontSize: 15 },
  emptyHint: {
    color: C.textTertiary,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
    fontSize: 13,
  },
  promotingOverlay: {
    position: 'absolute',
    bottom: spacing.xl,
    left: 0,
    right: 0,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: C.surfaceVariant,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  promotingText: { color: C.onSurface, fontSize: 14 },
});
