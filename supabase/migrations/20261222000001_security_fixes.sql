-- =============================================================================
-- Security fixes (22 Dec 2026)
--  1. Private admin notes move to a table only administrators can read.
--  2. "Refunded" no longer cancels our fee by itself: the operator gives the
--     refund reference, and the admin approves or rejects it.
--  3. Saying "I've paid" no longer lifts an auto-pause: the booking page reopens
--     when the admin confirms the money.
-- Run it once on the live database, before the matching site update. All or nothing:
-- if anything fails, nothing changes. Running it again does nothing.
-- =============================================================================
begin;

do $$ begin
  if to_regclass('public.operator_admin_notes') is not null then
    raise exception 'Already installed. Nothing to do.';
  end if;
end $$;

-- 1. Admin notes ----------------------------------------------------------------
create table public.operator_admin_notes (
  operator_id  uuid primary key references public.operators(id) on delete cascade,
  notes        text check (char_length(notes) <= 5000),
  updated_at   timestamptz not null default now()
);
create trigger operator_admin_notes_updated_at before update on public.operator_admin_notes
  for each row execute function public.set_updated_at();
alter table public.operator_admin_notes enable row level security;
create policy operator_admin_notes_admin on public.operator_admin_notes for all
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.operator_admin_notes from public, anon, authenticated;
grant select, insert, update on public.operator_admin_notes to authenticated;   -- RLS: admins only
grant all on public.operator_admin_notes to service_role;

insert into public.operator_admin_notes (operator_id, notes)
select operator_id, left(admin_notes, 5000) from public.operator_private where nullif(btrim(admin_notes), '') is not null;
update public.operator_private set admin_notes = null where admin_notes is not null;
-- The old column stays (always empty), so nothing private can be written there again.
alter table public.operator_private add constraint operator_private_no_admin_notes check (admin_notes is null);

-- 2. Refunds wait for a check -----------------------------------------------------
alter table public.commissions
  add column refund_claimed_at  timestamptz,
  add column refund_note        text,
  add column refund_reviewed_at timestamptz,
  add column refund_reviewed_by uuid references auth.users(id),
  add column refund_approved    boolean;
create index commissions_refund_check_idx on public.commissions (refund_claimed_at)
  where refund_claimed_at is not null and refund_reviewed_at is null;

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

  if p_status = 'refunded' and not public.is_admin() and char_length(btrim(coalesce(p_note, ''))) < 4 then
    raise exception 'Write the refund reference in the note, so we can check it and take our fee off.' using errcode = '22023';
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
    if public.is_admin() then
      update public.commissions
         set status = 'void', refund_reviewed_at = now(), refund_reviewed_by = auth.uid(), refund_approved = true
       where booking_id = b.id and status = 'outstanding';
    else
      -- An operator's word alone no longer removes the fee: it waits for the admin.
      update public.commissions
         set refund_claimed_at = now(), refund_note = left(btrim(p_note), 500),
             refund_reviewed_at = null, refund_reviewed_by = null, refund_approved = null
       where booking_id = b.id and status = 'outstanding';
    end if;
  elsif p_status = 'completed' then
    update public.bookings set status = 'completed' where id = b.id;
  end if;

  perform set_config('app.status_note', '', true);
  perform set_config('app.booking_op', '', true);
end $$;

-- Admin: was the customer really refunded? Yes removes the fee, no keeps it.
create function public.review_refund(p_commission_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  c public.commissions;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can check refunds.' using errcode = '42501';
  end if;
  select * into c from public.commissions where id = p_commission_id for update;
  if c.id is null or p_approve is null then raise exception 'Refund not found.' using errcode = 'P0002'; end if;
  if c.refund_claimed_at is null or c.refund_reviewed_at is not null or c.status <> 'outstanding' then
    raise exception 'This refund has already been checked.' using errcode = 'P0001';
  end if;
  update public.commissions
     set refund_reviewed_at = now(), refund_reviewed_by = auth.uid(), refund_approved = p_approve,
         status = case when p_approve then 'void'::public.commission_status else status end
   where id = c.id;
end $$;
revoke execute on function public.review_refund(uuid, boolean) from public, anon;
grant execute on function public.review_refund(uuid, boolean) to authenticated, service_role;

-- Monthly invoices wait until that month's refunds are checked.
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
  select count(*) into v_seq from public.commissions
   where status = 'outstanding' and invoice_id is null and refund_claimed_at is not null and refund_reviewed_at is null
     and earned_at >= v_start and earned_at < v_end;
  if v_seq > 0 then
    raise exception 'Check % refund(s) on the Commission page first, so they are billed correctly.', v_seq using errcode = 'P0001';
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

-- 3. Auto-pause holds until the money is confirmed ---------------------------------
create or replace function public.operator_billing_hold(p_operator_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select not op.billing_hold_override from public.operator_private op where op.operator_id = p_operator_id), false)
     and exists (select 1 from public.platform_invoices i
                  where i.operator_id = p_operator_id and i.status in ('open', 'payment_reported')
                    and i.due_on + 14 < public.bangkok_today());
$$;

commit;

select 'Security fixes installed' as result;
