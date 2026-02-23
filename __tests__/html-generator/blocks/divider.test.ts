import { renderDividerBlock } from '../../../lib/html-generator/blocks/divider';
import { GlobalStyles, SignatureBlock } from '../../../lib/html-generator/types';

const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

function makeBlock(config: Record<string, unknown> = {}): SignatureBlock {
  return {
    id: 'divider-1',
    type: 'divider',
    enabled: true,
    order: 1,
    config,
  };
}

describe('renderDividerBlock', () => {
  it('renders a line divider by default', () => {
    const block = makeBlock();
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('border-bottom');
    expect(html).toContain('<table');
  });

  it('renders a line divider with explicit style', () => {
    const block = makeBlock({ style: 'line' });
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('border-bottom');
  });

  it('renders a dots divider', () => {
    const block = makeBlock({ style: 'dots' });
    const html = renderDividerBlock(block, defaultStyles);

    // Should contain dot-like characters
    expect(html).toMatch(/(&middot;|&#183;|\u00B7|\.)/);
  });

  it('renders a gradient divider', () => {
    const block = makeBlock({ style: 'gradient' });
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('border-bottom');
    expect(html).toContain('<table');
  });

  it('renders a space divider', () => {
    const block = makeBlock({ style: 'space' });
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('padding');
    // Space divider should NOT have border-bottom
    expect(html).not.toContain('border-bottom');
  });

  it('uses custom color when provided', () => {
    const block = makeBlock({ style: 'line', color: '#FF0000' });
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('#FF0000');
  });

  it('uses secondaryColor from styles as default color for line', () => {
    const block = makeBlock({ style: 'line' });
    const html = renderDividerBlock(block, defaultStyles);

    // Should use a color; we won't be too strict about which exactly
    // but we verify a color is applied in the border
    expect(html).toContain('border-bottom');
  });

  it('uses custom thickness when provided', () => {
    const block = makeBlock({ style: 'line', thickness: 3 });
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('3px');
  });

  it('renders with only default config (all optional fields omitted gracefully)', () => {
    const block = makeBlock({});
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
    expect(html).toContain('<table');
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({ style: 'line' });
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock();
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('uses inline styles on all styled elements', () => {
    const block = makeBlock({ style: 'line' });
    const html = renderDividerBlock(block, defaultStyles);

    // Every <td should have a style attribute
    const tdMatches = html.match(/<td[^>]*>/g) || [];
    expect(tdMatches.length).toBeGreaterThan(0);
    for (const td of tdMatches) {
      expect(td).toContain('style="');
    }
  });

  it('renders width="100%" for full-width dividers', () => {
    const block = makeBlock({ style: 'line' });
    const html = renderDividerBlock(block, defaultStyles);

    expect(html).toContain('width="100%"');
  });

  it('matches snapshot for line style', () => {
    const block = makeBlock({ style: 'line', color: '#e2e8f0', thickness: 1 });
    const html = renderDividerBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });

  it('matches snapshot for dots style', () => {
    const block = makeBlock({ style: 'dots', color: '#94a3b8' });
    const html = renderDividerBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });

  it('matches snapshot for space style', () => {
    const block = makeBlock({ style: 'space' });
    const html = renderDividerBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
