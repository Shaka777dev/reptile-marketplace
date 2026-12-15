-- =============================================================================
-- Security hardening (15 Dec 2026)
--  1. Bookings: outside the booking functions, only notes can change
--     (customer contact details: admins only).
--  2. Stripe secrets in operator_private: written only by the server.
--  3. Public writes (bookings, payment reports, enquiries) go through the
--     server, which rate-limits them; browsers can no longer call them directly.
--  4. Rate limiter covers bookings, payment reports, enquiries and retries.
--  5. New tables/functions are no longer exposed to browsers by default.
-- =============================================================================

-- 1. Bookings guard: whitelist instead of blacklist ---------------------------
create or replace function public.bookings_guard()
returns trigger language plpgsql as $$
declare
  -- guests is a generated column (not yet computed in BEFORE triggers)
  v_allowed text[] := array['operator_notes', 'updated_at', 'guests'];
begin
  if coalesce(current_setting('app.booking_op', true), '') = 'on' then
    return new;
  end if;
  if public.is_privileged() then
    v_allowed := v_allowed || array['customer_name', 'customer_email', 'customer_phone',
                                    'customer_country', 'pickup_location', 'customer_notes'];
  end if;
  if (to_jsonb(new) - v_allowed) is distinct from (to_jsonb(old) - v_allowed) then
    raise exception 'Booking status, date, guests, payment and amounts change only through booking functions'
      using errcode = '42501';
  end if;
  return new;
end $$;

-- 2. Stripe secret columns: server (service role) only ------------------------
create or replace function public.operator_private_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() and (
       new.commission_rate is distinct from old.commission_rate
    or new.admin_notes is distinct from old.admin_notes
    or new.operator_id is distinct from old.operator_id) then
    raise exception 'Operators cannot change commission or admin notes' using errcode = '42501';
  end if;
  if not public.is_service_role() and (
       new.stripe_key_encrypted is distinct from old.stripe_key_encrypted
    or new.stripe_key_hint is distinct from old.stripe_key_hint
    or new.stripe_mode is distinct from old.stripe_mode
    or new.stripe_webhook_secret_encrypted is distinct from old.stripe_webhook_secret_encrypted) then
    raise exception 'Stripe settings can only be changed from the dashboard' using errcode = '42501';
  end if;
  return new;
end $$;

-- 3. Public writes only through the server ------------------------------------
revoke execute on function public.create_booking(uuid, date, int, int, public.payment_method, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.create_booking(uuid, date, int, int, public.payment_method, text, text, text, text, text, text)
  to service_role;
revoke execute on function public.report_promptpay_payment(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.report_promptpay_payment(text, text, text, text, text) to service_role;

drop policy if exists enquiries_insert on public.enquiries;
revoke insert on public.enquiries from anon, authenticated;

-- Nobody but the server and admins needs these internals
revoke execute on function public.expire_stale_bookings() from anon;

-- 4. Rate limiter: more kinds -------------------------------------------------
alter table public.auth_attempts drop constraint if exists auth_attempts_kind_check;
alter table public.auth_attempts add constraint auth_attempts_kind_check check (kind in (
  'login', 'reset_request', 'reset_verify', 'password_change',
  'booking', 'payment_report', 'enquiry', 'checkout_retry'));

-- Seconds to wait before another attempt is allowed (0 = allowed).
--   login / password_change: 5 failures per email or 30 per IP in 15 min (success clears)
--   reset_request:           3 per email or 10 per IP per hour
--   reset_verify:            5 wrong codes per email or 20 per IP in 15 min
--   booking:                 5 per email or 10 per IP per hour
--   payment_report:          5 per booking or 20 per IP per hour
--   enquiry:                 3 per email/phone or 5 per IP per hour
--   checkout_retry:          10 per booking or 30 per IP per hour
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
  v_failures_only boolean := false;
  v_since timestamptz;
  v_nth timestamptz;
  v_wait int := 0;
begin
  case p_kind
    when 'login', 'password_change' then v_window := '15 minutes'; v_id_limit := 5;  v_ip_limit := 30; v_failures_only := true;
    when 'reset_request'            then v_window := '1 hour';     v_id_limit := 3;  v_ip_limit := 10;
    when 'reset_verify'             then v_window := '15 minutes'; v_id_limit := 5;  v_ip_limit := 20; v_failures_only := true;
    when 'booking'                  then v_window := '1 hour';     v_id_limit := 5;  v_ip_limit := 10;
    when 'payment_report'           then v_window := '1 hour';     v_id_limit := 5;  v_ip_limit := 20;
    when 'enquiry'                  then v_window := '1 hour';     v_id_limit := 3;  v_ip_limit := 5;
    when 'checkout_retry'           then v_window := '1 hour';     v_id_limit := 10; v_ip_limit := 30;
    else raise exception 'unknown attempt kind %', p_kind;
  end case;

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
revoke execute on function public.auth_attempt_check(text, text, text) from public, anon, authenticated;
grant execute on function public.auth_attempt_check(text, text, text) to service_role;

-- 5. Stop exposing future tables and functions to browsers automatically ------
alter default privileges in schema public revoke select, insert, update, delete on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;   -- PUBLIC's default is global, not per-schema
alter default privileges in schema public grant execute on functions to service_role;
