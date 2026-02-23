import { renderContactBlock } from '../../../lib/html-generator/blocks/contact';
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
    id: 'contact-1',
    type: 'contact',
    enabled: true,
    order: 1,
    config,
  };
}

describe('renderContactBlock', () => {
  it('renders all contact fields', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      address: '123 Main St, Springfield, IL',
      fax: '+15550199',
      website: 'https://example.com',
    });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('+15550123');
    expect(html).toContain('test@example.com');
    expect(html).toContain('123 Main St, Springfield, IL');
    expect(html).toContain('+15550199');
    expect(html).toContain('example.com');
  });

  it('renders with only phone field', () => {
    const block = makeBlock({ phone: '+15550123' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('+15550123');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('renders with only email field', () => {
    const block = makeBlock({ email: 'test@example.com' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('test@example.com');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  // Link protocol tests
  it('phone uses tel: protocol', () => {
    const block = makeBlock({ phone: '+15550123' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('href="tel:+15550123"');
  });

  it('email uses mailto: protocol', () => {
    const block = makeBlock({ email: 'test@example.com' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('href="mailto:test@example.com"');
  });

  it('website is a clickable link', () => {
    const block = makeBlock({ website: 'https://example.com' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('<a ');
  });

  it('website display text strips protocol', () => {
    const block = makeBlock({ website: 'https://www.example.com/path' });
    const html = renderContactBlock(block, defaultStyles);

    // Display text should not start with https://
    // The href should still have the full URL
    expect(html).toContain('href="https://www.example.com/path"');
    // Display text should be stripped
    expect(html).toContain('www.example.com/path');
    // But the display text itself should not have protocol
    const displayTextMatch = html.match(/>([^<]*example\.com[^<]*)</);
    expect(displayTextMatch).toBeTruthy();
    expect(displayTextMatch![1]).not.toMatch(/^https?:\/\//);
  });

  it('address is plain text (not linked)', () => {
    const block = makeBlock({ address: '123 Main St' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('123 Main St');
    // Address should not be a link
    expect(html).not.toContain('href=');
  });

  it('fax is plain text prefixed with Fax:', () => {
    const block = makeBlock({ fax: '+15550199' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('Fax:');
    expect(html).toContain('+15550199');
    // Fax should not be a link
    const aTagMatches = html.match(/<a [^>]*>/g) || [];
    for (const tag of aTagMatches) {
      expect(tag).not.toContain('+15550199');
    }
  });

  // Layout tests
  it('horizontal layout puts items in a single row', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      layout: 'horizontal',
    });
    const html = renderContactBlock(block, defaultStyles);

    // In horizontal layout, items are in the same <tr>
    const trMatches = html.match(/<tr[^>]*>/g) || [];
    // Should have just one content row
    expect(trMatches.length).toBe(1);
  });

  it('horizontal layout uses divider between items', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      layout: 'horizontal',
    });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('|');
  });

  it('horizontal layout uses custom divider', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      layout: 'horizontal',
      divider: ' - ',
    });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain(' - ');
  });

  it('vertical layout stacks items in separate rows', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      layout: 'vertical',
    });
    const html = renderContactBlock(block, defaultStyles);

    // In vertical layout, each item should be in its own <tr>
    const trMatches = html.match(/<tr[^>]*>/g) || [];
    expect(trMatches.length).toBeGreaterThanOrEqual(2);
  });

  it('shows text icons when showIcons is true', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      website: 'https://example.com',
      address: '123 Main St',
      fax: '+15550199',
      showIcons: true,
    });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('P:');
    expect(html).toContain('E:');
    expect(html).toContain('W:');
    expect(html).toContain('A:');
    expect(html).toContain('F:');
  });

  it('does not show icons when showIcons is false or omitted', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
    });
    const html = renderContactBlock(block, defaultStyles);

    // Should not have the icon prefixes for phone and email
    // (excluding "Fax:" which is always there for fax)
    expect(html).not.toMatch(/\bP:/);
    expect(html).not.toMatch(/\bE:/);
  });

  // All <a> tags have inline color
  it('all <a> tags have explicit inline color style', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      website: 'https://example.com',
    });
    const html = renderContactBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('style="');
      expect(link).toMatch(/color:\s*#/);
    }
  });

  it('all <a> tags have text-decoration: none', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      website: 'https://example.com',
    });
    const html = renderContactBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('text-decoration: none');
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      address: '123 Main St',
      fax: '+15550199',
      website: 'https://example.com',
    });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({ phone: '+15550123' });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in user text', () => {
    const block = makeBlock({
      phone: '+15550123',
      address: '<script>alert("xss")</script> & 123 Main St',
      fax: '<b>555</b>',
    });
    const html = renderContactBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; 123 Main St');
    expect(html).toContain('&lt;b&gt;555&lt;/b&gt;');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      phone: '+15550123',
      email: 'test@example.com',
      address: '123 Main St, Springfield, IL',
      fax: '+15550199',
      website: 'https://example.com',
      layout: 'horizontal',
      showIcons: true,
      divider: '|',
    });
    const html = renderContactBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
