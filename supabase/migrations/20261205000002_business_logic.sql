-- =============================================================================
-- Business logic: role helpers, guard triggers, order / payment / commission
-- functions. Money-moving state changes happen ONLY through these functions so
-- the rules can't be bypassed from the frontend.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Role helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.current_breeder_id()
returns uuid language sql stable security definer set search_path = public as $$
  select breeder_id from public.profiles where id = auth.uid() and role = 'breeder';
$$;

-- True for admins, the service role, and code running inside SECURITY DEFINER
-- functions (which execute as the table owner).
create or replace function public.is_privileged()
returns boolean language sql stable as $$
  select public.is_admin()
      or coalesce(auth.role(), '') = 'service_role'
      or current_user in ('postgres', 'supabase_admin', 'service_role');
$$;

-- Hours a customer's order holds an animal while awaiting payment.
create or replace function public.hold_hours()
returns int language sql immutable as $$ select 24 $$;

-- ---------------------------------------------------------------------------
-- Guard: profiles (users can't promote themselves)
-- ---------------------------------------------------------------------------
create or replace function public.profiles_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() then
    if new.role is distinct from old.role or new.breeder_id is distinct from old.breeder_id then
      raise exception 'Not allowed to change role or breeder link' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------------
-- Guard: breeders can edit their profile text, not status/verification
-- ---------------------------------------------------------------------------
create or replace function public.breeders_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() then
    if new.slug is distinct from old.slug
       or new.status is distinct from old.status
       or new.verification_status is distinct from old.verification_status
       or new.is_featured is distinct from old.is_featured
       or new.is_demo is distinct from old.is_demo then
      raise exception 'Only administrators can change status, verification or featured flags'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger breeders_guard before update on public.breeders
  for each row execute function public.breeders_guard();

-- Guard: breeders may update their own payment details, never their commission.
create or replace function public.breeder_private_guard()
returns trigger language plpgsql as $$
begin
  if not public.is_privileged() then
    if new.commission_rate is distinct from old.commission_rate
       or new.admin_notes is distinct from old.admin_notes
       or new.breeder_id is distinct from old.breeder_id then
      raise exception 'Breeders cannot change commission or admin fields' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger breeder_private_guard before update on public.breeder_private
  for each row execute function public.breeder_private_guard();

-- ---------------------------------------------------------------------------
-- Guard: animals — approval + legal eligibility gate
-- A listing can only become 'available' when:
--   * its species is active and marked 'eligible' by an administrator
--   * its documentation has been verified
--   * it is captive bred
--   * its breeder is active
-- ---------------------------------------------------------------------------
create or replace function public.animals_guard()
returns trigger language plpgsql as $$
declare
  priv boolean := public.is_privileged();
  v_eligibility public.species_eligibility;
  v_species_active boolean;
  v_breeder_status public.breeder_status;
  needs_check boolean;
begin
  if not priv then
    if new.breeder_id is distinct from public.current_breeder_id() then
      raise exception 'You can only manage your own listings' using errcode = '42501';
    end if;

    if tg_op = 'INSERT' then
      new.status := 'pending_approval';
      new.approved_at := null;
      new.approved_by := null;
      new.is_featured := false;
      new.is_demo := false;
      new.origin_verified := false;
      new.documentation_status := 'not_submitted';
      new.hold_order_id := null;
      new.hold_expires_at := null;
    else
      if new.breeder_id is distinct from old.breeder_id then
        raise exception 'Listings cannot be moved to another breeder' using errcode = '42501';
      end if;
      new.approved_at := old.approved_at;
      new.approved_by := old.approved_by;
      new.is_featured := old.is_featured;
      new.is_demo := old.is_demo;
      new.origin_verified := old.origin_verified;
      new.documentation_status := old.documentation_status;
      new.hold_order_id := old.hold_order_id;
      new.hold_expires_at := old.hold_expires_at;

      -- Changing species sends the listing back for review.
      if new.species_id is distinct from old.species_id then
        new.status := 'pending_approval';
        new.approved_at := null;
        new.approved_by := null;
      elsif new.status is distinct from old.status then
        if old.status in ('reserved', 'sold') or new.status in ('reserved', 'sold') then
          raise exception 'Reserved and sold status is managed by the order system' using errcode = '42501';
        end if;
        if new.status = 'available' and old.approved_at is null then
          raise exception 'This listing must be approved by an administrator first' using errcode = '42501';
        end if;
        if new.status = 'pending_approval' and old.status <> 'pending_approval' then
          raise exception 'Invalid status change' using errcode = '42501';
        end if;
      end if;
    end if;
  end if;

  needs_check := new.status = 'available' and (
    tg_op = 'INSERT'
    or old.status is distinct from 'available'
    or new.species_id is distinct from old.species_id
    or new.documentation_status is distinct from old.documentation_status
    or new.captive_bred is distinct from old.captive_bred
  );

  if needs_check then
    select s.eligibility, s.is_active into v_eligibility, v_species_active
      from public.species s where s.id = new.species_id;
    select b.status into v_breeder_status from public.breeders b where b.id = new.breeder_id;

    if v_eligibility is distinct from 'eligible' or not coalesce(v_species_active, false) then
      raise exception 'This species has not been approved as eligible for sale. Review it in Catalogue first.'
        using errcode = 'P0001';
    end if;
    if new.documentation_status <> 'verified' then
      raise exception 'Documentation must be verified before the listing can go live.'
        using errcode = 'P0001';
    end if;
    if not new.captive_bred then
      raise exception 'Only captive-bred animals can be listed.' using errcode = 'P0001';
    end if;
    if v_breeder_status is distinct from 'active' then
      raise exception 'The breeder must be active before their listings can go live.'
        using errcode = 'P0001';
    end if;

    if new.approved_at is null then
      new.approved_at := now();
      new.approved_by := auth.uid();
    end if;
  end if;

  return new;
end $$;
create trigger animals_guard before insert or update on public.animals
  for each row execute function public.animals_guard();

-- If a species stops being eligible, take its live listings down immediately.
create or replace function public.species_eligibility_changed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.eligibility is distinct from old.eligibility then
    new.eligibility_reviewed_at := now();
    new.eligibility_reviewed_by := auth.uid();
  end if;
  return new;
end $$;
create trigger species_eligibility_stamp before update on public.species
  for each row execute function public.species_eligibility_changed();

create or replace function public.species_takedown()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.eligibility <> 'eligible' or not new.is_active)
     and (old.eligibility = 'eligible' and old.is_active) then
    update public.animals set status = 'unavailable'
     where species_id = new.id and status = 'available';
  end if;
  return new;
