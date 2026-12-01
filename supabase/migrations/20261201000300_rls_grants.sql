-- =============================================================================
-- Atlas Cloud · Fase 3 · Seguridad: RLS, permisos SQL y funciones para clientes
-- Activar RLS no basta: además se quitan TODOS los permisos por defecto de
-- Supabase (que concede todo a anon y authenticated en «public») y se conceden
-- solo los necesarios, tabla a tabla.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Permisos del cliente sobre sus derechos (solo los suyos, solo lectura)
-- -----------------------------------------------------------------------------

-- ¿Tiene el usuario actual este permiso? (lo usan las políticas RLS y la app).
create or replace function public.has_entitlement(entitlement text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select auth.uid() is not null and billing.has_entitlement(auth.uid(), entitlement) $$;

-- Permisos del usuario actual (la app los muestra; la autoridad es el servidor).
create or replace function public.my_entitlements()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$ select case when auth.uid() is null then array[]::text[] else billing.entitlements_for(auth.uid()) end $$;

-- Estado de la suscripción del usuario actual (sin ids internos de Stripe).
create or replace function public.my_subscription()
returns table (
  status text,
  plan text,
  current_period_end timestamptz,
  cancel_at_period_end boolean,
  trial_end timestamptz,
  has_access boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.status, s.plan, s.current_period_end, s.cancel_at_period_end, s.trial_end, billing.subscription_grants_access(s)
  from billing.subscriptions s
  where s.user_id = auth.uid()
  order by billing.subscription_grants_access(s) desc, s.stripe_updated_at desc
  limit 1
$$;

revoke all on function public.has_entitlement(text), public.my_entitlements(), public.my_subscription() from public, anon;
grant execute on function public.has_entitlement(text), public.my_entitlements(), public.my_subscription() to authenticated;

-- -----------------------------------------------------------------------------
-- Sin permisos por defecto para anon/authenticated en «public»
-- -----------------------------------------------------------------------------
revoke all on table public.profiles, public.user_settings, public.favorites, public.vehicles,
  public.rally_sessions, public.rally_speed_buckets, public.sync_metadata from anon, authenticated, public;

-- Tablas nuevas que se creen en el futuro tampoco heredan permisos para clientes.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, public;

-- Permisos mínimos para usuarios con sesión (las filas las filtra RLS).
-- profiles: sin DELETE (la cuenta se borra con la función delete-account).
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.user_settings to authenticated;
-- Borrado lógico: el cliente marca deleted_at (UPDATE); el DELETE físico es para la purga.
grant select, insert, update on public.favorites, public.vehicles, public.rally_sessions to authenticated;
grant delete on public.favorites, public.vehicles, public.rally_sessions to authenticated;
grant select, insert, delete on public.rally_speed_buckets to authenticated;
grant select, insert, update, delete on public.sync_metadata to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security: cada usuario, solo sus filas
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.favorites enable row level security;
alter table public.vehicles enable row level security;
alter table public.rally_sessions enable row level security;
alter table public.rally_speed_buckets enable row level security;
alter table public.sync_metadata enable row level security;

-- profiles: perfil propio (gratis con cuenta).
create policy profiles_select_own on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy profiles_insert_own on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- sync_metadata: estado de sus dispositivos.
create policy sync_metadata_all_own on public.sync_metadata for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Datos sincronizados: leer, exportar y borrar siempre (aunque Premium haya
-- terminado, sus datos son suyos); CREAR o MODIFICAR exige el permiso cloud_sync,
-- validado aquí, en el servidor, no en el navegador.
create policy user_settings_select_own on public.user_settings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy user_settings_insert_premium on public.user_settings for insert to authenticated
  with check ((select auth.uid()) = user_id and public.has_entitlement('cloud_sync'));
create policy user_settings_update_premium on public.user_settings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and public.has_entitlement('cloud_sync'));

create policy favorites_select_own on public.favorites for select to authenticated
  using ((select auth.uid()) = user_id);
create policy favorites_insert_premium on public.favorites for insert to authenticated
  with check ((select auth.uid()) = user_id and public.has_entitlement('cloud_sync'));
-- Actualizar con Premium; sin él solo se puede marcar como borrado (tombstone).
create policy favorites_update_own on public.favorites for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (public.has_entitlement('cloud_sync') or deleted_at is not null));
create policy favorites_delete_own on public.favorites for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy vehicles_select_own on public.vehicles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy vehicles_insert_premium on public.vehicles for insert to authenticated
  with check ((select auth.uid()) = user_id and public.has_entitlement('cloud_sync'));
create policy vehicles_update_own on public.vehicles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (public.has_entitlement('cloud_sync') or deleted_at is not null));
create policy vehicles_delete_own on public.vehicles for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy rally_sessions_select_own on public.rally_sessions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy rally_sessions_insert_premium on public.rally_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id and public.has_entitlement('cloud_sync'));
create policy rally_sessions_update_own on public.rally_sessions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (public.has_entitlement('cloud_sync') or deleted_at is not null));
create policy rally_sessions_delete_own on public.rally_sessions for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy rally_speed_buckets_select_own on public.rally_speed_buckets for select to authenticated
  using ((select auth.uid()) = user_id);
create policy rally_speed_buckets_insert_premium on public.rally_speed_buckets for insert to authenticated
  with check ((select auth.uid()) = user_id and public.has_entitlement('cloud_sync'));
