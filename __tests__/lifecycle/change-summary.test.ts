import { generateChangeSummary } from '../../lib/lifecycle/change-summary';
import type { SignatureConfig } from '../../lib/html-generator/types';

const baseConfig: SignatureConfig = {
  layout: 'vertical',
  blocks: [
    { id: 'b1', type: 'identity', enabled: true, order: 0, config: { fullName: 'John' } },
    { id: 'b2', type: 'contact', enabled: true, order: 1, config: { email: 'j@co.com' } },
  ],
  styles: {
    primaryColor: '#000',
    secondaryColor: '#666',
    fontFamily: 'Arial',
    fontSize: 14,
    lineHeight: 1.4,
    linkColor: '#00F',
    maxWidth: 600,
  },
};

describe('generateChangeSummary', () => {
  it('returns null when configs are identical', () => {
    const copy = JSON.parse(JSON.stringify(baseConfig));
    expect(generateChangeSummary(baseConfig, copy)).toBeNull();
  });

  it('detects layout change', () => {
    const updated = { ...baseConfig, layout: 'horizontal' as const };
    const summary = generateChangeSummary(baseConfig, updated);
    expect(summary).toContain('layout');
  });

  it('detects added blocks', () => {
    const updated = {
      ...baseConfig,
      blocks: [
        ...baseConfig.blocks,
        { id: 'b3', type: 'social' as const, enabled: true, order: 2, config: {} },
      ],
    };
    const summary = generateChangeSummary(baseConfig, updated);
    expect(summary).toContain('Added 1 block');
  });

  it('detects removed blocks', () => {
    const updated = {
      ...baseConfig,
      blocks: [baseConfig.blocks[0]],
    };
    const summary = generateChangeSummary(baseConfig, updated);
    expect(summary).toContain('Removed 1 block');
  });

  it('detects style changes', () => {
    const updated = {
      ...baseConfig,
      styles: { ...baseConfig.styles, primaryColor: '#FF0000' },
    };
    const summary = generateChangeSummary(baseConfig, updated);
    expect(summary).toContain('styles');
  });

  it('combines multiple changes', () => {
    const updated = {
      ...baseConfig,
      layout: 'horizontal' as const,
      blocks: [
        ...baseConfig.blocks,
        { id: 'b3', type: 'social' as const, enabled: true, order: 2, config: {} },
      ],
      styles: { ...baseConfig.styles, primaryColor: '#FF0000' },
    };
    const summary = generateChangeSummary(baseConfig, updated);
    expect(summary).toBeTruthy();
    expect(summary!.split(',').length).toBeGreaterThanOrEqual(2);
  });
});
