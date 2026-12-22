-- Two-way calendar write-back tracking on time_blocks and provider isolation on oauth_states

alter table public.time_blocks
  add column if not exists external_event_id text,
  add column if not exists external_connection_id uuid references public.calendar_connections(id) on delete set null;

create index if not exists time_blocks_external_event_idx
  on public.time_blocks (user_id, external_event_id)
  where external_event_id is not null;

alter table public.oauth_states
  add column if not exists provider text not null default 'google'
  check (provider in ('google', 'outlook'));
