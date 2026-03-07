-- ============================================================
-- Campaign Execution Engine — Cron Job
-- Runs the execute-campaigns edge function every hour
-- ============================================================

-- Enable extensions (pg_cron may already exist from analytics migration)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Run campaign execution every hour at :00
SELECT cron.schedule(
  'execute-campaigns-job',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/execute-campaigns',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $$
);
