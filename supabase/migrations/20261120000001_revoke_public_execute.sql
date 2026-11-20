-- ============================================================
-- Close the PUBLIC execute grant on privileged functions (2026-11-20)
--
-- 20260814000001 revoked EXECUTE from anon and authenticated, but
-- Postgres grants EXECUTE on every new function to PUBLIC, and both
-- roles inherit from PUBLIC. The earlier revokes therefore changed
-- nothing: a signed-in (or anonymous) client could still call
--   rpc('resolve_ab_winner', { test_id })   -- end any tenant's A/B test
--   rpc('increment_link_clicks', ...)       -- inflate anyone's metrics
--   rpc('increment_banner_impressions', ...)
-- directly through PostgREST, bypassing the edge function's ownership
-- check. Found by scripts/e2e/probe-campaigns-ab-automations.sql (A5).
--
-- This migration revokes from PUBLIC and grants back only what each
-- function's real callers need. Functions that exist only on the hosted
-- project are skipped when absent so the history replays from scratch.
-- ============================================================

DO $$
DECLARE
  fn text;
  -- service-role only: called by the Cloudflare Worker / edge functions
  service_only text[] := ARRAY[
    'public.increment_link_clicks(uuid)',
    'public.increment_banner_impressions(uuid)',
    'public.resolve_ab_winner(uuid)'
  ];
  -- trigger functions: never called directly by anyone
  trigger_only text[] := ARRAY[
    'public.handle_new_user()',
    'public.rls_auto_enable()',
    'public.sync_org_owner_membership()',
    'public.check_signature_plan_limit()',
    'public.check_banner_plan_limit()'
  ];
  -- RLS helpers: policies evaluate them as the querying role
  rls_helpers text[] := ARRAY[
    'public.auth_is_org_admin(uuid)',
    'public.auth_is_org_member(uuid)'
  ];
BEGIN
  FOREACH fn IN ARRAY service_only LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
    END IF;
  END LOOP;

  FOREACH fn IN ARRAY trigger_only LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    END IF;
  END LOOP;

  FOREACH fn IN ARRAY rls_helpers LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
    END IF;
  END LOOP;
END $$;
