-- Harden automation_rules RLS with explicit CRUD policies.
-- This avoids ambiguity in INSERT handling and makes policy intent clear.

DROP POLICY IF EXISTS "Users can manage own automation rules" ON public.automation_rules;
DROP POLICY IF EXISTS "automation_rules_select" ON public.automation_rules;
DROP POLICY IF EXISTS "automation_rules_insert" ON public.automation_rules;
DROP POLICY IF EXISTS "automation_rules_update" ON public.automation_rules;
DROP POLICY IF EXISTS "automation_rules_delete" ON public.automation_rules;

CREATE POLICY "automation_rules_select" ON public.automation_rules
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "automation_rules_insert" ON public.automation_rules
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "automation_rules_update" ON public.automation_rules
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "automation_rules_delete" ON public.automation_rules
  FOR DELETE USING (auth.uid() = user_id);