create policy rally_speed_buckets_delete_own on public.rally_speed_buckets for delete to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- Guardar un recorrido completo (sesión + perfil de velocidades) en una sola
-- transacción, idempotente por client_id y con concurrencia optimista.
-- SECURITY INVOKER: se aplican RLS y los permisos del usuario.
-- -----------------------------------------------------------------------------
create or replace function public.save_rally_session(session jsonb, buckets jsonb, expected_version integer default null)
returns public.rally_sessions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  existing public.rally_sessions;
  saved public.rally_sessions;
  total numeric;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if jsonb_typeof(buckets) <> 'array' or jsonb_array_length(buckets) > 16 then
    raise exception 'invalid buckets' using errcode = '22023';
  end if;
  select coalesce(sum((b->>'percent')::numeric), 0) into total from jsonb_array_elements(buckets) b;
  if jsonb_array_length(buckets) > 0 and total <> 100.0 then
    raise exception 'bucket percents must sum 100 (got %)', total using errcode = '22023';
  end if;

  select * into existing from public.rally_sessions where user_id = uid and client_id = session->>'client_id';

  if existing.id is null then
    insert into public.rally_sessions (user_id, client_id, name, started_at, ended_at, distance_m, avg_kmh, moving_avg_kmh, max_kmh,
      duration_ms, moving_ms, stopped_ms, gap_ms, gps_quality, data_limits, start_lat, start_lng, end_lat, end_lng, destination,
      track_path, track_bytes, client_created_at)
    values (uid, session->>'client_id', session->>'name', (session->>'started_at')::timestamptz, (session->>'ended_at')::timestamptz,
      (session->>'distance_m')::double precision, (session->>'avg_kmh')::double precision, (session->>'moving_avg_kmh')::double precision,
      (session->>'max_kmh')::double precision, (session->>'duration_ms')::bigint, coalesce((session->>'moving_ms')::bigint, 0),
      coalesce((session->>'stopped_ms')::bigint, 0), coalesce((session->>'gap_ms')::bigint, 0), session->>'gps_quality',
      coalesce(session->'data_limits', '[]'::jsonb), (session->>'start_lat')::double precision, (session->>'start_lng')::double precision,
      (session->>'end_lat')::double precision, (session->>'end_lng')::double precision, session->>'destination',
      session->>'track_path', (session->>'track_bytes')::integer, (session->>'client_created_at')::timestamptz)
    returning * into saved;
  else
    -- Una versión antigua no pisa una más nueva (concurrencia optimista).
    if expected_version is not null and existing.version <> expected_version then
      raise exception 'version conflict (server %, client %)', existing.version, expected_version using errcode = '40001';
    end if;
    update public.rally_sessions set
      name = session->>'name',
      track_path = coalesce(session->>'track_path', existing.track_path),
      track_bytes = coalesce((session->>'track_bytes')::integer, existing.track_bytes),
      deleted_at = null
    where id = existing.id
    returning * into saved;
    delete from public.rally_speed_buckets where session_id = saved.id;
  end if;

  insert into public.rally_speed_buckets (session_id, user_id, bucket_index, from_kmh, to_kmh, label, color, percent, time_ms)
  select saved.id, uid, (b->>'bucket_index')::smallint, (b->>'from_kmh')::double precision, (b->>'to_kmh')::double precision,
         b->>'label', b->>'color', (b->>'percent')::numeric, (b->>'time_ms')::bigint
  from jsonb_array_elements(buckets) b;

  return saved;
end;
$$;
revoke all on function public.save_rally_session(jsonb, jsonb, integer) from public, anon;
grant execute on function public.save_rally_session(jsonb, jsonb, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Exportación de datos personales (RGPD): todo lo del usuario en un JSON.
-- Los archivos de Storage se descargan aparte con sus rutas.
-- -----------------------------------------------------------------------------
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.user_id = auth.uid()),
    'settings', (select to_jsonb(s) from public.user_settings s where s.user_id = auth.uid()),
    'favorites', coalesce((select jsonb_agg(to_jsonb(f) order by f.created_at) from public.favorites f where f.user_id = auth.uid()), '[]'::jsonb),
    'vehicles', coalesce((select jsonb_agg(to_jsonb(v) order by v.created_at) from public.vehicles v where v.user_id = auth.uid()), '[]'::jsonb),
    'rally_sessions', coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object('speed_buckets',
        coalesce((select jsonb_agg(to_jsonb(b) order by b.bucket_index) from public.rally_speed_buckets b where b.session_id = r.id), '[]'::jsonb))
        order by r.started_at) from public.rally_sessions r where r.user_id = auth.uid()), '[]'::jsonb),
    'subscription', (select to_jsonb(s) from public.my_subscription() s),
    'entitlements', to_jsonb(public.my_entitlements())
  )
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- -----------------------------------------------------------------------------
-- Purga definitiva de lo borrado lógicamente hace más de 30 días.
-- Solo service_role (función programada o mantenimiento).
-- -----------------------------------------------------------------------------
create or replace function private.purge_deleted(older_than interval default interval '30 days')
returns table (entity text, purged bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare n bigint;
begin
  delete from public.favorites where deleted_at < now() - older_than; get diagnostics n = row_count;
  entity := 'favorites'; purged := n; return next;
  delete from public.vehicles where deleted_at < now() - older_than; get diagnostics n = row_count;
  entity := 'vehicles'; purged := n; return next;
  delete from public.rally_sessions where deleted_at < now() - older_than; get diagnostics n = row_count;
  entity := 'rally_sessions'; purged := n; return next;
  delete from billing.request_log where created_at < now() - interval '7 days'; get diagnostics n = row_count;
  entity := 'request_log'; purged := n; return next;
end;
$$;
revoke all on function private.purge_deleted(interval) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.purge_deleted(interval) to service_role;
