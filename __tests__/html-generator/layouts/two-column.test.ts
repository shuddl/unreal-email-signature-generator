import { composeTwoColumnLayout } from '../../../lib/html-generator/layouts/two-column';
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

describe('composeTwoColumnLayout', () => {
  it('renders all blocks in correct structure', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      { id: 'logo-1', type: 'logo', html: '<table><tr><td>Logo</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    expect(html).toContain('Identity');
    expect(html).toContain('Contact');
    expect(html).toContain('Logo');
    expect(html).toContain('Social');
    expect(html).toContain('Banner');
  });

  it('places identity, contact, disclaimer, announcement in left column', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      {
        id: 'disclaimer-1',
        type: 'disclaimer',
        html: '<table><tr><td>Disclaimer</td></tr></table>',
      },
      {
        id: 'announcement-1',
        type: 'announcement',
        html: '<table><tr><td>Announcement</td></tr></table>',
      },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    // Left column should have width="55%"
    expect(html).toContain('width="55%"');
    expect(html).toContain('Identity');
    expect(html).toContain('Contact');
    expect(html).toContain('Disclaimer');
    expect(html).toContain('Announcement');
  });

  it('places logo, social, cta_button, meeting_scheduler, green_dot in right column', () => {
    const blocks: RenderedBlock[] = [
      { id: 'logo-1', type: 'logo', html: '<table><tr><td>Logo</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'cta-1', type: 'cta_button', html: '<table><tr><td>CTA</td></tr></table>' },
      {
        id: 'meeting-1',
        type: 'meeting_scheduler',
        html: '<table><tr><td>Meeting</td></tr></table>',
      },
      { id: 'green-1', type: 'green_dot', html: '<table><tr><td>GreenDot</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    // Right column should have width="45%"
    expect(html).toContain('width="45%"');
    expect(html).toContain('Logo');
    expect(html).toContain('Social');
    expect(html).toContain('CTA');
    expect(html).toContain('Meeting');
    expect(html).toContain('GreenDot');
  });

  it('places remaining blocks below the columns', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'logo-1', type: 'logo', html: '<table><tr><td>Logo</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
      { id: 'divider-1', type: 'divider', html: '<table><tr><td>Divider</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    // Below blocks should use colspan spanning both columns
    expect(html).toContain('colspan="2"');
    expect(html).toContain('Banner');
    expect(html).toContain('Divider');
  });

  it('contains MSO conditional wrapper', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<![endif]-->');
  });

  it('contains data-ogsb for dark mode', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    expect(html).toContain('data-ogsb="rgb(255, 255, 255)"');
  });

  it('has width="600" on outer table', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    expect(html).toContain('width="600"');
  });

  it('has email-safe table attributes', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('contains no <div> elements', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'logo-1', type: 'logo', html: '<table><tr><td>Logo</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('handles empty blocks array gracefully', () => {
    const html = composeTwoColumnLayout([], defaultStyles);

    expect(html).toContain('<table');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('matches snapshot with full two-column layout', () => {
    const blocks: RenderedBlock[] = [
      { id: 'identity-1', type: 'identity', html: '<table><tr><td>Identity</td></tr></table>' },
      { id: 'contact-1', type: 'contact', html: '<table><tr><td>Contact</td></tr></table>' },
      { id: 'logo-1', type: 'logo', html: '<table><tr><td>Logo</td></tr></table>' },
      { id: 'social-1', type: 'social', html: '<table><tr><td>Social</td></tr></table>' },
      { id: 'banner-1', type: 'banner', html: '<table><tr><td>Banner</td></tr></table>' },
    ];
    const html = composeTwoColumnLayout(blocks, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
