import { renderLogoBlock } from '../../../lib/html-generator/blocks/logo';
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
    id: 'logo-1',
    type: 'logo',
    enabled: true,
    order: 1,
    config,
  };
}

describe('renderLogoBlock', () => {
  it('renders logo with all fields', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      linkUrl: 'https://example.com',
      width: 150,
      height: 50,
      altText: 'Acme Corp Logo',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('src="https://cdn.example.com/logo.png"');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('width="150"');
    expect(html).toContain('height="50"');
    expect(html).toContain('alt="Acme Corp Logo"');
  });

  it('renders with only required fields (imageUrl)', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('src="https://cdn.example.com/logo.png"');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('defaults width to 120', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('width="120"');
  });

  it('defaults altText to "Company logo"', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('alt="Company logo"');
  });

  it('omits height attribute when not provided', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).not.toMatch(/height="/);
  });

  it('includes height attribute when provided', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      height: 40,
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('height="40"');
  });

  it('wraps image in link when linkUrl is provided', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      linkUrl: 'https://example.com',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('<a ');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('</a>');
  });

  it('does NOT wrap image in link when linkUrl is absent', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).not.toContain('<a ');
    expect(html).not.toContain('</a>');
  });

  it('every <img> has alt attribute', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/alt="/);
    }
  });

  it('every <img> has explicit width', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/width="/);
    }
  });

  it('every <img> has display:block and border:0', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/display:\s*block/);
      expect(img).toMatch(/border:\s*0/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      linkUrl: 'https://example.com',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in altText', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      altText: '<script>alert("xss")</script> & Logo',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; Logo');
  });

  it('escapes HTML in linkUrl', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      linkUrl: 'https://example.com?a=1&b=2',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('href="https://example.com?a=1&amp;b=2"');
  });

  it('link has text-decoration: none', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      linkUrl: 'https://example.com',
    });
    const html = renderLogoBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('text-decoration: none');
    }
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      linkUrl: 'https://example.com',
      width: 150,
      height: 50,
      altText: 'Acme Corp Logo',
    });
    const html = renderLogoBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});

describe('renderLogoBlock — animated logo (MSO fallback)', () => {
  it('serves the animated GIF to non-MSO clients and a static fallback to Outlook', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      animatedImageUrl: 'https://cdn.example.com/logo.gif',
      staticFallbackUrl: 'https://cdn.example.com/logo-frame1.png',
      altText: 'Acme',
      width: 140,
    });
    const html = renderLogoBlock(block, defaultStyles);

    // Animated GIF inside the non-MSO conditional
    expect(html).toContain('<!--[if !mso]><!-->');
    expect(html).toContain('<!--<![endif]-->');
    expect(html).toMatch(/<!--\[if !mso\]><!-->[\s\S]*logo\.gif[\s\S]*<!--<!\[endif\]-->/);

    // Static fallback inside the MSO-only conditional
    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<![endif]-->');
    expect(html).toMatch(/<!--\[if mso\]>[\s\S]*logo-frame1\.png[\s\S]*<!\[endif\]-->/);
  });

  it('defaults the MSO static fallback to imageUrl when no staticFallbackUrl is given', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      animatedImageUrl: 'https://cdn.example.com/logo.gif',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toMatch(/<!--\[if mso\]>[\s\S]*logo\.png[\s\S]*<!\[endif\]-->/);
  });

  it('renders a plain image with no MSO conditionals for a non-animated logo', () => {
    const block = makeBlock({ imageUrl: 'https://cdn.example.com/logo.png' });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).not.toContain('[if mso]');
    expect(html).not.toContain('[if !mso]');
    expect(html).toContain('src="https://cdn.example.com/logo.png"');
  });

  it('honors animationMode "static" by rendering only the static image', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      animatedImageUrl: 'https://cdn.example.com/logo.gif',
      animationMode: 'static',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).not.toContain('logo.gif');
    expect(html).not.toContain('[if mso]');
    expect(html).toContain('src="https://cdn.example.com/logo.png"');
  });

  it('wraps the animated logo in the link when linkUrl is provided', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/logo.png',
      animatedImageUrl: 'https://cdn.example.com/logo.gif',
      linkUrl: 'https://example.com',
    });
    const html = renderLogoBlock(block, defaultStyles);

    expect(html).toContain('href="https://example.com"');
    // The link wraps the conditional block (both variants live inside the anchor)
    expect(html).toMatch(/<a [^>]*>[\s\S]*\[if !mso\][\s\S]*\[if mso\][\s\S]*<\/a>/);
  });
});
