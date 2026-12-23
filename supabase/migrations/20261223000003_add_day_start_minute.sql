-- Support minute precision (0..59) for the logical day reset clock.
alter table public.profiles
  add column if not exists day_start_minute smallint not null default 0
  check (day_start_minute between 0 and 59);
