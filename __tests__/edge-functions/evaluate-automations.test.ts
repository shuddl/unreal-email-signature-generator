/**
 * Tests for the evaluate-automations edge function.
 * Validates rule evaluation logic extracted from the function.
 */

// Re-implement the evaluation logic locally for unit testing
function evaluateLowCtr(
  config: { minImpressions?: number; ctrThreshold?: number },
  banners: { impressions: number; clicks: number; is_active: boolean; prompt: string }[]
): { type: string; title: string } | null {
  const minImpressions = config.minImpressions ?? 100;
  const ctrThreshold = config.ctrThreshold ?? 1;

  const lowPerformers = banners.filter((b) => {
    if (!b.is_active || b.impressions < minImpressions) return false;
    const ctr = (b.clicks / b.impressions) * 100;
    return ctr < ctrThreshold;
  });

  if (lowPerformers.length === 0) return null;

  return {
    type: 'low_ctr',
    title: `${lowPerformers.length} banner${lowPerformers.length > 1 ? 's' : ''} below ${ctrThreshold}% CTR`,
  };
}

function evaluateHighPerformer(
  config: { ctrThreshold?: number },
  banners: { impressions: number; clicks: number; is_active: boolean; prompt: string }[]
): { type: string; title: string } | null {
  const ctrThreshold = config.ctrThreshold ?? 5;

  const highPerformers = banners.filter((b) => {
    if (!b.is_active || b.impressions < 50) return false;
    const ctr = (b.clicks / b.impressions) * 100;
    return ctr >= ctrThreshold;
  });

  if (highPerformers.length === 0) return null;

  const best = highPerformers.reduce((a, b) =>
    b.clicks / b.impressions > a.clicks / a.impressions ? b : a
  );

  const ctr = Math.round((best.clicks / best.impressions) * 10000) / 100;

  return {
    type: 'high_performer',
    title: `Banner achieving ${ctr}% CTR`,
  };
}

function evaluateStaleSignature(
  config: { staleDays?: number },
  signatures: { name: string; updated_at: string }[]
): { type: string; title: string } | null {
  const staleDays = config.staleDays ?? 90;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - staleDays);

  const stale = signatures.filter((s) => new Date(s.updated_at) < cutoff);

  if (stale.length === 0) return null;

  return {
    type: 'stale_signature',
    title: `${stale.length} signature${stale.length > 1 ? 's' : ''} not updated in ${staleDays}+ days`,
  };
}

function evaluateDeadLinks(
  links: { destination_url: string; label: string | null; clicks: number }[]
): { type: string; title: string } | null {
  const deadLinks = links.filter((l) => l.clicks === 0);
  if (deadLinks.length === 0) return null;

  return {
    type: 'dead_link',
    title: `${deadLinks.length} link${deadLinks.length > 1 ? 's' : ''} with zero clicks`,
  };
}

describe('evaluate-automations rule logic', () => {
  describe('evaluateLowCtr', () => {
    it('detects banners below CTR threshold', () => {
      const banners = [{ impressions: 200, clicks: 1, is_active: true, prompt: 'Sale banner' }];
      const result = evaluateLowCtr({ ctrThreshold: 1, minImpressions: 100 }, banners);
      expect(result).not.toBeNull();
      expect(result!.type).toBe('low_ctr');
      expect(result!.title).toContain('below 1% CTR');
    });

    it('ignores banners with insufficient impressions', () => {
      const banners = [{ impressions: 50, clicks: 0, is_active: true, prompt: 'New banner' }];
      const result = evaluateLowCtr({ minImpressions: 100 }, banners);
      expect(result).toBeNull();
    });

    it('ignores inactive banners', () => {
      const banners = [{ impressions: 200, clicks: 0, is_active: false, prompt: 'Old banner' }];
      const result = evaluateLowCtr({ minImpressions: 100 }, banners);
      expect(result).toBeNull();
    });

    it('returns null when all banners are above threshold', () => {
      const banners = [{ impressions: 200, clicks: 10, is_active: true, prompt: 'Good banner' }];
      const result = evaluateLowCtr({ ctrThreshold: 1, minImpressions: 100 }, banners);
      expect(result).toBeNull();
    });
  });

  describe('evaluateHighPerformer', () => {
    it('detects high-performing banners', () => {
      const banners = [{ impressions: 100, clicks: 10, is_active: true, prompt: 'Great banner' }];
      const result = evaluateHighPerformer({ ctrThreshold: 5 }, banners);
      expect(result).not.toBeNull();
      expect(result!.type).toBe('high_performer');
      expect(result!.title).toContain('10%');
    });

    it('returns null when no banners exceed threshold', () => {
      const banners = [{ impressions: 100, clicks: 2, is_active: true, prompt: 'OK banner' }];
      const result = evaluateHighPerformer({ ctrThreshold: 5 }, banners);
      expect(result).toBeNull();
    });
  });

  describe('evaluateStaleSignature', () => {
    it('detects stale signatures', () => {
      const signatures = [{ name: 'Old Sig', updated_at: '2025-01-01T00:00:00Z' }];
      const result = evaluateStaleSignature({ staleDays: 90 }, signatures);
      expect(result).not.toBeNull();
      expect(result!.type).toBe('stale_signature');
      expect(result!.title).toContain('not updated in 90+ days');
    });

    it('returns null for recently updated signatures', () => {
      const signatures = [{ name: 'Fresh Sig', updated_at: new Date().toISOString() }];
      const result = evaluateStaleSignature({ staleDays: 90 }, signatures);
      expect(result).toBeNull();
    });
  });

  describe('evaluateDeadLinks', () => {
    it('detects links with zero clicks', () => {
      const links = [
        { destination_url: 'https://dead.com', label: 'Dead', clicks: 0 },
        { destination_url: 'https://live.com', label: 'Live', clicks: 5 },
      ];
      const result = evaluateDeadLinks(links);
      expect(result).not.toBeNull();
      expect(result!.type).toBe('dead_link');
      expect(result!.title).toContain('1 link');
    });

    it('returns null when all links have clicks', () => {
      const links = [{ destination_url: 'https://active.com', label: null, clicks: 3 }];
      const result = evaluateDeadLinks(links);
      expect(result).toBeNull();
    });
  });
});
