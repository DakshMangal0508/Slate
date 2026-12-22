-- Slate sync polish migration
-- Adds subtasks JSONB on tasks for seamless offline-first sync
-- and adds synced tables to the supabase_realtime publication.

alter table public.tasks
  add column if not exists subtasks jsonb not null default '[]'::jsonb;

-- Allow soft-deletes / clean upserts on focus_milestones
alter table public.focus_milestones
  add column if not exists deleted_at timestamptz;

-- Ensure Realtime publication broadcasts live changes across desktop & mobile
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'tasks',
    'time_blocks',
    'habits',
    'habit_logs',
    'water_logs',
    'daily_journals',
    'quick_notes',
    'books',
    'focus_goals',
    'focus_milestones',
    'recurring_rules',
    'day_templates',
    'day_template_items'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;
