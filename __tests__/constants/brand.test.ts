import { BRAND_PALETTES, EMAIL_SAFE_FONTS } from '../../lib/constants/brand';

describe('Brand constants', () => {
  it('should define 8 brand palettes', () => {
    expect(BRAND_PALETTES).toHaveLength(8);
  });

  it('each palette should have name, primary, secondary, and link colors', () => {
    for (const palette of BRAND_PALETTES) {
      expect(palette.name).toBeTruthy();
      expect(palette.primary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.secondary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.link).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('should define email-safe fonts', () => {
    expect(EMAIL_SAFE_FONTS.length).toBeGreaterThanOrEqual(5);
  });

  it('each font should have label and value', () => {
    for (const font of EMAIL_SAFE_FONTS) {
      expect(font.label).toBeTruthy();
      expect(font.value).toBeTruthy();
    }
  });
});
