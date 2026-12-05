-- End-to-end test of the order -> payment -> commission flow and the main
-- permission rules. Run via supabase/tests/run.sh against a throwaway DB.
\set ON_ERROR_STOP 1

create or replace function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL (expected error): %', label;
exception when others then
  if sqlerrm like 'FAIL (expected error)%' then raise; end if;
  raise notice 'ok  - % -> blocked: %', label, sqlerrm;
end $$;
grant execute on function pg_temp.expect_error(text, text) to anon, authenticated;

create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if;
  raise notice 'ok  - %', label;
end $$;
grant execute on function pg_temp.check(boolean, text) to anon, authenticated;

-- Users ----------------------------------------------------------------------
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'admin@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'breeder@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'other@example.com');
update public.profiles set role = 'admin' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
update public.profiles set role = 'breeder', breeder_id = '00000000-0000-4000-8000-000000000001'
 where id = 'bbbbbbbb-0000-4000-8000-000000000002';

-- Anonymous visitor ------------------------------------------------------------
set role anon;
select pg_temp.check((select count(*) from public.animals) = 6, 'anon sees 5 live + 1 historical listing');
select pg_temp.check((select count(*) from public.breeder_private) = 0, 'anon cannot read breeder payment details');
select pg_temp.check((select count(*) from public.orders) = 0, 'anon cannot read orders');
select pg_temp.check((select count(*) from public.categories_with_listings()) = 1, 'only categories with listings shown');

select reference as ref, access_token as tok
  from public.create_order((select id from public.animals where reference_code = 'DEMO-001'),
                           'Test Customer', '081-234-5678', 'test@example.com', 'Can you deliver to Bangkok?') \gset

select pg_temp.check((select status = 'reserved' from public.animals where reference_code = 'DEMO-001'),
                     'animal reserved after order');
select pg_temp.expect_error(
  format($q$select public.create_order((select id from public.animals where reference_code = 'DEMO-001'), 'Second', '0899999999')$q$),
  'second order for reserved animal');
select pg_temp.expect_error($q$select public.create_order((select id from public.animals where reference_code = 'DEMO-002'), 'X', '12')$q$,
  'invalid name/phone rejected');

select pg_temp.check((public.get_order_for_customer(:'ref', :'tok') ->> 'status') = 'awaiting_payment',
                     'customer sees order awaiting payment');
select pg_temp.check((public.get_order_for_customer(:'ref', :'tok') -> 'payment_details' ->> 'promptpay_id') = '0812345678',
                     'customer gets PromptPay details for their order');
select pg_temp.check(public.get_order_for_customer(:'ref', 'wrong-token') is null, 'wrong token returns nothing');

select public.report_payment(:'ref', :'tok', 'TXN123', 'Paid via K PLUS', null);
select pg_temp.check((public.get_order_for_customer(:'ref', :'tok') ->> 'status') = 'payment_reported',
                     'payment reported (not paid)');
reset role;

-- Breeder ----------------------------------------------------------------------
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select pg_temp.check((select count(*) from public.orders) = 1, 'breeder sees own order');
select pg_temp.expect_error(format('select public.confirm_payment(%L, 12500)', (select id from public.orders limit 1)),
  'breeder cannot confirm payment');
select pg_temp.expect_error($q$update public.breeder_private set commission_rate = 1$q$,
  'breeder cannot change own commission');
select pg_temp.expect_error($q$update public.animals set status = 'sold' where reference_code = 'DEMO-002'$q$,
  'breeder cannot mark sold');
select pg_temp.expect_error($q$update public.breeders set status = 'active', is_featured = false where slug = 'dave-brett'$q$,
  'breeder cannot change own featured/status flags');
select public.breeder_acknowledge_payment((select id from public.orders limit 1));
select pg_temp.check((select breeder_acknowledged_at is not null from public.payments limit 1), 'breeder acknowledged receipt');

-- Breeder adds a listing: forced to pending approval.
insert into public.animals (breeder_id, species_id, price_thb, status, documentation_status)
values ('00000000-0000-4000-8000-000000000001', (select id from public.species where slug = 'spotted-python'),
        6000, 'available', 'verified');
