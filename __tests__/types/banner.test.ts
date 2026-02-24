import type {
  BannerRecord,
  GenerateOptions,
  StylePreset,
  BannerDimension,
} from '../../lib/types/banner';
import { STYLE_PRESETS, BANNER_DIMENSIONS } from '../../lib/types/banner';

describe('Banner types', () => {
  it('BannerRecord has required shape', () => {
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
      impressions: 0,
      clicks: 0,
      status: 'active',
      signatureId: null,
      createdAt: '2026-02-23T00:00:00Z',
    };
    expect(banner.id).toBe('b_1');
    expect(banner.status).toBe('active');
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
