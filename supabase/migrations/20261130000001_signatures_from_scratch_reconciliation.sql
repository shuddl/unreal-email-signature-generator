-- On a database built from this repo, signatures is created by the initial
-- schema, so the later `CREATE TABLE IF NOT EXISTS public.signatures` is
-- skipped and its is_default column and column defaults never land. The
-- list-signatures function selects is_default, so the signatures list
-- failed on any fresh project. Idempotent: a no-op where they exist.

ALTER TABLE public.signatures ADD COLUMN IF NOT EXISTS is_default boolean DEFAULT false;
ALTER TABLE public.signatures ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.signatures ALTER COLUMN name SET DEFAULT 'Untitled Signature';
ALTER TABLE public.signatures ALTER COLUMN config SET DEFAULT '{}';
