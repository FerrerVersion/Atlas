-- =============================================================================
-- Atlas Security · Endurecimiento tras la auditoría (docs/security/ATLAS_SECURITY_AUDIT.md)
--   H-3  Storage: nombres exactos y cuota de archivos por usuario.
--   M-5  UPDATE solo sobre las columnas que la app edita (no id, user_id, version…).
--   M-6  Las rutas de Storage guardadas en filas deben estar en la carpeta del dueño.
-- Reversible: ver el bloque «Deshacer» al final.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- H-3 · Storage
-- -----------------------------------------------------------------------------
-- Cuántos archivos tiene el usuario en un bucket. SECURITY DEFINER para poder usarse
-- dentro de una política de storage.objects sin recursión; solo cuenta lo de auth.uid().
create or replace function public.storage_quota_ok(bucket text, max_objects integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < max_objects
  from storage.objects o
  where o.bucket_id = bucket
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
$$;
revoke all on function public.storage_quota_ok(text, integer) from public, anon;
grant execute on function public.storage_quota_ok(text, integer) to authenticated;

drop policy if exists tracks_insert_premium on storage.objects;
drop policy if exists tracks_update_premium on storage.objects;
drop policy if exists avatars_insert_own on storage.objects;
drop policy if exists avatars_update_own on storage.objects;

-- Trazados: «<uid>/<uuid>.json|gpx», como mucho 10.050 por usuario (cuota de recorridos + margen).
create policy tracks_insert_premium on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tracks'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(json|gpx)$')
    and public.has_entitlement('cloud_sync')
    and public.storage_quota_ok('tracks', 10050)
  );
create policy tracks_update_premium on storage.objects for update to authenticated
  using (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (
    bucket_id = 'tracks'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(json|gpx)$')
    and public.has_entitlement('cloud_sync')
  );

-- Avatares: «<uid>/avatar-<id>.webp|jpg|png», como mucho 3 por usuario.
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and name ~ ('^' || (select auth.uid())::text || '/avatar-[0-9a-z-]{1,40}\.(webp|jpg|png)$')
    and public.storage_quota_ok('avatars', 3)
  );
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (
    bucket_id = 'avatars'
    and name ~ ('^' || (select auth.uid())::text || '/avatar-[0-9a-z-]{1,40}\.(webp|jpg|png)$')
  );

-- -----------------------------------------------------------------------------
-- M-5 · UPDATE por columnas
-- (Las columnas de clave de los upsert de PostgREST deben poder «actualizarse»; los
--  triggers impiden cambiar user_id de verdad.)
-- -----------------------------------------------------------------------------
revoke update on public.favorites, public.vehicles, public.rally_sessions, public.profiles,
  public.user_settings, public.sync_metadata from authenticated;

grant update (name, lat, lng, address, source_place_id, source_kind, client_updated_at, deleted_at)
  on public.favorites to authenticated;
grant update (name, kind, deleted_at) on public.vehicles to authenticated;
grant update (name, track_path, track_bytes, vehicle_id, deleted_at) on public.rally_sessions to authenticated;
grant update (user_id, display_name, avatar_path, local_profile_id, sync_consent, sync_consent_at)
  on public.profiles to authenticated;
grant update (settings, sync_prefs, client_updated_at) on public.user_settings to authenticated;
grant update (user_id, device_id, entity, last_pulled_at, last_pushed_at) on public.sync_metadata to authenticated;

-- -----------------------------------------------------------------------------
-- M-6 · Rutas de archivos ligadas a su dueño
-- -----------------------------------------------------------------------------
alter table public.profiles
  add constraint profiles_avatar_path_owner check (avatar_path is null or split_part(avatar_path, '/', 1) = user_id::text);
alter table public.rally_sessions
  add constraint rally_sessions_track_path_owner check (track_path is null or split_part(track_path, '/', 1) = user_id::text);

-- -----------------------------------------------------------------------------
-- Deshacer (manual, si hiciera falta):
--   alter table public.rally_sessions drop constraint rally_sessions_track_path_owner;
--   alter table public.profiles drop constraint profiles_avatar_path_owner;
--   grant update on public.favorites, public.vehicles, public.rally_sessions, public.profiles,
--     public.user_settings, public.sync_metadata to authenticated;
--   y recrear las políticas de 20261201000400_storage.sql.
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- H-1 / M-4 · MFA aplicado en el servidor
-- Si el usuario activó la verificación en dos pasos, sus datos solo se leen o escriben
-- con una sesión AAL2 (contraseña + código). Una contraseña robada no basta.
-- -----------------------------------------------------------------------------
create or replace function public.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors f
      where f.user_id = (select auth.uid()) and f.status = 'verified'
    )
$$;
revoke all on function public.mfa_satisfied() from public, anon;
grant execute on function public.mfa_satisfied() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'user_settings', 'favorites', 'vehicles', 'rally_sessions', 'rally_speed_buckets', 'sync_metadata'] loop
    execute format('create policy %I on public.%I as restrictive for all to authenticated using ((select public.mfa_satisfied())) with check ((select public.mfa_satisfied()))', t || '_mfa', t);
  end loop;
end $$;

create policy atlas_files_mfa on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('tracks', 'avatars') or (select public.mfa_satisfied()))
  with check (bucket_id not in ('tracks', 'avatars') or (select public.mfa_satisfied()));
