-- Widen agent_tasks.type CHECK to include 'variant_rollout'.
--
-- Found during live E2E verification: the client AgentTaskType union
-- (lib/types/agent.ts) and the approval engine both use
-- 'variant_rollout' for A/B rollout tasks, but the production CHECK
-- constraint only allowed signature_update / campaign_draft / brief /
-- experiment / recommendation — every variant rollout task insert
-- failed with a 23514 check violation.

ALTER TABLE public.agent_tasks DROP CONSTRAINT IF EXISTS agent_tasks_type_check;
ALTER TABLE public.agent_tasks ADD CONSTRAINT agent_tasks_type_check
  CHECK (type = ANY (ARRAY[
    'signature_update'::text,
    'campaign_draft'::text,
    'variant_rollout'::text,
    'brief'::text,
    'experiment'::text,
    'recommendation'::text
  ]));
