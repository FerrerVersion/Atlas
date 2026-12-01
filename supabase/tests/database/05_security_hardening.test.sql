-- Seguridad · Correcciones de la auditoría (H-1, H-3, M-4, M-5, M-6): cada prueba intenta el ataque.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@atlas.test'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@atlas.test'),
  ('eeeeeeee-0000-0000-0000-00000000000e', 'mfa@atlas.test');
insert into billing.subscriptions (id, user_id, stripe_customer_id, status, price_id, plan, current_period_end, stripe_updated_at) values
  ('sub_A', 'aaaaaaaa-0000-0000-0000-00000000000a', 'cus_A', 'active', 'p', 'monthly', now() + interval '20 days', now()),
  ('sub_E', 'eeeeeeee-0000-0000-0000-00000000000e', 'cus_E', 'active', 'p', 'monthly', now() + interval '20 days', now());
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at)
values (gen_random_uuid(), 'eeeeeeee-0000-0000-0000-00000000000e', 'app', 'totp', 'verified', now(), now());
insert into public.favorites (user_id, client_id, name, lat, lng) values ('eeeeeeee-0000-0000-0000-00000000000e', 'casa', 'Casa', 39.4, -0.7);

create function pg_temp.as_user(uid uuid, aal text default 'aal1') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  set local role authenticated;
$$;

-- M-5: solo columnas editables -------------------------------------------------
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
insert into public.favorites (user_id, client_id, name, lat, lng) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'f1', 'Casa', 39.4, -0.7);
select throws_ok($$ update public.favorites set id = gen_random_uuid() where client_id = 'f1' $$, '42501', null, 'M-5: no se puede cambiar el id');
select throws_ok($$ update public.favorites set created_at = now() - interval '1 year' where client_id = 'f1' $$, '42501', null, 'M-5: ni la fecha de creación');
select throws_ok($$ update public.favorites set client_id = 'otro' where client_id = 'f1' $$, '42501', null, 'M-5: ni el id local');
select throws_ok($$ update public.favorites set version = 999 where client_id = 'f1' $$, '42501', null, 'M-5: ni la versión');
select lives_ok($$ update public.favorites set name = 'Casa nueva', client_updated_at = now() where client_id = 'f1' $$, 'M-5: sí las columnas editables');
select throws_ok($$ update public.rally_sessions set started_at = now() where true $$, '42501', null, 'M-5: un recorrido no se reescribe');

-- M-6: rutas de archivos de otro usuario -------------------------------------------
select throws_ok($$ insert into public.profiles (user_id, display_name, avatar_path) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'Ana', 'bbbbbbbb-0000-0000-0000-00000000000b/avatar-x.webp') $$,
  '23514', null, 'M-6: el avatar no puede apuntar a la carpeta de otro');
select throws_ok($$ select public.save_rally_session('{"client_id":"t1","name":"R","started_at":"2026-11-30T07:00:00Z","ended_at":"2026-11-30T08:00:00Z","distance_m":1,"duration_ms":1,"gps_quality":"good","track_path":"bbbbbbbb-0000-0000-0000-00000000000b/11111111-1111-1111-1111-111111111111.json"}', '[]') $$,
  '23514', null, 'M-6: el trazado no puede apuntar a un archivo de otro');

-- H-3: Storage con nombres exactos y cuota ----------------------------------------------
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('tracks', 'aaaaaaaa-0000-0000-0000-00000000000a/11111111-1111-1111-1111-111111111111.json', 'aaaaaaaa-0000-0000-0000-00000000000a') $$, 'H-3: trazado con nombre válido');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', 'aaaaaaaa-0000-0000-0000-00000000000a/pagina.html') $$, '42501', null, 'H-3: extensión no permitida');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', 'aaaaaaaa-0000-0000-0000-00000000000a/sub/11111111-1111-1111-1111-111111111111.json') $$, '42501', null, 'H-3: subcarpetas no');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', 'aaaaaaaa-0000-0000-0000-00000000000a/../bbbbbbbb-0000-0000-0000-00000000000b/x.json') $$, '42501', null, 'H-3: recorrido de rutas (..) no');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', 'aaaaaaaa-0000-0000-0000-00000000000a/11111111-1111-1111-1111-111111111111.json.exe') $$, '42501', null, 'H-3: doble extensión no');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id) select 'avatars', 'aaaaaaaa-0000-0000-0000-00000000000a/avatar-' || g || '.webp', 'aaaaaaaa-0000-0000-0000-00000000000a' from generate_series(1, 3) g $$, 'H-3: hasta 3 avatares');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'aaaaaaaa-0000-0000-0000-00000000000a/avatar-4.webp') $$, '42501', null, 'H-3: el cuarto avatar se rechaza (cuota)');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'aaaaaaaa-0000-0000-0000-00000000000a/avatar-x.svg') $$, '42501', null, 'H-3: SVG no (podría llevar scripts)');
reset role;

-- H-1 / M-4: con MFA activado hace falta AAL2 -----------------------------------------
select pg_temp.as_user('eeeeeeee-0000-0000-0000-00000000000e', 'aal1');
select is((select count(*)::int from public.favorites), 0, 'MFA: con solo la contraseña (aal1) no ve sus datos');
select throws_ok($$ insert into public.favorites (user_id, client_id, name, lat, lng) values ('eeeeeeee-0000-0000-0000-00000000000e', 'x', 'X', 0, 0) $$, '42501', null, 'MFA: ni escribe');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'eeeeeeee-0000-0000-0000-00000000000e/avatar-1.webp') $$, '42501', null, 'MFA: ni sube archivos');
reset role;
select pg_temp.as_user('eeeeeeee-0000-0000-0000-00000000000e', 'aal2');
select is((select count(*)::int from public.favorites), 1, 'MFA: con el código (aal2) sí');
reset role;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1');
select is((select count(*)::int from public.favorites), 1, 'sin MFA activado, aal1 sigue funcionando (nada cambia para quien no lo usa)');
reset role;

select ok(not has_function_privilege('anon', 'public.mfa_satisfied()', 'execute') and not has_function_privilege('anon', 'public.storage_quota_ok(text, integer)', 'execute'), 'funciones auxiliares no accesibles para anon');

select * from finish();
rollback;
