-- =============================================================================
-- Storage buckets
--   animal-images     public   {breeder_id}/{animal_id}/{file}
--   breeder-media     public   {breeder_id}/{file}
--   documents         private  {breeder_id}/{file}
--   payment-evidence  private  {order_id}/{file}  (written by the server only)
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('animal-images',    'animal-images',    true,  5242880,  array['image/webp', 'image/jpeg', 'image/png']),
  ('breeder-media',    'breeder-media',    true,  5242880,  array['image/webp', 'image/jpeg', 'image/png']),
  ('documents',        'documents',        false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('payment-evidence', 'payment-evidence', false, 5242880,  array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

-- Public read for public buckets is handled by `public = true`.

-- animal-images & breeder-media: admin, or a breeder inside their own folder.
create policy "media write" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('animal-images', 'breeder-media')
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_breeder_id()::text)
  );
create policy "media update" on storage.objects for update to authenticated
  using (
    bucket_id in ('animal-images', 'breeder-media')
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_breeder_id()::text)
  );
create policy "media delete" on storage.objects for delete to authenticated
  using (
    bucket_id in ('animal-images', 'breeder-media')
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_breeder_id()::text)
  );

-- documents: private to the breeder and admins.
create policy "documents read" on storage.objects for select to authenticated
  using (
    bucket_id = 'documents'
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_breeder_id()::text)
  );
create policy "documents write" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_breeder_id()::text)
  );
create policy "documents delete" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.is_admin());

-- payment-evidence: uploaded by the server (service role); readable by admins
-- and the breeder the order belongs to.
create policy "evidence read" on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-evidence'
    and (
      public.is_admin()
      or exists (
        select 1 from public.orders o
         where o.id::text = (storage.foldername(name))[1]
           and o.breeder_id = public.current_breeder_id()
      )
    )
  );
