-- =============================================================================
-- Pricing plans, ad attribution, monthly platform invoices and auto-pause
-- (16 Dec 2026)
--
--   Plans (per operator, set by admin):
--     starter  0 THB/month + 3% of each paid booking
--     pro      1,490 THB/month + 1%
--     custom   any rates (e.g. founding operators: 2%)
--   Growth: bookings that arrive through BeyondStride's own ads (tracked link)
--           use growth_rate (default 15%) instead of the plan rate.
--   Invoices: one per operator per month = commission earned that month +
--           monthly fee. Operators pay by PromptPay and tap "I've paid";
--           the admin confirms.
--   Auto-pause: if an invoice is still unpaid 14 days after its due date,
--           the operator's booking page stops taking new bookings until it is
--           paid (admin can override).
-- =============================================================================

-- 1. Plans --------------------------------------------------------------------
create type public.billing_plan as enum ('starter', 'pro', 'custom');
alter table public.operator_private
  add column plan public.billing_plan not null default 'starter',
  add column growth_rate numeric(5,2) not null default 15.00 check (growth_rate >= 0 and growth_rate <= 100),
  add column monthly_fee_thb numeric(10,2) not null default 0 check (monthly_fee_thb >= 0 and monthly_fee_thb <= 1000000),
  add column billing_hold_override boolean not null default false;
alter table public.operator_private alter column commission_rate set default 3.00;

create or replace function public.operator_private_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() and (
       new.commission_rate is distinct from old.commission_rate
    or new.admin_notes is distinct from old.admin_notes
    or new.operator_id is distinct from old.operator_id
    or new.plan is distinct from old.plan
    or new.growth_rate is distinct from old.growth_rate
    or new.monthly_fee_thb is distinct from old.monthly_fee_thb
    or new.billing_hold_override is distinct from old.billing_hold_override) then
    raise exception 'Operators cannot change their plan, rates or admin settings' using errcode = '42501';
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

-- 2. Where a booking came from -------------------------------------------------
create type public.booking_source as enum ('direct', 'ads');
alter table public.bookings
  add column source public.booking_source not null default 'direct',
  add column source_detail text;           -- ad campaign name

-- 3. Platform invoices ------------------------------------------------------------
create type public.invoice_status as enum ('open', 'payment_reported', 'paid', 'void');
create table public.platform_invoices (
  id                    uuid primary key default gen_random_uuid(),
  number                text not null unique,
  operator_id           uuid not null references public.operators(id) on delete restrict,
  period                text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  plan                  public.billing_plan not null,
  bookings_count        int not null default 0,
  sales_thb             numeric(12,2) not null default 0,
  commission_thb        numeric(12,2) not null default 0,
  subscription_thb      numeric(12,2) not null default 0,
  total_thb             numeric(12,2) not null check (total_thb > 0),
  status                public.invoice_status not null default 'open',
  issued_at             timestamptz not null default now(),
  due_on                date not null,
  operator_reference    text,
  reported_at           timestamptz,
  paid_at               timestamptz,
  paid_method           text,
  paid_reference        text,
  recorded_by           uuid references auth.users(id),
  commission_payment_id uuid references public.commission_payments(id) on delete set null,
  notes                 text
);
create unique index platform_invoices_one_per_month on public.platform_invoices (operator_id, period) where status <> 'void';
create index platform_invoices_operator_idx on public.platform_invoices (operator_id, issued_at desc);
create index platform_invoices_status_idx on public.platform_invoices (status, due_on);

alter table public.commissions add column invoice_id uuid references public.platform_invoices(id) on delete set null;
create index commissions_invoice_idx on public.commissions (invoice_id);

alter table public.platform_invoices enable row level security;
create policy platform_invoices_select on public.platform_invoices for select
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()));
-- writes only through the functions below
revoke all on public.platform_invoices from public, anon, authenticated;
grant select on public.platform_invoices to authenticated;
grant all on public.platform_invoices to service_role;

-- Is this operator's booking page paused for an unpaid invoice?
create or replace function public.operator_billing_hold(p_operator_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select not op.billing_hold_override from public.operator_private op where op.operator_id = p_operator_id), false)
     and exists (select 1 from public.platform_invoices i
                  where i.operator_id = p_operator_id and i.status = 'open'
                    and i.due_on + 14 < public.bangkok_today());
$$;

