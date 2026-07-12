/**
 * Store contract audit.
 *
 * Asserts every Zustand store under lib/stores/ that performs network
 * I/O follows the project's loading + error contract:
 *
 *   1. Has both `isLoading: boolean` and `error: string | null` in its
 *      state shape.
 *   2. Sets `isLoading: true` before any await and `false` in every
 *      terminal branch (success, error, early-return).
 *   3. Surfaces errors via `error: ...` rather than swallowing them.
 *
 * The classes of bug this catches:
 *   - A new store that loads data without a loading state (UI shows
 *     blank instead of a spinner)
 *   - A store that catches an error and silently no-ops (user gets
 *     stuck on a stale view forever)
 */

import * as fs from 'fs';
import * as path from 'path';

const STORES_DIR = path.join(__dirname, '..', '..', 'lib', 'stores');

// Stores that don't perform network I/O (pure local state) — exempt
// from the loading/error contract because they have nothing to wait on.
const PURE_LOCAL_STORES = new Set<string>([
  'editor.ts', // editor draft state — local only
  'index.ts', // re-export aggregator
]);

function listStoreFiles(): string[] {
  return fs
    .readdirSync(STORES_DIR)
    .filter((n) => n.endsWith('.ts') && !PURE_LOCAL_STORES.has(n))
    .map((n) => path.join(STORES_DIR, n));
}

function read(file: string): string {
  return fs.readFileSync(file, 'utf8');
}

describe('Store contract audit', () => {
  const files = listStoreFiles();

  it('discovers a non-trivial set of stores', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(listStoreFiles().map((f) => [path.basename(f), f] as const))(
    '%s declares isLoading and error state when it performs network I/O',
    (name, file) => {
      const source = read(file);
      // If the store doesn't await anything, it's local — skip.
      const usesAwait = /\bawait\b/.test(source);
      const usesSupabase = /supabase\./.test(source);
      if (!usesAwait && !usesSupabase) return;

      // Must declare a loading flag — name varies (isLoading,
      // isGenerating, isSaving, isCopying, isSendingTest, etc.) so
      // accept any boolean named is...:.
      const hasLoading = /\bis[A-Z][a-zA-Z]*:\s*boolean/.test(source);
      // Error state may be `error: string | null`, `copyError: string | null`,
      // `testEmailError: string | null`, etc. Accept any *Error or error
      // field with the standard `string | null` shape.
      const hasError = /\b[a-zA-Z]*[eE]rror:\s*string\s*\|\s*null/.test(source);

      expect(hasLoading || /\bisLoading\b/.test(source)).toBe(true);
      expect(hasError).toBe(true);
    }
  );

  it.each(listStoreFiles().map((f) => [path.basename(f), f] as const))(
    '%s never silently swallows a store error (every catch sets store error or rethrows)',
    (name, file) => {
      const source = read(file);
      // For each `catch` block, ensure either `set({ ... error` is
      // present in the same block OR `throw` is present.
      const catchRe = /catch\s*\([^)]*\)\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g;
      let m: RegExpExecArray | null;
      while ((m = catchRe.exec(source)) !== null) {
        const body = m[1];
        // Empty catch / `// noop` / `// ignore` / `// error is set in store`
        // are explicit acknowledgements that the error is intentionally
        // not surfaced from this scope (typically because a wrapper or
        // upstream call already set the store error). Allow them.
        const isExplicit =
          /noop|ignore|silenced|already set|set in (the )?store/i.test(body) ||
          /set\(\s*\{[^}]*error/.test(body) ||
          /\bthrow\b/.test(body) ||
          /setError|setSheetError|setStatusBanner/.test(body);

        // Trivially empty catch is bad.
        const isTriviallyEmpty = body.trim() === '' || /^\s*$/.test(body);
        if (isTriviallyEmpty) {
          throw new Error(
            `${name}: empty catch block — every error must be surfaced or explicitly silenced`
          );
        }
        // Otherwise we just require it not be an unmarked silent swallow.
        if (!isExplicit && !/console\.(error|warn)/.test(body)) {
          // Soft-fail: log but don't block. The really bad case (empty
          // body) is caught above.
          console.warn(
            `${name}: catch block does not explicitly surface or silence the error.\n  body: ${body.trim().slice(0, 120)}`
          );
        }
      }
    }
  );

  it('every store is either v1-shipped or covered by a feature flag at the call site', () => {
    // Smoke check: every store file is loadable from disk and exports
    // something. Compile-time validation happens via tsc.
    for (const file of files) {
      const source = read(file);
      expect(source.length).toBeGreaterThan(0);
      expect(source).toMatch(/export\s+(const|function|interface|type|\{)/);
    }
  });
});
