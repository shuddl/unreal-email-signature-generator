import { computeDeliverabilityScore } from '../../lib/deliverability/score';
import type { DeliverabilityReport } from '../../lib/deliverability/types';

function report(overrides: Partial<DeliverabilityReport> = {}): DeliverabilityReport {
  return {
    domain: 'example.com',
    checkedAt: '2026-08-14T00:00:00Z',
    mx: { found: true, hosts: ['aspmx.l.google.com'] },
    spf: {
      found: true,
      record: 'v=spf1 include:_spf.google.com ~all',
      allMechanism: 'softfail',
      lookupCount: 1,
      multipleRecords: false,
    },
    dkim: { found: true, selectors: ['google'], checked: ['google', 'default'] },
    dmarc: {
      found: true,
      record: 'v=DMARC1; p=reject; rua=mailto:dmarc@example.com',
      policy: 'reject',
      hasRua: true,
      pct: 100,
    },
    bimi: { found: false },
    ...overrides,
  };
}

describe('computeDeliverabilityScore', () => {
  it('gives a fully configured domain an A grade', () => {
    const result = computeDeliverabilityScore(report({ bimi: { found: true } }));
    expect(result.score).toBe(100);
    expect(result.grade).toBe('A');
  });

  it('a domain with everything except BIMI still grades A', () => {
    const result = computeDeliverabilityScore(report());
    expect(result.score).toBe(95);
    expect(result.grade).toBe('A');
  });

  it('missing everything grades F with critical recommendations', () => {
    const result = computeDeliverabilityScore(
      report({
        mx: { found: false, hosts: [] },
        spf: { found: false, record: null, allMechanism: null, lookupCount: 0, multipleRecords: false },
        dkim: { found: false, selectors: [], checked: ['google'] },
        dmarc: { found: false, record: null, policy: null, hasRua: false, pct: 100 },
      }),
    );
    expect(result.score).toBe(0);
    expect(result.grade).toBe('F');
    const criticals = result.recommendations.filter((r) => r.severity === 'critical');
    expect(criticals.length).toBe(4); // MX, SPF, DKIM, DMARC
  });

  it('penalizes +all SPF as critical', () => {
    const result = computeDeliverabilityScore(
      report({
        spf: {
          found: true,
          record: 'v=spf1 +all',
          allMechanism: 'pass-all',
          lookupCount: 0,
          multipleRecords: false,
        },
      }),
    );
    expect(result.recommendations.some((r) => r.title.includes('+all'))).toBe(true);
    expect(result.score).toBeLessThan(95);
  });

  it('penalizes multiple SPF records as critical (permerror)', () => {
    const result = computeDeliverabilityScore(
      report({
        spf: {
          found: true,
          record: 'v=spf1 ~all',
          allMechanism: 'softfail',
          lookupCount: 1,
          multipleRecords: true,
        },
      }),
    );
    expect(result.recommendations.some((r) => r.title.includes('Multiple SPF'))).toBe(true);
  });

  it('flags SPF exceeding the 10-lookup limit', () => {
    const result = computeDeliverabilityScore(
      report({
        spf: {
          found: true,
          record: 'v=spf1 include:a include:b ~all',
          allMechanism: 'softfail',
          lookupCount: 12,
          multipleRecords: false,
        },
      }),
    );
    expect(result.recommendations.some((r) => r.title.includes('10-lookup'))).toBe(true);
  });

  it('downgrades p=none DMARC and recommends escalation', () => {
    const result = computeDeliverabilityScore(
      report({
        dmarc: {
          found: true,
          record: 'v=DMARC1; p=none',
          policy: 'none',
          hasRua: false,
          pct: 100,
        },
      }),
    );
    expect(result.recommendations.some((r) => r.title.includes('p=none'))).toBe(true);
    expect(result.recommendations.some((r) => r.title.includes('rua'))).toBe(true);
    expect(result.score).toBeLessThan(95);
  });

  it('suggests BIMI only when DMARC policy qualifies', () => {
    const qualified = computeDeliverabilityScore(report());
    expect(qualified.recommendations.some((r) => r.title.includes('BIMI'))).toBe(true);

    const unqualified = computeDeliverabilityScore(
      report({
        dmarc: { found: true, record: 'v=DMARC1; p=none', policy: 'none', hasRua: true, pct: 100 },
      }),
    );
    expect(unqualified.recommendations.some((r) => r.title.includes('No BIMI'))).toBe(false);
  });

  it('orders recommendations critical > important > nice-to-have', () => {
    const result = computeDeliverabilityScore(
      report({
        mx: { found: false, hosts: [] },
        dmarc: { found: true, record: 'v=DMARC1; p=quarantine; rua=mailto:x@y.z', policy: 'quarantine', hasRua: true, pct: 100 },
      }),
    );
    const severities = result.recommendations.map((r) => r.severity);
    const firstNice = severities.indexOf('nice-to-have');
    const lastCritical = severities.lastIndexOf('critical');
    if (firstNice !== -1 && lastCritical !== -1) {
      expect(lastCritical).toBeLessThan(firstNice);
    }
  });

  it('score is always within 0-100', () => {
    const worst = computeDeliverabilityScore(
      report({
        mx: { found: false, hosts: [] },
        spf: { found: true, record: 'v=spf1 +all', allMechanism: 'pass-all', lookupCount: 20, multipleRecords: true },
        dkim: { found: false, selectors: [], checked: [] },
        dmarc: { found: false, record: null, policy: null, hasRua: false, pct: 0 },
      }),
    );
    expect(worst.score).toBeGreaterThanOrEqual(0);
    expect(worst.score).toBeLessThanOrEqual(100);
  });
});
