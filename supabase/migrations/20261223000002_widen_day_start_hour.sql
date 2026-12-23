-- Allow any hour of the day (0..23) as the logical day reset hour.
alter table public.profiles
  drop constraint if exists profiles_day_start_hour_check;

alter table public.profiles
  add constraint profiles_day_start_hour_check
  check (day_start_hour between 0 and 23);
