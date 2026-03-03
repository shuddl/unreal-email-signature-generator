import { SEED_TEMPLATES } from '../../lib/templates/seed-data';

describe('Template seed data', () => {
  it('should contain 13 templates', () => {
    expect(SEED_TEMPLATES).toHaveLength(13);
  });

  it('should have 6 free and 7 premium templates', () => {
    const free = SEED_TEMPLATES.filter((t) => !t.isPremium);
    const premium = SEED_TEMPLATES.filter((t) => t.isPremium);
    expect(free).toHaveLength(6);
    expect(premium).toHaveLength(7);
  });

  it('should cover all 4 categories', () => {
    const categories = new Set(SEED_TEMPLATES.map((t) => t.category));
    expect(categories).toEqual(new Set(['professional', 'creative', 'minimal', 'bold']));
  });

  it('each template should have unique id', () => {
    const ids = SEED_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('each template should have at least 2 blocks', () => {
    for (const template of SEED_TEMPLATES) {
      expect(template.config.blocks.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('each template should have valid layout', () => {
    const validLayouts = ['vertical', 'horizontal', 'hybrid', 'two_column', 'card'];
    for (const template of SEED_TEMPLATES) {
      expect(validLayouts).toContain(template.config.layout);
    }
  });

  it('each template should have valid styles', () => {
    for (const template of SEED_TEMPLATES) {
      expect(template.config.styles.primaryColor).toBeTruthy();
      expect(template.config.styles.fontFamily).toBeTruthy();
      expect(template.config.styles.fontSize).toBeGreaterThan(0);
    }
  });
});
