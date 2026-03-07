-- supabase/migrations/20260303000005_ab_testing.sql
-- Phase 3: A/B Testing Engine — impression tracking and experiment result snapshots

-- ─── signature_impressions ─────────────────────────────────────────────────────
-- Records every time a user views a signature variant so we can calculate a true CTR
-- (clicks / impressions) rather than relying on click data alone.

create table public.signature_impressions (
  id uuid default gen_random_uuid() primary key,
  variant_id uuid references public.signature_variants(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  viewed_at timestamptz default now() not null
);

-- ─── experiment_results ────────────────────────────────────────────────────────
-- Snapshot of experiment evaluation results, written by the orchestrator weekly.
-- Supports both 'signature' and 'campaign' experiment types via experiment_type +
-- experiment_id so we can reuse this table for both SignatureVariant and
-- CampaignVariant A/B experiments.

create table public.experiment_results (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  experiment_type text not null check (experiment_type in ('signature', 'campaign')),
  experiment_id uuid not null, -- signature_id or campaign_id (polymorphic ref)
  control_variant_id uuid,
  winner_variant_id uuid,
  control_ctr float,
  variant_ctr float,
  uplift float,
  is_significant boolean default false,
  sample_size integer,
  evaluated_at timestamptz default now() not null,
  status text not null default 'inconclusive'
    check (status in ('inconclusive', 'variant_wins', 'control_wins', 'rolled_out'))
);

-- ─── Indexes ───────────────────────────────────────────────────────────────────

create index if not exists signature_impressions_variant_id_idx
  on public.signature_impressions (variant_id);

create index if not exists signature_impressions_user_id_idx
  on public.signature_impressions (user_id);

create index if not exists signature_impressions_viewed_at_idx
  on public.signature_impressions (viewed_at);

create index if not exists experiment_results_user_id_idx
  on public.experiment_results (user_id);

create index if not exists experiment_results_experiment_id_idx
  on public.experiment_results (experiment_id);

create index if not exists experiment_results_evaluated_at_idx
  on public.experiment_results (evaluated_at);

-- ─── RLS ──────────────────────────────────────────────────────────────────────

alter table public.signature_impressions enable row level security;
alter table public.experiment_results enable row level security;

create policy "users own impressions"
  on public.signature_impressions
  for all
  using (auth.uid() = user_id);

create policy "users own results"
  on public.experiment_results
  for all
  using (auth.uid() = user_id);
