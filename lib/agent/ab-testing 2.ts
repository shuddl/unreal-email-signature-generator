// lib/agent/ab-testing.ts
// Phase 3: A/B Testing Engine — deterministic bucketing, z-score evaluation, rollout rules
//
// Assumptions:
//   - Variant weights are integers summing to 100 (enforced by callers).
//   - "Significant" is defined as z-score > 1.96 (95% two-tailed confidence).
//   - "Sufficient sample" requires both control and variant to have > 30 clicks.
//   - shouldRollout promotes the variant only when it wins AND uplift > 0.
//   - No external dependencies — all math is self-contained.

// ─── Deterministic Hash ───────────────────────────────────────────────────────

/**
 * djb2 hash algorithm — no external deps.
 * Returns an integer in the range [0, 99] inclusive.
 * The same input always produces the same output.
 */
export function simpleHash(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) + input.charCodeAt(i);
    hash = hash & hash; // convert to 32-bit integer
  }
  return Math.abs(hash) % 100;
}

// ─── Variant Assignment ───────────────────────────────────────────────────────

export interface VariantBucket {
  id: string;
  weight: number;
  isControl: boolean;
}

/**
 * Assigns a user to a variant deterministically.
 *
 * Algorithm:
 *   1. Hash userId + experimentId to a bucket number 0–99.
 *   2. Walk variants in order, accumulating weights.
 *   3. Return the first variant whose cumulative weight exceeds the bucket.
 *
 * Guarantees: same userId + experimentId → same variant always.
 */
export function assignVariant(
  userId: string,
  experimentId: string,
  variants: VariantBucket[],
): string {
  if (variants.length === 0) {
    throw new Error('assignVariant: variants array must not be empty');
  }

  const bucket = simpleHash(userId + ':' + experimentId);
  let cumulative = 0;

  for (const variant of variants) {
    cumulative += variant.weight;
    if (bucket < cumulative) {
      return variant.id;
    }
  }

  // Fallback: weights don't sum to 100 — return last variant so we always resolve.
  return variants[variants.length - 1].id;
}

// ─── Experiment Evaluation ────────────────────────────────────────────────────

export interface ExperimentData {
  controlClicks: number;
  controlImpressions: number;
  variantClicks: number;
  variantImpressions: number;
}

export interface ExperimentResult {
  controlCtr: number;
  variantCtr: number;
  /** Relative uplift as a percentage: ((variantCtr - controlCtr) / controlCtr) * 100 */
  uplift: number;
  /** True when z-score > 1.96 (95% confidence, two-tailed) */
  isSignificant: boolean;
  /** True when both arms have > 30 clicks */
  hasSufficientSample: boolean;
  winner: 'control' | 'variant' | 'inconclusive';
}

/**
 * Evaluates an A/B experiment using a two-proportion z-test.
 *
 * z = (p1 - p2) / sqrt(pooledP * (1 - pooledP) * (1/n1 + 1/n2))
 * where p1 = variantCtr, p2 = controlCtr, n1/n2 = impression counts.
 */
export function evaluateExperiment(data: ExperimentData): ExperimentResult {
  const { controlClicks, controlImpressions, variantClicks, variantImpressions } = data;

  const controlCtr =
    controlImpressions > 0 ? controlClicks / controlImpressions : 0;
  const variantCtr =
    variantImpressions > 0 ? variantClicks / variantImpressions : 0;

  const uplift =
    controlCtr > 0 ? ((variantCtr - controlCtr) / controlCtr) * 100 : 0;

  const hasSufficientSample = controlClicks > 30 && variantClicks > 30;

  // Two-proportion z-test
  let isSignificant = false;
  if (
    hasSufficientSample &&
    controlImpressions > 0 &&
    variantImpressions > 0
  ) {
    const totalClicks = controlClicks + variantClicks;
    const totalImpressions = controlImpressions + variantImpressions;
    const pooledP = totalClicks / totalImpressions;
    const se = Math.sqrt(
      pooledP * (1 - pooledP) * (1 / controlImpressions + 1 / variantImpressions),
    );

    if (se > 0) {
      const zScore = Math.abs(variantCtr - controlCtr) / se;
      isSignificant = zScore > 1.96;
    }
  }

  let winner: 'control' | 'variant' | 'inconclusive' = 'inconclusive';
  if (isSignificant && hasSufficientSample) {
    winner = variantCtr >= controlCtr ? 'variant' : 'control';
  }

  return {
    controlCtr,
    variantCtr,
    uplift,
    isSignificant,
    hasSufficientSample,
    winner,
  };
}

// ─── Rollout Decision ─────────────────────────────────────────────────────────

export interface RolloutDecision {
  shouldPromote: boolean;
  reason: string;
}

/**
 * Determines whether a variant should be promoted to 100% traffic.
 *
 * Promotion requires all three conditions:
 *   1. The variant is not the control arm.
 *   2. The experiment result is statistically significant.
 *   3. The variant shows a positive uplift over control.
 */
export function shouldRollout(
  variant: VariantBucket,
  result: ExperimentResult,
): RolloutDecision {
  if (variant.isControl) {
    return { shouldPromote: false, reason: 'Control arm is never promoted' };
  }

  if (!result.hasSufficientSample) {
    return {
      shouldPromote: false,
      reason: 'Insufficient sample size — need more than 30 clicks per arm',
    };
  }

  if (!result.isSignificant) {
    return {
      shouldPromote: false,
      reason: 'Result not statistically significant (z-score < 1.96)',
    };
  }

  if (result.winner !== 'variant') {
    return {
      shouldPromote: false,
      reason: 'Control outperforms variant — no rollout',
    };
  }

  if (result.uplift <= 0) {
    return {
      shouldPromote: false,
      reason: 'Variant uplift is not positive',
    };
  }

  return {
    shouldPromote: true,
    reason: `Variant wins with ${result.uplift.toFixed(1)}% uplift at 95% confidence`,
  };
}
