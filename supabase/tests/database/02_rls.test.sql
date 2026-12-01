-- Fase 3 · RLS, GRANT/REVOKE y entitlements, con usuarios reales suplantados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- Usuarios: A con Premium, B sin Premium, C con pago pendiente dentro del margen.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@atlas.test'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@atlas.test'),
  ('cccccccc-0000-0000-0000-00000000000c', 'c@atlas.test');
insert into billing.subscriptions (id, user_id, stripe_customer_id, status, price_id, plan, current_period_end, stripe_updated_at) values
  ('sub_A', 'aaaaaaaa-0000-0000-0000-00000000000a', 'cus_A', 'active', 'price_m', 'monthly', now() + interval '20 days', now()),
  ('sub_C', 'cccccccc-0000-0000-0000-00000000000c', 'cus_C', 'past_due', 'price_m', 'monthly', now() - interval '1 day', now());

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- ---------------------------------------------------------------------------
-- Permisos SQL (no solo RLS)
-- ---------------------------------------------------------------------------
select ok(not has_table_privilege('anon', 'public.favorites', 'select'), 'anon no puede leer favoritos');
select ok(not has_table_privilege('anon', 'public.rally_sessions', 'insert'), 'anon no puede crear recorridos');
select ok(not has_table_privilege('anon', 'public.profiles', 'select'), 'anon no puede leer perfiles');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'delete'), 'un usuario no borra perfiles directamente');
select ok(not has_table_privilege('authenticated', 'public.rally_speed_buckets', 'update'), 'el perfil de velocidades no se edita, se reemplaza');
select ok(not has_schema_privilege('authenticated', 'billing', 'usage'), 'el esquema de facturación no es accesible para usuarios');
select ok(not has_schema_privilege('anon', 'billing', 'usage'), 'ni para anónimos');
select ok(not has_table_privilege('authenticated', 'billing.subscriptions', 'select'), 'un usuario no lee subscriptions');
select ok(not has_table_privilege('authenticated', 'billing.subscriptions', 'update'), 'ni la modifica');
select ok(not has_function_privilege('authenticated', 'private.purge_deleted(interval)', 'execute'), 'la purga es solo del servidor');
select results_eq(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity order by 1 $$,
  $$ select null::text where false $$,
  'todas las tablas de public tienen RLS activado');

-- ---------------------------------------------------------------------------
-- Usuario A (Premium)
-- ---------------------------------------------------------------------------
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select is(public.has_entitlement('cloud_sync'), true, 'A tiene cloud_sync');
select ok('gpx_export' = any (public.my_entitlements()), 'A tiene gpx_export');
select is((select status from public.my_subscription()), 'active', 'A ve su suscripción');
select lives_ok($$ insert into public.profiles (user_id, display_name) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'Ana') $$, 'A crea su perfil');
select lives_ok($$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'f1', 'Casa', 39.4, -0.7) $$, 'A (Premium) sincroniza un favorito');
select throws_ok($$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'x', 'Intruso', 0, 0) $$, '42501', null, 'A no puede crear datos a nombre de B');
select throws_ok($$ select * from billing.subscriptions $$, '42501', null, 'A no puede leer la tabla de suscripciones');
select throws_ok($$ insert into billing.subscriptions (id, user_id, stripe_customer_id, status, price_id, plan, stripe_updated_at) values ('sub_X', 'aaaaaaaa-0000-0000-0000-00000000000a', 'cus_A', 'active', 'p', 'yearly', now()) $$, '42501', null, 'A no puede darse Premium a sí mismo');

-- Recorrido completo, idempotente y con control de versión.
select lives_ok($$ select public.save_rally_session(
  '{"client_id":"t1","name":"Ruta","started_at":"2026-11-30T07:00:00Z","ended_at":"2026-11-30T08:00:00Z","distance_m":50000,"avg_kmh":50,"moving_avg_kmh":55,"max_kmh":110,"duration_ms":3600000,"moving_ms":3300000,"gps_quality":"good"}',
  '[{"bucket_index":0,"from_kmh":0,"to_kmh":60,"label":"0–60 km/h","color":"#22d3ee","percent":61.6,"time_ms":2000},{"bucket_index":1,"from_kmh":60,"to_kmh":100,"label":"60–100 km/h","color":"#22c55e","percent":38.4,"time_ms":1200}]') $$,
  'A guarda un recorrido con su perfil de velocidades');
