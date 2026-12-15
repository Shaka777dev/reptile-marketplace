-- =============================================================================
-- Operator self sign-up (17 Dec 2026)
--
-- Tour operators apply on /join. An application is ONLY a request:
--   * it creates no login, no operator and no public page;
--   * only the server (service role) can write applications, after rate
--     limits, bot checks and file checks; browsers can't touch the table;
--   * uploaded licence/insurance files go to a private bucket nobody but the
--     server can read;
--   * an admin reviews it; approving creates the operator (Pending, page
--     hidden) and emails the applicant a one-time invite link, which is what
--     proves they own the email address.
-- =============================================================================

create type public.application_status as enum ('submitted', 'approved', 'rejected', 'spam');

create table public.operator_applications (
  id              uuid primary key default gen_random_uuid(),
  business_name   text not null check (char_length(business_name) between 2 and 120),
  contact_name    text not null check (char_length(contact_name) between 2 and 120),
  email           text not null check (char_length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone           text check (char_length(phone) <= 30),
  line_id         text check (char_length(line_id) <= 60),
  location        text check (char_length(location) <= 120),
  activities      text[] not null default '{}' check (cardinality(activities) <= 12),
  website         text check (char_length(website) <= 200),
  licence_number  text not null check (char_length(licence_number) between 3 and 80),
  preferred_slug  text check (preferred_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(preferred_slug) <= 60),
  message         text check (char_length(message) <= 2000),
  licence_path    text,
  insurance_path  text,
  status          public.application_status not null default 'submitted',
  ip              text,
  user_agent      text,
  created_at      timestamptz not null default now(),
  reviewed_at     timestamptz,
  reviewed_by     uuid references auth.users(id),
  review_note     text check (char_length(review_note) <= 1000),
  operator_id     uuid references public.operators(id) on delete set null
);
create index operator_applications_status_idx on public.operator_applications (status, created_at desc);
create index operator_applications_email_idx on public.operator_applications (lower(email));

alter table public.operator_applications enable row level security;
create policy operator_applications_admin_select on public.operator_applications for select
  using ((select public.is_admin()));
create policy operator_applications_admin_update on public.operator_applications for update
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.operator_applications from public, anon, authenticated;
grant select, update on public.operator_applications to authenticated;   -- RLS: admins only
grant all on public.operator_applications to service_role;

-- Private bucket for application documents (no policies: server only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('operator-applications', 'operator-applications', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Rate limiter: add "application" (2 per email / 5 per IP per day)
alter table public.auth_attempts drop constraint if exists auth_attempts_kind_check;
alter table public.auth_attempts add constraint auth_attempts_kind_check check (kind in (
  'login', 'reset_request', 'reset_verify', 'password_change',
  'booking', 'payment_report', 'enquiry', 'checkout_retry', 'application'));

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
    when 'application'              then v_window := '1 day';      v_id_limit := 2;  v_ip_limit := 5;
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

-- Reserve the new page address
alter table public.operators drop constraint operators_slug_check;
alter table public.operators add constraint operators_slug_check
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
         and slug not in ('b', 'api', 'auth', 'login', 'manage', 'legal', 'contact', 'admin', 'dashboard',
                          'about', 'pricing', 'help', 'images', 'forgot-password', 'invoices', 'terms', 'privacy', 'join'));
