/**
 * Navigation graph audit.
 *
 * Walks every `router.push('/path')` and `<Redirect href="/path" />`
 * call site in the app and asserts the path resolves to a real route
 * file under app/. Catches the class of bug where:
 *
 *   - A screen pushes to a route that was renamed but the caller wasn't
 *     updated (silent navigation to a 404 in production)
 *   - A flagged feature is hidden but a hub still has a dead button
 *   - A route group layout is added without an index file
 *
 * Static routes are checked exactly. Dynamic routes (with `[id]` etc.)
 * are matched by collapsing the dynamic segment.
 */

import * as fs from 'fs';
import * as path from 'path';

const APP_DIR = path.join(__dirname, '..', '..', 'app');

// ─── Build the set of valid routes from the file system ─────────────────────

function discoverRoutes(): Set<string> {
  const routes = new Set<string>();

  function walk(dir: string, urlPrefix: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        // Route groups (parens) don't appear in the URL.
        const segment = entry.name.startsWith('(') && entry.name.endsWith(')')
          ? ''
          : `/${entry.name}`;
        walk(fullPath, urlPrefix + segment);
        continue;
      }

      if (!entry.name.endsWith('.tsx') && !entry.name.endsWith('.ts')) continue;
      if (entry.name === '_layout.tsx' || entry.name === '_layout.ts') continue;

      const stem = entry.name.replace(/\.(tsx?|jsx?)$/, '');
      // index.tsx → urlPrefix
      // [id].tsx → urlPrefix/[id]
      // foo.tsx → urlPrefix/foo
      const routePath = stem === 'index' ? urlPrefix || '/' : `${urlPrefix}/${stem}`;
      routes.add(normalizePath(routePath));
    }
  }

  walk(APP_DIR, '');
  return routes;
}

function normalizePath(p: string): string {
  // Collapse Expo Router group prefixes (e.g. `/(tabs)/foo` → `/foo`),
  // dynamic segments (`[id]` → `:param`), and any double slashes.
  return p
    .replace(/\/\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]/g, ':param')
    .replace(/\/+/g, '/')
    .replace(/\/$/, '') || '/';
}

function matchesAnyRoute(href: string, routes: Set<string>): boolean {
  const normalized = normalizePath(href.split('?')[0].split('#')[0]);

  // Exact match
  if (routes.has(normalized)) return true;

  // Dynamic match: replace any segment with :param and check
  const parts = normalized.split('/');
  for (let i = 0; i < parts.length; i++) {
    const candidate = [...parts.slice(0, i), ':param', ...parts.slice(i + 1)].join('/');
    if (routes.has(candidate || '/')) return true;
  }
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const candidate = parts
        .map((p, idx) => (idx === i || idx === j ? ':param' : p))
        .join('/');
      if (routes.has(candidate || '/')) return true;
    }
  }
  return false;
}

// ─── Extract every router.push / replace / Redirect href in the app ─────────

function extractNavigationTargets(): Map<string, string[]> {
  const calls = new Map<string, string[]>();

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(tsx?|jsx?)$/.test(entry.name)) continue;

      const source = fs.readFileSync(full, 'utf8');
      const stripped = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1');

      // router.push('/foo') | router.replace('/foo') | href="/foo" | href={'/foo'}
      const patterns = [
        /router\.(?:push|replace)\(\s*['"`]([^'"`]+)['"`]/g,
        /href\s*=\s*['"]([^'"]+)['"]/g,
        /href\s*=\s*\{\s*['"`]([^'"`]+)['"`]\s*\}/g,
        /fallbackHref\s*=\s*['"]([^'"]+)['"]/g,
      ];

      for (const re of patterns) {
        let m: RegExpExecArray | null;
        while ((m = re.exec(stripped)) !== null) {
          const target = m[1];
          // Skip non-app URLs.
          if (!target.startsWith('/')) continue;
          // Skip template-literal placeholders we couldn't resolve.
          if (target.includes('${')) continue;
          if (!calls.has(target)) calls.set(target, []);
          calls.get(target)!.push(path.relative(APP_DIR, full));
        }
      }
    }
  }

  walk(APP_DIR);
  return calls;
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('Navigation graph audit', () => {
  const routes = discoverRoutes();
  const targets = extractNavigationTargets();

  it('discovers a non-trivial set of routes', () => {
    expect(routes.size).toBeGreaterThan(20);
  });

  it('finds navigation calls in the app', () => {
    expect(targets.size).toBeGreaterThan(10);
  });

  it('every static router.push target resolves to a real route', () => {
    const dead: string[] = [];
    for (const [target, files] of targets) {
      // Skip targets containing dynamic segments — they're matched
      // structurally by Expo Router at runtime.
      if (matchesAnyRoute(target, routes)) continue;
      dead.push(`${target}  (referenced from ${files[0]})`);
    }

    if (dead.length > 0) {
      console.error('Dead navigation targets:\n  ' + dead.join('\n  '));
    }
    expect(dead).toEqual([]);
  });

  it('the editor "/editor/new" virtual route exists or is handled by [id]', () => {
    // Special case: /editor/new is intentionally caught by editor/[id].tsx
    // with id === "new" creating a fresh signature on mount. Document it
    // here so future readers don't think it's a dead link.
    const matched = matchesAnyRoute('/editor/new', routes);
    expect(matched).toBe(true);
  });
});
