-- Daily dashboard aggregate for signature analytics.
-- Raw tracking events remain the source of truth; compute-daily-agg rolls them up here.

create table if not exists public.daily_signature_stats (
  day date not null,
  signature_id uuid not null references public.signatures(id) on delete cascade,
  user_id uuid,
  org_id uuid,
  opens integer not null default 0,
  unique_opens integer not null default 0,
  clicks integer not null default 0,
  unique_clicks integer not null default 0,
  banner_impressions integer not null default 0,
  dynamic_impressions integer not null default 0,
  top_links jsonb not null default '[]'::jsonb,
  device_breakdown jsonb not null default '[]'::jsonb,
  email_client_breakdown jsonb not null default '[]'::jsonb,
  geo_breakdown jsonb not null default '[]'::jsonb,
  banner_performance jsonb not null default '[]'::jsonb,
  raw_event_count integer not null default 0,
  recomputed_at timestamptz not null default now(),
  primary key (day, signature_id)
);

alter table public.daily_signature_stats
  add column if not exists user_id uuid,
  add column if not exists org_id uuid,
  add column if not exists opens integer not null default 0,
  add column if not exists unique_opens integer not null default 0,
  add column if not exists clicks integer not null default 0,
  add column if not exists unique_clicks integer not null default 0,
  add column if not exists banner_impressions integer not null default 0,
  add column if not exists dynamic_impressions integer not null default 0,
  add column if not exists top_links jsonb not null default '[]'::jsonb,
  add column if not exists device_breakdown jsonb not null default '[]'::jsonb,
  add column if not exists email_client_breakdown jsonb not null default '[]'::jsonb,
  add column if not exists geo_breakdown jsonb not null default '[]'::jsonb,
  add column if not exists banner_performance jsonb not null default '[]'::jsonb,
  add column if not exists raw_event_count integer not null default 0,
  add column if not exists recomputed_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'daily_signature_stats'
      and column_name = 'total_clicks'
  ) then
    update public.daily_signature_stats
      set clicks = greatest(clicks, total_clicks)
      where total_clicks is not null;
  end if;
end $$;

create unique index if not exists daily_signature_stats_day_signature_uidx
  on public.daily_signature_stats (day, signature_id);

create index if not exists daily_signature_stats_user_day_idx
  on public.daily_signature_stats (user_id, day desc);

create index if not exists daily_signature_stats_signature_day_idx
  on public.daily_signature_stats (signature_id, day desc);

create index if not exists daily_signature_stats_recomputed_at_idx
  on public.daily_signature_stats (recomputed_at desc);

alter table public.daily_signature_stats enable row level security;

grant select on public.daily_signature_stats to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_signature_stats'
      and policyname = 'users can read own daily signature stats'
  ) then
    create policy "users can read own daily signature stats"
      on public.daily_signature_stats
      for select
      to authenticated
      using (
        (select auth.uid()) = user_id
        or signature_id in (
          select id from public.signatures where user_id = (select auth.uid())
        )
      );
  end if;
end $$;

do $$
declare
  raw_table text;
  time_column text;
begin
  foreach raw_table in array array['analytics_events', 'signature_analytics_events', 'signature_events']
  loop
    foreach time_column in array array['occurred_at', 'created_at', 'inserted_at']
    loop
      if to_regclass('public.' || raw_table) is not null
        and exists (
          select 1
          from information_schema.columns
          where table_schema = 'public'
            and table_name = raw_table
            and column_name = 'signature_id'
        )
        and exists (
          select 1
          from information_schema.columns
          where table_schema = 'public'
            and table_name = raw_table
            and column_name = time_column
        )
      then
        execute format(
          'create index if not exists %I on public.%I (signature_id, %I desc)',
          raw_table || '_signature_' || time_column || '_idx',
          raw_table,
          time_column
        );
      end if;
    end loop;
  end loop;
end $$;

comment on table public.daily_signature_stats is
  'Daily dashboard aggregate computed from raw analytics events by compute-daily-agg.';

comment on column public.daily_signature_stats.raw_event_count is
  'Number of source raw analytics events included in this day/signature aggregate row.';
