-- Slate v2 extensions migration
-- Adds Liquid Glass / Shader / Onboarding columns, Journal fields, Bookshelf, and 2027 Focus Map tables.

-- 1. Extend profiles with Slate UI, glass, shader & onboarding fields
alter table public.profiles
  add column if not exists shader_style text not null default 'mesh'
    check (shader_style in ('mesh', 'grain', 'swirl', 'warp', 'smoke-ring', 'god-rays', 'static-mesh')),
  add column if not exists shader_speed numeric(4, 2) not null default 0.28
    check (shader_speed >= 0 and shader_speed <= 1),
  add column if not exists glass_opacity numeric(4, 2) not null default 0.38
    check (glass_opacity >= 0.15 and glass_opacity <= 0.96),
  add column if not exists sound_enabled boolean not null default true,
  add column if not exists focus_year_title text not null default '2027 FOCUS',
  add column if not exists has_completed_onboarding boolean not null default false,
  add column if not exists last_weekly_review_at timestamptz;

-- 2. Extend daily_journals with Reel 1 & Reel 2 reflection fields
alter table public.daily_journals
  add column if not exists three_good_things text[] not null default array['', '', ''],
  add column if not exists one_line_memory text not null default '',
  add column if not exists energy smallint check (energy is null or energy between 1 and 5),
  add column if not exists sleep_hours numeric(4, 2) check (sleep_hours is null or (sleep_hours >= 0 and sleep_hours <= 24));

-- 3. Bookshelf / Reading Library
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  author text not null default 'Unknown author',
  status text not null default 'reading' check (status in ('reading', 'finished', 'queued')),
  pages_read integer not null default 0 check (pages_read >= 0),
  total_pages integer not null default 250 check (total_pages > 0),
  cover_from text not null default '#0f172a',
  cover_to text not null default '#34d399',
  rating smallint check (rating is null or rating between 1 and 5),
  note text,
  is_active boolean not null default false,
  finished_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 4. 2027 Focus Map goals & sub-milestones
create table if not exists public.focus_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  area text not null,
  headline text not null,
  progress smallint not null default 0 check (progress between 0 and 100),
  color text not null default '#34D399',
  milestone text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.focus_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.focus_goals(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_books_user_sync on public.books (user_id, updated_at, id);
create index if not exists idx_focus_goals_user_sync on public.focus_goals (user_id, updated_at, id);
create index if not exists idx_focus_milestones_goal on public.focus_milestones (goal_id);

-- Updated-at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array['books', 'focus_goals', 'focus_milestones'] loop
    if not exists (
      select 1 from pg_trigger where tgname = 'trg_' || tbl || '_updated_at'
    ) then
      execute format(
        'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.handle_updated_at()',
        tbl,
        tbl
      );
    end if;
  end loop;
end;
$$;

-- RLS policies (strictly TO authenticated + (select auth.uid()) = user_id)
do $$
declare
  tbl text;
begin
  foreach tbl in array array['books', 'focus_goals', 'focus_milestones'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_select_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_insert_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_update_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_delete_own', tbl);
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
