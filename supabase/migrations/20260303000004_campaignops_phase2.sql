-- supabase/migrations/20260303000004_campaignops_phase2.sql
-- Phase 2: CampaignOps — agent-managed campaigns, campaign variants, agent memory

-- ─── campaigns ────────────────────────────────────────────────────────────────
-- Note: this is the AGENT-managed campaign table for CampaignOps.
-- The existing `campaigns` table (from Phase 10) is for scheduling campaigns.

create table if not exists public.agent_campaigns (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  agent_task_id uuid references public.agent_tasks(id) on delete set null,
  name text not null,
  channel text not null default 'email' check (channel in ('email', 'social_x', 'social_linkedin')),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'active', 'paused', 'completed', 'cancelled')),
  goals jsonb not null default '{"target_ctr": 0.05, "target_replies": 10}',
  audience jsonb not null default '{}',
  schedule jsonb not null default '{}',
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- ─── campaign_variants ────────────────────────────────────────────────────────

create table if not exists public.campaign_variants (
  id uuid default gen_random_uuid() primary key,
  campaign_id uuid references public.agent_campaigns(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  subject_line text,
  body_copy text not null,
  hook text,
  cta_signature_variant_id uuid references public.signature_variants(id) on delete set null,
  is_control boolean default false,
  weight integer default 50,
  created_at timestamptz default now() not null
);

-- ─── agent_memory ─────────────────────────────────────────────────────────────
-- Structured facts the agent accumulates about the user's patterns/preferences.
-- Not conversation history — just key/value facts with confidence scores.

create table if not exists public.agent_memory (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  memory_type text not null check (memory_type in ('insight', 'pattern', 'preference', 'goal', 'constraint')),
  key text not null,
  value jsonb not null,
  confidence float default 0.5 check (confidence between 0 and 1),
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  unique (user_id, key)
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────

create index if not exists agent_campaigns_user_id_idx on public.agent_campaigns (user_id);
create index if not exists agent_campaigns_status_idx on public.agent_campaigns (status);
create index if not exists campaign_variants_campaign_id_idx on public.campaign_variants (campaign_id);
create index if not exists campaign_variants_user_id_idx on public.campaign_variants (user_id);
create index if not exists agent_memory_user_id_idx on public.agent_memory (user_id);
create index if not exists agent_memory_type_idx on public.agent_memory (memory_type);

-- ─── RLS ──────────────────────────────────────────────────────────────────────

alter table public.agent_campaigns enable row level security;
alter table public.campaign_variants enable row level security;
alter table public.agent_memory enable row level security;

create policy "users own agent_campaigns"
  on public.agent_campaigns
  for all
  using (auth.uid() = user_id);

create policy "users own campaign_variants"
  on public.campaign_variants
  for all
  using (auth.uid() = user_id);

create policy "users own agent_memory"
  on public.agent_memory
  for all
  using (auth.uid() = user_id);

-- ─── updated_at triggers ──────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger agent_campaigns_updated_at
  before update on public.agent_campaigns
  for each row execute function public.set_updated_at();

create trigger agent_memory_updated_at
  before update on public.agent_memory
  for each row execute function public.set_updated_at();
