-- Fase 10 · Mantenimiento: purga programada y efectiva solo sobre lo borrado hace tiempo.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select is((select schedule from cron.job where jobname = 'atlas-purge-deleted'), '17 3 * * *', 'purga diaria programada');

insert into auth.users (id, email) values ('dddddddd-0000-0000-0000-00000000000d', 'd@atlas.test');
insert into public.favorites (user_id, client_id, name, lat, lng, deleted_at) values
  ('dddddddd-0000-0000-0000-00000000000d', 'viejo', 'Borrado hace 40 días', 0, 0, now() - interval '40 days'),
  ('dddddddd-0000-0000-0000-00000000000d', 'reciente', 'Borrado ayer', 0, 0, now() - interval '1 day'),
  ('dddddddd-0000-0000-0000-00000000000d', 'vivo', 'Sin borrar', 0, 0, null);

select is((select purged from private.purge_deleted() where entity = 'favorites'), 1::bigint, 'purga solo lo borrado hace más de 30 días');
select ok(not exists (select 1 from public.favorites where client_id = 'viejo'), 'el antiguo desaparece');
select ok(exists (select 1 from public.favorites where client_id = 'reciente'), 'la lápida reciente se conserva (para otros dispositivos)');
select ok(exists (select 1 from public.favorites where client_id = 'vivo'), 'lo vivo no se toca');

select * from finish();
rollback;
