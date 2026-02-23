import { renderQrCodeBlock } from '../../../lib/html-generator/blocks/qr-code';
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
    id: 'qr-1',
    type: 'qr_code',
    enabled: true,
    order: 5,
    config,
  };
}

describe('renderQrCodeBlock', () => {
  it('renders QR code with all fields', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
      size: 150,
      foregroundColor: '#000000',
      backgroundColor: '#FFFFFF',
      altText: 'Scan to visit website',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    expect(html).toContain('src="https://cdn.example.com/qr/abc123.png"');
    expect(html).toContain('width="150"');
    expect(html).toContain('height="150"');
    expect(html).toContain('alt="Scan to visit website"');
  });

  it('renders with only required fields (dataUrl)', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    expect(html).toContain('src="https://cdn.example.com/qr/abc123.png"');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('defaults size to 120', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    expect(html).toContain('width="120"');
    expect(html).toContain('height="120"');
  });

  it('defaults altText to "QR Code"', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    expect(html).toContain('alt="QR Code"');
  });

  it('every <img> has alt attribute', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/alt="/);
    }
  });

  it('every <img> has explicit width and height', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/width="/);
      expect(img).toMatch(/height="/);
    }
  });

  it('every <img> has display:block and border:0', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/display:\s*block/);
      expect(img).toMatch(/border:\s*0/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in altText', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
      altText: 'Scan "this" & visit',
    });
    const html = renderQrCodeBlock(block, defaultStyles);

    expect(html).toContain('&quot;this&quot;');
    expect(html).toContain('&amp; visit');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      dataUrl: 'https://cdn.example.com/qr/abc123.png',
      size: 150,
      foregroundColor: '#000000',
      backgroundColor: '#FFFFFF',
      altText: 'Scan to visit website',
    });
    const html = renderQrCodeBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
