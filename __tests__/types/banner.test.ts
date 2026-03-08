import type {
  BannerRecord,
  GenerateOptions,
  StylePreset,
  BannerDimension,
  ABVariant,
} from '../../lib/types/banner';
import { STYLE_PRESETS, BANNER_DIMENSIONS } from '../../lib/types/banner';

describe('Banner types', () => {
  it('BannerRecord has required shape including abTestId', () => {
    const banner: BannerRecord = {
      id: 'b_1',
      prompt: 'A professional banner',
      stylePreset: 'professional',
      imageUrl: 'https://example.com/banner.png',
      thumbnailUrl: null,
      dimensions: '600x200',
      linkUrl: null,
      altText: null,
      isActive: true,
      abVariant: null,
      abTestId: null,
      impressions: 0,
      clicks: 0,
      status: 'active',
      signatureId: null,
      copyHeadline: null,
      copySubtext: null,
      copyCta: null,
      copyVariants: null,
      createdAt: '2026-02-23T00:00:00Z',
    };
    expect(banner.id).toBe('b_1');
    expect(banner.status).toBe('active');
    expect(banner.abTestId).toBeNull();
  });

  it('ABVariant accepts A or B', () => {
    const variantA: ABVariant = 'A';
    const variantB: ABVariant = 'B';
    expect(variantA).toBe('A');
    expect(variantB).toBe('B');
  });

  it('BannerRecord supports A/B test fields', () => {
    const banner: BannerRecord = {
      id: 'b_ab',
      prompt: 'A/B test banner',
      stylePreset: 'bold',
      imageUrl: 'https://example.com/ab.png',
      thumbnailUrl: null,
      dimensions: '600x200',
      linkUrl: null,
      altText: null,
      isActive: true,
      abVariant: 'A',
      abTestId: 'test-uuid-123',
      impressions: 500,
      clicks: 25,
      status: 'active',
      signatureId: null,
      copyHeadline: null,
      copySubtext: null,
      copyCta: null,
      copyVariants: null,
      createdAt: '2026-03-03T00:00:00Z',
    };
    expect(banner.abVariant).toBe('A');
    expect(banner.abTestId).toBe('test-uuid-123');
  });

  it('GenerateOptions has required fields', () => {
    const opts: GenerateOptions = {
      stylePreset: 'creative',
      dimensions: '600x200',
      linkUrl: 'https://example.com',
    };
    expect(opts.stylePreset).toBe('creative');
  });

  it('STYLE_PRESETS has 5 presets', () => {
    expect(STYLE_PRESETS).toHaveLength(5);
    expect(STYLE_PRESETS[0].value).toBe('professional');
  });

  it('BANNER_DIMENSIONS has 3 options', () => {
    expect(BANNER_DIMENSIONS).toHaveLength(3);
  });
});
