-- Slate initial schema for Supabase (Postgres)
-- Security rules followed:
--   - RLS enabled on every table in `public`
--   - `TO authenticated` + `(select auth.uid()) = user_id` (no deprecated auth.role())
--   - Explicit USING + WITH CHECK on updates/writes
--   - Server-clock `updated_at` trigger for conflict-safe delta sync
--   - SECURITY INVOKER on views; signup trigger locked down with fixed search_path

create extension if not exists "pgcrypto";

-- Helper: stamp updated_at using Postgres server clock
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'UTC',
  day_start_hour smallint not null default 4 check (day_start_hour between 0 and 8),
  water_goal_ml integer not null default 2500 check (water_goal_ml > 0),
  water_unit text not null default 'ml' check (water_unit in ('ml', 'oz')),
  water_presets_ml integer[] not null default array[250, 500],
  workday_start_min smallint not null default 360,  -- 06:00
  workday_end_min smallint not null default 1320,   -- 22:00
  theme text not null default 'warm-paper',
  streak_freeze_balance smallint not null default 1 check (streak_freeze_balance >= 0),
  quiet_hours_start smallint,
  quiet_hours_end smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Recurring Rules (materialized on demand in client/edge)
create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('task', 'time_block')),
  title text not null,
  notes text,
  priority text not null default 'medium' check (priority in ('top', 'high', 'medium', 'low')),
  estimated_minutes integer,
  default_start_min smallint,
  frequency text not null check (frequency in ('daily', 'weekdays', 'weekly', 'monthly')),
  interval_count smallint not null default 1 check (interval_count >= 1),
  days_of_week smallint[],
  day_of_month smallint check (day_of_month is null or day_of_month between 1 and 31),
  starts_on date not null,
  ends_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 3. Tasks (supports Top-3, subtasks, backlog inbox, rollover)
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_task_id uuid references public.tasks(id) on delete cascade,
  recurring_rule_id uuid references public.recurring_rules(id) on delete set null,
  title text not null,
  notes text,
  scheduled_date date,
  is_top_three boolean not null default false,
  top_three_rank smallint check (top_three_rank is null or top_three_rank between 1 and 3),
  priority text not null default 'medium' check (priority in ('top', 'high', 'medium', 'low')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done', 'cancelled')),
  estimated_minutes integer,
  due_at timestamptz,
  completed_at timestamptz,
  position integer not null default 0,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint uq_recurring_task_date unique (recurring_rule_id, scheduled_date)
);

-- 4. Time Blocks (hourly schedule)
create table public.time_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  recurring_rule_id uuid references public.recurring_rules(id) on delete set null,
  local_date date not null,
  title text not null,
  notes text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  color text,
  is_focus_block boolean not null default true,
  is_completed boolean not null default false,
  completed_at timestamptz,
  reminder_minutes_before smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (end_at > start_at)
);

-- 5. Habits & Habit Logs
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  icon text,
  color text,
  schedule_type text not null default 'daily' check (schedule_type in ('daily', 'weekdays', 'weekly_target')),
  days_of_week smallint[],
  weekly_target smallint check (weekly_target is null or weekly_target between 1 and 7),
  goal_type text not null default 'boolean' check (goal_type in ('boolean', 'numeric')),
  goal_value numeric(10, 2) not null default 1 check (goal_value > 0),
  unit text,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  local_date date not null,
  value numeric(10, 2) not null default 0,
  completed boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (habit_id, local_date)
);

-- 6. Water Logs (append-only for conflict-free multi-device sums)
create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  amount_ml integer not null check (amount_ml > 0 and amount_ml <= 5000),
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 7. Daily Journals / Reflection
create table public.daily_journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  morning_intention text,
  freeform_notes text,
  evening_wins text,
  evening_blockers text,
  gratitude text,
  mood smallint check (mood is null or mood between 1 and 5),
  day_closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, local_date)
);

-- 8. Quick Notes
create table public.quick_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  body text not null default '',
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  converted_task_id uuid references public.tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 9. Day Templates
create table public.day_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  morning_prompt text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.day_template_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid not null references public.day_templates(id) on delete cascade,
  item_type text not null check (item_type in ('task', 'time_block')),
  title text not null,
  start_min smallint,
  duration_min smallint,
  priority text default 'medium' check (priority in ('top', 'high', 'medium', 'low')),
  is_top_three boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 10. Streaks (cached summary + auditable freeze/completion events)
