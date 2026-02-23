import { composeHybridLayout } from '../../../lib/html-generator/layouts/hybrid';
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

describe('composeHybridLayout', () => {
  it('renders all blocks in correct structure', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('Headshot');
    expect(html).toContain('Identity');
    expect(html).toContain('Contact');
    expect(html).toContain('Social');
    expect(html).toContain('Banner');
  });

  it('places headshot/logo in left column of top row', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    // Left column should have width="90"
    expect(html).toContain('width="90"');
    expect(html).toContain('Headshot');
  });

  it('places identity/contact in right column of top row', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('Identity');
    expect(html).toContain('Contact');
  });

  it('places remaining blocks below the top row', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    // Below blocks should use colspan
    expect(html).toContain('colspan="2"');
    expect(html).toContain('Social');
    expect(html).toContain('Banner');
  });

  it('logo goes to left column', () => {
    const blocks: RenderedBlock[] = [
      { id: 'logo-1', type: 'logo', html: '<table><tr><td>Logo</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('width="90"');
    expect(html).toContain('Logo');
  });

  it('contains MSO conditional wrapper', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<![endif]-->');
  });

  it('contains data-ogsb for dark mode', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('data-ogsb="rgb(255, 255, 255)"');
  });

  it('has width="600" on outer table', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('width="600"');
  });

  it('has email-safe table attributes', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('contains no <div> elements', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('handles empty blocks array gracefully', () => {
    const html = composeHybridLayout([], defaultStyles);

    expect(html).toContain('<table');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('handles blocks with no top-row items (all below)', () => {
    const blocks: RenderedBlock[] = [
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);

    expect(html).toContain('Social');
    expect(html).toContain('Banner');
    // No top row columns should appear
    expect(html).not.toContain('width="90"');
  });

  it('matches snapshot with full layout', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHybridLayout(blocks, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
