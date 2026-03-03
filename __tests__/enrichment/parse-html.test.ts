import {
  extractTitle,
  extractMetaDescription,
  extractOgData,
  extractFavicon,
  extractSocialLinks,
  extractJsonLd,
  extractBrandColor,
} from '../../lib/enrichment/parse-html';

const SAMPLE_HTML = `
<!DOCTYPE html>
<html>
<head>
  <title>Shuddl - Innovation Platform</title>
  <meta name="description" content="Shuddl builds innovative solutions.">
  <meta property="og:title" content="Shuddl">
  <meta property="og:description" content="Innovation platform for teams.">
  <meta property="og:image" content="https://shuddl.com/og-image.png">
  <meta property="og:site_name" content="Shuddl">
  <meta name="theme-color" content="#2563EB">
  <link rel="icon" href="/favicon.ico">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <script type="application/ld+json">
  {
    "@type": "Organization",
    "name": "Shuddl",
    "telephone": "+1-555-0123",
    "address": {
      "streetAddress": "123 Main St",
      "addressLocality": "San Francisco",
      "addressRegion": "CA"
    }
  }
  </script>
</head>
<body>
  <a href="https://linkedin.com/company/shuddl">LinkedIn</a>
  <a href="https://twitter.com/shuddl">Twitter</a>
  <a href="https://github.com/shuddl">GitHub</a>
  <a href="https://www.instagram.com/shuddl/">Instagram</a>
  <a href="https://facebook.com/shuddl">Facebook</a>
  <a href="/about">About</a>
</body>
</html>`;

describe('extractTitle', () => {
  it('extracts title from <title> tag', () => {
    expect(extractTitle(SAMPLE_HTML)).toBe('Shuddl - Innovation Platform');
  });
  it('returns null for missing title', () => {
    expect(extractTitle('<html><head></head></html>')).toBeNull();
  });
});

describe('extractMetaDescription', () => {
  it('extracts meta description', () => {
    expect(extractMetaDescription(SAMPLE_HTML)).toBe('Shuddl builds innovative solutions.');
  });
  it('returns null when missing', () => {
    expect(extractMetaDescription('<html><head></head></html>')).toBeNull();
  });
});

describe('extractOgData', () => {
  it('extracts OG properties', () => {
    const og = extractOgData(SAMPLE_HTML);
    expect(og.title).toBe('Shuddl');
    expect(og.description).toBe('Innovation platform for teams.');
    expect(og.image).toBe('https://shuddl.com/og-image.png');
    expect(og.siteName).toBe('Shuddl');
  });
});

describe('extractFavicon', () => {
  it('extracts favicon URL', () => {
    const result = extractFavicon(SAMPLE_HTML, 'https://shuddl.com');
    expect(result).toBe('https://shuddl.com/favicon.ico');
  });
  it('prefers apple-touch-icon if no favicon', () => {
    const html = '<link rel="apple-touch-icon" href="/apple-icon.png">';
    expect(extractFavicon(html, 'https://example.com')).toBe('https://example.com/apple-icon.png');
  });
  it('returns null when no icon found', () => {
    expect(extractFavicon('<html></html>', 'https://example.com')).toBeNull();
  });
});

describe('extractSocialLinks', () => {
  it('extracts known social platform links', () => {
    const links = extractSocialLinks(SAMPLE_HTML);
    expect(links).toContainEqual({
      platform: 'linkedin',
      url: 'https://linkedin.com/company/shuddl',
    });
    expect(links).toContainEqual({ platform: 'twitter', url: 'https://twitter.com/shuddl' });
    expect(links).toContainEqual({ platform: 'github', url: 'https://github.com/shuddl' });
    expect(links).toContainEqual({
      platform: 'instagram',
      url: 'https://www.instagram.com/shuddl/',
    });
    expect(links).toContainEqual({ platform: 'facebook', url: 'https://facebook.com/shuddl' });
  });
  it('does not include non-social links', () => {
    const links = extractSocialLinks(SAMPLE_HTML);
    expect(links.find((l) => l.url.includes('/about'))).toBeUndefined();
  });
  it('deduplicates links to same platform', () => {
    const html =
      '<a href="https://linkedin.com/company/foo">A</a><a href="https://linkedin.com/company/foo">B</a>';
    expect(extractSocialLinks(html)).toHaveLength(1);
  });
});

describe('extractJsonLd', () => {
  it('extracts phone and address from Organization schema', () => {
    const data = extractJsonLd(SAMPLE_HTML);
    expect(data.phone).toBe('+1-555-0123');
    expect(data.address).toContain('123 Main St');
  });
  it('returns nulls when no JSON-LD', () => {
    const data = extractJsonLd('<html></html>');
    expect(data.phone).toBeNull();
    expect(data.address).toBeNull();
  });
});

describe('extractBrandColor', () => {
  it('extracts theme-color meta', () => {
    expect(extractBrandColor(SAMPLE_HTML)).toBe('#2563EB');
  });
  it('returns null when no theme-color', () => {
    expect(extractBrandColor('<html></html>')).toBeNull();
  });
});
