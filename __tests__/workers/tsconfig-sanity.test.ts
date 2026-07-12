/**
 * Workers tsconfig sanity test.
 *
 * The Cloudflare Worker has its own package.json + tsconfig that compile
 * INDEPENDENTLY of the React Native app. This is critical because:
 *
 *   - The worker runs on V8 isolates, not Node — `Deno`/`React Native`
 *     globals don't exist
 *   - The worker depends on @cloudflare/workers-types for KVNamespace,
 *     R2Bucket, ExecutionContext, etc.
 *   - The root tsc explicitly EXCLUDES workers/ via the project tsconfig
 *
 * If anyone breaks the workers tsconfig in a way that makes the worker
 * stop typechecking, the root `npm run typecheck` keeps passing because
 * it never compiles workers/. This sentinel asserts the workers tsconfig
 * still has the right shape so `npm run typecheck:workers` actually does
 * something useful.
 *
 * This test is structural — it does NOT actually invoke tsc. The npm
 * script `typecheck:all` is what runs both compilers and is the
 * authoritative pre-flight gate (see docs/LAUNCH_CHECKLIST.md §7).
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const WORKERS_TSCONFIG = path.join(ROOT, 'workers', 'tsconfig.json');
const WORKERS_PACKAGE = path.join(ROOT, 'workers', 'package.json');
const ROOT_PACKAGE = path.join(ROOT, 'package.json');
const WRANGLER_TOML = path.join(ROOT, 'workers', 'wrangler.toml');

function readJson(file: string): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

describe('Workers tsconfig sanity', () => {
  it('workers/tsconfig.json exists and is parseable JSON', () => {
    expect(fs.existsSync(WORKERS_TSCONFIG)).toBe(true);
    const cfg = readJson(WORKERS_TSCONFIG);
    expect(cfg).toBeDefined();
  });

  it('workers tsconfig declares strict mode', () => {
    const cfg = readJson(WORKERS_TSCONFIG) as { compilerOptions: Record<string, unknown> };
    expect(cfg.compilerOptions.strict).toBe(true);
  });

  it('workers tsconfig declares @cloudflare/workers-types in types', () => {
    const cfg = readJson(WORKERS_TSCONFIG) as { compilerOptions: { types?: string[] } };
    expect(cfg.compilerOptions.types).toContain('@cloudflare/workers-types');
  });

  it('workers tsconfig does NOT depend on the root tsconfig', () => {
    const cfg = readJson(WORKERS_TSCONFIG) as { extends?: string };
    // The worker MUST stand on its own — extending the root tsconfig
    // would pull in React Native types that don't exist in V8 isolates.
    expect(cfg.extends).toBeUndefined();
  });

  it('workers tsconfig includes src/**/*.ts', () => {
    const cfg = readJson(WORKERS_TSCONFIG) as { include?: string[] };
    expect(cfg.include).toBeDefined();
    const includes = cfg.include ?? [];
    const hasSrc = includes.some((p: string) => p.startsWith('src/'));
    expect(hasSrc).toBe(true);
  });

  it('workers package.json exposes a typecheck script', () => {
    const pkg = readJson(WORKERS_PACKAGE) as { scripts?: Record<string, string> };
    expect(pkg.scripts?.typecheck).toMatch(/tsc/);
  });

  it('workers package.json declares @cloudflare/workers-types as a devDependency', () => {
    const pkg = readJson(WORKERS_PACKAGE) as { devDependencies?: Record<string, string> };
    expect(pkg.devDependencies?.['@cloudflare/workers-types']).toBeDefined();
  });

  it('workers package.json declares wrangler as a devDependency', () => {
    const pkg = readJson(WORKERS_PACKAGE) as { devDependencies?: Record<string, string> };
    expect(pkg.devDependencies?.wrangler).toBeDefined();
  });

  it('root package.json exposes typecheck:workers and typecheck:all scripts', () => {
    const pkg = readJson(ROOT_PACKAGE) as { scripts?: Record<string, string> };
    expect(pkg.scripts?.['typecheck:workers']).toBeDefined();
    expect(pkg.scripts?.['typecheck:all']).toBeDefined();
    expect(pkg.scripts?.['typecheck:all']).toMatch(/typecheck:workers/);
  });

  it('root package.json exposes a verify script that runs both typechecks', () => {
    const pkg = readJson(ROOT_PACKAGE) as { scripts?: Record<string, string> };
    expect(pkg.scripts?.verify).toBeDefined();
    expect(pkg.scripts?.verify).toMatch(/typecheck:all/);
    expect(pkg.scripts?.verify).toMatch(/lint/);
    expect(pkg.scripts?.verify).toMatch(/test/);
  });

  it('wrangler.toml main entry matches the tsconfig include', () => {
    const cfg = readJson(WORKERS_TSCONFIG) as { include?: string[] };
    const wrangler = fs.readFileSync(WRANGLER_TOML, 'utf8');
    const mainMatch = wrangler.match(/main\s*=\s*"([^"]+)"/);
    expect(mainMatch).not.toBeNull();
    const mainPath = mainMatch?.[1] ?? '';
    // Strip the leading "src/" because tsconfig includes are also rooted at src.
    expect(mainPath).toMatch(/^src\/.*\.ts$/);
    // The included glob must cover the main file's directory.
    const covered = (cfg.include ?? []).some((g: string) => g.startsWith('src/'));
    expect(covered).toBe(true);
  });
});