select pg_temp.check((select status = 'pending_approval' and documentation_status = 'not_submitted'
                        from public.animals where price_thb = 6000), 'breeder listing forced to pending');

-- Another, unlinked user sees nothing private.
set request.jwt.claim.sub = 'cccccccc-0000-4000-8000-000000000003';
select pg_temp.check((select count(*) from public.orders) = 0, 'other user sees no orders');
select pg_temp.expect_error($q$update public.profiles set role = 'admin' where id = auth.uid()$q$,
  'user cannot promote self');

-- Admin ----------------------------------------------------------------------
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select pg_temp.expect_error(format($q$update public.orders set status = 'payment_confirmed' where reference = %L$q$, :'ref'),
  'direct status edit blocked even for admin');
select pg_temp.expect_error(format('select public.confirm_payment(%L, 100)', (select id from public.orders where reference = :'ref')),
  'underpayment rejected');
select public.confirm_payment((select id from public.orders where reference = :'ref'), 12500, 'Seen in breeder bank app');

select pg_temp.check((select status = 'sold' from public.animals where reference_code = 'DEMO-001'), 'animal sold');
select pg_temp.check((select commission_thb = 1250 and breeder_proceeds_thb = 11250 and status = 'outstanding'
                        from public.commissions), '10% commission: 1,250 / 11,250');
select pg_temp.check((public.admin_dashboard_stats() ->> 'commission_outstanding')::numeric = 1250, 'dashboard outstanding = 1250');

-- New listing approval gate
select pg_temp.expect_error($q$update public.animals set status = 'available' where price_thb = 6000$q$,
  'cannot approve without verified documents');
update public.animals set documentation_status = 'verified', status = 'available' where price_thb = 6000;
select pg_temp.check((select approved_at is not null from public.animals where price_thb = 6000), 'admin approval stamps approved_at');

select public.record_commission_payment('00000000-0000-4000-8000-000000000001',
  array(select id from public.commissions), 'Bank transfer', 'REF-1', null, current_date);
select pg_temp.check((public.admin_dashboard_stats() ->> 'commission_collected')::numeric = 1250
                     and (public.admin_dashboard_stats() ->> 'commission_outstanding')::numeric = 0,
                     'commission recorded as collected');

select public.set_order_status((select id from public.orders where reference = :'ref'), 'completed', 'Collected in Chiang Mai');
select pg_temp.check((select count(*) from public.order_status_history) >= 4, 'status history recorded');

-- Cancel flow releases the animal.
reset role;
set role anon;
select reference as ref2, access_token as tok2
  from public.create_order((select id from public.animals where reference_code = 'DEMO-003'), 'Second Buyer', '0811111111') \gset
reset role;
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select public.set_order_status((select id from public.orders where reference = :'ref2'), 'cancelled', 'Customer changed mind');
select pg_temp.check((select status = 'available' from public.animals where reference_code = 'DEMO-003'), 'cancel releases animal');

-- Species takedown
update public.species set eligibility = 'prohibited' where slug = 'spotted-python';
select pg_temp.check((select count(*) from public.animals a join public.species s on s.id = a.species_id
                       where s.slug = 'spotted-python' and a.status = 'available') = 0,
                     'prohibiting a species takes listings down');

-- Expired hold auto-release
reset role;
update public.animals set hold_expires_at = null;
set role anon;
select reference as ref3 from public.create_order((select id from public.animals where reference_code = 'DEMO-002'), 'Late Payer', '0822222222') \gset
reset role;
update public.animals set hold_expires_at = now() - interval '1 minute' where reference_code = 'DEMO-002';
select public.release_expired_holds();
select pg_temp.check((select status = 'available' from public.animals where reference_code = 'DEMO-002')
                     and (select status = 'cancelled' from public.orders where reference = :'ref3'),
                     'expired hold released and order cancelled');

\echo 'ALL TESTS PASSED'
