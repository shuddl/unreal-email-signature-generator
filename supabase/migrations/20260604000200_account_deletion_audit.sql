-- Durable audit trail for user-initiated account deletions.
--
-- Intentionally has NO foreign key to auth.users so the record survives the
-- user's deletion (compliance evidence that the deletion occurred). Only an
-- email *hash* is stored — never the raw address.
--
-- Service-role only: RLS is enabled with NO policies, so client roles are
-- denied; the delete-account edge function (service key, bypasses RLS) is the
-- only writer/reader.

CREATE TABLE IF NOT EXISTS public.account_deletion_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email_hash TEXT,
  requested_via TEXT NOT NULL DEFAULT 'in_app',
  status TEXT NOT NULL DEFAULT 'completed',
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT account_deletion_audit_status_check
    CHECK (status IN ('requested', 'completed', 'failed'))
);

CREATE INDEX IF NOT EXISTS account_deletion_audit_user_id_idx
  ON public.account_deletion_audit(user_id);

ALTER TABLE public.account_deletion_audit ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: only the service role may read/write this table.
