-- =============================================================================
-- Atlas Cloud · Fase 3 · Storage privado
--  · tracks:  trazados de los recorridos (JSON) y GPX. Ruta «<user_id>/<archivo>».
--  · avatars: foto de perfil.                         Ruta «<user_id>/avatar-*.webp».
-- Ambos privados (sin URL pública): solo el dueño lee y escribe en su carpeta.
-- Límites de tamaño y de tipo de archivo en el propio bucket.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('tracks', 'tracks', false, 10485760, array['application/json', 'application/gpx+xml']),
  ('avatars', 'avatars', false, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- La primera carpeta de la ruta debe ser el id del usuario que hace la petición.
create policy tracks_select_own on storage.objects for select to authenticated
  using (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Subir trazados es sincronización en la nube: exige Premium (validado en el servidor).
create policy tracks_insert_premium on storage.objects for insert to authenticated
  with check (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_entitlement('cloud_sync'));
create policy tracks_update_premium on storage.objects for update to authenticated
  using (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_entitlement('cloud_sync'));
-- Borrar sus archivos siempre se puede (aunque ya no tenga Premium).
create policy tracks_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Avatar: gratis con cuenta.
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
