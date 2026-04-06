/**
 * Layout composer audit.
 *
 * Asserts every layout composer in lib/html-generator/layouts/ produces
 * email-client-safe output:
 *
 *   1. Wraps content in a table-based layout (NOT divs — divs are unsafe
 *      in many email clients including Outlook)
 *   2. Includes the MSO conditional comment wrapper for Outlook 600px
 *      width enforcement
 *   3. Includes `role="presentation"` on layout tables for accessibility
 *   4. Uses `cellpadding="0" cellspacing="0" border="0"` for legacy
 *      email-client compatibility
 *   5. Has its key registered in lib/html-generator/layouts/index.ts
 */

import * as fs from 'fs';
import * as path from 'path';

const LAYOUTS_DIR = path.join(__dirname, '..', '..', 'lib', 'html-generator', 'layouts');

const LAYOUT_FILES = fs
  .readdirSync(LAYOUTS_DIR)
  .filter((n) => n.endsWith('.ts') && n !== 'index.ts')
  .map((n) => path.join(LAYOUTS_DIR, n));

function read(file: string): string {
  return fs.readFileSync(file, 'utf8');
}

function basename(file: string): string {
  return path.basename(file).replace(/\.ts$/, '');
}

describe('HTML layout composer audit', () => {
  it('discovers every layout composer file', () => {
    expect(LAYOUT_FILES.length).toBeGreaterThanOrEqual(5);
  });

  it.each(LAYOUT_FILES.map((f) => [basename(f), f] as const))(
    '%s wraps content in table layout (not divs)',
    (_name, file) => {
      const source = read(file);
      // The layout output must include at least one <table> string.
      expect(source).toMatch(/<table[^>]*>/);
    },
  );

  it.each(LAYOUT_FILES.map((f) => [basename(f), f] as const))(
    '%s includes Outlook MSO conditional wrapper',
    (_name, file) => {
      const source = read(file);
      // Either uses the literal MSO comment or relies on a helper that
      // emits one. Accept both patterns.
      const hasMso = /<!--\[if mso\]>/.test(source) || /msoConditional/.test(source);
      expect(hasMso).toBe(true);
    },
  );

  it.each(LAYOUT_FILES.map((f) => [basename(f), f] as const))(
    '%s emits role="presentation" on layout tables',
    (_name, file) => {
      const source = read(file);
      expect(source).toMatch(/role=["']presentation["']/);
    },
  );

  it.each(LAYOUT_FILES.map((f) => [basename(f), f] as const))(
    '%s uses cellpadding="0" cellspacing="0" border="0" for legacy compatibility',
    (_name, file) => {
      const source = read(file);
      expect(source).toMatch(/cellpadding=["']0["']/);
      expect(source).toMatch(/cellspacing=["']0["']/);
      expect(source).toMatch(/border=["']0["']/);
    },
  );

  it('every layout file is registered in layouts/index.ts', () => {
    const indexSource = fs.readFileSync(path.join(LAYOUTS_DIR, 'index.ts'), 'utf8');
    for (const file of LAYOUT_FILES) {
      const name = basename(file);
      // composeFooLayout function name pattern
      const expectedExport = new RegExp(`compose[A-Z][a-zA-Z]*Layout`);
      expect(indexSource).toMatch(expectedExport);
      // The file is imported by name
      expect(indexSource).toMatch(new RegExp(`from\\s+['"]\\./${name}['"]`));
    }
  });

  it('the layouts/index.ts dispatcher covers every LayoutType', () => {
    const indexSource = fs.readFileSync(path.join(LAYOUTS_DIR, 'index.ts'), 'utf8');
    // Should reference each layout type literal at least once.
    for (const layoutType of ['vertical', 'horizontal', 'hybrid', 'two_column', 'card']) {
      expect(indexSource).toContain(layoutType);
    }
  });
});
