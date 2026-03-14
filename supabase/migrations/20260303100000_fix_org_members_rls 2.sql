-- Fix org_members RLS policies
--
-- Problem: The "Org admins can manage members" FOR ALL policy blocks INSERT
-- for new organizations because the USING clause checks if the user is already
-- a member — but they can't be a member yet when first creating an org.
--
-- Solution:
--   1. Drop the overly broad FOR ALL policy
--   2. Create granular INSERT / UPDATE / DELETE policies
--   3. Add a trigger on organizations to auto-insert the creator as owner

-- ============================================================
-- 1. Drop the existing FOR ALL policy
-- ============================================================
DROP POLICY IF EXISTS "Org admins can manage members" ON org_members;

-- ============================================================
-- 2. Create granular policies
-- ============================================================

-- INSERT: allow if the user is already an owner/admin of the org,
-- OR the user is inserting themselves into an org they just created.
CREATE POLICY "Org admins can add members" ON org_members
  FOR INSERT WITH CHECK (
    -- Case A: user is already an owner or admin of this org
    org_id IN (
      SELECT om.org_id FROM org_members om
      WHERE om.user_id = auth.uid()
        AND om.role IN ('owner', 'admin')
    )
    OR
    -- Case B: user is inserting themselves as the owner of an org they own
    (
      user_id = auth.uid()
      AND org_id IN (
        SELECT o.id FROM organizations o
        WHERE o.owner_id = auth.uid()
      )
    )
  );

-- UPDATE: only owners and admins can change member records
CREATE POLICY "Org admins can update members" ON org_members
  FOR UPDATE USING (
    org_id IN (
      SELECT om.org_id FROM org_members om
      WHERE om.user_id = auth.uid()
        AND om.role IN ('owner', 'admin')
    )
  );

-- DELETE: owners and admins can remove members, but cannot remove the owner
CREATE POLICY "Org admins can remove members" ON org_members
  FOR DELETE USING (
    -- caller must be owner or admin of the org
    org_id IN (
      SELECT om.org_id FROM org_members om
      WHERE om.user_id = auth.uid()
        AND om.role IN ('owner', 'admin')
    )
    -- cannot delete the owner row
    AND role <> 'owner'
  );

-- ============================================================
-- 3. Auto-insert creator as owner when an organization is created
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_organization()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO org_members (org_id, user_id, role, joined_at)
  VALUES (NEW.id, NEW.owner_id, 'owner', NOW())
  ON CONFLICT (org_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Drop the trigger first if it already exists (idempotent)
DROP TRIGGER IF EXISTS on_organization_created ON organizations;

CREATE TRIGGER on_organization_created
  AFTER INSERT ON organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_organization();
