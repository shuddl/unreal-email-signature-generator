-- supabase/migrations/20260304000001_agent_runs_llm_brief.sql
--
-- Phase 2 additive migration: expand agent_runs.run_type check constraint
-- to include 'llm_brief' (LLM-powered daily brief via Claude API).
--
-- Approach: drop old constraint, add new one with the expanded value set.
-- Forward-compatible: existing rows (daily_brief, anomaly_check) are unaffected.

alter table public.agent_runs
  drop constraint if exists agent_runs_run_type_check;

alter table public.agent_runs
  add constraint agent_runs_run_type_check
  check (run_type in ('daily_brief', 'anomaly_check', 'experiment_eval', 'weekly_strategy', 'llm_brief'));