-- Admin: create invoices for a month (idempotent; skips operators already invoiced)
create or replace function public.generate_platform_invoices(p_period text)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  r record;
  v_count int := 0;
  v_id uuid;
  v_seq int;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can create invoices.' using errcode = '42501';
  end if;
  if p_period !~ '^\d{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Use a month like 2026-12.' using errcode = '22023';
  end if;
  v_start := (to_date(p_period || '-01', 'YYYY-MM-DD')::timestamp at time zone 'Asia/Bangkok');
  v_end   := ((to_date(p_period || '-01', 'YYYY-MM-DD') + interval '1 month')::timestamp at time zone 'Asia/Bangkok');
  if v_start > now() then
    raise exception 'That month has not started yet.' using errcode = '22023';
  end if;

  for r in
    select o.id as operator_id, op.plan, op.monthly_fee_thb,
           count(c.id) as n, coalesce(sum(c.sale_amount_thb), 0) as sales, coalesce(sum(c.commission_thb), 0) as commission
      from public.operators o
      join public.operator_private op on op.operator_id = o.id
      left join public.commissions c on c.operator_id = o.id and c.status = 'outstanding' and c.invoice_id is null
                                     and c.earned_at >= v_start and c.earned_at < v_end
     where not exists (select 1 from public.platform_invoices i
                        where i.operator_id = o.id and i.period = p_period and i.status <> 'void')
       and (o.status = 'active' or exists (select 1 from public.commissions c2 where c2.operator_id = o.id
                                            and c2.status = 'outstanding' and c2.invoice_id is null
                                            and c2.earned_at >= v_start and c2.earned_at < v_end))
     group by o.id, op.plan, op.monthly_fee_thb
  loop
    continue when r.commission + case when r.monthly_fee_thb > 0 then r.monthly_fee_thb else 0 end <= 0;
    select count(*) + 1 into v_seq from public.platform_invoices where period = p_period;
    insert into public.platform_invoices (number, operator_id, period, plan, bookings_count, sales_thb,
                                          commission_thb, subscription_thb, total_thb, due_on)
    values ('INV-' || replace(p_period, '-', '') || '-' || lpad(v_seq::text, 3, '0'),
            r.operator_id, p_period, r.plan, r.n, r.sales, r.commission, r.monthly_fee_thb,
            r.commission + r.monthly_fee_thb, public.bangkok_today() + 7)
    returning id into v_id;
    update public.commissions c set invoice_id = v_id
     where c.operator_id = r.operator_id and c.status = 'outstanding' and c.invoice_id is null
       and c.earned_at >= v_start and c.earned_at < v_end;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Operator: "I've paid this invoice"
