-- =============================================================================
-- Sign-in security: attempt limiter for login and password recovery.
-- Server code (service role only) calls auth_attempt_check before an attempt
-- and auth_attempt_record after it. Nothing here is reachable by browsers.
-- =============================================================================

create table public.auth_attempts (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('login', 'reset_request', 'reset_verify', 'password_change')),
  identifier  text not null,           -- lower-cased email
  ip          text,
  success     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index auth_attempts_identifier_idx on public.auth_attempts (kind, identifier, created_at desc);
create index auth_attempts_ip_idx on public.auth_attempts (kind, ip, created_at desc);

alter table public.auth_attempts enable row level security;   -- no policies: browsers get nothing
revoke all on public.auth_attempts from public, anon, authenticated;
grant all on public.auth_attempts to service_role;

-- Seconds the caller must wait before trying again (0 = allowed).
--   login / password_change: 5 failures per email or 30 per IP in 15 minutes
--                            (a successful sign-in clears the email's count)
--   reset_request:           3 requests per email or 10 per IP per hour
--   reset_verify:            5 wrong codes per email or 20 per IP in 15 minutes
create or replace function public.auth_attempt_check(p_kind text, p_identifier text, p_ip text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window interval;
  v_id_limit int;
  v_ip_limit int;
  v_failures_only boolean;
  v_since timestamptz;
  v_nth timestamptz;
  v_wait int := 0;
begin
  if p_kind in ('login', 'password_change') then
    v_window := interval '15 minutes'; v_id_limit := 5; v_ip_limit := 30; v_failures_only := true;
  elsif p_kind = 'reset_request' then
    v_window := interval '1 hour'; v_id_limit := 3; v_ip_limit := 10; v_failures_only := false;
  elsif p_kind = 'reset_verify' then
    v_window := interval '15 minutes'; v_id_limit := 5; v_ip_limit := 20; v_failures_only := true;
  else
    raise exception 'unknown attempt kind %', p_kind;
  end if;

  -- Per email: only count since the last success (for failure-based limits)
  v_since := now() - v_window;
  if v_failures_only then
    select greatest(v_since, coalesce(max(created_at), v_since)) into v_since
      from auth_attempts
     where kind = p_kind and identifier = lower(p_identifier) and success and created_at > now() - v_window;
  end if;

  select created_at into v_nth
    from auth_attempts
   where kind = p_kind and identifier = lower(p_identifier) and created_at > v_since
     and (not v_failures_only or not success)
   order by created_at desc
  offset v_id_limit - 1 limit 1;
  if v_nth is not null then
    v_wait := greatest(v_wait, ceil(extract(epoch from (v_nth + v_window - now())))::int);
  end if;

  if p_ip is not null and p_ip <> '' then
    v_nth := null;
    select created_at into v_nth
      from auth_attempts
     where kind = p_kind and ip = p_ip and created_at > now() - v_window
       and (not v_failures_only or not success)
     order by created_at desc
    offset v_ip_limit - 1 limit 1;
    if v_nth is not null then
      v_wait := greatest(v_wait, ceil(extract(epoch from (v_nth + v_window - now())))::int);
    end if;
  end if;

  return greatest(v_wait, 0);
end;
$$;

create or replace function public.auth_attempt_record(p_kind text, p_identifier text, p_ip text, p_success boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into auth_attempts (kind, identifier, ip, success)
  values (p_kind, lower(p_identifier), nullif(p_ip, ''), p_success);
  -- keep the table small
  delete from auth_attempts where created_at < now() - interval '2 days';
end;
$$;

revoke execute on function public.auth_attempt_check(text, text, text) from public, anon, authenticated;
revoke execute on function public.auth_attempt_record(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.auth_attempt_check(text, text, text) to service_role;
grant execute on function public.auth_attempt_record(text, text, text, boolean) to service_role;
