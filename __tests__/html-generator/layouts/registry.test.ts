import { composeLayout } from '../../../lib/html-generator/layouts/index';
import {
  RenderedBlock,
  GlobalStyles,
  LayoutType,
} from '../../../lib/html-generator/types';

const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

const sampleBlocks: RenderedBlock[] = [
  { id: 'identity-1', type: 'identity', html: '<tr><td>Name</td></tr>' },
  { id: 'contact-1', type: 'contact', html: '<tr><td>Phone</td></tr>' },
];

describe('composeLayout (layout registry)', () => {
  it('dispatches to vertical layout', () => {
    const html = composeLayout('vertical', sampleBlocks, defaultStyles);
    expect(html).toContain('Name');
    expect(html).toContain('Phone');
    expect(html).toContain('<table');
  });

  it('dispatches to horizontal layout', () => {
    const html = composeLayout('horizontal', sampleBlocks, defaultStyles);
    expect(html).toContain('Name');
    expect(html).toContain('Phone');
    expect(html).toContain('<table');
  });

  it('dispatches to hybrid layout', () => {
    const html = composeLayout('hybrid', sampleBlocks, defaultStyles);
    expect(html).toContain('Name');
    expect(html).toContain('Phone');
    expect(html).toContain('<table');
  });

  it('dispatches to two_column layout', () => {
    const html = composeLayout('two_column', sampleBlocks, defaultStyles);
    expect(html).toContain('Name');
    expect(html).toContain('Phone');
    expect(html).toContain('<table');
  });

  it('dispatches to card layout', () => {
    const html = composeLayout('card', sampleBlocks, defaultStyles);
    expect(html).toContain('Name');
    expect(html).toContain('Phone');
    expect(html).toContain('<table');
  });

  it('all layout types are registered', () => {
    const layouts: LayoutType[] = [
      'vertical',
      'horizontal',
      'hybrid',
      'two_column',
      'card',
    ];
    for (const layout of layouts) {
      expect(() =>
        composeLayout(layout, sampleBlocks, defaultStyles)
      ).not.toThrow();
    }
  });
});
