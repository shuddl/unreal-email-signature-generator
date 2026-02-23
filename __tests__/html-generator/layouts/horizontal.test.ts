import { composeHorizontalLayout } from '../../../lib/html-generator/layouts/horizontal';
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

describe('composeHorizontalLayout', () => {
  it('renders all blocks in correct structure', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    expect(html).toContain('Headshot');
    expect(html).toContain('Identity');
    expect(html).toContain('Contact');
    expect(html).toContain('Social');
    expect(html).toContain('Banner');
  });

  it('categorizes blocks into correct zones', () => {
    const blocks: RenderedBlock[] = [
      // Left zone
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      // Center zone
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      // Right zone
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      // Below zone
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    // Left zone (headshot) should have width="90"
    expect(html).toContain('width="90"');

    // Right zone (social) should have width="130"
    expect(html).toContain('width="130"');

    // Below zone block (banner) should use colspan
    expect(html).toContain('colspan=');
  });

  it('collapses empty left zone', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    // No left zone width="90" should appear
    expect(html).not.toContain('width="90"');
    expect(html).toContain('Identity');
    expect(html).toContain('Social');
  });

  it('collapses empty right zone', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    // No right zone width="130" should appear
    expect(html).not.toContain('width="130"');
    expect(html).toContain('Headshot');
    expect(html).toContain('Identity');
  });

  it('collapses empty center zone', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    expect(html).toContain('Headshot');
    expect(html).toContain('Social');
  });

  it('contains MSO conditional wrapper', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<![endif]-->');
  });

  it('contains data-ogsb for dark mode', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    expect(html).toContain('data-ogsb="rgb(255, 255, 255)"');
  });

  it('has width="600" on outer table', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    expect(html).toContain('width="600"');
  });

  it('has email-safe table attributes', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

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
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('handles empty blocks array gracefully', () => {
    const html = composeHorizontalLayout([], defaultStyles);

    expect(html).toContain('<table');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('logo block goes to left zone', () => {
    const blocks: RenderedBlock[] = [
      { id: 'logo-1', type: 'logo', html: '<table><tr><td>Logo</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    // Logo should be in left zone with width="90"
    expect(html).toContain('width="90"');
    expect(html).toContain('Logo');
  });

  it('cta_button and meeting_scheduler go to right zone', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'cta-1', type: 'cta_button', html: '<table><tr><td>CTA</td></tr></table>' },
      {
        id: 'meeting-1',
        type: 'meeting_scheduler',
        html: '<table><tr><td>Meeting</td></tr></table>',
      },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);

    // Right zone should have width="130"
    expect(html).toContain('width="130"');
    expect(html).toContain('CTA');
    expect(html).toContain('Meeting');
  });

  it('matches snapshot with full multi-zone layout', () => {
    const blocks: RenderedBlock[] = [
      { id: 'headshot-1', type: 'headshot', html: '<table><tr><td>Headshot</td></tr></table>' },
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeHorizontalLayout(blocks, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
