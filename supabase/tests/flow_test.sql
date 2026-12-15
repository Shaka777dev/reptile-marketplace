-- End-to-end tests: availability, capacity, PromptPay + Stripe flows,
-- commission and permissions. Run via supabase/tests/run.sh (throwaway DB).
\set ON_ERROR_STOP 1

-- test helpers must be callable from every role (production functions are not public by default)
alter default privileges grant execute on functions to public;
create or replace function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL (expected error): %', label;
exception when others then
  if sqlerrm like 'FAIL (expected error)%' then raise; end if;
  raise notice 'ok  - % -> blocked: %', label, sqlerrm;
end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if;
  raise notice 'ok  - %', label;
end $$;
grant execute on function pg_temp.expect_error(text, text) to anon, authenticated;
grant execute on function pg_temp.check(boolean, text) to anon, authenticated;

-- second operator to test isolation
insert into public.operators (id, slug, name, status) values ('00000000-0000-4000-8000-0000000000b2', 'jungle-trek', 'Jungle Trek Co', 'active');
insert into public.tours (operator_id, slug, title, price_thb, daily_capacity, max_guests_per_booking, status)
values ('00000000-0000-4000-8000-0000000000b2', 'trek', 'Jungle trek', 1500, 10, 10, 'active');

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'admin@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'diver@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'trek@example.com');
update public.profiles set role = 'admin' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
update public.profiles set role = 'operator', operator_id = '00000000-0000-4000-8000-0000000000a1' where id = 'bbbbbbbb-0000-4000-8000-000000000002';
update public.profiles set role = 'operator', operator_id = '00000000-0000-4000-8000-0000000000b2' where id = 'cccccccc-0000-4000-8000-000000000003';

select id as dive_tour from public.tours where slug = 'phi-phi-two-dive-day' \gset
select (public.bangkok_today() + 10) as d1 \gset
select (public.bangkok_today() + 11) as d2 \gset

-- Visitor ----------------------------------------------------------------
set role anon;
select pg_temp.check((select count(*) from public.tours) = 3, 'visitor sees active tours of active operators');
select pg_temp.check((select count(*) from public.operator_private) = 0, 'visitor cannot see payment settings');
select pg_temp.check((select bookable and spots_left = 12 from public.tour_availability(:'dive_tour', :'d1', :'d1')), 'day is bookable with 12 spots');
select pg_temp.check(not (select bookable from public.tour_availability(:'dive_tour', public.bangkok_today(), public.bangkok_today())), 'today not bookable (1 day notice)');
select pg_temp.expect_error(format($q$select public.create_booking(%L, %L, 1, 0, 'promptpay', 'Direct', 'd@example.com')$q$, :'dive_tour', :'d1'), 'browser cannot create bookings directly (server only)');
select pg_temp.expect_error($q$insert into public.enquiries (name, email, message) values ('Spam', 's@example.com', 'hello there')$q$, 'browser cannot insert enquiries directly');
select pg_temp.expect_error($q$select public.report_promptpay_payment('X', 'Y')$q$, 'browser cannot report payment directly');
select pg_temp.expect_error($q$select public.auth_attempt_check('login', 'a', 'b')$q$, 'browser cannot call rate limiter');
select pg_temp.expect_error('select count(*) from public.auth_attempts', 'browser cannot read rate-limit table');
reset role;
set role service_role;  -- the server places bookings after rate-limiting

select booking_id as b1, reference as r1, access_token as t1, total_thb as tot1
  from public.create_booking(:'dive_tour', :'d1', 4, 0, 'promptpay', 'Anna Tourist', 'anna@example.com', '+447700900123', 'United Kingdom', 'Kata Beach Resort') \gset
