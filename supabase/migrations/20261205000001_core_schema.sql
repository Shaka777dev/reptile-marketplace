-- =============================================================================
-- Core schema: reptile marketplace
-- All primary keys are UUIDs. Money is stored as numeric(12,2) in THB.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role            as enum ('admin', 'breeder', 'customer');
create type public.breeder_status      as enum ('pending', 'active', 'suspended');
create type public.verification_status as enum ('unverified', 'pending', 'verified', 'rejected');
create type public.species_eligibility as enum ('under_review', 'eligible', 'restricted', 'prohibited');
create type public.animal_sex          as enum ('male', 'female', 'unknown');
create type public.animal_status       as enum ('pending_approval', 'available', 'reserved', 'sold', 'unavailable');
create type public.document_status     as enum ('not_submitted', 'submitted', 'verified', 'rejected');
create type public.order_status        as enum (
  'new_enquiry', 'awaiting_payment', 'payment_reported', 'payment_confirmed',
  'completed', 'cancelled', 'refunded'
);
create type public.payment_status      as enum ('reported', 'confirmed', 'rejected');
create type public.commission_status   as enum ('outstanding', 'paid', 'void');
create type public.promptpay_id_type   as enum ('phone', 'national_id', 'tax_id', 'ewallet');
create type public.enquiry_status      as enum ('new', 'handled');

