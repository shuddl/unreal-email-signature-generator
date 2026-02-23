import { generateSignatureHTML } from '../../lib/html-generator';
import {
  verticalConfig,
  horizontalConfig,
  hybridConfig,
  twoColumnConfig,
  cardConfig,
} from './fixtures';

const configs = [
  ['vertical', verticalConfig],
  ['horizontal', horizontalConfig],
  ['hybrid', hybridConfig],
  ['two_column', twoColumnConfig],
  ['card', cardConfig],
] as const;

describe.each(configs)('HTML validation — %s layout', (name, config) => {
  let html: string;

  beforeAll(() => {
    html = generateSignatureHTML(config).html;
  });

  it('Rule 1: No <div> elements', () => {
    expect(html).not.toMatch(/<div[\s>]/i);
  });

  it('Rule 1: No flexbox or grid', () => {
    expect(html).not.toMatch(/display:\s*flex/i);
    expect(html).not.toMatch(/display:\s*grid/i);
  });

  it('Rule 2: No <style> tags', () => {
    expect(html).not.toMatch(/<style[\s>]/i);
  });

  it('Rule 2: No class attributes', () => {
    expect(html).not.toMatch(/\sclass="/i);
  });

  it('Rule 7: Outer container has explicit width', () => {
    expect(html).toMatch(/width="\d+"/);
  });

  it('Rule 8: Tables have border-collapse', () => {
    const tables = html.match(/<table[^>]+>/gi) || [];
    tables.forEach((table) => {
      expect(table).toContain('border-collapse');
    });
  });

  it('Rule 9: Tables have cellpadding="0" and cellspacing="0"', () => {
    const tables = html.match(/<table[^>]+>/gi) || [];
    tables.forEach((table) => {
      expect(table).toContain('cellpadding="0"');
      expect(table).toContain('cellspacing="0"');
    });
  });

  it('Rule 10: All <a> tags with style have inline color', () => {
    const links = html.match(/<a[^>]+>/gi) || [];
    links.forEach((link) => {
      if (link.includes('style=')) {
        expect(link).toMatch(/color:\s*#[0-9a-fA-F]+/);
      }
    });
  });

  it('Rule 11: All <img> tags have alt attribute', () => {
    const images = html.match(/<img[^>]+>/gi) || [];
    images.forEach((img) => {
      expect(img).toMatch(/alt="/);
    });
  });

  it('Rule 12: Max width 600px', () => {
    expect(html).toContain('width="600"');
  });

  it('Rule 16: Contains data-ogsb for dark mode', () => {
    expect(html).toContain('data-ogsb');
  });
});
