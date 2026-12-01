-- Fase 3 · Storage privado: carpetas por usuario y Premium para los trazados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@atlas.test'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@atlas.test');
insert into billing.subscriptions (id, user_id, stripe_customer_id, status, price_id, plan, current_period_end, stripe_updated_at)
values ('sub_A', 'aaaaaaaa-0000-0000-0000-00000000000a', 'cus_A', 'active', 'price_m', 'monthly', now() + interval '20 days', now());

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select is((select public from storage.buckets where id = 'tracks'), false, 'bucket de trazados privado');
select is((select public from storage.buckets where id = 'avatars'), false, 'bucket de avatares privado');
select is((select file_size_limit from storage.buckets where id = 'avatars'), 524288::bigint, 'límite de tamaño del avatar');

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('tracks', 'aaaaaaaa-0000-0000-0000-00000000000a/11111111-1111-1111-1111-111111111111.json', 'aaaaaaaa-0000-0000-0000-00000000000a') $$,
  'A (Premium) sube un trazado a su carpeta');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', 'bbbbbbbb-0000-0000-0000-00000000000b/x.json') $$, '42501', null, 'A no puede escribir en la carpeta de B');
reset role;

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b');
select is((select count(*)::int from storage.objects where bucket_id = 'tracks'), 0, 'B no ve los trazados de A');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', 'bbbbbbbb-0000-0000-0000-00000000000b/x.json') $$, '42501', null, 'B sin Premium no sube trazados');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('avatars', 'bbbbbbbb-0000-0000-0000-00000000000b/avatar-1.webp', 'bbbbbbbb-0000-0000-0000-00000000000b') $$, 'B (gratis) sí puede subir su avatar');
-- La API de Storage habilita el borrado directo así; la política decide qué filas ve B.
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where name like 'aaaaaaaa%';
reset role;
select is((select count(*)::int from storage.objects where name like 'aaaaaaaa%'), 1, 'B no puede borrar archivos de A');

set local role anon;
select is((select count(*)::int from storage.objects), 0, 'un anónimo no ve ningún archivo');
reset role;

select * from finish();
rollback;
