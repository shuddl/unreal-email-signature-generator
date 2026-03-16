-- Harden org-scoped RLS policies against recursive org_members lookups.
-- This migration is intentionally self-contained so it fixes environments
-- where an earlier recursion fix was skipped or collided in migration history.

-- Helper functions evaluate membership/admin checks without triggering table RLS
-- recursion because they run as SECURITY DEFINER.
CREATE OR REPLACE FUNCTION public.auth_is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.org_members
    WHERE org_id = p_org_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_is_org_admin(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.org_members
    WHERE org_id = p_org_id
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin')
  );
$$;

-- org_members
DROP POLICY IF EXISTS "Org members can view members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can manage members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can add members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can update members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can remove members" ON public.org_members;
DROP POLICY IF EXISTS "Users can view their own membership" ON public.org_members;
DROP POLICY IF EXISTS "members_select" ON public.org_members;
DROP POLICY IF EXISTS "members_insert" ON public.org_members;
DROP POLICY IF EXISTS "members_update" ON public.org_members;
DROP POLICY IF EXISTS "members_delete" ON public.org_members;

CREATE POLICY "members_select" ON public.org_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.auth_is_org_member(org_id)
  );

CREATE POLICY "members_insert" ON public.org_members
  FOR INSERT WITH CHECK (
    public.auth_is_org_admin(org_id)
    OR user_id = auth.uid()
  );

CREATE POLICY "members_update" ON public.org_members
  FOR UPDATE USING (public.auth_is_org_admin(org_id))
  WITH CHECK (public.auth_is_org_admin(org_id));

CREATE POLICY "members_delete" ON public.org_members
  FOR DELETE USING (
    user_id = auth.uid()
    OR public.auth_is_org_admin(org_id)
  );

-- organizations
DROP POLICY IF EXISTS "Org members can view org" ON public.organizations;
DROP POLICY IF EXISTS "Users can view their organizations" ON public.organizations;
DROP POLICY IF EXISTS "Org owners can update org" ON public.organizations;
DROP POLICY IF EXISTS "orgs_select" ON public.organizations;
DROP POLICY IF EXISTS "orgs_update" ON public.organizations;

CREATE POLICY "orgs_select" ON public.organizations
  FOR SELECT USING (public.auth_is_org_member(id));

CREATE POLICY "orgs_update" ON public.organizations
  FOR UPDATE USING (public.auth_is_org_admin(id));

-- departments
DROP POLICY IF EXISTS "Org members can view departments" ON public.departments;
DROP POLICY IF EXISTS "Org admins can manage departments" ON public.departments;
DROP POLICY IF EXISTS "departments_select" ON public.departments;
DROP POLICY IF EXISTS "departments_insert" ON public.departments;
DROP POLICY IF EXISTS "departments_update" ON public.departments;
DROP POLICY IF EXISTS "departments_delete" ON public.departments;

CREATE POLICY "departments_select" ON public.departments
  FOR SELECT USING (public.auth_is_org_member(org_id));

CREATE POLICY "departments_insert" ON public.departments
  FOR INSERT WITH CHECK (public.auth_is_org_admin(org_id));

CREATE POLICY "departments_update" ON public.departments
  FOR UPDATE USING (public.auth_is_org_admin(org_id))
  WITH CHECK (public.auth_is_org_admin(org_id));

CREATE POLICY "departments_delete" ON public.departments
  FOR DELETE USING (public.auth_is_org_admin(org_id));

-- org invitations
DO $$
BEGIN
  IF to_regclass('public.org_invitations') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Org admins can manage invitations" ON public.org_invitations;
    DROP POLICY IF EXISTS "Org admins can create invitations" ON public.org_invitations;
    DROP POLICY IF EXISTS "Org admins can view invitations" ON public.org_invitations;
    DROP POLICY IF EXISTS "invitations_select" ON public.org_invitations;
    DROP POLICY IF EXISTS "invitations_insert" ON public.org_invitations;
    DROP POLICY IF EXISTS "invitations_delete" ON public.org_invitations;

    CREATE POLICY "invitations_select" ON public.org_invitations
      FOR SELECT USING (
        public.auth_is_org_member(org_id)
        OR email = auth.email()
      );

    CREATE POLICY "invitations_insert" ON public.org_invitations
      FOR INSERT WITH CHECK (public.auth_is_org_admin(org_id));

    CREATE POLICY "invitations_delete" ON public.org_invitations
      FOR DELETE USING (public.auth_is_org_admin(org_id));
  END IF;
END $$;

-- org-scoped read policies on dependent tables
DROP POLICY IF EXISTS "Org members can view org signatures" ON public.signatures;
DROP POLICY IF EXISTS "signatures_org_select" ON public.signatures;
CREATE POLICY "signatures_org_select" ON public.signatures
  FOR SELECT USING (public.auth_is_org_member(org_id));

DROP POLICY IF EXISTS "Org members can view org banners" ON public.banners;
DROP POLICY IF EXISTS "banners_org_select" ON public.banners;
CREATE POLICY "banners_org_select" ON public.banners
  FOR SELECT USING (public.auth_is_org_member(org_id));

DROP POLICY IF EXISTS "Org members can view org campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "campaigns_org_select" ON public.campaigns;
CREATE POLICY "campaigns_org_select" ON public.campaigns
  FOR SELECT USING (public.auth_is_org_member(org_id));

DROP POLICY IF EXISTS "Org members can view org analytics" ON public.analytics_events;
DROP POLICY IF EXISTS "analytics_org_select" ON public.analytics_events;
CREATE POLICY "analytics_org_select" ON public.analytics_events
  FOR SELECT USING (public.auth_is_org_member(org_id));
