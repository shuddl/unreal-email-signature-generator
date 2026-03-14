-- Migration: 20260304000003_crm_events_queue
-- Purpose: Durable queue for CRM engagement events awaiting sync.
--          Events are written here by the analytics workers (pixel/click) and
--          consumed by the sync-crm-events edge function.

CREATE TABLE IF NOT EXISTS public.crm_events_queue (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  integration_id UUID,                          -- nullable until matched to a CRM integration
  event_type     TEXT        NOT NULL,           -- 'open' | 'click'
  payload        JSONB       NOT NULL,           -- CRMEvent shape: signatureId, recipientEmail, timestamp, linkUrl
  status         TEXT        NOT NULL DEFAULT 'pending',  -- 'pending' | 'synced' | 'failed'
  retry_count    INT         NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at   TIMESTAMPTZ
);

-- Index for efficient queue drain queries (ordered by creation time, unprocessed first).
CREATE INDEX IF NOT EXISTS crm_events_queue_status_created_at_idx
  ON public.crm_events_queue (status, created_at);

-- Index for per-integration queue queries.
CREATE INDEX IF NOT EXISTS crm_events_queue_integration_id_idx
  ON public.crm_events_queue (integration_id)
  WHERE integration_id IS NOT NULL;

-- Row-Level Security: users can only see and manage their own events.
ALTER TABLE public.crm_events_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own crm_events_queue"
  ON public.crm_events_queue
  FOR ALL
  USING (user_id = auth.uid());
