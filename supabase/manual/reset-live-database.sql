-- =============================================================================
-- ONE-TIME RESET of the live Supabase database: Reptara -> tour booking system.
-- Deletes ALL old Reptara tables and data (there is no real data), then builds
-- the tour booking schema and makes beyondstride.ai@gmail.com admin again.
-- Run once in Supabase -> SQL Editor. Do not run again after real bookings exist.
-- =============================================================================

-- Old Reptara storage policies
drop policy if exists "media write" on storage.objects;
drop policy if exists "media update" on storage.objects;
drop policy if exists "media delete" on storage.objects;
drop policy if exists "documents read" on storage.objects;
drop policy if exists "documents write" on storage.objects;
drop policy if exists "documents delete" on storage.objects;
drop policy if exists "evidence read" on storage.objects;
drop trigger if exists on_auth_user_created on auth.users;

-- Old Reptara tables, functions and types
drop schema public cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;


-- ===== supabase/migrations/20261206000001_core_schema.sql =====
-- =============================================================================
-- Tour booking platform — core schema
-- One app serves many tour operators. Each operator gets their own booking
-- page (/{operator-slug}). Customers pay the operator directly (Stripe on the
-- operator's own account, or PromptPay); the platform records its commission
-- and invoices operators monthly. All primary keys are UUIDs; money in THB.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

create type public.app_role          as enum ('admin', 'operator', 'customer');
create type public.operator_status   as enum ('pending', 'active', 'suspended');
create type public.verification_status as enum ('unverified', 'pending', 'verified', 'rejected');
create type public.tour_status       as enum ('draft', 'active', 'archived');
create type public.booking_status    as enum (
  'pending_payment', 'payment_reported', 'confirmed', 'completed', 'cancelled', 'refunded', 'expired'
);
create type public.payment_method    as enum ('card', 'promptpay');
create type public.payment_status    as enum ('reported', 'confirmed', 'rejected');
create type public.document_status   as enum ('submitted', 'verified', 'rejected');
create type public.commission_status as enum ('outstanding', 'paid', 'void');
create type public.promptpay_id_type as enum ('phone', 'national_id', 'tax_id', 'ewallet');
create type public.enquiry_status    as enum ('new', 'handled');

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.generate_code(prefix text, len int default 6)
returns text language plpgsql as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  result text := '';
  i int;
begin
  for i in 1..len loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return prefix || '-' || result;
end $$;

-- ---------------------------------------------------------------------------
-- Operators (public profile) + operator_private (commission & payment keys)
-- ---------------------------------------------------------------------------
create table public.operators (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique
                       check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
                              and slug not in ('b', 'api', 'auth', 'login', 'manage', 'legal', 'contact',
                                               'admin', 'dashboard', 'about', 'pricing', 'help', 'images')),
  name                 text not null check (char_length(name) between 2 and 120),
  tagline              text,
  description          text,
  location             text,
  logo_path            text,
  cover_path           text,
  brand_color          text not null default '#0f766e' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  contact_phone        text,
  whatsapp             text,
  line_id              text,
  public_email         text,
  website              text,
  license_number       text,          -- e.g. TAT tour business licence, shown publicly
  cancellation_policy  text,
  status               public.operator_status not null default 'pending',
  verification_status  public.verification_status not null default 'unverified',
  is_featured          boolean not null default false,
  is_demo              boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create trigger operators_updated_at before update on public.operators
  for each row execute function public.set_updated_at();

create table public.operator_private (
  operator_id           uuid primary key references public.operators(id) on delete cascade,
  commission_rate       numeric(5,2) not null default 15.00
                        check (commission_rate >= 0 and commission_rate <= 100),
  -- Stripe restricted key, AES-256-GCM encrypted by the app (never stored in plain text)
  stripe_key_encrypted  text,
  stripe_key_hint       text,          -- e.g. "rk_live_…4f2a"
  stripe_mode           text check (stripe_mode in ('test', 'live')),
  stripe_webhook_secret_encrypted text,
  promptpay_id_type     public.promptpay_id_type,
  promptpay_id          text,
  payment_account_name  text,
  bank_name             text,
  private_email         text,
  admin_notes           text,
  updated_at            timestamptz not null default now(),
  constraint promptpay_complete check (
    (promptpay_id is null and promptpay_id_type is null)
    or (promptpay_id is not null and promptpay_id_type is not null)
  )
);
create trigger operator_private_updated_at before update on public.operator_private
  for each row execute function public.set_updated_at();

create or replace function public.create_operator_private()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.operator_private (operator_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger operators_create_private after insert on public.operators
  for each row execute function public.create_operator_private();

-- ---------------------------------------------------------------------------
-- Profiles (users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  full_name    text,
  role         public.app_role not null default 'customer',
  operator_id  uuid references public.operators(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint operator_role_has_operator check (role <> 'operator' or operator_id is not null)
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Tours
-- ---------------------------------------------------------------------------
create table public.tours (
  id                      uuid primary key default gen_random_uuid(),
  operator_id             uuid not null references public.operators(id) on delete cascade,
  slug                    text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title                   text not null check (char_length(title) between 2 and 160),
  category                text,                 -- e.g. Diving, Wildlife, Fishing
  summary                 text,
  description             text,
  duration_text           text,                 -- e.g. "Full day, 8am–5pm"
  meeting_point           text,
  included                text,                 -- one item per line
  not_included            text,
  what_to_bring           text,
  price_thb               numeric(12,2) not null check (price_thb > 0),           -- per adult
  child_price_thb         numeric(12,2) check (child_price_thb is null or child_price_thb >= 0),
  child_age_note          text,                 -- e.g. "Children 4–11"
  min_guests              int not null default 1 check (min_guests >= 1),
  max_guests_per_booking  int not null default 10 check (max_guests_per_booking >= 1),
  daily_capacity          int not null default 10 check (daily_capacity >= 1),
  operating_days          int[] not null default '{0,1,2,3,4,5,6}',   -- 0 = Sunday
  min_notice_days         int not null default 1 check (min_notice_days >= 0),
  max_advance_days        int not null default 365 check (max_advance_days between 1 and 730),
  available_from          date,
  available_until         date,
  status                  public.tour_status not null default 'draft',
  is_featured             boolean not null default false,
  sort_order              int not null default 0,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (operator_id, slug),
  constraint operating_days_valid check (operating_days <@ array[0,1,2,3,4,5,6] and cardinality(operating_days) > 0),
  constraint capacity_vs_booking check (max_guests_per_booking <= daily_capacity)
);
create index tours_operator_idx on public.tours(operator_id, status, sort_order);
create trigger tours_updated_at before update on public.tours
  for each row execute function public.set_updated_at();

create table public.tour_images (
  id            uuid primary key default gen_random_uuid(),
  tour_id       uuid not null references public.tours(id) on delete cascade,
  storage_path  text not null,
  alt_text      text,
  width         int,
  height        int,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);
create index tour_images_tour_idx on public.tour_images(tour_id, sort_order);

-- Dates an operator is closed. tour_id null = whole operator closed that day.
create table public.blocked_dates (
  id           uuid primary key default gen_random_uuid(),
  operator_id  uuid not null references public.operators(id) on delete cascade,
  tour_id      uuid references public.tours(id) on delete cascade,
  day          date not null,
  reason       text,
  created_at   timestamptz not null default now()
);
create unique index blocked_dates_unique on public.blocked_dates(operator_id, coalesce(tour_id, '00000000-0000-0000-0000-000000000000'::uuid), day);
create index blocked_dates_lookup on public.blocked_dates(operator_id, day);

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
create table public.bookings (
  id                  uuid primary key default gen_random_uuid(),
  reference           text not null unique,
  access_token_hash   text not null,
  operator_id         uuid not null references public.operators(id) on delete restrict,
  tour_id             uuid references public.tours(id) on delete set null,
  tour_title          text not null,                -- snapshot
  tour_date           date not null,
  adults              int not null check (adults >= 1),
  children            int not null default 0 check (children >= 0),
  guests              int generated always as (adults + children) stored,
  adult_price_thb     numeric(12,2) not null,
  child_price_thb     numeric(12,2) not null,
  total_thb           numeric(12,2) not null check (total_thb >= 0),
  commission_rate     numeric(5,2) not null,
  payment_method      public.payment_method not null,
  status              public.booking_status not null default 'pending_payment',
  hold_expires_at     timestamptz,
  customer_name       text not null,
  customer_email      text not null,
  customer_phone      text,
  customer_country    text,
  pickup_location     text,
  customer_notes      text,
  stripe_session_id   text,
  operator_notes      text,
  paid_at             timestamptz,
  cancelled_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index bookings_operator_idx on public.bookings(operator_id, created_at desc);
create index bookings_tour_day_idx on public.bookings(tour_id, tour_date) where status in ('pending_payment', 'payment_reported', 'confirmed', 'completed');
create index bookings_status_idx on public.bookings(status);
create index bookings_session_idx on public.bookings(stripe_session_id);
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

create table public.booking_status_history (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid not null references public.bookings(id) on delete cascade,
  from_status  public.booking_status,
  to_status    public.booking_status not null,
  changed_by   uuid references auth.users(id),
  note         text,
  created_at   timestamptz not null default now()
);
create index booking_history_idx on public.booking_status_history(booking_id, created_at);

create table public.payments (
  id                      uuid primary key default gen_random_uuid(),
  booking_id              uuid not null references public.bookings(id) on delete cascade,
  method                  public.payment_method not null,
  provider                text not null,        -- 'stripe' | 'manual'
  external_id             text,                 -- Stripe PaymentIntent / Checkout Session
  amount_thb              numeric(12,2) not null,
  presentment_currency    text,                 -- what the customer paid in (Stripe Adaptive Pricing)
  presentment_amount      numeric(14,2),
  status                  public.payment_status not null,
  customer_reference      text,
  customer_note           text,
  evidence_path           text,
  verified_by             uuid references auth.users(id),
  verified_at             timestamptz,
  verification_note       text,
  created_at              timestamptz not null default now()
);
create index payments_booking_idx on public.payments(booking_id);
create unique index payments_external_unique on public.payments(provider, external_id) where external_id is not null;

-- ---------------------------------------------------------------------------
-- Commission (invoiced to operators monthly)
-- ---------------------------------------------------------------------------
create table public.commission_payments (
  id           uuid primary key default gen_random_uuid(),
  operator_id  uuid not null references public.operators(id) on delete restrict,
  amount_thb   numeric(12,2) not null check (amount_thb > 0),
  paid_on      date not null default current_date,
  period       text,                     -- e.g. "2026-12"
  method       text,
  reference    text,
  notes        text,
  recorded_by  uuid references auth.users(id),
  created_at   timestamptz not null default now()
);
create index commission_payments_operator_idx on public.commission_payments(operator_id);

create table public.commissions (
  id                     uuid primary key default gen_random_uuid(),
  booking_id             uuid not null unique references public.bookings(id) on delete restrict,
  operator_id            uuid not null references public.operators(id) on delete restrict,
  sale_amount_thb        numeric(12,2) not null,
  rate                   numeric(5,2) not null,
  commission_thb         numeric(12,2) not null,
  status                 public.commission_status not null default 'outstanding',
  commission_payment_id  uuid references public.commission_payments(id) on delete set null,
  earned_at              timestamptz not null default now(),
  paid_at                timestamptz
);
create index commissions_operator_idx on public.commissions(operator_id, status, earned_at);

-- ---------------------------------------------------------------------------
-- Operator documents (licence, insurance) — private
-- ---------------------------------------------------------------------------
create table public.documents (
  id              uuid primary key default gen_random_uuid(),
  operator_id     uuid not null references public.operators(id) on delete cascade,
  doc_type        text not null check (doc_type in (
                    'tour_licence', 'insurance', 'business_registration', 'identity', 'safety_certificate', 'other')),
  title           text not null,
  storage_path    text not null,
  expires_on      date,
  status          public.document_status not null default 'submitted',
  reviewer_notes  text,
  reviewed_by     uuid references auth.users(id),
  reviewed_at     timestamptz,
  uploaded_by     uuid references auth.users(id),
  created_at      timestamptz not null default now()
);
create index documents_operator_idx on public.documents(operator_id);

-- ---------------------------------------------------------------------------
-- Enquiries (contact forms: platform or operator)
-- ---------------------------------------------------------------------------
create table public.enquiries (
  id           uuid primary key default gen_random_uuid(),
  operator_id  uuid references public.operators(id) on delete cascade,
  name         text not null check (char_length(name) between 2 and 120),
  email        text,
  phone        text,
  message      text not null check (char_length(message) between 5 and 4000),
  status       public.enquiry_status not null default 'new',
  created_at   timestamptz not null default now(),
  constraint enquiry_contact check (email is not null or phone is not null)
);

-- ===== supabase/migrations/20261206000002_business_logic.sql =====
-- =============================================================================
-- Business logic: roles, guards, availability, booking lifecycle, commission.
-- Booking status and money change ONLY through these functions.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Role helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.current_operator_id()
returns uuid language sql stable security definer set search_path = public as $$
  select operator_id from public.profiles where id = auth.uid() and role = 'operator';
$$;

create or replace function public.is_service_role()
returns boolean language sql stable as $$
  select coalesce(auth.role(), '') = 'service_role'
      or current_user in ('postgres', 'supabase_admin', 'service_role');
$$;

create or replace function public.is_privileged()
returns boolean language sql stable as $$
  select public.is_admin() or public.is_service_role();
$$;

-- Admin, or the operator who owns this operator_id.
create or replace function public.can_manage_operator(p_operator_id uuid)
returns boolean language sql stable as $$
  select public.is_admin() or (p_operator_id is not null and p_operator_id = public.current_operator_id());
$$;

create or replace function public.bangkok_today()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;

-- Payment hold windows. Stripe Checkout sessions last 30 min minimum.
create or replace function public.hold_interval(p_method public.payment_method)
returns interval language sql immutable as $$
  select case p_method when 'card' then interval '35 minutes' else interval '24 hours' end;
$$;

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------
create or replace function public.profiles_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged()
     and (new.role is distinct from old.role or new.operator_id is distinct from old.operator_id) then
    raise exception 'Not allowed to change role or operator link' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

create or replace function public.operators_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() and (
       new.slug is distinct from old.slug
    or new.status is distinct from old.status
    or new.verification_status is distinct from old.verification_status
    or new.is_featured is distinct from old.is_featured
    or new.is_demo is distinct from old.is_demo) then
    raise exception 'Only administrators can change the address, status, verification or featured flags'
      using errcode = '42501';
  end if;
  return new;
end $$;
create trigger operators_guard before update on public.operators
  for each row execute function public.operators_guard();

create or replace function public.operator_private_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() and (
       new.commission_rate is distinct from old.commission_rate
    or new.admin_notes is distinct from old.admin_notes
    or new.operator_id is distinct from old.operator_id) then
    raise exception 'Operators cannot change commission or admin notes' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger operator_private_guard before update on public.operator_private
  for each row execute function public.operator_private_guard();

create or replace function public.tours_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() then
    if tg_op = 'UPDATE' and new.operator_id is distinct from old.operator_id then
      raise exception 'Tours cannot be moved to another operator' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' then
      new.is_featured := false;
    else
      new.is_featured := old.is_featured;
    end if;
  end if;
  return new;
end $$;
create trigger tours_guard before insert or update on public.tours
  for each row execute function public.tours_guard();

create or replace function public.bookings_log_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.booking_status_history (booking_id, from_status, to_status, changed_by, note)
    values (new.id, null, new.status, auth.uid(), 'Booking created');
  elsif new.status is distinct from old.status then
    insert into public.booking_status_history (booking_id, from_status, to_status, changed_by, note)
    values (new.id, old.status, new.status, auth.uid(), nullif(current_setting('app.status_note', true), ''));
  end if;
  return new;
end $$;
create trigger bookings_log_status after insert or update on public.bookings
  for each row execute function public.bookings_log_status();

create or replace function public.bookings_guard()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.booking_op', true), '') <> 'on' and (
       new.status is distinct from old.status
    or new.total_thb is distinct from old.total_thb
    or new.commission_rate is distinct from old.commission_rate
    or new.operator_id is distinct from old.operator_id
    or new.tour_date is distinct from old.tour_date
    or new.adults is distinct from old.adults
    or new.children is distinct from old.children
    or new.access_token_hash is distinct from old.access_token_hash
    or new.stripe_session_id is distinct from old.stripe_session_id) then
    raise exception 'Booking status, date, guests and amounts change only through booking functions'
      using errcode = '42501';
  end if;
  return new;
end $$;
create trigger bookings_guard before update on public.bookings
  for each row execute function public.bookings_guard();

-- ---------------------------------------------------------------------------
-- Expire unpaid holds (called lazily — no cron needed)
-- ---------------------------------------------------------------------------
create or replace function public.expire_stale_bookings()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform set_config('app.booking_op', 'on', true);
  perform set_config('app.status_note', 'Payment window expired', true);
  update public.bookings set status = 'expired'
   where status = 'pending_payment' and hold_expires_at < now();
  get diagnostics n = row_count;
  perform set_config('app.status_note', '', true);
  perform set_config('app.booking_op', '', true);
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Availability for a tour across a date range (public; drives the calendar)
-- ---------------------------------------------------------------------------
create or replace function public.tour_availability(p_tour_id uuid, p_from date, p_to date)
returns table (day date, spots_left int, bookable boolean)
language sql stable security definer set search_path = public as $$
  with t as (
    select tr.*, o.status as operator_status
      from public.tours tr join public.operators o on o.id = tr.operator_id
     where tr.id = p_tour_id
  ),
  days as (
    select generate_series(p_from, least(p_to, p_from + 400), interval '1 day')::date as day
  ),
  used as (
    select b.tour_date, sum(b.guests)::int as g
      from public.bookings b
     where b.tour_id = p_tour_id
       and b.tour_date between p_from and p_to
       and (b.status in ('payment_reported', 'confirmed', 'completed')
            or (b.status = 'pending_payment' and b.hold_expires_at > now()))
     group by b.tour_date
  )
  select d.day,
         greatest(t.daily_capacity - coalesce(u.g, 0), 0) as spots_left,
         (t.status = 'active'
          and t.operator_status = 'active'
          and extract(dow from d.day)::int = any (t.operating_days)
          and d.day >= public.bangkok_today() + t.min_notice_days
          and d.day <= public.bangkok_today() + t.max_advance_days
          and (t.available_from is null or d.day >= t.available_from)
          and (t.available_until is null or d.day <= t.available_until)
          and not exists (
            select 1 from public.blocked_dates bd
             where bd.operator_id = t.operator_id and bd.day = d.day
               and (bd.tour_id is null or bd.tour_id = t.id))
          and t.daily_capacity - coalesce(u.g, 0) >= t.min_guests) as bookable
    from days d
    cross join t
    left join used u on u.tour_date = d.day
   order by d.day;
$$;

-- ---------------------------------------------------------------------------
-- Public: create a booking (no account needed)
-- ---------------------------------------------------------------------------
create or replace function public.create_booking(
  p_tour_id   uuid,
  p_date      date,
  p_adults    int,
  p_children  int,
  p_method    public.payment_method,
  p_name      text,
  p_email     text,
  p_phone     text default null,
  p_country   text default null,
  p_pickup    text default null,
  p_notes     text default null
)
returns table (booking_id uuid, reference text, access_token text, total_thb numeric)
language plpgsql security definer set search_path = public, extensions as $$
declare
  t record;
  avail record;
  v_child_price numeric(12,2);
  v_total numeric(12,2);
  v_rate numeric(5,2);
  v_has_stripe boolean;
  v_has_promptpay boolean;
  v_token text;
  v_ref text;
  v_id uuid;
begin
  perform public.expire_stale_bookings();

  p_name    := btrim(coalesce(p_name, ''));
  p_email   := lower(btrim(coalesce(p_email, '')));
  p_phone   := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), '');
  p_country := left(nullif(btrim(coalesce(p_country, '')), ''), 80);
  p_pickup  := left(nullif(btrim(coalesce(p_pickup, '')), ''), 300);
  p_notes   := left(nullif(btrim(coalesce(p_notes, '')), ''), 2000);
  p_children := coalesce(p_children, 0);

  if char_length(p_name) < 2 or char_length(p_name) > 120 then
    raise exception 'Please enter your full name.' using errcode = '22023';
  end if;
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address — your confirmation is sent there.' using errcode = '22023';
  end if;
  if p_phone is not null and p_phone !~ '^\+?[0-9]{7,16}$' then
    raise exception 'Please enter a valid phone number (with country code).' using errcode = '22023';
  end if;
  if p_adults is null or p_adults < 1 or p_children < 0 then
    raise exception 'At least one adult is required.' using errcode = '22023';
  end if;

  select tr.*, o.status as operator_status
    into t
    from public.tours tr join public.operators o on o.id = tr.operator_id
   where tr.id = p_tour_id
   for update of tr;           -- serialises bookings per tour, so capacity can't be oversold
  if not found then
    raise exception 'Tour not found.' using errcode = 'P0002';
  end if;

  if p_adults + p_children > t.max_guests_per_booking then
    raise exception 'The maximum group size for one booking is %.', t.max_guests_per_booking using errcode = 'P0001';
  end if;
  if p_adults + p_children < t.min_guests then
    raise exception 'This tour needs at least % guests.', t.min_guests using errcode = 'P0001';
  end if;
  select * into avail from public.tour_availability(p_tour_id, p_date, p_date);
  if not found or not avail.bookable then
    raise exception 'Sorry, that date is not available. Please choose another date.' using errcode = 'P0001';
  end if;
  if avail.spots_left < p_adults + p_children then
    raise exception 'Only % spots left on that date.', avail.spots_left using errcode = 'P0001';
  end if;

  select op.commission_rate, op.stripe_key_encrypted is not null, op.promptpay_id is not null
    into v_rate, v_has_stripe, v_has_promptpay
    from public.operator_private op where op.operator_id = t.operator_id;

  if p_method = 'card' and not coalesce(v_has_stripe, false) then
    raise exception 'Card payment is not available for this operator yet.' using errcode = 'P0001';
  end if;
  if p_method = 'promptpay' and not coalesce(v_has_promptpay, false) then
    raise exception 'PromptPay is not available for this operator.' using errcode = 'P0001';
  end if;

  v_child_price := coalesce(t.child_price_thb, t.price_thb);
  v_total := p_adults * t.price_thb + p_children * v_child_price;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  loop
    v_ref := public.generate_code('BK', 7);
    exit when not exists (select 1 from public.bookings b where b.reference = v_ref);
  end loop;

  perform set_config('app.booking_op', 'on', true);
  insert into public.bookings (
    reference, access_token_hash, operator_id, tour_id, tour_title, tour_date, adults, children,
    adult_price_thb, child_price_thb, total_thb, commission_rate, payment_method, status, hold_expires_at,
    customer_name, customer_email, customer_phone, customer_country, pickup_location, customer_notes
  ) values (
    v_ref, encode(extensions.digest(v_token, 'sha256'), 'hex'), t.operator_id, t.id, t.title, p_date,
    p_adults, p_children, t.price_thb, v_child_price, v_total, coalesce(v_rate, 15), p_method,
    'pending_payment', now() + public.hold_interval(p_method),
    p_name, p_email, p_phone, p_country, p_pickup, p_notes
  ) returning id into v_id;
  perform set_config('app.booking_op', '', true);

  return query select v_id, v_ref, v_token, v_total;
end $$;

create or replace function public._booking_by_token(p_reference text, p_token text)
returns public.bookings language sql stable security definer set search_path = public, extensions as $$
  select b.* from public.bookings b
   where b.reference = upper(btrim(coalesce(p_reference, '')))
     and b.access_token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- ---------------------------------------------------------------------------
-- Public: view a booking with its private token
-- ---------------------------------------------------------------------------
create or replace function public.get_booking_for_customer(p_reference text, p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  b public.bookings;
begin
  b := public._booking_by_token(p_reference, p_token);
  if b.id is null then return null; end if;
  return jsonb_build_object(
    'id', b.id, 'reference', b.reference, 'status', b.status,
    'tour_title', b.tour_title, 'tour_date', b.tour_date,
    'adults', b.adults, 'children', b.children,
    'adult_price_thb', b.adult_price_thb, 'child_price_thb', b.child_price_thb,
    'total_thb', b.total_thb, 'payment_method', b.payment_method,
    'hold_expires_at', b.hold_expires_at, 'paid_at', b.paid_at,
    'customer_name', b.customer_name, 'customer_email', b.customer_email,
    'pickup_location', b.pickup_location, 'created_at', b.created_at,
    'stripe_session_id', b.stripe_session_id,
    'tour', (select jsonb_build_object('slug', t.slug, 'meeting_point', t.meeting_point,
                                       'duration_text', t.duration_text, 'what_to_bring', t.what_to_bring)
               from public.tours t where t.id = b.tour_id),
    'operator', (select jsonb_build_object(
                   'id', o.id, 'slug', o.slug, 'name', o.name, 'brand_color', o.brand_color,
                   'logo_path', o.logo_path, 'contact_phone', o.contact_phone, 'whatsapp', o.whatsapp,
                   'line_id', o.line_id, 'public_email', o.public_email,
                   'cancellation_policy', o.cancellation_policy)
                 from public.operators o where o.id = b.operator_id),
    'promptpay', case when b.payment_method = 'promptpay' and b.status in ('pending_payment', 'payment_reported') then (
                   select jsonb_build_object('id_type', op.promptpay_id_type, 'id', op.promptpay_id,
                                             'account_name', op.payment_account_name, 'bank_name', op.bank_name)
                     from public.operator_private op where op.operator_id = b.operator_id) end,
    'latest_payment', (select jsonb_build_object('status', p.status, 'created_at', p.created_at,
                                                 'presentment_currency', p.presentment_currency,
                                                 'presentment_amount', p.presentment_amount)
                         from public.payments p where p.booking_id = b.id
                        order by p.created_at desc limit 1)
  );
end $$;

-- ---------------------------------------------------------------------------
-- Server only: record the Stripe Checkout session created for a booking
-- ---------------------------------------------------------------------------
create or replace function public.attach_checkout_session(p_booking_id uuid, p_session_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_service_role() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  perform set_config('app.booking_op', 'on', true);
  update public.bookings set stripe_session_id = p_session_id
   where id = p_booking_id and status = 'pending_payment';
  perform set_config('app.booking_op', '', true);
end $$;

-- Internal: confirm a booking and record commission (idempotent).
create or replace function public._confirm_booking(p_booking_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  v_commission numeric(12,2);
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if b.status in ('confirmed', 'completed') then return; end if;

  perform set_config('app.booking_op', 'on', true);
  perform set_config('app.status_note', coalesce(p_note, 'Payment confirmed'), true);
  update public.bookings set status = 'confirmed', paid_at = now(), hold_expires_at = null where id = b.id;
  perform set_config('app.status_note', '', true);
  perform set_config('app.booking_op', '', true);

  v_commission := round(b.total_thb * b.commission_rate / 100.0, 2);
  insert into public.commissions (booking_id, operator_id, sale_amount_thb, rate, commission_thb)
  values (b.id, b.operator_id, b.total_thb, b.commission_rate, v_commission)
  on conflict (booking_id) do nothing;
end $$;
revoke execute on function public._confirm_booking(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Server only: Stripe says the Checkout Session is paid (verified server-side
-- with the operator's key before this is called).
-- ---------------------------------------------------------------------------
create or replace function public.mark_stripe_paid(
  p_booking_id            uuid,
  p_session_id            text,
  p_payment_intent        text,
  p_amount_thb            numeric,
  p_presentment_currency  text default null,
  p_presentment_amount    numeric default null
)
returns text language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
begin
  if not public.is_service_role() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  if b.stripe_session_id is distinct from p_session_id then
    raise exception 'Session does not belong to this booking' using errcode = '42501';
  end if;
  if p_amount_thb < b.total_thb then
    raise exception 'Paid amount is less than the booking total' using errcode = 'P0001';
  end if;

  insert into public.payments (booking_id, method, provider, external_id, amount_thb,
                               presentment_currency, presentment_amount, status, verified_at, verification_note)
  values (b.id, 'card', 'stripe', coalesce(p_payment_intent, p_session_id), p_amount_thb,
          upper(p_presentment_currency), p_presentment_amount, 'confirmed', now(), 'Verified with Stripe')
  on conflict do nothing;

  if b.status in ('pending_payment', 'expired') then
    perform public._confirm_booking(b.id,
      case when b.status = 'expired' then 'Paid by card after hold expired — check capacity' else 'Paid by card (Stripe)' end);
    return 'newly_confirmed';
  end if;
  return b.status::text;
end $$;

-- ---------------------------------------------------------------------------
-- Public: customer reports a PromptPay transfer (evidence never confirms it)
-- ---------------------------------------------------------------------------
create or replace function public.report_promptpay_payment(
  p_reference text, p_token text, p_customer_reference text default null,
  p_note text default null, p_evidence_path text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
begin
  b := public._booking_by_token(p_reference, p_token);
  if b.id is null then raise exception 'Booking not found.' using errcode = 'P0002'; end if;
  if b.payment_method <> 'promptpay' or b.status not in ('pending_payment', 'payment_reported') then
    raise exception 'This booking is not awaiting a PromptPay payment.' using errcode = 'P0001';
  end if;
  if p_evidence_path is not null and p_evidence_path not like b.id::text || '/%' then
    raise exception 'Invalid evidence file.' using errcode = '22023';
  end if;

  insert into public.payments (booking_id, method, provider, amount_thb, status, customer_reference, customer_note, evidence_path)
  values (b.id, 'promptpay', 'manual', b.total_thb, 'reported',
          left(nullif(btrim(coalesce(p_customer_reference, '')), ''), 120),
          left(nullif(btrim(coalesce(p_note, '')), ''), 1000), p_evidence_path);

  if b.status = 'pending_payment' then
    perform set_config('app.booking_op', 'on', true);
    perform set_config('app.status_note', 'Customer reported PromptPay payment', true);
    update public.bookings set status = 'payment_reported', hold_expires_at = null where id = b.id;
    perform set_config('app.status_note', '', true);
    perform set_config('app.booking_op', '', true);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Operator/admin: confirm a PromptPay payment after checking the bank account
-- ---------------------------------------------------------------------------
create or replace function public.confirm_manual_payment(p_booking_id uuid, p_received_amount numeric, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null or not public.can_manage_operator(b.operator_id) then
    raise exception 'Booking not found.' using errcode = '42501';
  end if;
  if b.status not in ('pending_payment', 'payment_reported', 'expired') then
    raise exception 'This booking is not awaiting payment (status: %).', b.status using errcode = 'P0001';
  end if;
  if p_received_amount is null or p_received_amount < b.total_thb then
    raise exception 'Received amount (฿%) is less than the booking total (฿%).', p_received_amount, b.total_thb
      using errcode = 'P0001';
  end if;

  update public.payments
     set status = 'confirmed', verified_by = auth.uid(), verified_at = now(), verification_note = p_note
   where id = (select id from public.payments where booking_id = b.id and status = 'reported'
                order by created_at desc limit 1);
  if not found then
    insert into public.payments (booking_id, method, provider, amount_thb, status, verified_by, verified_at, verification_note)
    values (b.id, b.payment_method, 'manual', p_received_amount, 'confirmed', auth.uid(), now(), coalesce(p_note, 'Recorded manually'));
  end if;

  perform public._confirm_booking(b.id, coalesce(nullif(p_note, ''), 'Payment verified manually'));
end $$;

-- ---------------------------------------------------------------------------
-- Operator/admin: cancel, refund, complete
-- ---------------------------------------------------------------------------
create or replace function public.set_booking_status(p_booking_id uuid, p_status public.booking_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  allowed boolean;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null or not public.can_manage_operator(b.operator_id) then
    raise exception 'Booking not found.' using errcode = '42501';
  end if;

  allowed := case p_status
    when 'cancelled' then b.status in ('pending_payment', 'payment_reported', 'expired')
    when 'refunded'  then b.status in ('confirmed', 'completed')
    when 'completed' then b.status = 'confirmed'
    when 'pending_payment' then b.status = 'payment_reported'   -- PromptPay report rejected
    else false
  end;
  if not allowed then
    raise exception 'Cannot change booking from % to %.%', b.status, p_status,
      case when p_status = 'cancelled' and b.status = 'confirmed'
           then ' A paid booking must be refunded (refund the customer first, then mark it refunded).' else '' end
      using errcode = 'P0001';
  end if;

  perform set_config('app.booking_op', 'on', true);
  perform set_config('app.status_note', coalesce(p_note, ''), true);

  if p_status = 'pending_payment' then
    update public.payments set status = 'rejected', verified_by = auth.uid(), verified_at = now(),
           verification_note = coalesce(p_note, 'Payment not received')
     where booking_id = b.id and status = 'reported';
    update public.bookings set status = 'pending_payment', hold_expires_at = now() + public.hold_interval(b.payment_method)
     where id = b.id;
  elsif p_status = 'cancelled' then
    update public.payments set status = 'rejected', verified_by = auth.uid(), verified_at = now(),
           verification_note = coalesce(p_note, 'Booking cancelled')
     where booking_id = b.id and status = 'reported';
    update public.bookings set status = 'cancelled', cancelled_at = now(), hold_expires_at = null where id = b.id;
  elsif p_status = 'refunded' then
    update public.bookings set status = 'refunded', cancelled_at = now() where id = b.id;
    update public.commissions set status = 'void' where booking_id = b.id and status = 'outstanding';
  elsif p_status = 'completed' then
    update public.bookings set status = 'completed' where id = b.id;
  end if;

  perform set_config('app.status_note', '', true);
  perform set_config('app.booking_op', '', true);
end $$;

-- ---------------------------------------------------------------------------
-- Admin: record a commission payment from an operator
-- ---------------------------------------------------------------------------
create or replace function public.record_commission_payment(
  p_operator_id uuid, p_commission_ids uuid[], p_method text default null, p_reference text default null,
  p_notes text default null, p_paid_on date default current_date, p_period text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_total numeric(12,2);
  v_count int;
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can record commission payments.' using errcode = '42501';
  end if;
  if p_commission_ids is null or cardinality(p_commission_ids) = 0 then
    raise exception 'Select at least one commission.' using errcode = '22023';
  end if;
  select count(*), coalesce(sum(commission_thb), 0) into v_count, v_total
    from public.commissions
   where id = any (p_commission_ids) and operator_id = p_operator_id and status = 'outstanding';
  if v_count <> cardinality(p_commission_ids) then
    raise exception 'Some selected commissions are not outstanding for this operator.' using errcode = 'P0001';
  end if;
  insert into public.commission_payments (operator_id, amount_thb, paid_on, period, method, reference, notes, recorded_by)
  values (p_operator_id, v_total, coalesce(p_paid_on, current_date), p_period, p_method, p_reference, p_notes, auth.uid())
  returning id into v_id;
  update public.commissions set status = 'paid', commission_payment_id = v_id, paid_at = now()
   where id = any (p_commission_ids);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Reporting (admin: everyone; operator: themselves)
-- ---------------------------------------------------------------------------
create or replace function public.dashboard_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_admin boolean := public.is_admin();
  v_op uuid := public.current_operator_id();
begin
  if not v_admin and v_op is null then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return (
    with b as (select * from public.bookings where v_admin or operator_id = v_op),
         c as (select * from public.commissions where v_admin or operator_id = v_op)
    select jsonb_build_object(
      'operators_total',  (select count(*) from public.operators where v_admin or id = v_op),
      'operators_active', (select count(*) from public.operators where (v_admin or id = v_op) and status = 'active'),
      'tours_active',     (select count(*) from public.tours where (v_admin or operator_id = v_op) and status = 'active'),
      'bookings_upcoming', (select count(*) from b where status = 'confirmed' and tour_date >= public.bangkok_today()),
      'guests_upcoming',   (select coalesce(sum(guests), 0) from b where status = 'confirmed' and tour_date >= public.bangkok_today()),
      'needs_action',      (select count(*) from b where status = 'payment_reported'),
      'bookings_paid',     (select count(*) from b where status in ('confirmed', 'completed')),
      'sales_value',       (select coalesce(sum(total_thb), 0) from b where status in ('confirmed', 'completed')),
      'sales_this_month',  (select coalesce(sum(total_thb), 0) from b where status in ('confirmed', 'completed')
                              and date_trunc('month', paid_at at time zone 'Asia/Bangkok') = date_trunc('month', now() at time zone 'Asia/Bangkok')),
      'commission_earned',      (select coalesce(sum(commission_thb), 0) from c where status <> 'void'),
      'commission_collected',   (select coalesce(sum(commission_thb), 0) from c where status = 'paid'),
      'commission_outstanding', (select coalesce(sum(commission_thb), 0) from c where status = 'outstanding'),
      'enquiries_new',     (select count(*) from public.enquiries where status = 'new' and (v_admin or operator_id = v_op))
    )
  );
end $$;

create or replace function public.operator_commission_summary()
returns table (operator_id uuid, name text, commission_rate numeric, bookings bigint, sales_total numeric,
               commission_earned numeric, commission_collected numeric, commission_outstanding numeric)
language sql stable security definer set search_path = public as $$
  select o.id, o.name, op.commission_rate,
         count(c.id) filter (where c.status <> 'void'),
         coalesce(sum(c.sale_amount_thb) filter (where c.status <> 'void'), 0),
         coalesce(sum(c.commission_thb) filter (where c.status <> 'void'), 0),
         coalesce(sum(c.commission_thb) filter (where c.status = 'paid'), 0),
         coalesce(sum(c.commission_thb) filter (where c.status = 'outstanding'), 0)
    from public.operators o
    join public.operator_private op on op.operator_id = o.id
    left join public.commissions c on c.operator_id = o.id
   where public.is_admin() or o.id = public.current_operator_id()
   group by o.id, o.name, op.commission_rate
   order by o.name;
$$;

-- Guests per day for an operator's calendar view (admin or that operator).
create or replace function public.operator_calendar(p_operator_id uuid, p_from date, p_to date)
returns table (day date, tour_id uuid, tour_title text, bookings bigint, guests bigint)
language sql stable security definer set search_path = public as $$
  select b.tour_date, b.tour_id, b.tour_title, count(*), sum(b.guests)
    from public.bookings b
   where public.can_manage_operator(p_operator_id)
     and b.operator_id = p_operator_id
     and b.tour_date between p_from and p_to
     and b.status in ('payment_reported', 'confirmed', 'completed')
   group by b.tour_date, b.tour_id, b.tour_title
   order by b.tour_date;
$$;

-- Public: which payment options an operator accepts (no details exposed).
create or replace function public.operator_payment_options(p_operator_id uuid)
returns table (card boolean, promptpay boolean)
language sql stable security definer set search_path = public as $$
  select op.stripe_key_encrypted is not null, op.promptpay_id is not null
    from public.operator_private op
    join public.operators o on o.id = op.operator_id
   where op.operator_id = p_operator_id and o.status = 'active';
$$;

-- ===== supabase/migrations/20261206000003_security.sql =====
-- =============================================================================
-- Row Level Security, API grants, function permissions, storage
--   public    : active operators, their active tours/images, availability
--   operator  : their own operator profile, tours, calendar, bookings, payments,
--               commission (read), documents
--   admin     : everything
-- =============================================================================

alter table public.profiles               enable row level security;
alter table public.operators              enable row level security;
alter table public.operator_private       enable row level security;
alter table public.tours                  enable row level security;
alter table public.tour_images            enable row level security;
alter table public.blocked_dates          enable row level security;
alter table public.bookings               enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.payments               enable row level security;
alter table public.commissions            enable row level security;
alter table public.commission_payments    enable row level security;
alter table public.documents              enable row level security;
alter table public.enquiries              enable row level security;

-- profiles
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- operators
create policy operators_select on public.operators for select
  using (status = 'active' or public.can_manage_operator(id));
create policy operators_insert on public.operators for insert with check (public.is_admin());
create policy operators_update on public.operators for update
  using (public.can_manage_operator(id)) with check (public.can_manage_operator(id));
create policy operators_delete on public.operators for delete using (public.is_admin());

-- operator_private (never public)
create policy operator_private_select on public.operator_private for select using (public.can_manage_operator(operator_id));
create policy operator_private_update on public.operator_private for update
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));

-- tours
create policy tours_select on public.tours for select using (
  (status = 'active' and exists (select 1 from public.operators o where o.id = operator_id and o.status = 'active'))
  or public.can_manage_operator(operator_id));
create policy tours_write on public.tours for all
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));

create policy tour_images_select on public.tour_images for select
  using (exists (select 1 from public.tours t where t.id = tour_id));
create policy tour_images_write on public.tour_images for all
  using (exists (select 1 from public.tours t where t.id = tour_id and public.can_manage_operator(t.operator_id)))
  with check (exists (select 1 from public.tours t where t.id = tour_id and public.can_manage_operator(t.operator_id)));

-- blocked dates (public read is via tour_availability(); direct access is for managers)
create policy blocked_dates_manage on public.blocked_dates for all
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));

-- bookings & money: read for managers; writes only via functions (plus notes)
create policy bookings_select on public.bookings for select using (public.can_manage_operator(operator_id));
create policy bookings_update_notes on public.bookings for update
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));
create policy booking_history_select on public.booking_status_history for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy payments_select on public.payments for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy commissions_select on public.commissions for select using (public.can_manage_operator(operator_id));
create policy commission_payments_select on public.commission_payments for select using (public.can_manage_operator(operator_id));

-- documents
create policy documents_select on public.documents for select using (public.can_manage_operator(operator_id));
create policy documents_insert on public.documents for insert
  with check (public.is_admin() or (operator_id = public.current_operator_id() and status = 'submitted'));
create policy documents_admin_update on public.documents for update using (public.is_admin()) with check (public.is_admin());
create policy documents_admin_delete on public.documents for delete using (public.is_admin());

-- enquiries
create policy enquiries_insert on public.enquiries for insert with check (status = 'new');
create policy enquiries_select on public.enquiries for select
  using (public.is_admin() or (operator_id is not null and operator_id = public.current_operator_id()));
create policy enquiries_update on public.enquiries for update
  using (public.is_admin() or (operator_id is not null and operator_id = public.current_operator_id()))
  with check (public.is_admin() or (operator_id is not null and operator_id = public.current_operator_id()));

-- ---------------------------------------------------------------------------
-- API grants (Supabase projects may not expose new tables automatically).
-- RLS above decides which rows each role can actually see.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- Function restrictions
revoke execute on function public._booking_by_token(text, text) from public, anon, authenticated;
revoke execute on function public._confirm_booking(uuid, text) from public, anon, authenticated;
revoke execute on function public.attach_checkout_session(uuid, text) from public, anon, authenticated;
revoke execute on function public.mark_stripe_paid(uuid, text, text, numeric, text, numeric) from public, anon, authenticated;
revoke execute on function public.confirm_manual_payment(uuid, numeric, text) from public, anon;
revoke execute on function public.set_booking_status(uuid, public.booking_status, text) from public, anon;
revoke execute on function public.record_commission_payment(uuid, uuid[], text, text, text, date, text) from public, anon;
revoke execute on function public.dashboard_stats() from public, anon;
revoke execute on function public.operator_commission_summary() from public, anon;
revoke execute on function public.operator_calendar(uuid, date, date) from public, anon;

-- ---------------------------------------------------------------------------
-- Storage
--   tour-images       public   {operator_id}/{tour_id}/{file}
--   operator-media    public   {operator_id}/{file}
--   operator-docs     private  {operator_id}/{file}
--   payment-evidence  private  {booking_id}/{file}  (written by the server)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('tour-images',      'tour-images',      true,  5242880,  array['image/webp', 'image/jpeg', 'image/png']),
  ('operator-media',   'operator-media',   true,  5242880,  array['image/webp', 'image/jpeg', 'image/png']),
  ('operator-docs',    'operator-docs',    false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('payment-evidence', 'payment-evidence', false, 5242880,  array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy "tour media write" on storage.objects for insert to authenticated
  with check (bucket_id in ('tour-images', 'operator-media')
              and public.can_manage_operator(((storage.foldername(name))[1])::uuid));
create policy "tour media update" on storage.objects for update to authenticated
  using (bucket_id in ('tour-images', 'operator-media')
         and public.can_manage_operator(((storage.foldername(name))[1])::uuid));
create policy "tour media delete" on storage.objects for delete to authenticated
  using (bucket_id in ('tour-images', 'operator-media')
         and public.can_manage_operator(((storage.foldername(name))[1])::uuid));

create policy "operator docs read" on storage.objects for select to authenticated
  using (bucket_id = 'operator-docs' and public.can_manage_operator(((storage.foldername(name))[1])::uuid));
create policy "operator docs write" on storage.objects for insert to authenticated
  with check (bucket_id = 'operator-docs' and public.can_manage_operator(((storage.foldername(name))[1])::uuid));

create policy "booking evidence read" on storage.objects for select to authenticated
  using (bucket_id = 'payment-evidence' and exists (
    select 1 from public.bookings b
     where b.id::text = (storage.foldername(name))[1] and public.can_manage_operator(b.operator_id)));

-- ===== Restore admin access =====
insert into public.profiles (id, role)
select id, 'admin' from auth.users where email = 'beyondstride.ai@gmail.com'
on conflict (id) do update set role = 'admin';

select u.email, p.role from auth.users u join public.profiles p on p.id = u.id;
