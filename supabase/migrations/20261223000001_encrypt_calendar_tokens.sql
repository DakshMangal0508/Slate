-- Encrypt calendar OAuth tokens and iCloud CalDAV app-specific passwords at rest
-- using Supabase Vault (key storage) + pgcrypto (AES-256 symmetric encryption).
-- Zero downtime: existing plaintext rows are encrypted in place, and a BEFORE
-- INSERT OR UPDATE trigger guarantees plaintext tokens can never be stored again.

create schema if not exists private;

do $$
begin
  if not exists (
    select 1 from vault.secrets where name = 'slate_calendar_token_key'
  ) then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'base64'),
      'slate_calendar_token_key',
      'AES-256 symmetric key for encrypting Slate calendar tokens at rest'
    );
  end if;
end $$;

create or replace function private.encrypt_calendar_secret(plain text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  if plain is null or plain = '' then
    return plain;
  end if;
  if left(plain, 7) = 'enc:v1:' then
    return plain;
  end if;
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'slate_calendar_token_key'
  limit 1;
  if v_key is null then
    raise exception 'Missing vault key slate_calendar_token_key';
  end if;
  return 'enc:v1:' || encode(extensions.pgp_sym_encrypt(plain, v_key, 'cipher-algo=aes256'), 'base64');
end $$;

create or replace function private.decrypt_calendar_secret(cipher text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  if cipher is null or cipher = '' then
    return cipher;
  end if;
  if left(cipher, 7) <> 'enc:v1:' then
    return cipher;
  end if;
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'slate_calendar_token_key'
  limit 1;
  if v_key is null then
    raise exception 'Missing vault key slate_calendar_token_key';
  end if;
  return extensions.pgp_sym_decrypt(decode(substr(cipher, 8), 'base64'), v_key);
end $$;

revoke all on function private.encrypt_calendar_secret(text) from public, anon, authenticated;
revoke all on function private.decrypt_calendar_secret(text) from public, anon, authenticated;

create or replace function private.trg_encrypt_calendar_tokens()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.access_token := private.encrypt_calendar_secret(new.access_token);
  new.refresh_token := private.encrypt_calendar_secret(new.refresh_token);
  new.caldav_password := private.encrypt_calendar_secret(new.caldav_password);
  return new;
end $$;

revoke all on function private.trg_encrypt_calendar_tokens() from public, anon, authenticated;

drop trigger if exists encrypt_calendar_tokens_before_write on public.calendar_tokens;
create trigger encrypt_calendar_tokens_before_write
before insert or update of access_token, refresh_token, caldav_password
on public.calendar_tokens
for each row
execute function private.trg_encrypt_calendar_tokens();

-- Backfill existing plaintext rows in place (preserves live connections).
update public.calendar_tokens
set
  access_token = private.encrypt_calendar_secret(access_token),
  refresh_token = private.encrypt_calendar_secret(refresh_token),
  caldav_password = private.encrypt_calendar_secret(caldav_password)
where
  (access_token is not null and left(access_token, 7) <> 'enc:v1:')
  or (refresh_token is not null and left(refresh_token, 7) <> 'enc:v1:')
  or (caldav_password is not null and left(caldav_password, 7) <> 'enc:v1:');

-- Service-role-only RPCs for Edge Functions to read decrypted secrets without exposing key material.
create or replace function public.get_decrypted_calendar_token(
  p_user_id uuid,
  p_provider text
)
returns table (
  connection_id uuid,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  caldav_username text,
  caldav_password text
)
language sql
security definer
set search_path = ''
as $$
  select
    t.connection_id,
    private.decrypt_calendar_secret(t.access_token) as access_token,
    private.decrypt_calendar_secret(t.refresh_token) as refresh_token,
    t.expires_at,
    t.caldav_username,
    private.decrypt_calendar_secret(t.caldav_password) as caldav_password
  from public.calendar_tokens t
  where t.user_id = p_user_id
    and t.provider = p_provider
  order by t.updated_at desc
  limit 1;
$$;

create or replace function public.get_decrypted_calendar_token_by_connection(
  p_connection_id uuid
)
returns table (
  connection_id uuid,
  user_id uuid,
  provider text,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  caldav_username text,
  caldav_password text
)
language sql
security definer
set search_path = ''
as $$
  select
    t.connection_id,
    t.user_id,
    t.provider,
    private.decrypt_calendar_secret(t.access_token) as access_token,
    private.decrypt_calendar_secret(t.refresh_token) as refresh_token,
    t.expires_at,
    t.caldav_username,
    private.decrypt_calendar_secret(t.caldav_password) as caldav_password
  from public.calendar_tokens t
  where t.connection_id = p_connection_id
  limit 1;
$$;

revoke all on function public.get_decrypted_calendar_token(uuid, text) from public, anon, authenticated;
grant execute on function public.get_decrypted_calendar_token(uuid, text) to service_role;

revoke all on function public.get_decrypted_calendar_token_by_connection(uuid) from public, anon, authenticated;
grant execute on function public.get_decrypted_calendar_token_by_connection(uuid) to service_role;
