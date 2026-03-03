import { buildBannerPrompt } from '../../lib/banners/prompt-builder';

describe('buildBannerPrompt', () => {
  it('includes the user prompt', () => {
    const result = buildBannerPrompt('Summer sale 50% off', 'professional', '600x200');
    expect(result).toContain('Summer sale 50% off');
  });

  it('includes professional style modifiers', () => {
    const result = buildBannerPrompt('Our new product', 'professional', '600x200');
    expect(result).toContain('clean');
    expect(result).toContain('corporate');
  });

  it('includes creative style modifiers', () => {
    const result = buildBannerPrompt('Our new product', 'creative', '600x200');
    expect(result).toContain('vibrant');
  });

  it('includes dimension constraints', () => {
    const result = buildBannerPrompt('Banner', 'minimal', '600x200');
    expect(result).toContain('600');
    expect(result).toContain('200');
  });

  it('includes email banner context', () => {
    const result = buildBannerPrompt('Test', 'bold', '600x100');
    expect(result.toLowerCase()).toContain('email');
    expect(result.toLowerCase()).toContain('banner');
  });

  it('handles playful preset', () => {
    const result = buildBannerPrompt('Fun event', 'playful', '600x300');
    expect(result).toContain('fun');
  });

  it('trims and sanitizes user prompt', () => {
    const result = buildBannerPrompt('  Hello world  ', 'minimal', '600x200');
    expect(result).not.toMatch(/^\s/);
    expect(result).not.toMatch(/\s$/);
  });
});
