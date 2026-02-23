import { renderBannerBlock } from '../../../lib/html-generator/blocks/banner';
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
    id: 'banner-1',
    type: 'banner',
    enabled: true,
    order: 3,
    config,
  };
}

describe('renderBannerBlock', () => {
  it('renders banner with all fields', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
      linkUrl: 'https://example.com/promo',
      altText: 'Spring Sale',
      width: 500,
      height: 150,
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).toContain('src="https://cdn.example.com/banner.png"');
    expect(html).toContain('href="https://example.com/promo"');
    expect(html).toContain('alt="Spring Sale"');
    expect(html).toContain('width="500"');
    expect(html).toContain('height="150"');
  });

  it('renders with only required fields (imageUrl)', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).toContain('src="https://cdn.example.com/banner.png"');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('defaults width to maxWidth (600)', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).toContain(`width="${defaultStyles.maxWidth}"`);
  });

  it('defaults altText to "Banner"', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).toContain('alt="Banner"');
  });

  it('omits height attribute when not provided', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    // Only the table border="0" should be present, not a height attr on img
    const imgMatch = html.match(/<img [^>]*>/);
    expect(imgMatch).toBeTruthy();
    expect(imgMatch![0]).not.toMatch(/height="/);
  });

  it('includes height attribute when provided', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
      height: 200,
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).toContain('height="200"');
  });

  it('wraps image in link when linkUrl is provided', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
      linkUrl: 'https://example.com/promo',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).toContain('<a ');
    expect(html).toContain('href="https://example.com/promo"');
    expect(html).toContain('</a>');
  });

  it('does NOT wrap image in link when linkUrl is absent', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).not.toContain('<a ');
    expect(html).not.toContain('</a>');
  });

  it('every <img> has alt attribute', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/alt="/);
    }
  });

  it('every <img> has explicit width', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/width="/);
    }
  });

  it('every <img> has display:block and border:0', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/display:\s*block/);
      expect(img).toMatch(/border:\s*0/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
      linkUrl: 'https://example.com',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in altText', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
      altText: '<b>Sale</b> & Promo',
    });
    const html = renderBannerBlock(block, defaultStyles);

    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;');
    expect(html).toContain('&amp; Promo');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/banner.png',
      linkUrl: 'https://example.com/promo',
      altText: 'Spring Sale',
      width: 500,
      height: 150,
    });
    const html = renderBannerBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
