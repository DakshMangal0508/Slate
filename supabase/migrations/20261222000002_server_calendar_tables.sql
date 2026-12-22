-- Move Edge Function token & OAuth state tables to `public` with RLS enabled
-- and ALL privileges revoked from public/anon/authenticated so only service_role
-- inside Edge Functions can access them via PostgREST/supabase-js.

create table if not exists public.calendar_tokens (
  connection_id uuid primary key references public.calendar_connections(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google', 'apple', 'outlook')),
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  caldav_username text,
  caldav_password text,
  updated_at timestamptz not null default now()
);

alter table public.calendar_tokens enable row level security;
revoke all on table public.calendar_tokens from public, anon, authenticated;

create table if not exists public.oauth_states (
  state text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_to text not null,
  created_at timestamptz not null default now()
);

alter table public.oauth_states enable row level security;
revoke all on table public.oauth_states from public, anon, authenticated;

drop table if exists private.calendar_tokens;
drop table if exists private.oauth_states;
