/**
 * Design system contract test.
 *
 * Asserts every primitive in components/ui/ holds up its end of the
 * accessibility + API contract that the rest of the app depends on:
 *
 *   1. `Button` requires a `label` prop and renders `accessibilityRole="button"`.
 *   2. `Input` requires a `label` prop AND forwards it to the underlying
 *      `<TextInput>` as `accessibilityLabel` (the visual `<Text>` above is
 *      decorative — VoiceOver needs the input to have its own label).
 *   3. `ListItem` requires a `title` prop and is `accessibilityRole="button"`.
 *   4. `ScreenHeader` back button is `accessibilityRole="button"`.
 *   5. `Card` propagates `accessibilityLabel` when `onPress` is provided.
 *   6. Every primitive is exported from components/ui/index.ts.
 */

import * as fs from 'fs';
import * as path from 'path';

const UI_DIR = path.join(__dirname, '..', '..', 'components', 'ui');

function read(name: string): string {
  return fs.readFileSync(path.join(UI_DIR, `${name}.tsx`), 'utf8');
}

describe('Design system contract', () => {
  describe('Button', () => {
    const source = read('Button');

    it('declares a required label prop', () => {
      expect(source).toMatch(/label:\s*string/);
    });

    it('renders accessibilityRole="button"', () => {
      expect(source).toMatch(/accessibilityRole=["']button["']/);
    });

    it('renders the label inside a Text element', () => {
      expect(source).toMatch(/<Text/);
      expect(source).toMatch(/normalizedLabel|label/);
    });
  });

  describe('Input', () => {
    const source = read('Input');

    it('declares a required label prop', () => {
      expect(source).toMatch(/label:\s*string/);
    });

    it('forwards label as accessibilityLabel to the underlying TextInput', () => {
      // The visual <Text> above the input is decorative — the actual
      // <TextInput> needs accessibilityLabel for VoiceOver to announce
      // "<label>, text field" instead of "text field".
      expect(source).toMatch(/accessibilityLabel/);
      // Make sure it's actually passed to a TextInput, not just declared.
      const textInputBlock = source.match(/<TextInput[\s\S]*?\/>/);
      expect(textInputBlock).not.toBeNull();
      expect(textInputBlock?.[0]).toMatch(/accessibilityLabel/);
    });

    it('exposes an error prop and surfaces it inline', () => {
      expect(source).toMatch(/error\?:\s*string/);
      expect(source).toMatch(/styles\.error/);
    });
  });

  describe('ListItem', () => {
    const source = read('ListItem');

    it('declares a required title prop', () => {
      expect(source).toMatch(/title:\s*string/);
    });

    it('renders accessibilityRole="button"', () => {
      expect(source).toMatch(/accessibilityRole=["']button["']/);
    });

    it('builds an accessibilityLabel from the title', () => {
      expect(source).toMatch(/accessibilityLabel=/);
    });
  });

  describe('ScreenHeader', () => {
    const source = read('ScreenHeader');

    it('back button is accessibilityRole="button"', () => {
      // Find the showBack section.
      const idx = source.indexOf('showBack &&');
      expect(idx).toBeGreaterThan(-1);
      const slice = source.slice(idx, idx + 600);
      expect(slice).toMatch(/accessibilityRole=["']button["']/);
    });

    it('title is accessibilityRole="header"', () => {
      expect(source).toMatch(/accessibilityRole=["']header["']/);
    });
  });

  describe('Card', () => {
    const source = read('Card');

    it('accepts an accessibilityLabel prop and forwards it when interactive', () => {
      expect(source).toMatch(/accessibilityLabel/);
      // Must appear inside the Pressable branch.
      const pressableIdx = source.indexOf('<Pressable');
      expect(pressableIdx).toBeGreaterThan(-1);
      const slice = source.slice(pressableIdx, pressableIdx + 600);
      expect(slice).toMatch(/accessibilityLabel/);
    });
  });

  describe('exports', () => {
    const indexSource = fs.readFileSync(path.join(UI_DIR, 'index.ts'), 'utf8');

    it.each([
      'Text',
      'Button',
      'Input',
      'Card',
      'Divider',
      'Stat',
      'EmptyState',
      'ScreenHeader',
      'ListItem',
      'StatusBanner',
    ])('exports %s from index.ts', (name) => {
      expect(indexSource).toMatch(new RegExp(`export\\s*\\{\\s*${name}\\s*\\}`));
    });

    it('every .tsx file in components/ui is exported from index.ts', () => {
      const onDisk = fs
        .readdirSync(UI_DIR)
        .filter((n) => n.endsWith('.tsx'))
        .map((n) => n.replace(/\.tsx$/, ''))
        .sort();
      const exported: string[] = [];
      const re = /export\s*\{\s*([A-Z][A-Za-z0-9]*)\s*\}/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(indexSource)) !== null) {
        exported.push(m[1]);
      }
      expect(exported.sort()).toEqual(onDisk);
    });
  });
});
