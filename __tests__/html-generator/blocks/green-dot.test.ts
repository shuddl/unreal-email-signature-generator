import { renderGreenDotBlock } from '../../../lib/html-generator/blocks/green-dot';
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
    id: 'green-dot-1',
    type: 'green_dot',
    enabled: true,
    order: 12,
    config,
  };
}

describe('renderGreenDotBlock', () => {
  it('renders green dot with all fields', () => {
    const block = makeBlock({
      color: 'green',
      label: 'Online now',
      linkUrl: 'https://calendly.com/me',
    });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('#22c55e');
    expect(html).toContain('Online now');
    expect(html).toContain('href="https://calendly.com/me"');
  });

  it('renders with only required fields (empty config)', () => {
    const block = makeBlock({});
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
    // Defaults to green color + "Available" label
    expect(html).toContain('#22c55e');
    expect(html).toContain('Available');
  });

  // -- VML for MSO --
  it('includes VML conditional for MSO (Outlook)', () => {
    const block = makeBlock({ color: 'green' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<![endif]-->');
    expect(html).toContain('v:oval');
    expect(html).toContain('urn:schemas-microsoft-com:vml');
  });

  it('includes CSS fallback for non-MSO clients', () => {
    const block = makeBlock({ color: 'green' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('<!--[if !mso]><!-->');
    expect(html).toContain('<!--<![endif]-->');
    expect(html).toContain('border-radius: 50%');
  });

  // -- Color mapping --
  it('maps green to #22c55e', () => {
    const block = makeBlock({ color: 'green' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('#22c55e');
  });

  it('maps amber to #f59e0b', () => {
    const block = makeBlock({ color: 'amber' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('#f59e0b');
  });

  it('maps red to #ef4444', () => {
    const block = makeBlock({ color: 'red' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('#ef4444');
  });

  it('defaults to green (#22c55e) when color is not provided', () => {
    const block = makeBlock({});
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('#22c55e');
  });

  // -- Default labels per color --
  it('defaults label to "Available" for green', () => {
    const block = makeBlock({ color: 'green' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('Available');
  });

  it('defaults label to "Busy" for amber', () => {
    const block = makeBlock({ color: 'amber' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('Busy');
  });

  it('defaults label to "Unavailable" for red', () => {
    const block = makeBlock({ color: 'red' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('Unavailable');
  });

  it('uses custom label when provided', () => {
    const block = makeBlock({ color: 'green', label: 'Ready to chat' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('Ready to chat');
    expect(html).not.toContain('Available');
  });

  // -- Link wrapper --
  it('wraps output in <a> tag when linkUrl is provided', () => {
    const block = makeBlock({
      color: 'green',
      linkUrl: 'https://calendly.com/me',
    });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('<a ');
    expect(html).toContain('href="https://calendly.com/me"');
    expect(html).toContain('text-decoration: none');
  });

  it('does NOT wrap in <a> tag when linkUrl is absent', () => {
    const block = makeBlock({ color: 'green' });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).not.toContain('<a ');
    expect(html).not.toContain('</a>');
  });

  // -- Standard email HTML checks --
  it('contains no <div> elements', () => {
    const block = makeBlock({
      color: 'amber',
      label: 'In a meeting',
      linkUrl: 'https://example.com',
    });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({});
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in label', () => {
    const block = makeBlock({
      color: 'green',
      label: '<script>alert("xss")</script> & "available"',
    });
    const html = renderGreenDotBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; &quot;available&quot;');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      color: 'amber',
      label: 'In a meeting',
      linkUrl: 'https://calendly.com/me',
    });
    const html = renderGreenDotBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
