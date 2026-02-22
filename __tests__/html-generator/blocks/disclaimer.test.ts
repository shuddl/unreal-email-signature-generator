import { renderDisclaimerBlock } from '../../../lib/html-generator/blocks/disclaimer';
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
    id: 'disclaimer-1',
    type: 'disclaimer',
    enabled: true,
    order: 5,
    config,
  };
}

describe('renderDisclaimerBlock', () => {
  it('renders disclaimer text', () => {
    const block = makeBlock({
      text: 'This email is confidential and intended for the named recipient only.',
    });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain(
      'This email is confidential and intended for the named recipient only.'
    );
  });

  it('renders with only the required text field', () => {
    const block = makeBlock({ text: 'Legal disclaimer.' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('Legal disclaimer.');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('renders with custom fontSize', () => {
    const block = makeBlock({ text: 'Small text', fontSize: 10 });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('10px');
  });

  it('uses default small font size (11px) when fontSize is not specified', () => {
    const block = makeBlock({ text: 'Default size text' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('11px');
  });

  it('renders with custom color', () => {
    const block = makeBlock({ text: 'Colored text', color: '#333333' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('#333333');
  });

  it('uses default gray color when not specified', () => {
    const block = makeBlock({ text: 'Gray text' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('#94a3b8');
  });

  it('renders with custom maxWidth', () => {
    const block = makeBlock({ text: 'Narrow text', maxWidth: 400 });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('400');
  });

  it('escapes HTML in user text', () => {
    const block = makeBlock({
      text: '<script>alert("xss")</script> & more <b>bold</b>',
    });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; more');
    expect(html).toContain('&lt;b&gt;');
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({ text: 'Test disclaimer' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({ text: 'Test disclaimer' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('uses inline styles on all styled elements', () => {
    const block = makeBlock({ text: 'Test disclaimer' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    // Every <td should have a style attribute
    const tdMatches = html.match(/<td[^>]*>/g) || [];
    expect(tdMatches.length).toBeGreaterThan(0);
    for (const td of tdMatches) {
      expect(td).toContain('style="');
    }
  });

  it('uses the fontFamily from GlobalStyles', () => {
    const block = makeBlock({ text: 'Font test' });
    const html = renderDisclaimerBlock(block, defaultStyles);

    expect(html).toContain('Arial, Helvetica, sans-serif');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      text: 'This email and any attachments are confidential.',
      fontSize: 11,
      color: '#94a3b8',
      maxWidth: 500,
    });
    const html = renderDisclaimerBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
