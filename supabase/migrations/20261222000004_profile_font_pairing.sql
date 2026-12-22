-- Persist user's chosen typography font pairing on profiles

alter table public.profiles
  add column if not exists font_pairing text not null default 'modern'
  check (font_pairing in ('modern', 'grotesk', 'editorial', 'bricolage'));
