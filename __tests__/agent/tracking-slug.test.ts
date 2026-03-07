import { generateTrackingSlug } from '../../lib/agent/tracking-slug';

describe('generateTrackingSlug', () => {
  test('generates slug with correct prefix for each variant type', () => {
    expect(generateTrackingSlug('outbound', 'sig1', 'v1')).toMatch(/^ob-/);
    expect(generateTrackingSlug('support', 'sig1', 'v1')).toMatch(/^sp-/);
    expect(generateTrackingSlug('investor', 'sig1', 'v1')).toMatch(/^iv-/);
    expect(generateTrackingSlug('recruiting', 'sig1', 'v1')).toMatch(/^rc-/);
    expect(generateTrackingSlug('event', 'sig1', 'v1')).toMatch(/^ev-/);
    expect(generateTrackingSlug('custom', 'sig1', 'v1')).toMatch(/^cu-/);
  });

  test('uses "cu" prefix for unknown variant types', () => {
    expect(generateTrackingSlug('unknown', 'sig1', 'v1')).toMatch(/^cu-/);
  });

  test('slug is URL-safe (no special chars except hyphens)', () => {
    const slug = generateTrackingSlug('outbound', 'sig-uuid-123', 'My Variant Name');
    expect(slug).toMatch(/^[a-z0-9-]+$/);
  });

  test('slug format is prefix-hash-suffix', () => {
    const slug = generateTrackingSlug('outbound', 'abc', 'def');
    const parts = slug.split('-');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('ob');
    expect(parts[1]).toHaveLength(4);
    expect(parts[2]).toHaveLength(3);
  });

  test('same inputs produce deterministic hash portion', () => {
    const slug1 = generateTrackingSlug('outbound', 'sig-abc', 'variant-name');
    const slug2 = generateTrackingSlug('outbound', 'sig-abc', 'variant-name');
    // Hash part (middle) is deterministic; suffix is random
    const hash1 = slug1.split('-')[1];
    const hash2 = slug2.split('-')[1];
    expect(hash1).toBe(hash2);
  });

  test('different inputs produce different hash portions', () => {
    const hash1 = generateTrackingSlug('outbound', 'sig-aaa', 'variant-1').split('-')[1];
    const hash2 = generateTrackingSlug('outbound', 'sig-bbb', 'variant-2').split('-')[1];
    expect(hash1).not.toBe(hash2);
  });
});
