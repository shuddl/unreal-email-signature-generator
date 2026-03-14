import fs from 'fs';
import path from 'path';

const APP_DIR = path.join(process.cwd(), 'app');
const ALLOWED_DUPLICATE_ROUTES = new Set(['agent']);

function walkRoutes(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return walkRoutes(entryPath);
    }

    if (!/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
      return [];
    }

    if (/(_layout|\+not-found|\+html|_sitemap)\./.test(entry.name)) {
      return [];
    }

    return [entryPath];
  });
}

function normalizeRoute(filePath: string): string {
  const relativePath = path
    .relative(APP_DIR, filePath)
    .replace(/\.(tsx|ts|jsx|js)$/, '');

  const withoutGroups = relativePath
    .split(path.sep)
    .filter((segment) => !/^\(.+\)$/.test(segment))
    .join('/');

  return withoutGroups.replace(/\/index$/, '') || 'index';
}

describe('route uniqueness', () => {
  it('does not define duplicate concrete route paths outside the allowlist', () => {
    const routeMap = new Map<string, string[]>();

    for (const routeFile of walkRoutes(APP_DIR)) {
      const normalizedRoute = normalizeRoute(routeFile);
      const existing = routeMap.get(normalizedRoute) ?? [];
      routeMap.set(normalizedRoute, [...existing, routeFile]);
    }

    const unexpectedDuplicates = [...routeMap.entries()]
      .filter(([routePath, files]) => files.length > 1 && !ALLOWED_DUPLICATE_ROUTES.has(routePath))
      .map(([routePath, files]) => ({
        routePath,
        files: files.map((file) => path.relative(process.cwd(), file)),
      }));

    expect(unexpectedDuplicates).toEqual([]);
  });
});
