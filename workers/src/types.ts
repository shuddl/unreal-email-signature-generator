export interface Env {
  SUPABASE_URL: string;
  ENVIRONMENT: string;
  ASSETS: R2Bucket;
  BLOCK_CONFIGS: KVNamespace;
}