end $$;
create trigger species_takedown after update on public.species
  for each row execute function public.species_takedown();

-- ---------------------------------------------------------------------------
-- Orders: status history + guard against direct status edits
-- ---------------------------------------------------------------------------
create or replace function public.orders_log_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
    values (new.id, null, new.status, auth.uid(), 'Order created');
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
    values (new.id, old.status, new.status, auth.uid(),
            nullif(current_setting('app.status_note', true), ''));
  end if;
  return new;
end $$;
create trigger orders_log_status after insert or update on public.orders
  for each row execute function public.orders_log_status();

create or replace function public.orders_guard()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.order_op', true), '') <> 'on' then
    if new.status is distinct from old.status
       or new.total_thb is distinct from old.total_thb
       or new.commission_rate is distinct from old.commission_rate
       or new.breeder_id is distinct from old.breeder_id
       or new.access_token_hash is distinct from old.access_token_hash then
      raise exception 'Order status and amounts can only change through the order functions'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger orders_guard before update on public.orders
  for each row execute function public.orders_guard();

-- ---------------------------------------------------------------------------
-- Release animals held by unpaid orders whose hold has expired
-- ---------------------------------------------------------------------------
create or replace function public.release_expired_holds()
returns int language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  perform set_config('app.order_op', 'on', true);
  perform set_config('app.status_note', 'Payment hold expired', true);
  for r in
    select a.id as animal_id, o.id as order_id
      from public.animals a
      join public.orders o on o.id = a.hold_order_id
     where a.status = 'reserved'
       and a.hold_expires_at < now()
       and o.status in ('new_enquiry', 'awaiting_payment')
     for update of a, o
  loop
    update public.orders set status = 'cancelled', cancelled_at = now() where id = r.order_id;
    update public.animals
       set status = 'available', hold_order_id = null, hold_expires_at = null
     where id = r.animal_id;
    n := n + 1;
  end loop;
  perform set_config('app.status_note', '', true);
  perform set_config('app.order_op', '', true);
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Public: create an order (no account required)
-- Returns the order reference and a one-time access token. Only the SHA-256
-- hash of the token is stored.
-- ---------------------------------------------------------------------------
create or replace function public.create_order(
  p_animal_id uuid,
  p_name      text,
  p_phone     text,
  p_email     text default null,
  p_notes     text default null
)
returns table (reference text, access_token text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  a record;
  v_rate numeric(5,2);
  v_has_promptpay boolean;
  v_token text;
  v_ref text;
  v_order_id uuid;
  v_desc text;
begin
  perform public.release_expired_holds();

  p_name  := btrim(coalesce(p_name, ''));
  p_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  p_email := nullif(lower(btrim(coalesce(p_email, ''))), '');
  p_notes := left(nullif(btrim(coalesce(p_notes, '')), ''), 2000);

  if char_length(p_name) < 2 or char_length(p_name) > 120 then
    raise exception 'Please enter your name.' using errcode = '22023';
  end if;
  if p_phone !~ '^\+?[0-9]{9,15}$' then
    raise exception 'Please enter a valid phone number.' using errcode = '22023';
  end if;
  if p_email is not null and p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.' using errcode = '22023';
  end if;

  if (select count(*) from public.orders o
       where o.customer_phone = p_phone
         and o.status in ('new_enquiry', 'awaiting_payment')
         and o.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'You already have several open orders. Please complete or contact us about those first.'
      using errcode = 'P0001';
  end if;

  select an.id, an.breeder_id, an.price_thb, an.status, an.reference_code, an.name, an.morph,
         b.status as breeder_status, s.common_name
    into a
    from public.animals an
    join public.breeders b on b.id = an.breeder_id
    join public.species  s on s.id = an.species_id
   where an.id = p_animal_id
   for update of an;

  if not found then
    raise exception 'Animal not found.' using errcode = 'P0002';
  end if;
  if a.status <> 'available' or a.breeder_status <> 'active' then
    raise exception 'Sorry, this animal is no longer available.' using errcode = 'P0001';
  end if;

  select bp.commission_rate, bp.promptpay_id is not null
    into v_rate, v_has_promptpay
    from public.breeder_private bp where bp.breeder_id = a.breeder_id;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  loop
    v_ref := public.generate_code('ORD', 8);
    exit when not exists (select 1 from public.orders o where o.reference = v_ref);
  end loop;

  v_desc := concat_ws(' · ', a.common_name, nullif(a.morph, ''), coalesce(nullif(a.name, ''), a.reference_code));

  perform set_config('app.order_op', 'on', true);

  insert into public.orders (
    reference, access_token_hash, breeder_id, customer_name, customer_phone, customer_email,
    customer_notes, status, total_thb, commission_rate
  ) values (
    v_ref, encode(extensions.digest(v_token, 'sha256'), 'hex'), a.breeder_id, p_name, p_phone, p_email,
    p_notes,
    case when coalesce(v_has_promptpay, false) then 'awaiting_payment'::public.order_status
         else 'new_enquiry'::public.order_status end,
    a.price_thb, coalesce(v_rate, 10)
  ) returning id into v_order_id;

  insert into public.order_items (order_id, animal_id, description, price_thb)
  values (v_order_id, a.id, v_desc, a.price_thb);

  update public.animals
     set status = 'reserved',
         hold_order_id = v_order_id,
         hold_expires_at = now() + make_interval(hours => public.hold_hours())
   where id = a.id;

  perform set_config('app.order_op', '', true);

  return query select v_ref, v_token;
end $$;

-- Internal: resolve an order from reference + token.
create or replace function public._order_by_token(p_reference text, p_token text)
returns public.orders language sql stable security definer set search_path = public, extensions as $$
  select o.* from public.orders o
   where o.reference = upper(btrim(coalesce(p_reference, '')))
     and o.access_token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;
revoke execute on function public._order_by_token(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public: view an order with its token (includes breeder PromptPay details
-- only while payment is outstanding)
-- ---------------------------------------------------------------------------
create or replace function public.get_order_for_customer(p_reference text, p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  o public.orders;
  result jsonb;
begin
  o := public._order_by_token(p_reference, p_token);
  if o.id is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', o.id,
    'reference', o.reference,
    'status', o.status,
    'total_thb', o.total_thb,
    'currency', o.currency,
    'customer_name', o.customer_name,
    'created_at', o.created_at,
    'hold_expires_at', (select max(a.hold_expires_at) from public.animals a where a.hold_order_id = o.id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'description', oi.description,
        'price_thb', oi.price_thb,
        'animal_reference', an.reference_code
      ))
      from public.order_items oi
      left join public.animals an on an.id = oi.animal_id
      where oi.order_id = o.id), '[]'::jsonb),
    'breeder', (
      select jsonb_build_object(
        'display_name', b.display_name, 'slug', b.slug,
        'contact_phone', b.contact_phone, 'whatsapp', b.whatsapp, 'line_id', b.line_id)
      from public.breeders b where b.id = o.breeder_id),
    'payment_details', case when o.status in ('awaiting_payment', 'payment_reported') then (
      select jsonb_build_object(
        'promptpay_id_type', bp.promptpay_id_type,
        'promptpay_id', bp.promptpay_id,
        'account_name', bp.payment_account_name,
        'bank_name', bp.bank_name)
      from public.breeder_private bp
      where bp.breeder_id = o.breeder_id and bp.promptpay_id is not null) end,
    'latest_payment', (
      select jsonb_build_object('status', p.status, 'reported_at', p.reported_at)
      from public.payments p where p.order_id = o.id
      order by p.reported_at desc limit 1)
  ) into result;

  return result;
