-- Fase 2 · Esquema: tablas, tipos, relaciones, restricciones y triggers.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

-- Tablas -----------------------------------------------------------------------
select has_table('public', 'profiles', 'profiles');
select has_table('public', 'user_settings', 'user_settings');
select has_table('public', 'favorites', 'favorites');
select has_table('public', 'vehicles', 'vehicles');
select has_table('public', 'rally_sessions', 'rally_sessions');
select has_table('public', 'rally_speed_buckets', 'rally_speed_buckets');
select has_table('public', 'sync_metadata', 'sync_metadata');
select has_table('billing', 'billing_customers', 'billing_customers (esquema privado)');
select has_table('billing', 'subscriptions', 'subscriptions (esquema privado)');
select has_table('billing', 'billing_webhook_events', 'billing_webhook_events (esquema privado)');

-- UUID como identificadores ----------------------------------------------------
select col_type_is('public', 'favorites', 'id', 'uuid', 'favorites.id es UUID');
select col_type_is('public', 'rally_sessions', 'id', 'uuid', 'rally_sessions.id es UUID');
select col_type_is('public', 'rally_speed_buckets', 'id', 'uuid', 'rally_speed_buckets.id es UUID');
select col_type_is('public', 'vehicles', 'id', 'uuid', 'vehicles.id es UUID');
select col_type_is('public', 'profiles', 'user_id', 'uuid', 'profiles.user_id es UUID');

-- Relación con auth.users -----------------------------------------------------
select fk_ok('public', 'favorites', 'user_id', 'auth', 'users', 'id');
select fk_ok('public', 'rally_sessions', 'user_id', 'auth', 'users', 'id');
select fk_ok('public', 'profiles', 'user_id', 'auth', 'users', 'id');
select fk_ok('billing', 'subscriptions', 'user_id', 'auth', 'users', 'id');

-- El trazado no vive en la tabla (solo su ruta en Storage) ---------------------
select hasnt_column('public', 'rally_sessions', 'track', 'sin coordenadas en la tabla principal');
select has_column('public', 'rally_sessions', 'track_path', 'ruta del archivo del trazado');

-- Datos de prueba --------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@atlas.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@atlas.test');

insert into public.favorites (user_id, client_id, name, lat, lng)
values ('11111111-1111-1111-1111-111111111111', 'f1', 'Casa', 39.42, -0.79);

-- version y updated_at los pone el servidor --------------------------------------
select is((select version from public.favorites where client_id = 'f1'), 1, 'versión inicial 1');
update public.favorites set name = 'Casa de Ana', version = 99 where client_id = 'f1';
select is((select version from public.favorites where client_id = 'f1'), 2, 'cada cambio sube la versión (el cliente no la fija)');
select throws_ok(
  $$ update public.favorites set user_id = '22222222-2222-2222-2222-222222222222' where client_id = 'f1' $$,
  '42501', 'user_id is immutable', 'no se puede pasar un favorito a otro usuario');

-- Idempotencia: el mismo id local no se duplica --------------------------------
select throws_ok(
  $$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('11111111-1111-1111-1111-111111111111', 'f1', 'Otra', 0, 0) $$,
  '23505', null, 'unique (user_id, client_id)');
select lives_ok(
  $$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('22222222-2222-2222-2222-222222222222', 'f1', 'Casa', 0, 0) $$,
  'otro usuario puede usar el mismo id local');

-- Restricciones de datos -------------------------------------------------------
select throws_ok($$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('11111111-1111-1111-1111-111111111111', 'f2', '  ', 0, 0) $$, '23514', null, 'nombre vacío rechazado');
select throws_ok($$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('11111111-1111-1111-1111-111111111111', 'f3', 'X', 91, 0) $$, '23514', null, 'latitud imposible rechazada');
select throws_ok($$ insert into public.user_settings (user_id, settings) values ('11111111-1111-1111-1111-111111111111', '[1,2]') $$, '23514', null, 'ajustes deben ser un objeto');

insert into public.rally_sessions (id, user_id, client_id, name, started_at, ended_at, distance_m, avg_kmh, moving_avg_kmh, max_kmh, duration_ms, moving_ms, gps_quality, track_path)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 't1', 'Ruta', now() - interval '1 hour', now(), 50000, 50, 60, 120, 3600000, 3000000, 'good',
        '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.json');
select throws_ok($$ insert into public.rally_sessions (user_id, client_id, name, started_at, ended_at, distance_m, duration_ms, gps_quality) values ('11111111-1111-1111-1111-111111111111', 't2', 'Mal', now(), now() - interval '1 hour', 0, 0, 'good') $$, '23514', null, 'fin anterior al inicio rechazado');
select throws_ok($$ insert into public.rally_sessions (user_id, client_id, name, started_at, ended_at, distance_m, duration_ms, gps_quality, max_kmh) values ('11111111-1111-1111-1111-111111111111', 't3', 'Mal', now(), now(), 0, 0, 'good', 900) $$, '23514', null, 'velocidad absurda rechazada');
select throws_ok($$ insert into public.rally_sessions (user_id, client_id, name, started_at, ended_at, distance_m, duration_ms, gps_quality, track_path) values ('11111111-1111-1111-1111-111111111111', 't4', 'Mal', now(), now(), 0, 0, 'good', 'https://evil.example/x.json') $$, '23514', null, 'ruta de trazado arbitraria rechazada');

-- Perfil de velocidades ligado al recorrido y al mismo usuario -----------------
select lives_ok($$ insert into public.rally_speed_buckets (session_id, user_id, bucket_index, from_kmh, to_kmh, label, color, percent, time_ms) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 0, 0, 60, '0–60 km/h', '#22d3ee', 61.6, 1000) $$, 'intervalo válido');
select throws_ok($$ insert into public.rally_speed_buckets (session_id, user_id, bucket_index, from_kmh, to_kmh, label, color, percent, time_ms) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 1, 60, 100, 'x', '#000', 1, 1) $$, '23503', null, 'no se cuelga de un recorrido de otro usuario');
select throws_ok($$ insert into public.rally_speed_buckets (session_id, user_id, bucket_index, from_kmh, to_kmh, label, color, percent, time_ms) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 2, 0, 60, 'x', '#000', 140, 1) $$, '23514', null, 'porcentaje imposible rechazado');

-- Vehículo de otro usuario no se puede asociar ---------------------------------
insert into public.vehicles (id, user_id, name) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'Coche de B');
select throws_ok($$ update public.rally_sessions set vehicle_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' where client_id = 't1' $$, '23503', null, 'vehículo ajeno rechazado');

-- Cuotas por usuario --------------------------------------------------------------
insert into public.vehicles (user_id, name) select '11111111-1111-1111-1111-111111111111', 'V' || g from generate_series(1, 50) g;
select throws_ok($$ insert into public.vehicles (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'Uno más') $$, 'P0001', 'quota exceeded for vehicles', 'cuota de vehículos');

-- Borrar la cuenta borra sus datos en cascada ----------------------------------
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select is((select count(*)::int from public.favorites where user_id = '11111111-1111-1111-1111-111111111111'), 0, 'favoritos borrados con la cuenta');
select is((select count(*)::int from public.rally_sessions where user_id = '11111111-1111-1111-1111-111111111111'), 0, 'recorridos borrados con la cuenta');
select is((select count(*)::int from public.rally_speed_buckets where user_id = '11111111-1111-1111-1111-111111111111'), 0, 'perfiles de velocidad borrados con la cuenta');
select is((select count(*)::int from public.favorites where user_id = '22222222-2222-2222-2222-222222222222'), 1, 'los datos de otro usuario siguen');

select * from finish();
rollback;
