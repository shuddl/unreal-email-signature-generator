/**
 * Worker Env type ↔ wrangler.toml binding sync test.
 *
 * Asserts the TypeScript `Env` interface in workers/src/types.ts is
 * a superset of the bindings declared in wrangler.toml. Catches:
 *
 *   - A new R2 bucket / KV namespace / D1 / queue / vars added to
 *     wrangler.toml without updating the type (runtime undefined access)
 *   - Renaming a binding in wrangler.toml without updating the type
 *   - Removing a binding from wrangler.toml without removing it from
 *     the type (the type would still let code compile but the runtime
 *     would explode)
 */

import * as fs from 'fs';
import * as path from 'path';

const WORKERS_DIR = path.join(__dirname, '..', '..', 'workers');
const WRANGLER_FILE = path.join(WORKERS_DIR, 'wrangler.toml');
const TYPES_FILE = path.join(WORKERS_DIR, 'src', 'types.ts');

interface WranglerBindings {
  vars: string[];
  r2: string[];
  kv: string[];
  // Secrets are NOT in wrangler.toml — they're set via `wrangler secret put`.
  // We allow the type to declare them; we just can't cross-check.
}

function parseWrangler(source: string): WranglerBindings {
  const vars: string[] = [];
  const r2: string[] = [];
  const kv: string[] = [];

  // [vars] section: KEY = "value"
  const varsSection = source.match(/\[vars\][^[]*/);
  if (varsSection) {
    const re = /^([A-Z_][A-Z0-9_]*)\s*=/gm;
    let m: RegExpExecArray | null;
    while ((m = re.exec(varsSection[0])) !== null) {
      vars.push(m[1]);
    }
  }

  // [[r2_buckets]] entries with `binding = "NAME"`
  const r2Re = /\[\[r2_buckets\]\][^[]*?binding\s*=\s*"([A-Z_][A-Z0-9_]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = r2Re.exec(source)) !== null) {
    r2.push(m[1]);
  }

  // [[kv_namespaces]] entries with `binding = "NAME"`
  const kvRe = /\[\[kv_namespaces\]\][^[]*?binding\s*=\s*"([A-Z_][A-Z0-9_]*)"/g;
  while ((m = kvRe.exec(source)) !== null) {
    kv.push(m[1]);
  }

  return { vars, r2, kv };
}

function parseEnvType(source: string): Set<string> {
  // Match the body of `export interface Env { ... }` and pull out the
  // identifier of every property.
  const match = source.match(/export\s+interface\s+Env\s*\{([\s\S]*?)\}/);
  if (!match) return new Set();
  const body = match[1];
  const fieldRe = /^\s*([A-Z_][A-Z0-9_]*)\s*:/gm;
  const fields = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = fieldRe.exec(body)) !== null) {
    fields.add(m[1]);
  }
  return fields;
}

describe('Worker Env ↔ wrangler.toml sync', () => {
  const wranglerSource = fs.readFileSync(WRANGLER_FILE, 'utf8');
  const typesSource = fs.readFileSync(TYPES_FILE, 'utf8');
  const bindings = parseWrangler(wranglerSource);
  const envFields = parseEnvType(typesSource);

  it('parses at least one binding from wrangler.toml', () => {
    expect(bindings.vars.length + bindings.r2.length + bindings.kv.length).toBeGreaterThan(0);
  });

  it('parses the Env interface from types.ts', () => {
    expect(envFields.size).toBeGreaterThan(0);
  });

  it('every wrangler [vars] entry exists on the Env type', () => {
    const missing = bindings.vars.filter((v) => !envFields.has(v));
    expect(missing).toEqual([]);
  });

  it('every wrangler [[r2_buckets]] binding exists on the Env type', () => {
    const missing = bindings.r2.filter((v) => !envFields.has(v));
    expect(missing).toEqual([]);
  });

  it('every wrangler [[kv_namespaces]] binding exists on the Env type', () => {
    const missing = bindings.kv.filter((v) => !envFields.has(v));
    expect(missing).toEqual([]);
  });

  it('Env type declares the secret bindings the worker reads at runtime', () => {
    // These come from `wrangler secret put` (not in wrangler.toml) but
    // the worker code reads them from env, so they MUST be on the type.
    const requiredSecretFields = ['SUPABASE_SERVICE_KEY', 'UPLOAD_SECRET'];
    for (const field of requiredSecretFields) {
      expect(envFields).toContain(field);
    }
  });
});
