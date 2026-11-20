-- ============================================================
-- Security hardening per Supabase security advisors (2026-08-14)
--
-- 1. Pin search_path on all functions flagged "Function Search
--    Path Mutable" — prevents search-path hijack of SECURITY
--    DEFINER functions.
-- 2. Revoke EXECUTE on SECURITY DEFINER functions from roles that
--    must never call them directly:
--      - Trigger functions: triggers do not check caller EXECUTE,
--        so revoking anon+authenticated is safe and closes the
--        /rest/v1/rpc/* surface.
--      - Worker RPCs (increment_*, resolve_ab_winner): called only
--        by the Cloudflare Worker with the service role, which
--        bypasses these grants.
--      - auth_is_org_member/admin: used inside RLS policies which
--        evaluate as the querying role, so authenticated MUST keep
--        EXECUTE; only anon is revoked.
-- 3. analytics_daily materialized view: remove anon read access.
--    The app reads analytics through the analytics-summary edge
--    function (service role), and authenticated read access is
--    preserved for potential direct dashboard queries.
-- ============================================================

-- ── 1. Pin search_path ──────────────────────────────────────────
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.update_updated_at() SET search_path = public;
ALTER FUNCTION public.handle_updated_at() SET search_path = public;
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.increment_link_clicks(uuid) SET search_path = public;
ALTER FUNCTION public.increment_banner_impressions(uuid) SET search_path = public;
ALTER FUNCTION public.resolve_ab_winner(uuid) SET search_path = public;
ALTER FUNCTION public.check_signature_plan_limit() SET search_path = public;
ALTER FUNCTION public.check_banner_plan_limit() SET search_path = public;

-- ── 2. Close the anon/authenticated RPC surface ────────────────
-- Trigger functions (never called directly by clients)
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
-- rls_auto_enable() was created on the hosted project outside the
-- migration history, so it is absent on a database built from this repo.
DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_org_owner_membership() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_signature_plan_limit() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_banner_plan_limit() FROM anon, authenticated;

-- Worker-only RPCs (service role bypasses these revokes)
REVOKE EXECUTE ON FUNCTION public.increment_link_clicks(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_banner_impressions(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.resolve_ab_winner(uuid) FROM anon, authenticated;

-- RLS helper functions: authenticated keeps EXECUTE (RLS policies
-- evaluate them as the querying role); anon has no org access.
REVOKE EXECUTE ON FUNCTION public.auth_is_org_admin(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.auth_is_org_member(uuid) FROM anon;

-- ── 3. Materialized view exposure ──────────────────────────────
REVOKE SELECT ON public.analytics_daily FROM anon;