select pg_temp.check(:'tot1'::numeric = 15600, 'total = 4 x 3900');
select pg_temp.check((select spots_left = 8 from public.tour_availability(:'dive_tour', :'d1', :'d1')), 'pending booking holds 4 spots');
select pg_temp.expect_error(format($q$select public.create_booking(%L, %L, 9, 0, 'promptpay', 'Big Group', 'g@example.com')$q$, :'dive_tour', :'d1'), 'over max group size');
select booking_id as b2 from public.create_booking(:'dive_tour', :'d1', 8, 0, 'promptpay', 'Group Two', 'two@example.com') \gset
select pg_temp.expect_error(format($q$select public.create_booking(%L, %L, 1, 0, 'promptpay', 'Late', 'late@example.com')$q$, :'dive_tour', :'d1'), 'sold-out day rejects booking');
select pg_temp.expect_error(format($q$select public.create_booking(%L, %L, 2, 0, 'card', 'Card', 'c@example.com')$q$, :'dive_tour', :'d2'), 'card unavailable without Stripe key');
select pg_temp.expect_error(format($q$select public.create_booking(%L, %L, 2, 0, 'promptpay', 'X', 'bad-email')$q$, :'dive_tour', :'d2'), 'invalid name/email');
reset role;
set role anon;  -- customer's browser
select pg_temp.check((public.get_booking_for_customer(:'r1', :'t1') -> 'promptpay' ->> 'id') = '0812345678', 'customer sees PromptPay details');
select pg_temp.check(public.get_booking_for_customer(:'r1', 'nope') is null, 'wrong token sees nothing');
reset role;
set role service_role;  -- server, after checking the token and rate limit
select public.report_promptpay_payment(:'r1', :'t1', 'TX1', null, null);
reset role;
set role anon;
select pg_temp.check((public.get_booking_for_customer(:'r1', :'t1') ->> 'status') = 'payment_reported', 'payment reported, not confirmed');
select pg_temp.expect_error(format($q$select public.mark_stripe_paid(%L, 'cs_x', 'pi_x', 99999)$q$, :'b1'), 'visitor cannot mark Stripe paid');
reset role;

-- Other operator -----------------------------------------------------------
set role authenticated;
set request.jwt.claim.sub = 'cccccccc-0000-4000-8000-000000000003';
select pg_temp.check((select count(*) from public.bookings) = 0, 'other operator sees none of these bookings');
select pg_temp.expect_error(format('select public.confirm_manual_payment(%L, 15600)', :'b1'), 'other operator cannot confirm');
update public.tours set title = 'hacked' where slug = 'phi-phi-two-dive-day';
select pg_temp.check((select count(*) = 0 from public.tours where title = 'hacked'), 'other operator cannot edit tour');

-- Owning operator ------------------------------------------------------------
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select pg_temp.check((select count(*) from public.bookings) = 2, 'operator sees own bookings');
select pg_temp.expect_error($q$update public.operator_private set commission_rate = 1$q$, 'operator cannot change commission');
select pg_temp.expect_error($q$update public.operators set status = 'active', is_featured = false$q$, 'operator cannot change featured/status');
select pg_temp.expect_error(format($q$update public.bookings set status = 'confirmed' where id = %L$q$, :'b1'), 'direct status edit blocked');
select pg_temp.expect_error(format($q$update public.bookings set payment_method = 'card' where id = %L$q$, :'b1'), 'direct payment method edit blocked');
select pg_temp.expect_error(format($q$update public.bookings set hold_expires_at = now() + interval '9 days' where id = %L$q$, :'b1'), 'direct hold extension blocked');
select pg_temp.expect_error(format($q$update public.bookings set customer_email = 'x@example.com' where id = %L$q$, :'b1'), 'operator cannot change customer email');
update public.bookings set operator_notes = 'Vegetarian lunch' where id = :'b1';
select pg_temp.check((select operator_notes = 'Vegetarian lunch' from public.bookings where id = :'b1'), 'operator can save notes');
select pg_temp.expect_error($q$update public.operator_private set stripe_key_encrypted = 'v1:fake'$q$, 'operator cannot write Stripe secret directly');
select pg_temp.expect_error(format('select public.confirm_manual_payment(%L, 100)', :'b1'), 'underpayment rejected');
select public.confirm_manual_payment(:'b1', 15600, 'Seen in K PLUS');
select pg_temp.check((select status = 'confirmed' from public.bookings where id = :'b1'), 'booking confirmed');
select pg_temp.check((select commission_thb = 2340 from public.commissions where booking_id = :'b1'), '15% commission = 2,340');
insert into public.blocked_dates (operator_id, day, reason) values ('00000000-0000-4000-8000-0000000000a1', :'d2', 'Boat service');
select pg_temp.check(not (select bookable from public.tour_availability(:'dive_tour', :'d2', :'d2')), 'blocked date not bookable');
select public.set_booking_status(:'b2', 'cancelled', 'Customer cancelled');
select pg_temp.check((select spots_left = 8 from public.tour_availability(:'dive_tour', :'d1', :'d1')), 'cancel frees spots');
select pg_temp.expect_error(format($q$select public.set_booking_status(%L, 'cancelled')$q$, :'b1'), 'paid booking cannot be just cancelled');
select pg_temp.check((public.dashboard_stats() ->> 'commission_outstanding')::numeric = 2340, 'operator stats show 2,340 owed');
reset role;

