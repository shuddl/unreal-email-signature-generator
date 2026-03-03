export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  UPLOAD_SECRET: string;
  ENVIRONMENT: string;
  ASSETS: R2Bucket;
  BLOCK_CONFIGS: KVNamespace;
}

export interface DynamicBlockRow {
  id: string;
  user_id: string;
  signature_id: string | null;
  block_type: string;
  config: Record<string, unknown>;
  cache_ttl: number;
}
