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


-- Pricing plans, ad attribution, invoices, auto-pause -------------------------
reset role;
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';  -- owning operator
select pg_temp.expect_error($q$update public.operator_private set plan = 'custom', commission_rate = 0$q$, 'operator cannot change own plan');
select pg_temp.expect_error($q$update public.operator_private set billing_hold_override = true$q$, 'operator cannot override billing pause');
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';  -- admin
update public.operator_private set plan = 'pro', commission_rate = 1, monthly_fee_thb = 1490, growth_rate = 15
 where operator_id = '00000000-0000-4000-8000-0000000000a1';
select pg_temp.check((select plan = 'pro' and monthly_fee_thb = 1490 from public.operator_private where operator_id = '00000000-0000-4000-8000-0000000000a1'), 'admin sets Pro plan');
reset role;

select min(day) as d5 from public.tour_availability(:'dive_tour', public.bangkok_today() + 15, public.bangkok_today() + 90) where bookable and spots_left >= 6 \gset
set role service_role;
select booking_id as b_direct from public.create_booking(:'dive_tour', :'d5', 2, 0, 'promptpay', 'Direct Guest', 'direct@example.com') \gset
select booking_id as b_ads from public.create_booking(:'dive_tour', :'d5', 2, 0, 'promptpay', 'Ad Guest', 'ad@example.com',
       null, null, null, null, 'ads', 'fb-dec-snorkel') \gset
