import { renderCtaButtonBlock } from '../../../lib/html-generator/blocks/cta-button';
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
    id: 'cta-1',
    type: 'cta_button',
    enabled: true,
    order: 4,
    config,
  };
}

describe('renderCtaButtonBlock', () => {
  it('renders button with text and URL', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com/book',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('Book a Call');
    expect(html).toContain('https://example.com/book');
  });

  it('renders with only required fields (text and url)', () => {
    const block = makeBlock({
      text: 'Click Me',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('Click Me');
    expect(html).toContain('https://example.com');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  // VML/MSO conditional tests
  it('includes VML conditional for Outlook', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<v:roundrect');
    expect(html).toContain('v:roundrect>');
    expect(html).toContain('<![endif]-->');
  });

  it('VML roundrect includes href', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com/book',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    const msoSection = html.match(
      /<!--\[if mso\]>([\s\S]*?)<!\[endif\]-->/
    );
    expect(msoSection).toBeTruthy();
    expect(msoSection![1]).toContain('href="https://example.com/book"');
  });

  it('VML roundrect uses backgroundColor as fillcolor', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
      backgroundColor: '#FF5733',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    const msoSection = html.match(
      /<!--\[if mso\]>([\s\S]*?)<!\[endif\]-->/
    );
    expect(msoSection).toBeTruthy();
    expect(msoSection![1]).toContain('fillcolor="#FF5733"');
  });

  it('includes msoHide wrapper for non-Outlook section', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('<!--[if !mso]><!-->');
    expect(html).toContain('<!--<![endif]-->');
  });

  it('non-MSO section contains a table-based button', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    // Extract the non-MSO section
    const nonMsoMatch = html.match(
      /<!--\[if !mso\]><!-->([\s\S]*?)<!--<!\[endif\]-->/
    );
    expect(nonMsoMatch).toBeTruthy();
    const nonMso = nonMsoMatch![1];

    expect(nonMso).toContain('<table');
    expect(nonMso).toContain('<a ');
    expect(nonMso).toContain('href="https://example.com"');
  });

  // Styling tests
  it('applies custom backgroundColor', () => {
    const block = makeBlock({
      text: 'Click Me',
      url: 'https://example.com',
      backgroundColor: '#10B981',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('#10B981');
  });

  it('uses linkColor as default backgroundColor', () => {
    const block = makeBlock({
      text: 'Click Me',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain(defaultStyles.linkColor);
  });

  it('applies custom textColor', () => {
    const block = makeBlock({
      text: 'Click Me',
      url: 'https://example.com',
      textColor: '#1A1A1A',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('#1A1A1A');
  });

  it('defaults textColor to #ffffff', () => {
    const block = makeBlock({
      text: 'Click Me',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('#ffffff');
  });

  it('applies custom borderRadius', () => {
    const block = makeBlock({
      text: 'Click Me',
      url: 'https://example.com',
      borderRadius: 8,
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('border-radius: 8px');
  });

  it('applies custom padding', () => {
    const block = makeBlock({
      text: 'Click Me',
      url: 'https://example.com',
      paddingX: 32,
      paddingY: 14,
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('14px 32px');
  });

  // All <a> tags have inline color
  it('all <a> tags have explicit inline color style', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('style="');
      expect(link).toMatch(/color:\s*#/);
    }
  });

  it('all <a> tags have text-decoration: none', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('text-decoration: none');
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    // The VML section can have center tag but no div
    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in button text', () => {
    const block = makeBlock({
      text: '<script>alert("xss")</script> & Book',
      url: 'https://example.com',
    });
    const html = renderCtaButtonBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; Book');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      text: 'Book a Call',
      url: 'https://example.com/book',
      backgroundColor: '#2563EB',
      textColor: '#ffffff',
      borderRadius: 6,
      paddingX: 28,
      paddingY: 12,
    });
    const html = renderCtaButtonBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
