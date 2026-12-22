-- Adds 'apple' calendar provider support and a non-exposed private token table
-- for server-side Google OAuth2 refresh tokens and Apple iCloud CalDAV credentials.

alter table public.calendar_connections
  drop constraint if exists calendar_connections_provider_check;

alter table public.calendar_connections
  add constraint calendar_connections_provider_check
  check (provider in ('google', 'apple', 'outlook', 'ics'));

create schema if not exists private;

create table if not exists private.calendar_tokens (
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

-- Strictly inaccessible from client roles (PostgREST never exposes `private`)
revoke all on table private.calendar_tokens from public, anon, authenticated;

-- Also track short-lived signed OAuth state nonces to prevent CSRF
create table if not exists private.oauth_states (
  state text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_to text not null,
  created_at timestamptz not null default now()
);

revoke all on table private.oauth_states from public, anon, authenticated;
