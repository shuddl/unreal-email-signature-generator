/**
 * Ambient type declarations for Cloudflare Workers types.
 *
 * The root tsconfig excludes workers/, but __tests__/workers/ test files
 * import from workers/src/utils/ which transitively imports workers/src/types.ts.
 * That file references R2Bucket and KVNamespace from @cloudflare/workers-types,
 * which is only installed in workers/node_modules.
 *
 * These minimal declarations satisfy the root tsc. The full types are used
 * when running tsc from within workers/ (the worker-typecheck CI job).
 */
interface R2Bucket {
  get(key: string, options?: unknown): Promise<unknown>;
  put(key: string, value: unknown, options?: unknown): Promise<unknown>;
  delete(key: string): Promise<void>;
}

interface KVNamespace {
  get(key: string, type?: string): Promise<unknown>;
  put(key: string, value: unknown, options?: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}
