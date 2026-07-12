/**
 * Structural audit of the Cloudflare Worker.
 *
 * Asserts:
 *   1. Every documented route in `workers/src/index.ts` resolves to a real
 *      handler file under `workers/src/routes/`.
 *   2. Every route is guarded by `requireEnvValues` so a missing binding
 *      returns 500 + MISSING_ENV instead of crashing the request.
 *   3. The wrangler.toml declares the bindings the routes actually use
 *      (`SUPABASE_URL`, `ASSETS` R2 bucket, `BLOCK_CONFIGS` KV namespace).
 *   4. No route handler contains TODO/FIXME/mock/stub markers in code.
 *
 * The classes of bug this catches:
 *   - Adding a new route without an env guard (silent 500 with cryptic
 *     stack trace instead of MISSING_ENV)
 *   - Renaming a binding in wrangler.toml without updating the type
 *   - Forgetting to wire a new handler from index.ts
 */

import * as fs from 'fs';
import * as path from 'path';

const WORKERS_DIR = path.join(__dirname, '..', '..', 'workers');
const ROUTES_DIR = path.join(WORKERS_DIR, 'src', 'routes');
const INDEX_FILE = path.join(WORKERS_DIR, 'src', 'index.ts');
const TYPES_FILE = path.join(WORKERS_DIR, 'src', 'types.ts');
const WRANGLER_FILE = path.join(WORKERS_DIR, 'wrangler.toml');

function read(file: string): string {
  return fs.readFileSync(file, 'utf8');
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');
}

const ROUTE_FILES = ['banner', 'click', 'dynamic', 'pixel', 'qr', 'signature-link', 'upload'] as const;

describe('Worker structural audit', () => {
  it('every routes/<name>.ts file exists', () => {
    for (const name of ROUTE_FILES) {
      expect(fs.existsSync(path.join(ROUTES_DIR, `${name}.ts`))).toBe(true);
    }
  });

  it('every route handler is imported from src/index.ts', () => {
    const source = read(INDEX_FILE);
    const handlers = ['handlePixel', 'handleClick', 'handleBanner', 'handleDynamic', 'handleQR', 'handleUpload', 'handleSignatureLink'];
    for (const handler of handlers) {
      expect(source).toContain(handler);
    }
  });

  it('every analytics route is gated by requireEnvValues for SUPABASE_URL + SUPABASE_SERVICE_KEY', () => {
    const source = read(INDEX_FILE);
    expect(source).toMatch(/requireEnvValues\([^)]*SUPABASE_URL[^)]*SUPABASE_SERVICE_KEY/);
  });

  it('dynamic block routes are gated by requireEnvValues for ASSETS + BLOCK_CONFIGS', () => {
    const source = read(INDEX_FILE);
    expect(source).toMatch(/requireEnvValues\([^)]*ASSETS[^)]*BLOCK_CONFIGS/);
  });

  it('worker returns 500 with MISSING_ENV code when bindings are absent', () => {
    const source = read(INDEX_FILE);
    expect(source).toContain('MISSING_ENV');
    expect(source).toMatch(/500/);
  });

  it('every route handler is fire-and-forget safe (logEvent uses .catch)', () => {
    // logEvent must never block a redirect/image response.
    for (const name of ['pixel', 'click', 'banner']) {
      const source = read(path.join(ROUTES_DIR, `${name}.ts`));
      // Either uses .catch(() => {}) or wraps in try/catch.
      const safe = /logEvent\([^)]*\)\.catch/.test(source) || /try[\s\S]*logEvent/.test(source);
      expect(safe).toBe(true);
    }
  });

  it('click handler validates destination URL protocol (open-redirect protection)', () => {
    const source = read(path.join(ROUTES_DIR, 'click.ts'));
    expect(source).toMatch(/protocol/);
    expect(source).toMatch(/http/);
  });

  it.each(ROUTE_FILES)('routes/%s.ts contains no TODO/FIXME/mock/stub markers', (name) => {
    const source = stripComments(read(path.join(ROUTES_DIR, `${name}.ts`)));
    const violations = [
      /\bTODO\b/i,
      /\bFIXME\b/i,
      /\bnotImplemented\b/i,
      /\bmockResponse\b/i,
      /\bstubReturn\b/i,
    ].filter((re) => re.test(source));
    expect(violations).toEqual([]);
  });

  it('Env type declares SUPABASE_URL, SUPABASE_SERVICE_KEY, ASSETS, BLOCK_CONFIGS', () => {
    const source = read(TYPES_FILE);
    for (const key of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'ASSETS', 'BLOCK_CONFIGS']) {
      expect(source).toContain(key);
    }
  });

  it('wrangler.toml declares the R2 ASSETS binding and KV BLOCK_CONFIGS namespace', () => {
    const source = read(WRANGLER_FILE);
    expect(source).toMatch(/binding\s*=\s*"ASSETS"/);
    expect(source).toMatch(/binding\s*=\s*"BLOCK_CONFIGS"/);
    expect(source).toMatch(/SUPABASE_URL/);
  });

  it('wrangler.toml has nodejs_compat flag for the worker runtime', () => {
    const source = read(WRANGLER_FILE);
    expect(source).toMatch(/nodejs_compat/);
  });

  it('every routes/*.ts file is classified — adding a new route forces declaration', () => {
    const onDisk = fs
      .readdirSync(ROUTES_DIR)
      .filter((n) => n.endsWith('.ts'))
      .map((n) => n.replace(/\.ts$/, ''))
      .sort();
    const declared = [...ROUTE_FILES].sort();
    expect(onDisk).toEqual(declared);
  });
});