-- Stripe flow (server = service role) ----------------------------------------
update public.operator_private set stripe_key_encrypted = 'v1:demo', stripe_key_hint = 'rk_test_…demo', stripe_mode = 'test'
 where operator_id = '00000000-0000-4000-8000-0000000000a1';
delete from public.blocked_dates;
set role service_role;
select booking_id as b3, reference as r3, access_token as t3 from public.create_booking(:'dive_tour', :'d2', 2, 0, 'card', 'Card Payer', 'card@example.com') \gset
reset role;
set role service_role;
select public.attach_checkout_session(:'b3', 'cs_test_123');
select pg_temp.expect_error(format($q$select public.mark_stripe_paid(%L, 'cs_other', 'pi_1', 7800)$q$, :'b3'), 'wrong session rejected');
select public.mark_stripe_paid(:'b3', 'cs_test_123', 'pi_test_1', 7800, 'eur', 205.40);
select public.mark_stripe_paid(:'b3', 'cs_test_123', 'pi_test_1', 7800, 'eur', 205.40);
reset role;
select pg_temp.check((select status = 'confirmed' from public.bookings where id = :'b3'), 'card booking confirmed');
select pg_temp.check((select count(*) = 1 from public.payments where booking_id = :'b3'), 'payment recorded once (idempotent)');
select pg_temp.check((select presentment_currency = 'EUR' from public.payments where booking_id = :'b3'), 'paid-in currency recorded');

-- Admin ----------------------------------------------------------------------
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select public.set_booking_status(:'b3', 'refunded', 'Weather');
select pg_temp.check((select status = 'void' from public.commissions where booking_id = :'b3'), 'refund voids commission');
select public.record_commission_payment('00000000-0000-4000-8000-0000000000a1',
  array(select id from public.commissions where status = 'outstanding'), 'Bank transfer', 'INV-2026-12', null, current_date, '2026-12');
select pg_temp.check((public.dashboard_stats() ->> 'commission_collected')::numeric = 2340, 'admin: 2,340 collected');
reset role;

-- Expiry ---------------------------------------------------------------------
set role service_role;
select booking_id as b4 from public.create_booking(:'dive_tour', :'d2', 3, 0, 'card', 'Slow Payer', 'slow@example.com') \gset
reset role;
begin; set local app.booking_op = 'on';  -- simulate time passing
update public.bookings set hold_expires_at = now() - interval '1 minute' where id = :'b4';
commit;
select public.expire_stale_bookings();
select pg_temp.check((select status = 'expired' from public.bookings where id = :'b4'), 'unpaid card hold expires');

\echo 'ALL TESTS PASSED'