reset role;
select pg_temp.check((select commission_rate = 1 and source = 'direct' from public.bookings where id = :'b_direct'), 'direct booking uses plan rate (1%)');
select pg_temp.check((select commission_rate = 15 and source = 'ads' and source_detail = 'fb-dec-snorkel' from public.bookings where id = :'b_ads'), 'ad booking uses Growth rate (15%) and keeps campaign');
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select pg_temp.expect_error(format($q$update public.bookings set source = 'direct' where id = %L$q$, :'b_ads'), 'operator cannot relabel an ad booking');
select public.confirm_manual_payment(:'b_direct', 7800);
select public.confirm_manual_payment(:'b_ads', 7800);
select pg_temp.expect_error($q$select public.generate_platform_invoices(to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM'))$q$, 'operator cannot create invoices');
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM') as this_month \gset
select pg_temp.check(public.generate_platform_invoices(:'this_month') >= 1, 'admin generates monthly invoices');
select pg_temp.check(public.generate_platform_invoices(:'this_month') = 0, 'generating again creates no duplicates');
select id as inv, total_thb as inv_total, commission_thb as inv_comm from public.platform_invoices
 where operator_id = '00000000-0000-4000-8000-0000000000a1' and period = :'this_month' \gset
select pg_temp.check(:'inv_comm'::numeric = 78 + 1170 and :'inv_total'::numeric = 78 + 1170 + 1490, 'invoice = 1% + 15% ads commission + ฿1,490 fee');
set request.jwt.claim.sub = 'cccccccc-0000-4000-8000-000000000003';  -- other operator
select pg_temp.check((select count(*) from public.platform_invoices where id = :'inv') = 0, 'other operator cannot see the invoice');
select pg_temp.expect_error(format('select public.report_invoice_payment(%L)', :'inv'), 'other operator cannot report it paid');
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select public.report_invoice_payment(:'inv', 'KBANK 123');
select pg_temp.check((select status = 'payment_reported' from public.platform_invoices where id = :'inv'), 'operator reports invoice paid');
select pg_temp.expect_error(format('select public.mark_invoice_paid(%L)', :'inv'), 'operator cannot mark own invoice paid');
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select public.mark_invoice_paid(:'inv', 'PromptPay', 'KBANK 123');
select pg_temp.check((select status = 'paid' from public.platform_invoices where id = :'inv'), 'admin confirms invoice paid');
select pg_temp.check((select bool_and(status = 'paid') from public.commissions where invoice_id = :'inv'), 'invoiced commissions marked paid');
reset role;

-- auto-pause: an invoice unpaid 14+ days after its due date
insert into public.platform_invoices (number, operator_id, period, plan, total_thb, due_on)
values ('INV-TEST-OLD', '00000000-0000-4000-8000-0000000000a1', '2026-01', 'pro', 1490, public.bangkok_today() - 20)
returning id as old_inv \gset
select pg_temp.check(public.operator_billing_hold('00000000-0000-4000-8000-0000000000a1'), 'overdue invoice pauses the operator');
set role anon;
select pg_temp.check(not exists (select 1 from public.tour_availability(:'dive_tour', :'d5', :'d5') where bookable), 'paused operator: calendar not bookable');
reset role;
set role service_role;
select pg_temp.expect_error(format($q$select public.create_booking(%L, %L, 1, 0, 'promptpay', 'Paused', 'p@example.com')$q$, :'dive_tour', :'d5'), 'paused operator: booking refused');
reset role;
update public.operator_private set billing_hold_override = true where operator_id = '00000000-0000-4000-8000-0000000000a1';
select pg_temp.check(not public.operator_billing_hold('00000000-0000-4000-8000-0000000000a1'), 'admin override lifts the pause');
update public.operator_private set billing_hold_override = false where operator_id = '00000000-0000-4000-8000-0000000000a1';
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select public.mark_invoice_paid(:'old_inv', 'PromptPay', 'late');
reset role;
select pg_temp.check(not public.operator_billing_hold('00000000-0000-4000-8000-0000000000a1'), 'paying the invoice lifts the pause');


-- Operator applications (self sign-up) -----------------------------------------
reset role;
set role anon;
select pg_temp.expect_error($q$insert into public.operator_applications (business_name, contact_name, email, licence_number) values ('Spam Co', 'Bot', 'bot@example.com', '11/12345')$q$, 'browser cannot submit applications directly');
select pg_temp.expect_error('select count(*) from public.operator_applications', 'browser cannot read applications');
reset role;
set role service_role;  -- the server, after bot checks + rate limit
insert into public.operator_applications (business_name, contact_name, email, licence_number, activities)
values ('Krabi Kayak Co', 'Somchai', 'somchai@example.com', '31/01234', '{kayaking}') returning id as app1 \gset
select pg_temp.expect_error($q$insert into public.operator_applications (business_name, contact_name, email, licence_number) values ('X', 'Y', 'not-an-email', '1')$q$, 'invalid application rejected by database');
reset role;
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';  -- an operator
select pg_temp.check((select count(*) from public.operator_applications) = 0, 'operators cannot see applications');
update public.operator_applications set status = 'approved' where id = :'app1';
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';  -- admin
select pg_temp.check((select status = 'submitted' from public.operator_applications where id = :'app1'), 'operator could not approve an application');
select pg_temp.check((select count(*) from public.operator_applications) = 1, 'admin sees applications');
reset role;
set role service_role;
select auth_attempt_record('application', 'somchai@example.com', '9.9.9.9', true) from generate_series(1,2);
select pg_temp.check(public.auth_attempt_check('application', 'somchai@example.com', '1.2.3.4') > 0, 'max 2 applications per email per day');
reset role;

-- Security fixes (22 Dec 2026) -----------------------------------------------------
-- private admin notes
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';  -- admin
insert into public.operator_admin_notes (operator_id, notes) values ('00000000-0000-4000-8000-0000000000a1', 'PRIVATE');
select pg_temp.check((select notes = 'PRIVATE' from public.operator_admin_notes), 'admin can read admin notes');
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';  -- operator
select pg_temp.check((select count(*) from public.operator_admin_notes) = 0, 'operator cannot read admin notes');
select pg_temp.check((select count(*) from public.operator_private where admin_notes is not null) = 0, 'no notes left in the operator-readable table');
select pg_temp.expect_error($q$insert into public.operator_admin_notes (operator_id, notes) values ('00000000-0000-4000-8000-0000000000b2', 'x')$q$, 'operator cannot write admin notes');
reset role;
set role anon;
select pg_temp.expect_error('select count(*) from public.operator_admin_notes', 'visitor cannot read admin notes');
reset role;

-- refunds need a reference and the admin's approval
select min(day) as d6 from public.tour_availability(:'dive_tour', public.bangkok_today() + 15, public.bangkok_today() + 90) where bookable and spots_left >= 6 \gset
set role service_role;
select booking_id as b_r1 from public.create_booking(:'dive_tour', :'d6', 2, 0, 'promptpay', 'Refund One', 'r1@example.com') \gset
select booking_id as b_r2 from public.create_booking(:'dive_tour', :'d6', 2, 0, 'promptpay', 'Refund Two', 'r2@example.com') \gset
reset role;
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select public.confirm_manual_payment(:'b_r1', 7800);
select public.confirm_manual_payment(:'b_r2', 7800);
select pg_temp.expect_error(format($q$select public.set_booking_status(%L, 'refunded')$q$, :'b_r1'), 'refund without a reference refused');
select public.set_booking_status(:'b_r1', 'refunded', 'KBANK refund 555');
select public.set_booking_status(:'b_r2', 'refunded', 'KBANK refund 556');
select pg_temp.check((select status = 'refunded' from public.bookings where id = :'b_r1'), 'booking is refunded straight away');
select pg_temp.check((select status = 'outstanding' and refund_claimed_at is not null and refund_note = 'KBANK refund 555' from public.commissions where booking_id = :'b_r1'), 'fee stays until the admin checks');
select id as c_r1 from public.commissions where booking_id = :'b_r1' \gset
select id as c_r2 from public.commissions where booking_id = :'b_r2' \gset
select pg_temp.expect_error(format('select public.review_refund(%L, true)', :'c_r1'), 'operator cannot approve own refund');
update public.commissions set status = 'void' where id = :'c_r1';
select pg_temp.check((select status = 'outstanding' from public.commissions where id = :'c_r1'), 'operator cannot void the fee directly');
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select pg_temp.expect_error(format('select public.generate_platform_invoices(%L)', :'this_month'), 'invoices wait until refunds are checked');
select public.review_refund(:'c_r1', true);
select public.review_refund(:'c_r2', false);
select pg_temp.check((select status = 'void' from public.commissions where id = :'c_r1'), 'approved refund removes the fee');
select pg_temp.check((select status = 'outstanding' and refund_approved = false from public.commissions where id = :'c_r2'), 'rejected refund keeps the fee');
select pg_temp.expect_error(format('select public.review_refund(%L, true)', :'c_r2'), 'a refund is checked only once');
select public.generate_platform_invoices(:'this_month');
reset role;

-- "I've paid" does not lift the pause; the admin's confirmation does
insert into public.platform_invoices (number, operator_id, period, plan, total_thb, due_on)
values ('INV-TEST-OLD2', '00000000-0000-4000-8000-0000000000a1', '2026-02', 'pro', 1490, public.bangkok_today() - 20)
returning id as old_inv2 \gset
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select public.report_invoice_payment(:'old_inv2', 'nothing paid');
reset role;
select pg_temp.check(public.operator_billing_hold('00000000-0000-4000-8000-0000000000a1'), 'saying "I''ve paid" does not lift the pause');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select public.mark_invoice_paid(:'old_inv2', 'PromptPay', 'seen');
reset role;
select pg_temp.check(not public.operator_billing_hold('00000000-0000-4000-8000-0000000000a1'), 'confirmed payment lifts the pause');

\echo 'ALL TESTS PASSED'
