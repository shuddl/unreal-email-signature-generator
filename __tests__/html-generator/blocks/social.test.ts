import { renderSocialBlock } from '../../../lib/html-generator/blocks/social';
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

function makeBlock(config: Record<string, unknown>): SignatureBlock {
  return {
    id: 'social-1',
    type: 'social',
    enabled: true,
    order: 2,
    config,
  };
}

describe('renderSocialBlock', () => {
  it('renders all social links', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
        { platform: 'github', url: 'https://github.com/test' },
      ],
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain('https://linkedin.com/in/test');
    expect(html).toContain('https://twitter.com/test');
    expect(html).toContain('https://github.com/test');
  });

  it('renders with a single link', () => {
    const block = makeBlock({
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain('https://linkedin.com/in/test');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('each icon has alt text matching the platform name', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
        { platform: 'instagram', url: 'https://instagram.com/test' },
      ],
    });
    const html = renderSocialBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBe(3);

    expect(html).toContain('alt="linkedin"');
    expect(html).toContain('alt="twitter"');
    expect(html).toContain('alt="instagram"');
  });

  it('uses correct CDN URL pattern with default style', () => {
    const block = makeBlock({
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain(
      'https://cdn.emailsiggy.app/icons/filled/linkedin.png'
    );
  });

  it('uses correct CDN URL pattern with custom iconStyle', () => {
    const block = makeBlock({
      links: [{ platform: 'github', url: 'https://github.com/test' }],
      iconStyle: 'outline',
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain(
      'https://cdn.emailsiggy.app/icons/outline/github.png'
    );
  });

  it('uses correct CDN URL for brand-color style', () => {
    const block = makeBlock({
      links: [{ platform: 'facebook', url: 'https://facebook.com/test' }],
      iconStyle: 'brand-color',
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain(
      'https://cdn.emailsiggy.app/icons/brand-color/facebook.png'
    );
  });

  it('applies default icon size of 24', () => {
    const block = makeBlock({
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain('width="24"');
    expect(html).toContain('height="24"');
  });

  it('applies custom icon size', () => {
    const block = makeBlock({
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
      iconSize: 32,
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain('width="32"');
    expect(html).toContain('height="32"');
  });

  it('applies spacing between icons', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
      ],
      spacing: 12,
    });
    const html = renderSocialBlock(block, defaultStyles);

    // Spacing is applied as padding on table cells
    expect(html).toContain('12');
  });

  it('img elements have display:block style', () => {
    const block = makeBlock({
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
    });
    const html = renderSocialBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toContain('display: block');
    }
  });

  it('img elements have explicit width and height', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
      ],
      iconSize: 28,
    });
    const html = renderSocialBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBe(2);
    for (const img of imgMatches) {
      expect(img).toContain('width="28"');
      expect(img).toContain('height="28"');
    }
  });

  it('row layout renders icons in a single row', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
        { platform: 'github', url: 'https://github.com/test' },
      ],
      layout: 'row',
    });
    const html = renderSocialBlock(block, defaultStyles);

    // In row layout, all icons should be in td elements within a single tr
    const trMatches = html.match(/<tr[^>]*>/g) || [];
    expect(trMatches.length).toBe(1);
  });

  it('grid layout wraps after 5 icons', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
        { platform: 'github', url: 'https://github.com/test' },
        { platform: 'instagram', url: 'https://instagram.com/test' },
        { platform: 'facebook', url: 'https://facebook.com/test' },
        { platform: 'youtube', url: 'https://youtube.com/test' },
        { platform: 'tiktok', url: 'https://tiktok.com/@test' },
      ],
      layout: 'grid',
    });
    const html = renderSocialBlock(block, defaultStyles);

    // Grid layout with 7 icons should have 2 rows (5 + 2)
    const trMatches = html.match(/<tr[^>]*>/g) || [];
    expect(trMatches.length).toBe(2);
  });

  // All <a> tags have inline color
  it('all <a> tags have explicit inline color style', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
      ],
    });
    const html = renderSocialBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('style="');
      expect(link).toMatch(/color:\s*#/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
      ],
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
    });
    const html = renderSocialBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in URLs', () => {
    const block = makeBlock({
      links: [
        {
          platform: 'linkedin',
          url: 'https://linkedin.com/in/test?a=1&b=2',
        },
      ],
    });
    const html = renderSocialBlock(block, defaultStyles);

    // URLs should be escaped
    expect(html).toContain('&amp;');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      links: [
        { platform: 'linkedin', url: 'https://linkedin.com/in/test' },
        { platform: 'twitter', url: 'https://twitter.com/test' },
        { platform: 'github', url: 'https://github.com/test' },
      ],
      iconStyle: 'rounded',
      iconSize: 28,
      spacing: 10,
      layout: 'row',
    });
    const html = renderSocialBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