end $$;

-- ---------------------------------------------------------------------------
-- Public: customer reports that they have paid. Evidence is supporting only;
-- it NEVER marks the order as paid.
-- ---------------------------------------------------------------------------
create or replace function public.report_payment(
  p_reference          text,
  p_token              text,
  p_customer_reference text default null,
  p_note               text default null,
  p_evidence_path      text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
begin
  o := public._order_by_token(p_reference, p_token);
  if o.id is null then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;
  if o.status not in ('awaiting_payment', 'payment_reported') then
    raise exception 'This order is not awaiting payment.' using errcode = 'P0001';
  end if;
  if p_evidence_path is not null and p_evidence_path not like o.id::text || '/%' then
    raise exception 'Invalid evidence file.' using errcode = '22023';
  end if;

  insert into public.payments (order_id, method, provider, amount_thb, status,
                               customer_reference, customer_note, evidence_path)
  values (o.id, 'promptpay', 'manual', o.total_thb, 'reported',
          left(nullif(btrim(coalesce(p_customer_reference, '')), ''), 120),
          left(nullif(btrim(coalesce(p_note, '')), ''), 1000),
          p_evidence_path);

  if o.status = 'awaiting_payment' then
    perform set_config('app.order_op', 'on', true);
    perform set_config('app.status_note', 'Customer reported payment', true);
    update public.orders set status = 'payment_reported' where id = o.id;
    perform set_config('app.order_op', '', true);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Breeder: acknowledge they have received the money (does NOT confirm the
-- order — an administrator still verifies).
-- ---------------------------------------------------------------------------
create or replace function public.breeder_acknowledge_payment(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = p_order_id;
  if o.id is null or o.breeder_id is distinct from public.current_breeder_id() then
    raise exception 'Order not found.' using errcode = '42501';
  end if;
  if o.status not in ('awaiting_payment', 'payment_reported') then
    raise exception 'This order is not awaiting payment.' using errcode = 'P0001';
  end if;

  update public.payments set breeder_acknowledged_at = now()
   where id = (select id from public.payments
                where order_id = o.id and status = 'reported'
                order by reported_at desc limit 1);
  if not found then
    insert into public.payments (order_id, amount_thb, status, customer_note, breeder_acknowledged_at)
    values (o.id, o.total_thb, 'reported', 'Reported received by breeder', now());
    perform set_config('app.order_op', 'on', true);
    perform set_config('app.status_note', 'Breeder reported payment received', true);
    update public.orders set status = 'payment_reported' where id = o.id and status = 'awaiting_payment';
    perform set_config('app.order_op', '', true);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Admin: verify payment -> order paid, animal sold, commission calculated.
-- ---------------------------------------------------------------------------
create or replace function public.confirm_payment(
  p_order_id        uuid,
  p_received_amount numeric,
  p_note            text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v_commission numeric(12,2);
begin
  if not public.is_admin() then
    raise exception 'Only administrators can confirm payments.' using errcode = '42501';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;
  if o.status not in ('awaiting_payment', 'payment_reported', 'new_enquiry') then
    raise exception 'Order is not awaiting payment confirmation (status: %).', o.status using errcode = 'P0001';
  end if;
  if p_received_amount is null or p_received_amount < o.total_thb then
    raise exception 'Received amount (฿%) is less than the amount due (฿%).', p_received_amount, o.total_thb
      using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.order_items oi join public.animals a on a.id = oi.animal_id
     where oi.order_id = o.id
       and (a.status = 'sold' or (a.status = 'reserved' and a.hold_order_id is distinct from o.id))
  ) then
    raise exception 'An animal on this order has already been sold or reserved by another order.'
      using errcode = 'P0001';
  end if;

  update public.payments
     set status = 'confirmed', verified_by = auth.uid(), verified_at = now(),
         verification_note = p_note, received_amount_thb = p_received_amount
   where id = (select id from public.payments
                where order_id = o.id and status = 'reported'
                order by reported_at desc limit 1);
  if not found then
    insert into public.payments (order_id, amount_thb, status, customer_note, verified_by,
                                 verified_at, verification_note, received_amount_thb)
    values (o.id, o.total_thb, 'confirmed', 'Recorded by administrator', auth.uid(), now(),
            p_note, p_received_amount);
  end if;

  perform set_config('app.order_op', 'on', true);
  perform set_config('app.status_note', coalesce(nullif(p_note, ''), 'Payment verified'), true);
  update public.orders set status = 'payment_confirmed', payment_confirmed_at = now() where id = o.id;
  perform set_config('app.order_op', '', true);

  v_commission := round(o.total_thb * o.commission_rate / 100.0, 2);
  insert into public.commissions (order_id, breeder_id, sale_amount_thb, rate, commission_thb, breeder_proceeds_thb)
  values (o.id, o.breeder_id, o.total_thb, o.commission_rate, v_commission, o.total_thb - v_commission)
  on conflict (order_id) do nothing;

  update public.animals
     set status = 'sold', hold_order_id = null, hold_expires_at = null
   where id in (select animal_id from public.order_items where order_id = o.id);
end $$;

-- ---------------------------------------------------------------------------
-- Admin: other order transitions
-- ---------------------------------------------------------------------------
create or replace function public.set_order_status(
  p_order_id uuid,
  p_status   public.order_status,
  p_note     text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  allowed boolean;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can change order status.' using errcode = '42501';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;
  if p_status = 'payment_confirmed' then
    raise exception 'Use payment confirmation to mark an order as paid.' using errcode = 'P0001';
  end if;

  allowed := case p_status
    when 'awaiting_payment' then o.status in ('new_enquiry', 'payment_reported')
    when 'cancelled'        then o.status in ('new_enquiry', 'awaiting_payment', 'payment_reported')
    when 'completed'        then o.status = 'payment_confirmed'
    when 'refunded'         then o.status in ('payment_confirmed', 'completed')
    else false
  end;
  if not allowed then
    raise exception 'Cannot change order from % to %.', o.status, p_status using errcode = 'P0001';
  end if;

  perform set_config('app.order_op', 'on', true);
  perform set_config('app.status_note', coalesce(p_note, ''), true);

  if p_status = 'awaiting_payment' then
    -- Payment report rejected (or enquiry moved to payment): refresh the hold.
    update public.payments set status = 'rejected', verified_by = auth.uid(), verified_at = now(),
                               verification_note = coalesce(p_note, 'Payment not received')
     where order_id = o.id and status = 'reported';
    update public.orders set status = 'awaiting_payment' where id = o.id;
    update public.animals set hold_expires_at = now() + make_interval(hours => public.hold_hours())
     where hold_order_id = o.id and status = 'reserved';

  elsif p_status = 'cancelled' then
    update public.payments set status = 'rejected', verified_by = auth.uid(), verified_at = now(),
                               verification_note = coalesce(p_note, 'Order cancelled')
     where order_id = o.id and status = 'reported';
    update public.orders set status = 'cancelled', cancelled_at = now() where id = o.id;
    update public.animals set status = 'available', hold_order_id = null, hold_expires_at = null
     where hold_order_id = o.id and status = 'reserved';

  elsif p_status = 'completed' then
    update public.orders set status = 'completed', completed_at = now() where id = o.id;

  elsif p_status = 'refunded' then
    update public.orders set status = 'refunded' where id = o.id;
    update public.commissions set status = 'void' where order_id = o.id and status = 'outstanding';
    -- Refunded animals come off the market until an admin re-lists them.
    update public.animals set status = 'unavailable'
     where id in (select animal_id from public.order_items where order_id = o.id) and status = 'sold';
  end if;

  perform set_config('app.status_note', '', true);
  perform set_config('app.order_op', '', true);
end $$;

-- ---------------------------------------------------------------------------
-- Admin: record a commission payment from a breeder
-- ---------------------------------------------------------------------------
create or replace function public.record_commission_payment(
  p_breeder_id     uuid,
  p_commission_ids uuid[],
  p_method         text default null,
  p_reference      text default null,
  p_notes          text default null,
  p_paid_on        date default current_date
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_total numeric(12,2);
  v_count int;
  v_payment_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can record commission payments.' using errcode = '42501';
  end if;
  if p_commission_ids is null or cardinality(p_commission_ids) = 0 then
    raise exception 'Select at least one commission.' using errcode = '22023';
  end if;

  select count(*), coalesce(sum(commission_thb), 0) into v_count, v_total
    from public.commissions
   where id = any(p_commission_ids) and breeder_id = p_breeder_id and status = 'outstanding';

  if v_count <> cardinality(p_commission_ids) then
    raise exception 'Some selected commissions are not outstanding for this breeder.' using errcode = 'P0001';
  end if;

  insert into public.commission_payments (breeder_id, amount_thb, paid_on, method, reference, notes, recorded_by)
  values (p_breeder_id, v_total, coalesce(p_paid_on, current_date), p_method, p_reference, p_notes, auth.uid())
  returning id into v_payment_id;

  update public.commissions
     set status = 'paid', commission_payment_id = v_payment_id, paid_at = now()
   where id = any(p_commission_ids);

  return v_payment_id;
end $$;

-- ---------------------------------------------------------------------------
-- Reporting
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'breeders_total',     (select count(*) from public.breeders),
    'breeders_active',    (select count(*) from public.breeders where status = 'active'),
    'animals_total',      (select count(*) from public.animals),
    'animals_available',  (select count(*) from public.animals where status = 'available'),
    'animals_pending',    (select count(*) from public.animals where status = 'pending_approval'),
    'orders_pending',     (select count(*) from public.orders
                            where status in ('new_enquiry', 'awaiting_payment', 'payment_reported')),
    'orders_payment_reported', (select count(*) from public.orders where status = 'payment_reported'),
    'sales_completed',    (select count(*) from public.orders
                            where status in ('payment_confirmed', 'completed')),
    'sales_value',        (select coalesce(sum(total_thb), 0) from public.orders
                            where status in ('payment_confirmed', 'completed')),
    'commission_earned',  (select coalesce(sum(commission_thb), 0) from public.commissions where status <> 'void'),
    'commission_collected', (select coalesce(sum(commission_thb), 0) from public.commissions where status = 'paid'),
    'commission_outstanding', (select coalesce(sum(commission_thb), 0) from public.commissions where status = 'outstanding'),
    'enquiries_new',      (select count(*) from public.enquiries where status = 'new')
  );
end $$;

-- Per-breeder sales summary. Admins see everyone; breeders see themselves.
create or replace function public.breeder_sales_summary()
returns table (
  breeder_id uuid,
  display_name text,
  commission_rate numeric,
  sales_count bigint,
  sales_total numeric,
  commission_earned numeric,
  commission_collected numeric,
  commission_outstanding numeric
)
language sql stable security definer set search_path = public as $$
  select b.id, b.display_name, bp.commission_rate,
         count(c.id) filter (where c.status <> 'void'),
         coalesce(sum(c.sale_amount_thb) filter (where c.status <> 'void'), 0),
         coalesce(sum(c.commission_thb) filter (where c.status <> 'void'), 0),
         coalesce(sum(c.commission_thb) filter (where c.status = 'paid'), 0),
         coalesce(sum(c.commission_thb) filter (where c.status = 'outstanding'), 0)
    from public.breeders b
    join public.breeder_private bp on bp.breeder_id = b.id
    left join public.commissions c on c.breeder_id = b.id
   where public.is_admin() or b.id = public.current_breeder_id()
   group by b.id, b.display_name, bp.commission_rate
   order by b.display_name;
$$;

-- Public: active categories that actually have visible animals (no empty
-- categories on the storefront).
create or replace function public.categories_with_listings()
returns table (id uuid, slug text, name text, sort_order int, listing_count bigint)
language sql stable as $$
  select c.id, c.slug, c.name, c.sort_order, count(a.id)
    from public.categories c
    join public.species s on s.category_id = c.id and s.is_active
    join public.animals a on a.species_id = s.id and a.status = 'available'
   where c.is_active
   group by c.id
   having count(a.id) > 0
   order by c.sort_order, c.name;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------
revoke execute on function public.release_expired_holds() from public, anon;
grant  execute on function public.release_expired_holds() to authenticated;
grant  execute on function public.create_order(uuid, text, text, text, text) to anon, authenticated;
grant  execute on function public.get_order_for_customer(text, text) to anon, authenticated;
grant  execute on function public.report_payment(text, text, text, text, text) to anon, authenticated;
revoke execute on function public.breeder_acknowledge_payment(uuid) from public, anon;
revoke execute on function public.confirm_payment(uuid, numeric, text) from public, anon;
revoke execute on function public.set_order_status(uuid, public.order_status, text) from public, anon;
revoke execute on function public.record_commission_payment(uuid, uuid[], text, text, text, date) from public, anon;
revoke execute on function public.admin_dashboard_stats() from public, anon;
revoke execute on function public.breeder_sales_summary() from public, anon;
grant  execute on function public.breeder_acknowledge_payment(uuid) to authenticated;
grant  execute on function public.confirm_payment(uuid, numeric, text) to authenticated;
grant  execute on function public.set_order_status(uuid, public.order_status, text) to authenticated;
grant  execute on function public.record_commission_payment(uuid, uuid[], text, text, text, date) to authenticated;
grant  execute on function public.admin_dashboard_stats() to authenticated;
grant  execute on function public.breeder_sales_summary() to authenticated;
