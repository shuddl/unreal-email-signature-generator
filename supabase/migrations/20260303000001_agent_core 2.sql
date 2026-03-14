-- supabase/migrations/20260303000001_agent_core.sql
create table if not exists public.agent_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null unique,
  role_title text not null default 'Growth Marketer',
  role_template text not null default 'founder',
  tone text not null default 'direct' check (tone in ('direct','warm','minimal','playful','premium')),
  authority_level text not null default 'suggest' check (authority_level in ('suggest','semi-auto','auto')),
  work_hours jsonb not null default '{"frequency":"daily","timezone":"UTC"}',
  brand_voice text,
  banned_phrases text[] default '{}',
  icp_definitions jsonb default '[]',
  primary_offer text,
  guardrails jsonb not null default '{"max_sends_per_day":50,"require_approval_for_signature":true,"require_approval_for_campaign":true}',
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.agent_tasks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null check (type in ('signature_update','campaign_draft','brief','experiment','recommendation')),
  title text not null,
  description text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','completed','in_progress')),
  priority integer default 5,
  payload jsonb default '{}',
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.agent_runs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  run_type text not null check (run_type in ('daily_brief','anomaly_check','experiment_eval','weekly_strategy')),
  started_at timestamptz default now() not null,
  completed_at timestamptz,
  output jsonb default '{}',
  error text
);

-- RLS
alter table public.agent_profiles enable row level security;
alter table public.agent_tasks enable row level security;
alter table public.agent_runs enable row level security;

create policy "users own agent_profiles" on public.agent_profiles
  for all using (auth.uid() = user_id);
create policy "users own agent_tasks" on public.agent_tasks
  for all using (auth.uid() = user_id);
create policy "users own agent_runs" on public.agent_runs
  for all using (auth.uid() = user_id);
