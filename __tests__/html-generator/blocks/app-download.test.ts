import { renderAppDownloadBlock } from '../../../lib/html-generator/blocks/app-download';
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
    id: 'app-dl-1',
    type: 'app_download',
    enabled: true,
    order: 7,
    config,
  };
}

describe('renderAppDownloadBlock', () => {
  it('renders both badges with all fields', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
      appStoreBadgeUrl: 'https://cdn.example.com/app-store.png',
      playStoreBadgeUrl: 'https://cdn.example.com/google-play.png',
      badgeHeight: 45,
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('href="https://apps.apple.com/app/myapp"');
    expect(html).toContain('href="https://play.google.com/store/apps/myapp"');
    expect(html).toContain('src="https://cdn.example.com/app-store.png"');
    expect(html).toContain('src="https://cdn.example.com/google-play.png"');
    expect(html).toContain('height="45"');
  });

  it('renders with only appStoreUrl (no playStoreUrl)', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('https://apps.apple.com/app/myapp');
    expect(html).toContain('Download on the App Store');
    expect(html).not.toContain('Google Play');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('renders with only playStoreUrl (no appStoreUrl)', () => {
    const block = makeBlock({
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('https://play.google.com/store/apps/myapp');
    expect(html).toContain('Get it on Google Play');
    expect(html).not.toContain('App Store');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('renders both badges with default URLs when no badge URLs provided', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('https://cdn.emailsiggy.app/badges/app-store.png');
    expect(html).toContain('https://cdn.emailsiggy.app/badges/google-play.png');
  });

  it('defaults badgeHeight to 40', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('height="40"');
  });

  it('only renders App Store badge when appStoreUrl is provided', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBe(1);
    expect(html).toContain('Download on the App Store');
  });

  it('only renders Play Store badge when playStoreUrl is provided', () => {
    const block = makeBlock({
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBe(1);
    expect(html).toContain('Get it on Google Play');
  });

  it('renders two badges side by side when both URLs provided', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBe(2);
  });

  it('adds padding between badges when both are present', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('padding-right: 8px');
  });

  it('every <img> has alt attribute', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/alt="/);
    }
  });

  it('every <img> has explicit height', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/height="/);
    }
  });

  it('every <img> has display:block and border:0', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/display:\s*block/);
      expect(img).toMatch(/border:\s*0/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('all <a> tags have text-decoration: none', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('text-decoration: none');
    }
  });

  it('escapes HTML in URLs', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app?id=123&ref=sig',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);

    expect(html).toContain('href="https://apps.apple.com/app?id=123&amp;ref=sig"');
  });

  it('matches snapshot with both badges', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
      playStoreUrl: 'https://play.google.com/store/apps/myapp',
      badgeHeight: 45,
    });
    const html = renderAppDownloadBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });

  it('matches snapshot with only App Store badge', () => {
    const block = makeBlock({
      appStoreUrl: 'https://apps.apple.com/app/myapp',
    });
    const html = renderAppDownloadBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
