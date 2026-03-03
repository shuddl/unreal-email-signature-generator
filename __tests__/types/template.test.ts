import type { Template, TemplateCategory } from '../../lib/types/template';

describe('Template types', () => {
  it('should define Template with required fields', () => {
    const template: Template = {
      id: 'professional-classic',
      name: 'Classic Professional',
      category: 'professional',
      industry: null,
      config: {
        layout: 'vertical',
        blocks: [],
        styles: {
          primaryColor: '#0A1628',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      },
      previewUrl: null,
      isPremium: false,
      sortOrder: 0,
    };
    expect(template.id).toBe('professional-classic');
    expect(template.category).toBe('professional');
  });

  it('should define all template categories', () => {
    const categories: TemplateCategory[] = ['professional', 'creative', 'minimal', 'bold'];
    expect(categories).toHaveLength(4);
  });
});
