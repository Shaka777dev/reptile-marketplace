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
