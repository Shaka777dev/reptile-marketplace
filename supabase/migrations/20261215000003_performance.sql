-- =============================================================================
-- Performance at scale (15 Dec 2026)
--  1. Row Level Security: look up "who is this user" once per query instead of
--     once per row (wrapping helpers in a sub-select lets Postgres cache them).
--     Same rules as before, just evaluated faster.
--  2. Indexes for the dashboard lists, counters and the hold-expiry sweep.
-- =============================================================================

-- 1. Policies --------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_update on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update on public.profiles for update
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists operators_select on public.operators;
drop policy if exists operators_insert on public.operators;
drop policy if exists operators_update on public.operators;
drop policy if exists operators_delete on public.operators;
create policy operators_select on public.operators for select
  using (status = 'active' or (select public.is_admin()) or id = (select public.current_operator_id()));
create policy operators_insert on public.operators for insert with check ((select public.is_admin()));
create policy operators_update on public.operators for update
  using ((select public.is_admin()) or id = (select public.current_operator_id()))
  with check ((select public.is_admin()) or id = (select public.current_operator_id()));
create policy operators_delete on public.operators for delete using ((select public.is_admin()));

drop policy if exists operator_private_select on public.operator_private;
drop policy if exists operator_private_update on public.operator_private;
create policy operator_private_select on public.operator_private for select
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()));
create policy operator_private_update on public.operator_private for update
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()))
  with check ((select public.is_admin()) or operator_id = (select public.current_operator_id()));

drop policy if exists tours_select on public.tours;
drop policy if exists tours_write on public.tours;
create policy tours_select on public.tours for select using (
  (status = 'active' and exists (select 1 from public.operators o where o.id = operator_id and o.status = 'active'))
  or (select public.is_admin()) or operator_id = (select public.current_operator_id()));
create policy tours_write on public.tours for all
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()))
  with check ((select public.is_admin()) or operator_id = (select public.current_operator_id()));

drop policy if exists tour_images_write on public.tour_images;
create policy tour_images_write on public.tour_images for all
  using (exists (select 1 from public.tours t where t.id = tour_id
                 and ((select public.is_admin()) or t.operator_id = (select public.current_operator_id()))))
  with check (exists (select 1 from public.tours t where t.id = tour_id
                 and ((select public.is_admin()) or t.operator_id = (select public.current_operator_id()))));

drop policy if exists blocked_dates_manage on public.blocked_dates;
create policy blocked_dates_manage on public.blocked_dates for all
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()))
  with check ((select public.is_admin()) or operator_id = (select public.current_operator_id()));

drop policy if exists bookings_select on public.bookings;
drop policy if exists bookings_update_notes on public.bookings;
create policy bookings_select on public.bookings for select
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()));
create policy bookings_update_notes on public.bookings for update
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()))
  with check ((select public.is_admin()) or operator_id = (select public.current_operator_id()));

drop policy if exists commissions_select on public.commissions;
drop policy if exists commission_payments_select on public.commission_payments;
create policy commissions_select on public.commissions for select
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()));
create policy commission_payments_select on public.commission_payments for select
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()));

drop policy if exists documents_select on public.documents;
drop policy if exists documents_insert on public.documents;
drop policy if exists documents_admin_update on public.documents;
drop policy if exists documents_admin_delete on public.documents;
create policy documents_select on public.documents for select
  using ((select public.is_admin()) or operator_id = (select public.current_operator_id()));
create policy documents_insert on public.documents for insert
  with check ((select public.is_admin()) or (operator_id = (select public.current_operator_id()) and status = 'submitted'));
create policy documents_admin_update on public.documents for update
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy documents_admin_delete on public.documents for delete using ((select public.is_admin()));

drop policy if exists enquiries_select on public.enquiries;
drop policy if exists enquiries_update on public.enquiries;
create policy enquiries_select on public.enquiries for select
  using ((select public.is_admin()) or (operator_id is not null and operator_id = (select public.current_operator_id())));
create policy enquiries_update on public.enquiries for update
  using ((select public.is_admin()) or (operator_id is not null and operator_id = (select public.current_operator_id())))
  with check ((select public.is_admin()) or (operator_id is not null and operator_id = (select public.current_operator_id())));

-- 2. Indexes ------------------------------------------------------------------------
create index if not exists bookings_operator_status_idx on public.bookings (operator_id, status);
create index if not exists bookings_operator_date_idx on public.bookings (operator_id, tour_date desc, created_at desc);
create index if not exists bookings_date_idx on public.bookings (tour_date desc, created_at desc);
create index if not exists bookings_hold_idx on public.bookings (hold_expires_at) where status = 'pending_payment';
create index if not exists enquiries_operator_status_idx on public.enquiries (operator_id, status, created_at desc);
create index if not exists enquiries_status_idx on public.enquiries (status, created_at desc);
create index if not exists profiles_operator_idx on public.profiles (operator_id);
create index if not exists auth_attempts_created_idx on public.auth_attempts (created_at);

analyze public.bookings;
analyze public.enquiries;
