// __tests__/agent/ab-testing.test.ts
// Phase 3 A/B Testing Engine tests

import {
  assignVariant,
  evaluateExperiment,
  shouldRollout,
  simpleHash,
  VariantBucket,
} from '../../lib/agent/ab-testing';

// ─── Test 1: assignVariant is deterministic ────────────────────────────────────

test('assignVariant is deterministic — same inputs always return same variant', () => {
  const variants: VariantBucket[] = [
    { id: 'control-id', weight: 50, isControl: true },
    { id: 'variant-id', weight: 50, isControl: false },
  ];

  const userId = 'user-abc-123';
  const experimentId = 'exp-xyz-789';

  const firstResult = assignVariant(userId, experimentId, variants);

  for (let i = 0; i < 100; i++) {
    expect(assignVariant(userId, experimentId, variants)).toBe(firstResult);
  }
});

// ─── Test 2: assignVariant respects weights ────────────────────────────────────

test('assignVariant respects 50/50 weight split — roughly equal distribution over 1000 users', () => {
  const variants: VariantBucket[] = [
    { id: 'control-id', weight: 50, isControl: true },
    { id: 'variant-id', weight: 50, isControl: false },
  ];

  const experimentId = 'experiment-balance-test';
  const counts: Record<string, number> = { 'control-id': 0, 'variant-id': 0 };

  for (let i = 0; i < 1000; i++) {
    const userId = `user-${i}`;
    const assigned = assignVariant(userId, experimentId, variants);
    counts[assigned] = (counts[assigned] ?? 0) + 1;
  }

  const total = counts['control-id'] + counts['variant-id'];
  expect(total).toBe(1000);

  // Each arm should receive between 35% and 65% of traffic (loose bound for determinism)
  expect(counts['control-id']).toBeGreaterThan(350);
  expect(counts['control-id']).toBeLessThan(650);
  expect(counts['variant-id']).toBeGreaterThan(350);
  expect(counts['variant-id']).toBeLessThan(650);
});

// ─── Test 3: evaluateExperiment returns correct winner ─────────────────────────

test('evaluateExperiment returns variant as winner when it has significantly higher CTR', () => {
  // variant CTR = 200/1000 = 0.20, control CTR = 100/1000 = 0.10
  const result = evaluateExperiment({
    controlClicks: 100,
    controlImpressions: 1000,
    variantClicks: 200,
    variantImpressions: 1000,
  });

  expect(result.controlCtr).toBeCloseTo(0.10, 5);
  expect(result.variantCtr).toBeCloseTo(0.20, 5);
  expect(result.uplift).toBeCloseTo(100, 0); // 100% uplift
  expect(result.isSignificant).toBe(true);
  expect(result.hasSufficientSample).toBe(true);
  expect(result.winner).toBe('variant');
});

// ─── Test 4: evaluateExperiment returns inconclusive when insufficient sample ──

test('evaluateExperiment returns inconclusive when neither arm has enough clicks', () => {
  const result = evaluateExperiment({
    controlClicks: 5,
    controlImpressions: 50,
    variantClicks: 8,
    variantImpressions: 50,
  });

  expect(result.hasSufficientSample).toBe(false);
  expect(result.winner).toBe('inconclusive');
});

test('evaluateExperiment returns inconclusive when only one arm has sufficient clicks', () => {
  const result = evaluateExperiment({
    controlClicks: 50,  // sufficient
    controlImpressions: 500,
    variantClicks: 10,  // insufficient
    variantImpressions: 100,
  });

  expect(result.hasSufficientSample).toBe(false);
  expect(result.winner).toBe('inconclusive');
});

// ─── Test 5: simpleHash returns 0-99 ──────────────────────────────────────────

test('simpleHash always returns a value in [0, 99]', () => {
  const inputs = [
    'hello',
    'world',
    '',
    'user-12345:experiment-abc',
    'a'.repeat(1000),
    '!@#$%^&*()',
    '\u0000',
    'The quick brown fox jumps over the lazy dog',
  ];

  for (const input of inputs) {
    const result = simpleHash(input);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThanOrEqual(99);
    expect(Number.isInteger(result)).toBe(true);
  }
});

// ─── Test 6: shouldRollout promotes winner when significant + uplift > 0 ───────

test('shouldRollout promotes variant when experiment is significant and variant wins', () => {
  const variant: VariantBucket = { id: 'variant-id', weight: 50, isControl: false };
  const result = evaluateExperiment({
    controlClicks: 100,
    controlImpressions: 1000,
    variantClicks: 200,
    variantImpressions: 1000,
  });

  const decision = shouldRollout(variant, result);
  expect(decision.shouldPromote).toBe(true);
  expect(decision.reason).toMatch(/variant wins/i);
});

test('shouldRollout does not promote control arm', () => {
  const control: VariantBucket = { id: 'control-id', weight: 50, isControl: true };
  const result = evaluateExperiment({
    controlClicks: 100,
    controlImpressions: 1000,
    variantClicks: 200,
    variantImpressions: 1000,
  });

  const decision = shouldRollout(control, result);
  expect(decision.shouldPromote).toBe(false);
  expect(decision.reason).toMatch(/control arm/i);
});

test('shouldRollout does not promote when result is inconclusive', () => {
  const variant: VariantBucket = { id: 'variant-id', weight: 50, isControl: false };
  const result = evaluateExperiment({
    controlClicks: 5,
    controlImpressions: 50,
    variantClicks: 8,
    variantImpressions: 50,
  });

  const decision = shouldRollout(variant, result);
  expect(decision.shouldPromote).toBe(false);
});

test('shouldRollout does not promote when control outperforms variant', () => {
  const variant: VariantBucket = { id: 'variant-id', weight: 50, isControl: false };
  // control CTR = 0.20, variant CTR = 0.10 — control wins
  const result = evaluateExperiment({
    controlClicks: 200,
    controlImpressions: 1000,
    variantClicks: 100,
    variantImpressions: 1000,
  });

  const decision = shouldRollout(variant, result);
  expect(decision.shouldPromote).toBe(false);
  expect(result.winner).not.toBe('variant');
});