select lives_ok($$ select public.save_rally_session(
  '{"client_id":"t1","name":"Ruta del domingo","started_at":"2026-11-30T07:00:00Z","ended_at":"2026-11-30T08:00:00Z","distance_m":50000,"duration_ms":3600000,"gps_quality":"good"}',
  '[{"bucket_index":0,"from_kmh":0,"to_kmh":60,"label":"0–60 km/h","color":"#22d3ee","percent":100,"time_ms":2000}]', 1) $$,
  'repetirlo (misma id local) actualiza, no duplica');
select is((select count(*)::int from public.rally_sessions where client_id = 't1'), 1, 'un solo recorrido');
select is((select count(*)::int from public.rally_speed_buckets), 1, 'perfil reemplazado, no duplicado');
select throws_ok($$ select public.save_rally_session('{"client_id":"t1","name":"Vieja","started_at":"2026-11-30T07:00:00Z","ended_at":"2026-11-30T08:00:00Z","distance_m":1,"duration_ms":1,"gps_quality":"good"}', '[]', 1) $$,
  '40001', null, 'una versión antigua no sobrescribe la nueva');
select throws_ok($$ select public.save_rally_session('{"client_id":"t9","name":"X","started_at":"2026-11-30T07:00:00Z","ended_at":"2026-11-30T08:00:00Z","distance_m":1,"duration_ms":1,"gps_quality":"good"}', '[{"bucket_index":0,"from_kmh":0,"to_kmh":60,"label":"a","color":"#000","percent":90,"time_ms":1}]') $$,
  '22023', null, 'los porcentajes deben sumar 100');
reset role;

-- ---------------------------------------------------------------------------
-- Usuario B (sin Premium): no ve nada de A; no sincroniza; sí su perfil
-- ---------------------------------------------------------------------------
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.favorites), 0, 'B no ve los favoritos de A');
select is((select count(*)::int from public.rally_sessions), 0, 'B no ve los recorridos de A');
select is((select count(*)::int from public.profiles), 0, 'B no ve el perfil de A');
update public.favorites set name = 'Hackeado' where client_id = 'f1';
select is((select public.has_entitlement('cloud_sync')), false, 'B no tiene cloud_sync');
select lives_ok($$ insert into public.profiles (user_id, display_name) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'Beto') $$, 'B (gratis) puede tener perfil en la nube');
select throws_ok($$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'f1', 'Casa', 0, 0) $$, '42501', null, 'B sin Premium no sincroniza favoritos (validado en el servidor)');
select is((select export_my_data() ->> 'favorites'), '[]', 'la exportación de B solo contiene lo suyo');
reset role;
select is((select name from public.favorites where client_id = 'f1' and user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 'Casa', 'el intento de B no cambió nada de A');

-- ---------------------------------------------------------------------------
-- Premium terminado: los datos se conservan, se leen y se pueden borrar
-- ---------------------------------------------------------------------------
update billing.subscriptions set status = 'canceled', ended_at = now() where id = 'sub_A';
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.favorites), 1, 'sin Premium sigue viendo sus favoritos');
select throws_ok($$ update public.favorites set name = 'Cambio' where client_id = 'f1' $$, '42501', null, 'sin Premium no los modifica');
select lives_ok($$ update public.favorites set deleted_at = now() where client_id = 'f1' $$, 'pero sí puede borrarlos');
reset role;

-- Pago pendiente dentro del margen de gracia: conserva el acceso.
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c');
select is(public.has_entitlement('cloud_sync'), true, 'pago pendiente: acceso durante el margen de 3 días');
reset role;

-- Anónimo: nada.
set local role anon;
select throws_ok($$ select * from public.favorites $$, '42501', null, 'un anónimo no lee ninguna tabla');
reset role;

select * from finish();
rollback;