create table public.streak_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  streak_key text not null,
  current_count integer not null default 0,
  longest_count integer not null default 0,
  last_qualified_date date,
  updated_at timestamptz not null default now(),
  unique (user_id, streak_key)
);

create table public.streak_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  streak_key text not null,
  local_date date not null,
  event_type text not null check (event_type in ('qualified', 'freeze_used', 'reset')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, streak_key, local_date)
);

-- 11. External Calendar Integration (Phase 3; tokens live strictly in Vault / Edge Functions)
create table public.calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google', 'outlook', 'ics')),
  account_email text,
  external_calendar_id text not null,
  display_name text,
  color text,
  sync_direction text not null default 'read' check (sync_direction in ('read', 'two_way')),
  vault_secret_id uuid,
  sync_cursor text,
  last_synced_at timestamptz,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.external_calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.calendar_connections(id) on delete cascade,
  external_event_id text not null,
  title text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  is_all_day boolean not null default false,
  status text not null default 'confirmed',
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (connection_id, external_event_id)
);

-- 12. Subscriptions (written ONLY by billing webhook Edge Function via service_role)
create table public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null check (provider in ('stripe', 'lemonsqueezy', 'paddle')),
  provider_customer_id text,
  provider_subscription_id text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'active',
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

-- Safe view for calendar connections omitting internal token metadata
create view public.calendar_connections_safe
with (security_invoker = true) as
select
  id,
  user_id,
  provider,
  account_email,
  external_calendar_id,
  display_name,
  color,
  sync_direction,
  last_synced_at,
  is_enabled,
  created_at,
  updated_at
from public.calendar_connections;

-- Indexes for fast Today view & cursor-based delta sync
create index idx_tasks_user_date on public.tasks (user_id, scheduled_date) where deleted_at is null;
create index idx_tasks_user_sync on public.tasks (user_id, updated_at, id);
create index idx_time_blocks_user_date on public.time_blocks (user_id, local_date) where deleted_at is null;
create index idx_time_blocks_user_sync on public.time_blocks (user_id, updated_at, id);
create index idx_habit_logs_user_date on public.habit_logs (user_id, local_date) where deleted_at is null;
create index idx_habit_logs_user_sync on public.habit_logs (user_id, updated_at, id);
create index idx_water_logs_user_date on public.water_logs (user_id, local_date) where deleted_at is null;
create index idx_water_logs_user_sync on public.water_logs (user_id, updated_at, id);
create index idx_journals_user_sync on public.daily_journals (user_id, updated_at, id);
create index idx_notes_user_sync on public.quick_notes (user_id, updated_at, id);
create index idx_ext_events_user_date on public.external_calendar_events (user_id, local_date) where deleted_at is null;
create index idx_streak_events_user_key_date on public.streak_events (user_id, streak_key, local_date);

-- Updated-at triggers (server clock authority)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'recurring_rules',
    'tasks',
    'time_blocks',
    'habits',
    'habit_logs',
    'water_logs',
    'daily_journals',
    'quick_notes',
    'day_templates',
    'day_template_items',
    'streak_states',
    'streak_events',
    'calendar_connections',
    'external_calendar_events',
    'subscriptions'
  ] loop
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.handle_updated_at()',
      tbl,
      tbl
    );
  end loop;
end;
$$;

-- Row-Level Security (RLS)
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'recurring_rules',
    'tasks',
    'time_blocks',
    'habits',
    'habit_logs',
    'water_logs',
    'daily_journals',
    'quick_notes',
    'day_templates',
    'day_template_items',
    'streak_states',
    'streak_events'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_select_own', tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      tbl || '_insert_own', tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl || '_update_own', tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_delete_own', tbl
    );
  end loop;
end;
$$;

-- Read-only client tables (written by Edge Functions via service_role)
alter table public.calendar_connections enable row level security;
create policy "calendar_connections_select_own" on public.calendar_connections
  for select to authenticated using ((select auth.uid()) = user_id);
revoke select (vault_secret_id, sync_cursor) on public.calendar_connections from anon, authenticated;

alter table public.external_calendar_events enable row level security;
create policy "external_calendar_events_select_own" on public.external_calendar_events
  for select to authenticated using ((select auth.uid()) = user_id);

alter table public.subscriptions enable row level security;
create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);

-- Auto-create profile + free subscription on signup
-- Kept in a private schema so it is not exposed as a PostgREST RPC endpoint.
create schema if not exists private;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, provider, plan, status)
  values (new.id, 'stripe', 'free', 'active')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
