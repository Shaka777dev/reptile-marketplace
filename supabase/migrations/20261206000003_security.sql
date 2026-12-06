-- =============================================================================
-- Row Level Security, API grants, function permissions, storage
--   public    : active operators, their active tours/images, availability
--   operator  : their own operator profile, tours, calendar, bookings, payments,
--               commission (read), documents
--   admin     : everything
-- =============================================================================

alter table public.profiles               enable row level security;
alter table public.operators              enable row level security;
alter table public.operator_private       enable row level security;
alter table public.tours                  enable row level security;
alter table public.tour_images            enable row level security;
alter table public.blocked_dates          enable row level security;
alter table public.bookings               enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.payments               enable row level security;
alter table public.commissions            enable row level security;
alter table public.commission_payments    enable row level security;
alter table public.documents              enable row level security;
alter table public.enquiries              enable row level security;

-- profiles
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- operators
create policy operators_select on public.operators for select
  using (status = 'active' or public.can_manage_operator(id));
create policy operators_insert on public.operators for insert with check (public.is_admin());
create policy operators_update on public.operators for update
  using (public.can_manage_operator(id)) with check (public.can_manage_operator(id));
create policy operators_delete on public.operators for delete using (public.is_admin());

-- operator_private (never public)
create policy operator_private_select on public.operator_private for select using (public.can_manage_operator(operator_id));
create policy operator_private_update on public.operator_private for update
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));

-- tours
create policy tours_select on public.tours for select using (
  (status = 'active' and exists (select 1 from public.operators o where o.id = operator_id and o.status = 'active'))
  or public.can_manage_operator(operator_id));
create policy tours_write on public.tours for all
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));

create policy tour_images_select on public.tour_images for select
  using (exists (select 1 from public.tours t where t.id = tour_id));
create policy tour_images_write on public.tour_images for all
  using (exists (select 1 from public.tours t where t.id = tour_id and public.can_manage_operator(t.operator_id)))
  with check (exists (select 1 from public.tours t where t.id = tour_id and public.can_manage_operator(t.operator_id)));

-- blocked dates (public read is via tour_availability(); direct access is for managers)
create policy blocked_dates_manage on public.blocked_dates for all
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));

-- bookings & money: read for managers; writes only via functions (plus notes)
create policy bookings_select on public.bookings for select using (public.can_manage_operator(operator_id));
create policy bookings_update_notes on public.bookings for update
  using (public.can_manage_operator(operator_id)) with check (public.can_manage_operator(operator_id));
create policy booking_history_select on public.booking_status_history for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy payments_select on public.payments for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy commissions_select on public.commissions for select using (public.can_manage_operator(operator_id));
create policy commission_payments_select on public.commission_payments for select using (public.can_manage_operator(operator_id));

-- documents
create policy documents_select on public.documents for select using (public.can_manage_operator(operator_id));
create policy documents_insert on public.documents for insert
  with check (public.is_admin() or (operator_id = public.current_operator_id() and status = 'submitted'));
create policy documents_admin_update on public.documents for update using (public.is_admin()) with check (public.is_admin());
create policy documents_admin_delete on public.documents for delete using (public.is_admin());

-- enquiries
create policy enquiries_insert on public.enquiries for insert with check (status = 'new');
create policy enquiries_select on public.enquiries for select
  using (public.is_admin() or (operator_id is not null and operator_id = public.current_operator_id()));
create policy enquiries_update on public.enquiries for update
  using (public.is_admin() or (operator_id is not null and operator_id = public.current_operator_id()))
  with check (public.is_admin() or (operator_id is not null and operator_id = public.current_operator_id()));

-- ---------------------------------------------------------------------------
-- API grants (Supabase projects may not expose new tables automatically).
-- RLS above decides which rows each role can actually see.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- Function restrictions
revoke execute on function public._booking_by_token(text, text) from public, anon, authenticated;
revoke execute on function public._confirm_booking(uuid, text) from public, anon, authenticated;
revoke execute on function public.attach_checkout_session(uuid, text) from public, anon, authenticated;
revoke execute on function public.mark_stripe_paid(uuid, text, text, numeric, text, numeric) from public, anon, authenticated;
revoke execute on function public.confirm_manual_payment(uuid, numeric, text) from public, anon;
revoke execute on function public.set_booking_status(uuid, public.booking_status, text) from public, anon;
revoke execute on function public.record_commission_payment(uuid, uuid[], text, text, text, date, text) from public, anon;
revoke execute on function public.dashboard_stats() from public, anon;
revoke execute on function public.operator_commission_summary() from public, anon;
revoke execute on function public.operator_calendar(uuid, date, date) from public, anon;

-- ---------------------------------------------------------------------------
-- Storage
--   tour-images       public   {operator_id}/{tour_id}/{file}
--   operator-media    public   {operator_id}/{file}
--   operator-docs     private  {operator_id}/{file}
--   payment-evidence  private  {booking_id}/{file}  (written by the server)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('tour-images',      'tour-images',      true,  5242880,  array['image/webp', 'image/jpeg', 'image/png']),
  ('operator-media',   'operator-media',   true,  5242880,  array['image/webp', 'image/jpeg', 'image/png']),
  ('operator-docs',    'operator-docs',    false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('payment-evidence', 'payment-evidence', false, 5242880,  array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy "tour media write" on storage.objects for insert to authenticated
  with check (bucket_id in ('tour-images', 'operator-media')
              and public.can_manage_operator(((storage.foldername(name))[1])::uuid));
create policy "tour media update" on storage.objects for update to authenticated
  using (bucket_id in ('tour-images', 'operator-media')
         and public.can_manage_operator(((storage.foldername(name))[1])::uuid));
create policy "tour media delete" on storage.objects for delete to authenticated
  using (bucket_id in ('tour-images', 'operator-media')
         and public.can_manage_operator(((storage.foldername(name))[1])::uuid));

create policy "operator docs read" on storage.objects for select to authenticated
  using (bucket_id = 'operator-docs' and public.can_manage_operator(((storage.foldername(name))[1])::uuid));
create policy "operator docs write" on storage.objects for insert to authenticated
  with check (bucket_id = 'operator-docs' and public.can_manage_operator(((storage.foldername(name))[1])::uuid));

create policy "booking evidence read" on storage.objects for select to authenticated
  using (bucket_id = 'payment-evidence' and exists (
    select 1 from public.bookings b
     where b.id::text = (storage.foldername(name))[1] and public.can_manage_operator(b.operator_id)));
