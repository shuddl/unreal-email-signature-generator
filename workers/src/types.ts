export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  ENVIRONMENT: string;
  ASSETS: R2Bucket;
  BLOCK_CONFIGS: KVNamespace;
}
