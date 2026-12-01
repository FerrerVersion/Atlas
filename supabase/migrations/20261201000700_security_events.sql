-- =============================================================================
-- Atlas Security · Registro de eventos de seguridad y detección (M-8)
-- Sin contraseñas, tokens, secretos, correos ni IP completas: solo el tipo de evento,
-- el usuario (uuid) si lo hay, y detalles mínimos (≤ 2 KB).
-- Solo service_role escribe y lee. Los usuarios no tienen acceso.
-- =============================================================================
create schema if not exists audit;
revoke all on schema audit from public, anon, authenticated;
grant usage on schema audit to service_role;

create table audit.security_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null check (kind ~ '^[a-z_]{3,48}$'),
  severity text not null check (severity in ('info', 'warning', 'critical')),
  user_id uuid,                     -- sin FK: el evento sobrevive al borrado de la cuenta
  source text not null check (source in ('edge', 'db', 'cron')),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 2048)
);
create index security_events_kind_at on audit.security_events (kind, at desc);
create index security_events_user_at on audit.security_events (user_id, at desc) where user_id is not null;
alter table audit.security_events enable row level security;

revoke all on all tables in schema audit from public, anon, authenticated;
grant select, insert on audit.security_events to service_role;
grant usage, select on all sequences in schema audit to service_role;

-- Cambios de estado de una suscripción (cancelaciones, impagos, reactivaciones…).
create or replace function audit.on_subscription_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status or new.user_id is distinct from old.user_id then
    insert into audit.security_events (kind, severity, user_id, source, details)
    values ('subscription_status_changed',
            case when tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then 'critical' else 'info' end,
            new.user_id, 'db',
            jsonb_build_object('from', case when tg_op = 'UPDATE' then old.status end, 'to', new.status, 'plan', new.plan));
  end if;
  return new;
end;
$$;
create trigger subscriptions_audit after insert or update on billing.subscriptions
  for each row execute function audit.on_subscription_change();

-- -----------------------------------------------------------------------------
-- Reglas de detección. Cada fila es una alerta abierta en la última hora.
-- -----------------------------------------------------------------------------
create or replace view audit.open_alerts as
  -- Abuso de endpoints: un usuario choca muchas veces con el límite de frecuencia.
  select 'endpoint_abuse'::text as rule, 'warning'::text as severity, user_id, count(*) as events, max(at) as last_at
  from audit.security_events where kind = 'rate_limited' and at > now() - interval '1 hour'
  group by user_id having count(*) >= 5
  union all
  -- Alguien prueba operaciones sensibles con sesiones viejas o sin MFA (posible token robado).
  select 'sensitive_action_without_reauth', 'warning', user_id, count(*), max(at)
  from audit.security_events where kind in ('reauth_required', 'mfa_required') and at > now() - interval '1 hour'
  group by user_id having count(*) >= 3
  union all
  -- Webhooks con firma falsa: alguien está probando el endpoint de pagos.
  select 'webhook_forgery', 'warning', null::uuid, count(*), max(at)
  from audit.security_events where kind = 'webhook_invalid_signature' and at > now() - interval '1 hour'
  having count(*) >= 10
  union all
  -- Cualquier inconsistencia de propiedad en pagos es crítica.
  select 'billing_owner_mismatch', 'critical', user_id, count(*), max(at)
  from audit.security_events where kind in ('webhook_owner_mismatch', 'subscription_status_changed') and severity = 'critical' and at > now() - interval '24 hours'
  group by user_id
  union all
  -- Webhooks que fallan una y otra vez (Premium podría no estar actualizándose).
  select 'webhook_failures', 'warning', null::uuid, count(*), max(at)
  from audit.security_events where kind = 'webhook_processing_failed' and at > now() - interval '1 hour'
  having count(*) >= 3
  union all
  -- Pico anómalo de cuentas eliminadas (¿tokens robados en masa?).
  select 'mass_account_deletion', 'critical', null::uuid, count(*), max(at)
  from audit.security_events where kind = 'account_deleted' and at > now() - interval '1 hour'
  having count(*) >= 5
  union all
  -- Reconciliación llamada con un secreto incorrecto.
  select 'reconcile_secret_probe', 'warning', null::uuid, count(*), max(at)
  from audit.security_events where kind = 'reconcile_unauthorized' and at > now() - interval '1 hour'
  having count(*) >= 3;

revoke all on audit.open_alerts from public, anon, authenticated;
grant select on audit.open_alerts to service_role;

-- Las alertas se «levantan» cada 10 minutos en una tabla que el operador revisa (y que
-- se puede conectar a correo o Slack con un Database Webhook: ATLAS_INCIDENT_RESPONSE.md).
create table audit.alerts_raised (
  id bigint generated always as identity primary key,
  raised_at timestamptz not null default now(),
  rule text not null,
  severity text not null,
  user_id uuid,
  events bigint not null,
  acknowledged_at timestamptz
);
alter table audit.alerts_raised enable row level security;
grant select, insert, update on audit.alerts_raised to service_role;

create or replace function audit.raise_alerts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  insert into audit.alerts_raised (rule, severity, user_id, events)
  select a.rule, a.severity, a.user_id, a.events from audit.open_alerts a
  where not exists (
    select 1 from audit.alerts_raised r
    where r.rule = a.rule and r.user_id is not distinct from a.user_id and r.raised_at > now() - interval '1 hour'
  );
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function audit.raise_alerts() from public, anon, authenticated;
grant execute on function audit.raise_alerts() to service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'atlas-raise-alerts';
select cron.schedule('atlas-raise-alerts', '*/10 * * * *', $$select audit.raise_alerts()$$);

-- Retención: eventos 180 días, alertas reconocidas 1 año.
create or replace function audit.purge_old()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from audit.security_events where at < now() - interval '180 days';
  delete from audit.alerts_raised where acknowledged_at < now() - interval '365 days';
$$;
revoke all on function audit.purge_old() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'atlas-purge-audit';
select cron.schedule('atlas-purge-audit', '27 3 * * *', $$select audit.purge_old()$$);
