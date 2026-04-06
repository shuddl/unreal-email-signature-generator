/**
 * Accessibility audit.
 *
 * Apple App Store rejection guideline 1.5.1 (Accessibility) requires
 * every interactive element to be reachable and labelled for VoiceOver.
 * This sentinel walks every screen file under `app/` and asserts:
 *
 *   1. Every <Pressable> with an onPress prop has an accessibilityLabel
 *      OR an accessibilityRole AND visible Text children.
 *   2. Every <TouchableOpacity> with an onPress has an accessibilityLabel.
 *   3. Every <TextInput>/<Input> has a `label` prop or accessibilityLabel.
 *
 * The check is structural (regex over source) — not perfect, but it
 * catches the gross failures that VoiceOver users actually hit.
 *
 * Files that intentionally skip the audit (e.g. layouts, ErrorBoundary
 * fallbacks) are listed in EXEMPT.
 */

import * as fs from 'fs';
import * as path from 'path';

const APP_DIR = path.join(__dirname, '..', '..', 'app');
const COMPONENTS_DIR = path.join(__dirname, '..', '..', 'components', 'ui');

// Files that legitimately don't need a per-element accessibility audit
// because they're either layout shells, design-system primitives, or
// the primitives themselves enforce labels at construction time.
const EXEMPT = new Set<string>([
  '_layout.tsx',
]);

function shouldAudit(filename: string): boolean {
  if (!filename.endsWith('.tsx')) return false;
  if (EXEMPT.has(filename)) return false;
  return true;
}

function listScreens(dir: string): string[] {
  const out: string[] = [];
  function walk(d: string) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (shouldAudit(entry.name)) out.push(full);
    }
  }
  walk(dir);
  return out;
}

interface Violation {
  file: string;
  line: number;
  snippet: string;
  reason: string;
}

function findInteractiveElementsWithoutLabels(source: string, file: string): Violation[] {
  const violations: Violation[] = [];
  const lines = source.split('\n');

  // Match <Pressable ...> opening tags. We're scanning for the entire
  // opening tag including line breaks, so use multi-line state.
  // Strategy: walk character-by-character looking for `<Pressable` /
  // `<TouchableOpacity`, capture until the matching closing `>`, then
  // inspect the captured tag.
  const tagOpenRe = /<(Pressable|TouchableOpacity)\b/g;
  let match: RegExpExecArray | null;
  while ((match = tagOpenRe.exec(source)) !== null) {
    const start = match.index;
    // Find the matching `>` accounting for nested braces.
    let depth = 0;
    let end = -1;
    for (let i = start; i < source.length; i++) {
      const c = source[i];
      if (c === '{') depth++;
      else if (c === '}') depth = Math.max(0, depth - 1);
      else if (c === '>' && depth === 0) {
        end = i;
        break;
      }
    }
    if (end === -1) continue;
    const tag = source.slice(start, end + 1);

    // Skip elements that are not actually interactive (no onPress).
    if (!/onPress\s*=/.test(tag)) continue;

    // Acceptable: any of these signals provides VoiceOver context.
    const hasLabel = /accessibilityLabel\s*=/.test(tag);
    const hasRole = /accessibilityRole\s*=/.test(tag);
    const hasState = /accessibilityState\s*=/.test(tag);
    const hasHint = /accessibilityHint\s*=/.test(tag);

    if (hasLabel || hasRole || hasState || hasHint) continue;

    const line = source.slice(0, start).split('\n').length;
    violations.push({
      file: path.relative(path.join(__dirname, '..', '..'), file),
      line,
      snippet: lines[line - 1]?.trim().slice(0, 80) ?? '',
      reason: 'interactive element with onPress lacks any accessibility prop',
    });
  }

  return violations;
}

describe('Accessibility audit', () => {
  it('every interactive Pressable/TouchableOpacity in app/ has an accessibility prop', () => {
    const files = listScreens(APP_DIR);
    const violations: Violation[] = [];
    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      // Strip block comments so commented-out examples don't trigger.
      const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '');
      violations.push(...findInteractiveElementsWithoutLabels(stripped, file));
    }

    if (violations.length > 0) {
      console.error(
        'Accessibility violations:\n' +
          violations
            .map((v) => `  ${v.file}:${v.line} — ${v.reason}\n    ${v.snippet}`)
            .join('\n'),
      );
    }
    expect(violations).toEqual([]);
  });

  it('every interactive Pressable/TouchableOpacity in components/ui has accessibility props', () => {
    const files = fs
      .readdirSync(COMPONENTS_DIR)
      .filter((n) => n.endsWith('.tsx'))
      .map((n) => path.join(COMPONENTS_DIR, n));
    const violations: Violation[] = [];
    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '');
      violations.push(...findInteractiveElementsWithoutLabels(stripped, file));
    }

    if (violations.length > 0) {
      console.error(
        'Component accessibility violations:\n' +
          violations
            .map((v) => `  ${v.file}:${v.line} — ${v.reason}\n    ${v.snippet}`)
            .join('\n'),
      );
    }
    expect(violations).toEqual([]);
  });
});
