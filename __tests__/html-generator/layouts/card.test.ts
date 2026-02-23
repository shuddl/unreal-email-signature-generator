import { composeCardLayout } from '../../../lib/html-generator/layouts/card';
import { RenderedBlock, GlobalStyles } from '../../../lib/html-generator/types';

const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

function makeBlocks(count: number): RenderedBlock[] {
  const types: RenderedBlock['type'][] = [
    'identity',
    'contact',
    'social',
    'logo',
    'headshot',
  ];
  return Array.from({ length: count }, (_, i) => ({
    id: `${types[i % types.length]}-${i + 1}`,
    type: types[i % types.length],
    html: `<table><tr><td>Block ${i + 1}</td></tr></table>`,
  }));
}

describe('composeCardLayout', () => {
  it('renders all blocks in correct structure', () => {
    const blocks = makeBlocks(3);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).toContain('Block 1');
    expect(html).toContain('Block 2');
    expect(html).toContain('Block 3');
  });

  it('has bordered container with border-radius', () => {
    const blocks = makeBlocks(2);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).toContain('border: 1px solid #e2e8f0');
    expect(html).toContain('border-radius: 8px');
    expect(html).toContain('padding: 20px');
  });

  it('stacks blocks vertically inside the card', () => {
    const blocks = makeBlocks(3);
    const html = composeCardLayout(blocks, defaultStyles);

    // Blocks should appear in order
    const idx1 = html.indexOf('Block 1');
    const idx2 = html.indexOf('Block 2');
    const idx3 = html.indexOf('Block 3');
    expect(idx1).toBeLessThan(idx2);
    expect(idx2).toBeLessThan(idx3);
  });

  it('first block has no top padding, subsequent blocks have 4px top padding', () => {
    const blocks = makeBlocks(3);
    const html = composeCardLayout(blocks, defaultStyles);

    // First block should have padding: 0
    expect(html).toContain('padding: 0;');

    // Subsequent blocks should have 4px top padding
    expect(html).toContain('padding: 4px 0 0 0;');
  });

  it('contains MSO conditional wrapper', () => {
    const blocks = makeBlocks(1);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<![endif]-->');
  });

  it('contains data-ogsb for dark mode', () => {
    const blocks = makeBlocks(1);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).toContain('data-ogsb="rgb(255, 255, 255)"');
  });

  it('has width="600" on outer table', () => {
    const blocks = makeBlocks(1);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).toContain('width="600"');
  });

  it('has email-safe table attributes', () => {
    const blocks = makeBlocks(1);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('contains no <div> elements', () => {
    const blocks = makeBlocks(3);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('handles empty blocks array gracefully', () => {
    const html = composeCardLayout([], defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('border: 1px solid #e2e8f0');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('has inner table with width="100%"', () => {
    const blocks = makeBlocks(2);
    const html = composeCardLayout(blocks, defaultStyles);

    expect(html).toContain('width="100%"');
  });

  it('matches snapshot with multiple blocks', () => {
    const blocks = makeBlocks(3);
    const html = composeCardLayout(blocks, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
