import { renderCountdownBlock } from '../../../lib/html-generator/blocks/countdown';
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
    id: 'countdown-1',
    type: 'countdown',
    enabled: true,
    order: 11,
    config,
  };
}

describe('renderCountdownBlock', () => {
  it('renders countdown with all fields', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
      label: 'Sale ends soon!',
      altText: 'Time remaining',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).toContain('src="https://worker.example.com/countdown/abc123.png"');
    expect(html).toContain('alt="Time remaining"');
    expect(html).toContain('Sale ends soon!');
  });

  it('renders with only required fields (imageUrl + targetDate)', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).toContain('src="https://worker.example.com/countdown/abc123.png"');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('defaults altText to "Countdown timer"', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).toContain('alt="Countdown timer"');
  });

  it('image has width attribute of 200', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).toContain('width="200"');
  });

  it('does not render label row when label is absent', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    // Should only have one <tr> (for the image)
    const trCount = (html.match(/<tr>/g) || []).length;
    expect(trCount).toBe(1);
  });

  it('renders label row when label is provided', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
      label: 'Hurry up!',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    const trCount = (html.match(/<tr>/g) || []).length;
    expect(trCount).toBe(2);
    expect(html).toContain('Hurry up!');
  });

  it('uses secondaryColor for label text', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
      label: 'Ends soon',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).toContain(defaultStyles.secondaryColor);
  });

  it('every <img> has alt attribute', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/alt="/);
    }
  });

  it('every <img> has display:block and border:0', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/display:\s*block/);
      expect(img).toMatch(/border:\s*0/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
      label: 'Test',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in label and altText', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
      label: '<b>Ends</b> & soon',
      altText: '"Timer" <img>',
    });
    const html = renderCountdownBlock(block, defaultStyles);

    expect(html).not.toContain('<b>Ends</b>');
    expect(html).toContain('&lt;b&gt;Ends&lt;/b&gt;');
    expect(html).toContain('&amp; soon');
    expect(html).toContain('&quot;Timer&quot;');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      imageUrl: 'https://worker.example.com/countdown/abc123.png',
      targetDate: '2026-12-31T00:00:00Z',
      label: 'Sale ends soon!',
      altText: 'Time remaining',
    });
    const html = renderCountdownBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
