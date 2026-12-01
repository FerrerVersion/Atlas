-- =============================================================================
-- Atlas Cloud · Tareas de mantenimiento programadas (pg_cron)
-- Purga diaria de lo borrado lógicamente hace más de 30 días (y del registro de
-- peticiones de más de 7 días). No toca nada vivo.
-- =============================================================================
create extension if not exists pg_cron with schema pg_catalog;

-- Idempotente: si ya existe, se reprograma igual.
select cron.unschedule(jobid) from cron.job where jobname = 'atlas-purge-deleted';
select cron.schedule('atlas-purge-deleted', '17 3 * * *', $$select private.purge_deleted()$$);
