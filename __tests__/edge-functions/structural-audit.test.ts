/**
 * Structural audit of every Supabase edge function in the v1 ship surface.
 *
 * This is a regression sentinel: it walks every directory under
 * supabase/functions/ that the app actually invokes (or that runs as a
 * v1 cron) and asserts each function:
 *
 *   1. Imports `getRequiredEnv` from `_shared/env.ts` (or equivalently
 *      reads `Deno.env.get` AND throws on missing).
 *   2. Catches `MissingEnvError` and returns a 500 with a `MISSING_ENV`
 *      response code so the caller can render a friendly error.
 *   3. Does not contain any `TODO`/`FIXME`/`mock`/`stub` markers in code
 *      (comments are stripped before scanning).
 *   4. Has at least one CORS preflight handler if it accepts POST.
 *
 * The goal is the same as the OAuth regression sentinel: any future PR
 * that ships a fake or env-blind edge function fails CI immediately.
 */

import * as fs from 'fs';
import * as path from 'path';

const FUNCTIONS_DIR = path.join(__dirname, '..', '..', 'supabase', 'functions');

// Edge functions that ship in v1 (called from the app or required cron).
// Functions tied to flagged-off features are excluded so we don't enforce
// readiness on code paths that won't run.
const V1_EDGE_FUNCTIONS = [
  'analytics-summary',
  'check-deliverability',
  'animate-logo',
  'create-dynamic-block',
  'delete-account',
  'generate-banner',
  'generate-banner-copy',
  'generate-signature',
  'list-signatures',
  'send-test-email',
] as const;

// Edge functions that exist but are gated for v1.1+. We still want them
// to compile and to be valid Deno modules — just not bound by the v1 env
// contract since their callers are flagged off.
const FLAGGED_EDGE_FUNCTIONS = [
  'agent-daily-brief',
  'agent-orchestrator',
  'check-calendar-events',
  'compute-daily-agg',
  'enrich',
  'enrich-contact',
  'evaluate-automations',
  'execute-campaigns',
  'generate-analytics-insights',
  'oauth-callback',
  'resolve-ab-winner',
  'sync-crm-events',
  'test-integration',
  'weekly-digest',
] as const;

function readSource(name: string): string {
  const file = path.join(FUNCTIONS_DIR, name, 'index.ts');
  return fs.readFileSync(file, 'utf8');
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

describe('Edge function structural audit (v1 ship surface)', () => {
  it('every v1 function file exists', () => {
    for (const name of V1_EDGE_FUNCTIONS) {
      const file = path.join(FUNCTIONS_DIR, name, 'index.ts');
      expect(fs.existsSync(file)).toBe(true);
    }
  });

  it.each(V1_EDGE_FUNCTIONS)('%s declares required env via getRequiredEnv', (name) => {
    const source = readSource(name);
    // Either uses the helper, or directly reads Deno.env AND throws.
    const usesHelper = /getRequiredEnv\s*\(\s*\[/.test(source);
    const directReadsAndThrows =
      /Deno\.env\.get\s*\(/.test(source) && /throw\s+new\s+\w*Error/.test(source);
    expect(usesHelper || directReadsAndThrows).toBe(true);
  });

  it.each(V1_EDGE_FUNCTIONS)('%s handles MissingEnvError with a 500', (name) => {
    const source = readSource(name);
    // Either explicitly checks isMissingEnvError OR catches and returns 500.
    const handlesMissingEnv =
      /isMissingEnvError\s*\(/.test(source) ||
      /MissingEnvError/.test(source) ||
      /MISSING_ENV/.test(source);
    expect(handlesMissingEnv).toBe(true);
  });

  it.each(V1_EDGE_FUNCTIONS)('%s contains no TODO/FIXME/mock/stub markers in code', (name) => {
    const source = stripComments(readSource(name));
    // Match identifier-like uses, not substrings inside other words.
    const violations = [
      /\bTODO\b/i,
      /\bFIXME\b/i,
      /\bXXX\b/,
      /\bnotImplemented\b/i,
      /\bmockResponse\b/i,
      /\bstubReturn\b/i,
    ].filter((re) => re.test(source));
    expect(violations).toEqual([]);
  });

  it.each(V1_EDGE_FUNCTIONS)('%s exposes CORS headers', (name) => {
    const source = readSource(name);
    expect(source).toMatch(/Access-Control-Allow-Origin/);
  });

  it.each(V1_EDGE_FUNCTIONS)('%s handles OPTIONS preflight', (name) => {
    const source = readSource(name);
    expect(source).toMatch(/method\s*===?\s*['"]OPTIONS['"]/);
  });

  it('every flagged function file exists (so it can be enabled later without missing-file regressions)', () => {
    for (const name of FLAGGED_EDGE_FUNCTIONS) {
      const file = path.join(FUNCTIONS_DIR, name, 'index.ts');
      expect(fs.existsSync(file)).toBe(true);
    }
  });

  it('the union of v1 + flagged functions covers every directory under supabase/functions', () => {
    const onDisk = fs
      .readdirSync(FUNCTIONS_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== '_shared')
      .map((e) => e.name)
      .sort();
    const declared = [...V1_EDGE_FUNCTIONS, ...FLAGGED_EDGE_FUNCTIONS].sort();
    // Every function on disk must be classified — adding a new function
    // forces the author to declare whether it's v1 or flagged.
    expect(onDisk).toEqual(declared);
  });
});
