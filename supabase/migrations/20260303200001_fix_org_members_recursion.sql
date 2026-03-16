-- Fix: infinite recursion in org_members RLS policies
-- Root cause: policies on org_members query org_members, triggering themselves
-- Fix: security definer functions bypass RLS when checking membership

-- 1. Helper functions (SECURITY DEFINER = bypass RLS, evaluated as postgres superuser)
CREATE OR REPLACE FUNCTION public.auth_is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members
    WHERE org_id = p_org_id AND user_id = auth.uid()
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
    SELECT 1 FROM public.org_members
    WHERE org_id = p_org_id AND user_id = auth.uid() AND role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_user_org_ids()
RETURNS uuid[]
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT ARRAY(
    SELECT org_id FROM public.org_members WHERE user_id = auth.uid()
  );
$$;

-- 2. Drop ALL existing org_members policies (including the broken fix migration)
DROP POLICY IF EXISTS "Org members can view members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can manage members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can add members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can update members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can remove members" ON public.org_members;
DROP POLICY IF EXISTS "Users can view their own membership" ON public.org_members;

-- 3. Recreate using SECURITY DEFINER functions (no recursion)
CREATE POLICY "members_select" ON public.org_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.auth_is_org_member(org_id)
  );

CREATE POLICY "members_insert" ON public.org_members
  FOR INSERT WITH CHECK (
    public.auth_is_org_admin(org_id)
    OR (user_id = auth.uid())  -- allow self-join when invited
  );

CREATE POLICY "members_update" ON public.org_members
  FOR UPDATE USING (public.auth_is_org_admin(org_id));

CREATE POLICY "members_delete" ON public.org_members
  FOR DELETE USING (
    user_id = auth.uid()  -- leave org
    OR public.auth_is_org_admin(org_id)  -- admin removes member
  );

-- 4. Fix policies on related tables that also have recursion
-- organizations table
DROP POLICY IF EXISTS "Org members can view org" ON public.organizations;
DROP POLICY IF EXISTS "Users can view their organizations" ON public.organizations;
CREATE POLICY "orgs_select" ON public.organizations
  FOR SELECT USING (public.auth_is_org_member(id));

DROP POLICY IF EXISTS "Org admins can update org" ON public.organizations;
CREATE POLICY "orgs_update" ON public.organizations
  FOR UPDATE USING (public.auth_is_org_admin(id));

-- org_invitations
DO $$
BEGIN
  IF to_regclass('public.org_invitations') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Org admins can manage invitations" ON public.org_invitations;
    DROP POLICY IF EXISTS "Org admins can create invitations" ON public.org_invitations;
    DROP POLICY IF EXISTS "Org admins can view invitations" ON public.org_invitations;
    CREATE POLICY "invitations_select" ON public.org_invitations
      FOR SELECT USING (public.auth_is_org_member(org_id) OR email = auth.email());
    CREATE POLICY "invitations_insert" ON public.org_invitations
      FOR INSERT WITH CHECK (public.auth_is_org_admin(org_id));
    CREATE POLICY "invitations_delete" ON public.org_invitations
      FOR DELETE USING (public.auth_is_org_admin(org_id));
  END IF;
END $$;
