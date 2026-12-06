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
