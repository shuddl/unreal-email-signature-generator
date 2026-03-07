-- supabase/migrations/20260303000002_signature_variants.sql
create table if not exists public.signature_variants (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  signature_id uuid references public.signatures(id) on delete cascade not null,
  name text not null,
  variant_type text not null default 'outbound' check (variant_type in ('outbound','support','investor','recruiting','custom')),
  html text not null,
  cta_type text check (cta_type in ('book_call','case_study','download','waitlist','follow','custom')),
  cta_label text,
  cta_destination_url text,
  tracking_slug text unique,
  is_active boolean default true,
  is_control boolean default false,
  weight integer default 50 check (weight between 0 and 100),
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.signature_variants enable row level security;
create policy "users own signature_variants" on public.signature_variants
  for all using (auth.uid() = user_id);