create or replace function public.report_invoice_payment(p_invoice_id uuid, p_reference text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  i public.platform_invoices;
begin
  select * into i from public.platform_invoices where id = p_invoice_id for update;
  if i.id is null or not (public.is_admin() or i.operator_id = public.current_operator_id()) then
    raise exception 'Invoice not found.' using errcode = '42501';
  end if;
  if i.status <> 'open' then
    raise exception 'This invoice is not awaiting payment.' using errcode = 'P0001';
  end if;
  update public.platform_invoices
     set status = 'payment_reported', reported_at = now(),
         operator_reference = left(nullif(btrim(coalesce(p_reference, '')), ''), 120)
   where id = i.id;
end $$;

-- Admin: payment received
create or replace function public.mark_invoice_paid(p_invoice_id uuid, p_method text default null,
                                                    p_reference text default null, p_paid_on date default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  i public.platform_invoices;
  v_payment uuid;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can mark invoices paid.' using errcode = '42501';
  end if;
  select * into i from public.platform_invoices where id = p_invoice_id for update;
  if i.id is null then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
  if i.status not in ('open', 'payment_reported') then
    raise exception 'This invoice is already %.', i.status using errcode = 'P0001';
  end if;
  if exists (select 1 from public.commissions where invoice_id = i.id and status = 'outstanding') then
    insert into public.commission_payments (operator_id, amount_thb, paid_on, period, method, reference, notes, recorded_by)
    select i.operator_id, sum(commission_thb), coalesce(p_paid_on, public.bangkok_today()), i.period,
           left(p_method, 60), left(p_reference, 120), 'Invoice ' || i.number, auth.uid()
      from public.commissions where invoice_id = i.id and status = 'outstanding'
    having sum(commission_thb) > 0
    returning id into v_payment;
    update public.commissions set status = 'paid', commission_payment_id = v_payment, paid_at = now()
     where invoice_id = i.id and status = 'outstanding';
  end if;
  update public.platform_invoices
     set status = 'paid', paid_at = coalesce(p_paid_on::timestamptz, now()), paid_method = left(p_method, 60),
         paid_reference = left(p_reference, 120), recorded_by = auth.uid(), commission_payment_id = v_payment
   where id = i.id;
end $$;

-- Admin: cancel an invoice (its commissions go back to "not yet invoiced")
create or replace function public.void_platform_invoice(p_invoice_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  i public.platform_invoices;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can void invoices.' using errcode = '42501';
  end if;
  select * into i from public.platform_invoices where id = p_invoice_id for update;
  if i.id is null then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
  if i.status = 'paid' then raise exception 'A paid invoice cannot be voided.' using errcode = 'P0001'; end if;
  update public.commissions set invoice_id = null where invoice_id = i.id and status = 'outstanding';
  update public.platform_invoices set status = 'void', notes = left(nullif(btrim(coalesce(p_note, '')), ''), 500)
   where id = i.id;
end $$;

-- 4. Bookings: source-aware rate + pause check ----------------------------------
drop function public.create_booking(uuid, date, int, int, public.payment_method, text, text, text, text, text, text);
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
  p_notes     text default null,
  p_source    text default 'direct',
  p_source_detail text default null
)
returns table (booking_id uuid, reference text, access_token text, total_thb numeric)
language plpgsql security definer set search_path = public, extensions as $$
declare
  t record;
  avail record;
  v_child_price numeric(12,2);
  v_total numeric(12,2);
  v_rate numeric(5,2);
  v_growth_rate numeric(5,2);
  v_source public.booking_source := case when p_source = 'ads' then 'ads'::public.booking_source else 'direct'::public.booking_source end;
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

  if public.operator_billing_hold(t.operator_id) then
    raise exception 'Online booking is temporarily unavailable for this operator. Please contact them directly.' using errcode = 'P0001';
  end if;

  select op.commission_rate, op.growth_rate, op.stripe_key_encrypted is not null, op.promptpay_id is not null
    into v_rate, v_growth_rate, v_has_stripe, v_has_promptpay
    from public.operator_private op where op.operator_id = t.operator_id;
  -- Bookings that came from BeyondStride's own ads use the Growth rate
  if v_source = 'ads' then v_rate := v_growth_rate; end if;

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
    customer_name, customer_email, customer_phone, customer_country, pickup_location, customer_notes,
    source, source_detail
  ) values (
    v_ref, encode(extensions.digest(v_token, 'sha256'), 'hex'), t.operator_id, t.id, t.title, p_date,
    p_adults, p_children, t.price_thb, v_child_price, v_total, coalesce(v_rate, 15), p_method,
    'pending_payment', now() + public.hold_interval(p_method),
    p_name, p_email, p_phone, p_country, p_pickup, p_notes,
    v_source, case when v_source = 'ads' then left(nullif(btrim(coalesce(p_source_detail, '')), ''), 80) end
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

create or replace function public.tour_availability(p_tour_id uuid, p_from date, p_to date)
returns table (day date, spots_left int, bookable boolean)
language sql stable security definer set search_path = public as $$
  with t as (
    select tr.*, o.status as operator_status, public.operator_billing_hold(o.id) as on_hold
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
          and not t.on_hold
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

-- 5. Permissions ------------------------------------------------------------------
revoke execute on function public.create_booking(uuid, date, int, int, public.payment_method, text, text, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.create_booking(uuid, date, int, int, public.payment_method, text, text, text, text, text, text, text, text)
  to service_role;
grant execute on function public.tour_availability(uuid, date, date) to anon, authenticated, service_role;
grant execute on function public.operator_billing_hold(uuid) to anon, authenticated, service_role;
revoke execute on function public.generate_platform_invoices(text) from public, anon;
grant execute on function public.generate_platform_invoices(text) to authenticated, service_role;
revoke execute on function public.report_invoice_payment(uuid, text) from public, anon;
grant execute on function public.report_invoice_payment(uuid, text) to authenticated, service_role;
revoke execute on function public.mark_invoice_paid(uuid, text, text, date) from public, anon;
grant execute on function public.mark_invoice_paid(uuid, text, text, date) to authenticated, service_role;
revoke execute on function public.void_platform_invoice(uuid, text) from public, anon;
grant execute on function public.void_platform_invoice(uuid, text) to authenticated, service_role;

-- 6. Reserve page addresses used by the site itself
alter table public.operators drop constraint operators_slug_check;
alter table public.operators add constraint operators_slug_check
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
         and slug not in ('b', 'api', 'auth', 'login', 'manage', 'legal', 'contact', 'admin', 'dashboard',
                          'about', 'pricing', 'help', 'images', 'forgot-password', 'invoices', 'terms', 'privacy'));