-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Breeders (public profile) + breeder_private (commission & payment details)
-- ---------------------------------------------------------------------------
create table public.breeders (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name         text not null check (char_length(display_name) between 2 and 120),
  business_name        text,
  tagline              text,
  description          text,
  location             text,
  logo_path            text,
  cover_path           text,
  contact_phone        text,
  whatsapp             text,
  line_id              text,
  public_email         text,
  status               public.breeder_status not null default 'pending',
  verification_status  public.verification_status not null default 'unverified',
  is_featured          boolean not null default false,
  is_demo              boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create trigger breeders_updated_at before update on public.breeders
  for each row execute function public.set_updated_at();

-- Private, never publicly readable. Payment details are only ever surfaced to a
-- customer through get_order_for_customer() for an order they hold a token for.
create table public.breeder_private (
  breeder_id            uuid primary key references public.breeders(id) on delete cascade,
  commission_rate       numeric(5,2) not null default 10.00
                        check (commission_rate >= 0 and commission_rate <= 100),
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
create trigger breeder_private_updated_at before update on public.breeder_private
  for each row execute function public.set_updated_at();

-- Every breeder automatically gets a private row (default 10% commission).
create or replace function public.create_breeder_private()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.breeder_private (breeder_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger breeders_create_private after insert on public.breeders
  for each row execute function public.create_breeder_private();

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user) — the "users" table
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  role        public.app_role not null default 'customer',
  breeder_id  uuid references public.breeders(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint breeder_role_has_breeder check (role <> 'breeder' or breeder_id is not null)
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', null))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catalogue: categories and species (with legal eligibility)
-- ---------------------------------------------------------------------------
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         text not null,
  description  text,
  sort_order   int not null default 0,
  is_active    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create table public.species (
  id                 uuid primary key default gen_random_uuid(),
  category_id        uuid not null references public.categories(id) on delete restrict,
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  common_name        text not null,
  scientific_name    text not null,
  description        text,
  eligibility        public.species_eligibility not null default 'under_review',
  cites_appendix     text check (cites_appendix in ('I', 'II', 'III', 'none', 'unknown')),
  requires_permit    boolean not null default true,
  eligibility_notes  text,
  eligibility_reviewed_at timestamptz,
  eligibility_reviewed_by uuid references auth.users(id),
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index species_category_idx on public.species(category_id);
create trigger species_updated_at before update on public.species
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Animals + images
-- ---------------------------------------------------------------------------
create table public.animals (
  id                    uuid primary key default gen_random_uuid(),
  reference_code        text not null unique,
  breeder_id            uuid not null references public.breeders(id) on delete restrict,
  species_id            uuid not null references public.species(id) on delete restrict,
  name                  text,
  morph                 text,
  sex                   public.animal_sex not null default 'unknown',
  hatch_date            date,
  estimated_age         text,
  captive_bred          boolean not null default true,
  origin_country        text,
  origin_verified       boolean not null default false,
  price_thb             numeric(12,2) not null check (price_thb > 0),
  description           text,
  status                public.animal_status not null default 'pending_approval',
  show_after_sale       boolean not null default true,
  documentation_status  public.document_status not null default 'not_submitted',
  is_featured           boolean not null default false,
  is_demo               boolean not null default false,
  approved_at           timestamptz,
  approved_by           uuid references auth.users(id),
  hold_order_id         uuid,
  hold_expires_at       timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index animals_breeder_idx on public.animals(breeder_id);
create index animals_species_idx on public.animals(species_id);
create index animals_status_idx  on public.animals(status);
create index animals_created_idx on public.animals(created_at desc);
create trigger animals_updated_at before update on public.animals
  for each row execute function public.set_updated_at();

-- Human-friendly reference, e.g. AN-7K2QF9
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

create or replace function public.animals_set_reference()
returns trigger language plpgsql as $$
begin
  if new.reference_code is null or new.reference_code = '' then
    loop
      new.reference_code := public.generate_code('AN');
      exit when not exists (select 1 from public.animals where reference_code = new.reference_code);
    end loop;
  end if;
  return new;
end $$;
create trigger animals_reference before insert on public.animals
  for each row execute function public.animals_set_reference();

create table public.animal_images (
  id            uuid primary key default gen_random_uuid(),
  animal_id     uuid not null references public.animals(id) on delete cascade,
  storage_path  text not null,
  alt_text      text,
  width         int,
  height        int,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);
create index animal_images_animal_idx on public.animal_images(animal_id, sort_order);

-- ---------------------------------------------------------------------------
-- Legal / compliance documents (private bucket)
-- ---------------------------------------------------------------------------
create table public.documents (
  id              uuid primary key default gen_random_uuid(),
  breeder_id      uuid not null references public.breeders(id) on delete cascade,
  animal_id       uuid references public.animals(id) on delete cascade,
  doc_type        text not null check (doc_type in (
                    'breeding_record', 'import_permit', 'possession_permit', 'cites_certificate',
                    'microchip_record', 'business_registration', 'identity', 'other')),
  title           text not null,
  storage_path    text not null,
  status          public.document_status not null default 'submitted',
  reviewer_notes  text,
  reviewed_by     uuid references auth.users(id),
  reviewed_at     timestamptz,
  uploaded_by     uuid references auth.users(id),
  created_at      timestamptz not null default now()
);
create index documents_breeder_idx on public.documents(breeder_id);
create index documents_animal_idx on public.documents(animal_id);

-- ---------------------------------------------------------------------------
-- General enquiries (contact form, not tied to an order)
-- ---------------------------------------------------------------------------
create table public.enquiries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  phone       text,
  email       text,
  message     text not null check (char_length(message) between 5 and 4000),
  animal_id   uuid references public.animals(id) on delete set null,
  breeder_id  uuid references public.breeders(id) on delete set null,
  status      public.enquiry_status not null default 'new',
  created_at  timestamptz not null default now(),
  constraint enquiry_contact check (phone is not null or email is not null)
);

-- ---------------------------------------------------------------------------
-- Orders, items, status history
-- ---------------------------------------------------------------------------
create table public.orders (
  id                    uuid primary key default gen_random_uuid(),
  reference             text not null unique,
  access_token_hash     text not null,
  breeder_id            uuid not null references public.breeders(id) on delete restrict,
  customer_name         text not null,
  customer_phone        text not null,
  customer_email        text,
  customer_notes        text,
  status                public.order_status not null default 'new_enquiry',
  currency              text not null default 'THB',
  total_thb             numeric(12,2) not null check (total_thb >= 0),
  commission_rate       numeric(5,2) not null,
  payment_method        text not null default 'promptpay',
  admin_notes           text,
  payment_confirmed_at  timestamptz,
  completed_at          timestamptz,
  cancelled_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index orders_breeder_idx on public.orders(breeder_id);
create index orders_status_idx on public.orders(status);
create index orders_created_idx on public.orders(created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

alter table public.animals
  add constraint animals_hold_order_fk foreign key (hold_order_id)
  references public.orders(id) on delete set null;

create table public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  animal_id    uuid references public.animals(id) on delete set null,
  description  text not null,
  price_thb    numeric(12,2) not null check (price_thb >= 0)
);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_animal_idx on public.order_items(animal_id);

create table public.order_status_history (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  from_status  public.order_status,
  to_status    public.order_status not null,
  changed_by   uuid references auth.users(id),
  note         text,
  created_at   timestamptz not null default now()
);
create index order_history_order_idx on public.order_status_history(order_id, created_at);

-- ---------------------------------------------------------------------------
-- Payments (gateway-ready: provider + external_id)
-- ---------------------------------------------------------------------------
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders(id) on delete cascade,
  method              text not null default 'promptpay',
  provider            text not null default 'manual',      -- e.g. 'manual', 'omise', 'stripe'
  external_id         text,                                  -- gateway charge id (future)
  amount_thb          numeric(12,2) not null check (amount_thb >= 0),
  status              public.payment_status not null default 'reported',
  customer_reference  text,
  customer_note       text,
  evidence_path       text,
  breeder_acknowledged_at timestamptz,
  verified_by         uuid references auth.users(id),
  verified_at         timestamptz,
  verification_note   text,
  received_amount_thb numeric(12,2),
  reported_at         timestamptz not null default now()
);
create index payments_order_idx on public.payments(order_id);

-- ---------------------------------------------------------------------------
-- Commissions
-- ---------------------------------------------------------------------------
create table public.commission_payments (
  id           uuid primary key default gen_random_uuid(),
  breeder_id   uuid not null references public.breeders(id) on delete restrict,
  amount_thb   numeric(12,2) not null check (amount_thb > 0),
  paid_on      date not null default current_date,
  method       text,
  reference    text,
  notes        text,
  recorded_by  uuid references auth.users(id),
  created_at   timestamptz not null default now()
);
create index commission_payments_breeder_idx on public.commission_payments(breeder_id);

create table public.commissions (
  id                     uuid primary key default gen_random_uuid(),
  order_id               uuid not null unique references public.orders(id) on delete restrict,
  breeder_id             uuid not null references public.breeders(id) on delete restrict,
  sale_amount_thb        numeric(12,2) not null,
  rate                   numeric(5,2) not null,
  commission_thb         numeric(12,2) not null,
  breeder_proceeds_thb   numeric(12,2) not null,
  status                 public.commission_status not null default 'outstanding',
  commission_payment_id  uuid references public.commission_payments(id) on delete set null,
  paid_at                timestamptz,
  created_at             timestamptz not null default now()
);
create index commissions_breeder_idx on public.commissions(breeder_id, status);
