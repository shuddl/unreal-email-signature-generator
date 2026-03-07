-- supabase/migrations/20260303000003_link_tracking.sql
create table if not exists public.signature_clicks (
  id uuid default gen_random_uuid() primary key,
  variant_id uuid references public.signature_variants(id) on delete set null,
  tracking_slug text not null,
  clicked_at timestamptz default now() not null,
  referrer text,
  device_type text,
  ip_hash text,
  utm_source text,
  utm_medium text,
  utm_campaign text
);

-- clicks are append-only, users can read their own variant clicks
alter table public.signature_clicks enable row level security;
create policy "users read their clicks" on public.signature_clicks
  for select using (
    variant_id in (
      select id from public.signature_variants where user_id = auth.uid()
    )
  );
-- inserts from worker (service role), no user insert needed
