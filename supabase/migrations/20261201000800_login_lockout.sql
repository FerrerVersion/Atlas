-- =============================================================================
-- Atlas Security · Bloqueo progresivo por cuenta tras contraseñas incorrectas (M-11)
-- Supabase Auth limita por IP; esto añade un límite POR CUENTA (credential stuffing
-- distribuido): 5 fallos en 15 min → bloqueo de 1 min, que se duplica con cada fallo
-- más (máx. 30 min). Un acierto fuera del bloqueo pone el contador a cero.
-- Lo invoca Supabase Auth («Password Verification Attempt hook»).
-- =============================================================================
create table audit.auth_failures (
  user_id uuid primary key,
  failures integer not null default 0,
  first_failed_at timestamptz not null default now(),
  locked_until timestamptz
);
alter table audit.auth_failures enable row level security;

create or replace function audit.hook_password_verification_attempt(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (event ->> 'user_id')::uuid;
  valid boolean := coalesce((event ->> 'valid')::boolean, false);
  rec audit.auth_failures;
  lock_for interval;
begin
  select * into rec from audit.auth_failures where user_id = uid;

  -- Cuenta bloqueada: se rechaza aunque la contraseña sea correcta (si no, el bloqueo no sirve).
  if rec.locked_until is not null and rec.locked_until > now() then
    return jsonb_build_object('error', jsonb_build_object('http_code', 429,
      'message', 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.'));
  end if;

  if valid then
    delete from audit.auth_failures where user_id = uid;
    return jsonb_build_object('decision', 'continue');
  end if;

  -- Fallo: se cuenta en una ventana de 15 minutos.
  if rec.user_id is null or rec.first_failed_at < now() - interval '15 minutes' then
    insert into audit.auth_failures (user_id, failures, first_failed_at, locked_until)
    values (uid, 1, now(), null)
    on conflict (user_id) do update set failures = 1, first_failed_at = now(), locked_until = null;
    return jsonb_build_object('decision', 'continue');
  end if;

  update audit.auth_failures set failures = failures + 1 where user_id = uid returning * into rec;
  if rec.failures >= 5 then
    lock_for := least(interval '30 minutes', interval '1 minute' * power(2, rec.failures - 5));
    update audit.auth_failures set locked_until = now() + lock_for where user_id = uid;
    insert into audit.security_events (kind, severity, user_id, source, details)
    values ('login_locked', case when rec.failures >= 10 then 'critical' else 'warning' end, uid, 'db',
            jsonb_build_object('failures', rec.failures, 'lock_seconds', extract(epoch from lock_for)::int));
  end if;
  return jsonb_build_object('decision', 'continue');
end;
$$;

revoke all on function audit.hook_password_verification_attempt(jsonb) from public, anon, authenticated;
grant usage on schema audit to supabase_auth_admin;
grant execute on function audit.hook_password_verification_attempt(jsonb) to supabase_auth_admin;
grant select, insert, update, delete on audit.auth_failures to service_role;

-- Detección: cuentas atacadas (varios bloqueos) en la última hora.
create or replace view audit.open_alerts_auth as
  select 'credential_attack'::text as rule, 'critical'::text as severity, user_id, count(*) as events, max(at) as last_at
  from audit.security_events where kind = 'login_locked' and at > now() - interval '1 hour'
  group by user_id having count(*) >= 2;
revoke all on audit.open_alerts_auth from public, anon, authenticated;
grant select on audit.open_alerts_auth to service_role;
