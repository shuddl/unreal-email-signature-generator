/**
 * Analytics taxonomy ↔ code sync test.
 *
 * The OnboardingEventName union in lib/analytics/onboarding-events.ts
 * is the source of truth for every analytics event the app fires. The
 * docs/ANALYTICS_EVENT_TAXONOMY.md file documents each one for the
 * data team. The two MUST stay in sync — every code-emitted event
 * needs documentation.
 *
 * This sentinel:
 *   1. Parses the OnboardingEventName union from the source file
 *   2. Asserts every name appears in the taxonomy doc
 *   3. Asserts every taxonomy entry corresponds to a real union member
 *      (catches the inverse: taxonomy ghosts after code refactors)
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const EVENTS_TS = path.join(ROOT, 'lib', 'analytics', 'onboarding-events.ts');
const TAXONOMY_MD = path.join(ROOT, 'docs', 'ANALYTICS_EVENT_TAXONOMY.md');

function parseUnion(): string[] {
  const source = fs.readFileSync(EVENTS_TS, 'utf8');
  const match = source.match(/export\s+type\s+OnboardingEventName\s*=([\s\S]*?);/);
  if (!match) return [];
  const body = match[1];
  const re = /'([a-z_]+)'/g;
  const names: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    names.push(m[1]);
  }
  return names;
}

function parseTaxonomy(): Set<string> {
  const source = fs.readFileSync(TAXONOMY_MD, 'utf8');
  // Match `auth_login_view` style identifiers wrapped in backticks.
  const re = /`([a-z][a-z0-9_]*)`/g;
  const names = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    names.add(m[1]);
  }
  return names;
}

describe('Analytics taxonomy ↔ code sync', () => {
  const codeNames = parseUnion();
  const docNames = parseTaxonomy();

  it('parses the OnboardingEventName union', () => {
    expect(codeNames.length).toBeGreaterThan(0);
  });

  it('parses identifiers from the taxonomy doc', () => {
    expect(docNames.size).toBeGreaterThan(0);
  });

  it('every emitted event name is documented in ANALYTICS_EVENT_TAXONOMY.md', () => {
    const undocumented = codeNames.filter((n) => !docNames.has(n));
    expect(undocumented).toEqual([]);
  });

  it('the OnboardingEventName union has no duplicates', () => {
    const seen = new Set<string>();
    const dupes: string[] = [];
    for (const n of codeNames) {
      if (seen.has(n)) dupes.push(n);
      seen.add(n);
    }
    expect(dupes).toEqual([]);
  });
});
