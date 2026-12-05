-- =============================================================================
-- Row Level Security
--   anon / public  : approved listings, active breeders, active catalogue
--   breeder        : own profile, own listings, own orders/commissions (read)
--   admin          : everything
-- Writes to orders, payments and commissions go through SECURITY DEFINER
-- functions only (no direct insert/update policies).
-- =============================================================================

alter table public.profiles             enable row level security;
alter table public.breeders             enable row level security;
alter table public.breeder_private      enable row level security;
alter table public.categories           enable row level security;
alter table public.species              enable row level security;
alter table public.animals              enable row level security;
alter table public.animal_images        enable row level security;
alter table public.documents            enable row level security;
alter table public.enquiries            enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments             enable row level security;
alter table public.commissions          enable row level security;
alter table public.commission_payments  enable row level security;

-- profiles -------------------------------------------------------------------
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- breeders -------------------------------------------------------------------
create policy breeders_public_select on public.breeders for select
  using (status = 'active' or id = public.current_breeder_id() or public.is_admin());
create policy breeders_admin_insert on public.breeders for insert
  with check (public.is_admin());
create policy breeders_update on public.breeders for update
  using (public.is_admin() or id = public.current_breeder_id())
  with check (public.is_admin() or id = public.current_breeder_id());
create policy breeders_admin_delete on public.breeders for delete
  using (public.is_admin());

-- breeder_private (never public) ---------------------------------------------
create policy breeder_private_select on public.breeder_private for select
  using (public.is_admin() or breeder_id = public.current_breeder_id());
create policy breeder_private_update on public.breeder_private for update
  using (public.is_admin() or breeder_id = public.current_breeder_id())
  with check (public.is_admin() or breeder_id = public.current_breeder_id());
create policy breeder_private_admin_insert on public.breeder_private for insert
  with check (public.is_admin());

-- categories / species -------------------------------------------------------
create policy categories_select on public.categories for select
  using (is_active or public.is_admin());
create policy categories_admin_write on public.categories for all
  using (public.is_admin()) with check (public.is_admin());

create policy species_select on public.species for select
  using (is_active or public.is_admin());
create policy species_admin_write on public.species for all
  using (public.is_admin()) with check (public.is_admin());

-- animals --------------------------------------------------------------------
create policy animals_public_select on public.animals for select
  using (
    (
      approved_at is not null
      and (status in ('available', 'reserved') or (status = 'sold' and show_after_sale))
      and exists (select 1 from public.breeders b where b.id = breeder_id and b.status = 'active')
    )
    or breeder_id = public.current_breeder_id()
    or public.is_admin()
  );
create policy animals_insert on public.animals for insert
  with check (public.is_admin() or breeder_id = public.current_breeder_id());
create policy animals_update on public.animals for update
  using (public.is_admin() or breeder_id = public.current_breeder_id())
  with check (public.is_admin() or breeder_id = public.current_breeder_id());
create policy animals_delete on public.animals for delete
  using (public.is_admin()
         or (breeder_id = public.current_breeder_id() and status = 'pending_approval'));

-- animal_images (visible when the animal is visible) -------------------------
create policy animal_images_select on public.animal_images for select
  using (exists (select 1 from public.animals a where a.id = animal_id));
create policy animal_images_write on public.animal_images for all
  using (public.is_admin() or exists (
    select 1 from public.animals a where a.id = animal_id and a.breeder_id = public.current_breeder_id()))
  with check (public.is_admin() or exists (
    select 1 from public.animals a where a.id = animal_id and a.breeder_id = public.current_breeder_id()));

-- documents (private) --------------------------------------------------------
create policy documents_select on public.documents for select
  using (public.is_admin() or breeder_id = public.current_breeder_id());
create policy documents_breeder_insert on public.documents for insert
  with check (public.is_admin()
              or (breeder_id = public.current_breeder_id() and status = 'submitted'));
create policy documents_admin_update on public.documents for update
  using (public.is_admin()) with check (public.is_admin());
create policy documents_admin_delete on public.documents for delete
  using (public.is_admin());

-- enquiries ------------------------------------------------------------------
create policy enquiries_public_insert on public.enquiries for insert
  with check (status = 'new');
create policy enquiries_select on public.enquiries for select
  using (public.is_admin() or breeder_id = public.current_breeder_id());
create policy enquiries_admin_update on public.enquiries for update
  using (public.is_admin()) with check (public.is_admin());

-- orders & related (read-only for breeders; admin updates notes only) ---------
create policy orders_select on public.orders for select
  using (public.is_admin() or breeder_id = public.current_breeder_id());
create policy orders_admin_update on public.orders for update
  using (public.is_admin()) with check (public.is_admin());

create policy order_items_select on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy order_history_select on public.order_status_history for select
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy payments_select on public.payments for select
  using (exists (select 1 from public.orders o where o.id = order_id));

create policy commissions_select on public.commissions for select
  using (public.is_admin() or breeder_id = public.current_breeder_id());
create policy commission_payments_select on public.commission_payments for select
  using (public.is_admin() or breeder_id = public.current_breeder_id());

-- Note: orders.access_token_hash is a SHA-256 of a 192-bit random token, so it is
-- harmless even to the admins/breeders who can read the row. The frontend never
-- selects it.
