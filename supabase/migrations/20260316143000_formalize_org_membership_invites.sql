-- Formalize the canonical organization invite model used by the app:
-- org_members is both the membership ledger and the pending-invite ledger.
-- Pending invites are rows with an email and no user_id yet.
--
-- This migration also closes the self-join hole introduced by the recursion fix:
-- members_insert may no longer rely on unaudited self-membership fallback.
-- Organization owner bootstrap is handled by a SECURITY DEFINER trigger instead.

COMMENT ON TABLE public.org_members IS
  'Canonical organization membership and pending-invite ledger. Pending invites are org_members rows with email set and user_id null until claimed.';

CREATE OR REPLACE FUNCTION public.sync_org_owner_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.owner_id IS DISTINCT FROM NEW.owner_id
     AND OLD.owner_id IS NOT NULL THEN
    UPDATE public.org_members
    SET role = 'admin'
    WHERE org_id = NEW.id
      AND user_id = OLD.owner_id
      AND role = 'owner';
  END IF;

  IF NEW.owner_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.org_members (
    org_id,
    user_id,
    role,
    invited_at,
    joined_at
  )
  VALUES (
    NEW.id,
    NEW.owner_id,
    'owner',
    COALESCE(NEW.created_at, NOW()),
    COALESCE(NEW.created_at, NOW())
  )
  ON CONFLICT (org_id, user_id) DO UPDATE
  SET
    role = 'owner',
    invited_at = COALESCE(public.org_members.invited_at, EXCLUDED.invited_at),
    joined_at = COALESCE(public.org_members.joined_at, EXCLUDED.joined_at);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_organization_created ON public.organizations;
DROP TRIGGER IF EXISTS sync_org_owner_membership_after_organization_write ON public.organizations;

CREATE TRIGGER sync_org_owner_membership_after_organization_write
  AFTER INSERT OR UPDATE OF owner_id ON public.organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_org_owner_membership();

DROP FUNCTION IF EXISTS public.handle_new_organization();

DROP POLICY IF EXISTS "members_insert" ON public.org_members;

CREATE POLICY "members_insert" ON public.org_members
  FOR INSERT WITH CHECK (public.auth_is_org_admin(org_id));
