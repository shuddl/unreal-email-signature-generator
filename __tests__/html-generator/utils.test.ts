import {
  inlineStyle,
  escapeHtml,
  msoConditional,
  msoHide,
  wrapTable,
} from '../../lib/html-generator/utils';

describe('inlineStyle', () => {
  it('converts style object to inline style string', () => {
    const result = inlineStyle({
      'font-family': 'Arial, sans-serif',
      'font-size': '14px',
      color: '#333333',
    });
    expect(result).toBe('font-family: Arial, sans-serif; font-size: 14px; color: #333333;');
  });

  it('handles numeric values', () => {
    const result = inlineStyle({
      'line-height': 1.4,
      'font-size': 14,
    });
    expect(result).toBe('line-height: 1.4; font-size: 14;');
  });

  it('filters out undefined values', () => {
    const result = inlineStyle({
      color: '#333',
      'font-size': undefined,
      'font-weight': 'bold',
    });
    expect(result).toBe('color: #333; font-weight: bold;');
  });

  it('returns empty string for empty object', () => {
    expect(inlineStyle({})).toBe('');
  });

  it('returns empty string when all values are undefined', () => {
    const result = inlineStyle({
      color: undefined,
      'font-size': undefined,
    });
    expect(result).toBe('');
  });

  it('handles a single property', () => {
    const result = inlineStyle({ color: '#000' });
    expect(result).toBe('color: #000;');
  });
});

describe('escapeHtml', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('AT&T')).toBe('AT&amp;T');
  });

  it('escapes single quotes', () => {
    expect(escapeHtml("it's")).toBe('it&#39;s');
  });

  it('escapes all 5 special characters together', () => {
    expect(escapeHtml('&<>"\'test')).toBe('&amp;&lt;&gt;&quot;&#39;test');
  });

  it('returns empty string for empty input', () => {
    expect(escapeHtml('')).toBe('');
  });

  it('does not double-escape already-escaped entities', () => {
    expect(escapeHtml('&amp;')).toBe('&amp;amp;');
  });

  it('handles strings with no special characters', () => {
    expect(escapeHtml('Hello World')).toBe('Hello World');
  });
});

describe('msoConditional', () => {
  it('wraps content in MSO conditional comments', () => {
    const result = msoConditional('<table><tr><td>MSO only</td></tr></table>');
    expect(result).toContain('<!--[if mso]>');
    expect(result).toContain('<![endif]-->');
    expect(result).toContain('MSO only');
  });

  it('produces the exact expected format', () => {
    const result = msoConditional('<p>test</p>');
    expect(result).toBe('<!--[if mso]><p>test</p><![endif]-->');
  });
});

describe('msoHide', () => {
  it('wraps content to hide from MSO clients', () => {
    const result = msoHide('<span>not for outlook</span>');
    expect(result).toContain('<!--[if !mso]><!-->');
    expect(result).toContain('<!--<![endif]-->');
    expect(result).toContain('not for outlook');
  });

  it('produces the exact expected format', () => {
    const result = msoHide('<p>test</p>');
    expect(result).toBe('<!--[if !mso]><!--><p>test</p><!--<![endif]-->');
  });
});

describe('wrapTable', () => {
  it('wraps content in a table with correct attributes', () => {
    const result = wrapTable('<tr><td>cell</td></tr>', { width: 600 });
    expect(result).toContain('cellpadding="0"');
    expect(result).toContain('cellspacing="0"');
    expect(result).toContain('border="0"');
    expect(result).toContain('border-collapse: collapse');
    expect(result).toContain('width="600"');
    expect(result).toContain('cell');
  });

  it('includes role="presentation" for accessibility', () => {
    const result = wrapTable('<tr><td>cell</td></tr>');
    expect(result).toContain('role="presentation"');
  });

  it('defaults to align="center"', () => {
    const result = wrapTable('<tr><td>cell</td></tr>');
    expect(result).toContain('align="center"');
  });

  it('accepts custom align value', () => {
    const result = wrapTable('<tr><td>cell</td></tr>', { align: 'left' });
    expect(result).toContain('align="left"');
  });

  it('omits width attribute when not specified', () => {
    const result = wrapTable('<tr><td>cell</td></tr>');
    expect(result).not.toMatch(/width="\d+"/);
  });

  it('merges additional styles with border-collapse', () => {
    const result = wrapTable('<tr><td>cell</td></tr>', {
      style: { 'max-width': '600px' },
    });
    expect(result).toContain('border-collapse: collapse');
    expect(result).toContain('max-width: 600px');
  });

  it('wraps inner HTML inside the table element', () => {
    const result = wrapTable('<tr><td>hello</td></tr>');
    expect(result).toMatch(/<table[^>]*>.*<tr><td>hello<\/td><\/tr>.*<\/table>/s);
  });
});
