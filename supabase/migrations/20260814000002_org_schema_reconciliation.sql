-- ============================================================
-- Org schema reconciliation + invite claim flow (2026-08-14)
--
-- Root cause found during live E2E verification: the client store and
-- Database types expect org_members.email / display_name / signature_id
-- / is_active and organizations.slug / plan, but no migration ever
-- added those columns. Every org screen failed on first query and the
-- invite flow died with "column org_members.email does not exist".
--
-- Additionally, RLS had no path for an invited user to SEE or CLAIM
-- their own pending invite (SELECT required membership, UPDATE required
-- admin). Two new policies close that: an invited user may read and
-- claim exactly the pending-invite rows matching their JWT email, and
-- claiming may only set user_id to their own uid.
-- ============================================================

-- ── 1. Missing columns (idempotent) ─────────────────────────────
ALTER TABLE public.org_members
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS signature_id uuid REFERENCES public.signatures(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS plan text;

-- Guard plan values without breaking existing rows.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'organizations_plan_check'
  ) THEN
    ALTER TABLE public.organizations
      ADD CONSTRAINT organizations_plan_check
      CHECK (plan IS NULL OR plan IN ('business', 'enterprise'));
  END IF;
END $$;

-- ── 2. One open invite per email per org ────────────────────────
CREATE UNIQUE INDEX IF NOT EXISTS org_members_pending_invite_unique
  ON public.org_members (org_id, lower(email))
  WHERE user_id IS NULL AND email IS NOT NULL;

-- ── 3. Invite visibility + claim policies ───────────────────────
-- Permissive policies OR together with the existing members_select /
-- members_update, so admins keep their existing powers.

DROP POLICY IF EXISTS members_select_own_invite ON public.org_members;
CREATE POLICY members_select_own_invite ON public.org_members
  FOR SELECT
  USING (
    user_id IS NULL
    AND email IS NOT NULL
    AND lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );

DROP POLICY IF EXISTS members_claim_invite ON public.org_members;
CREATE POLICY members_claim_invite ON public.org_members
  FOR UPDATE
  USING (
    user_id IS NULL
    AND email IS NOT NULL
    AND lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  )
  WITH CHECK (
    user_id = auth.uid()
  );
