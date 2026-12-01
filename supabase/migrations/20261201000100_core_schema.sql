-- =============================================================================
-- Atlas Cloud · Fase 2 · Esquema principal
-- Entidades privadas de cada usuario. Todas las tablas cuelgan de auth.users
-- (borrar la cuenta borra sus datos en cascada). La seguridad (RLS, GRANT/REVOKE)
-- va en la migración siguiente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Utilidades comunes
-- -----------------------------------------------------------------------------

-- Funciones internas (no expuestas por la API): esquema propio, sin permisos para clientes.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- updated_at y version los pone siempre el servidor; id, user_id y created_at no cambian.
-- `version` permite la concurrencia optimista: el cliente actualiza «si la versión
-- sigue siendo N»; si otra escritura llegó antes, su actualización no afecta a ninguna fila.
create or replace function private.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    new.version := 1;
  else
    if new.user_id is distinct from old.user_id then
      raise exception 'user_id is immutable' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    new.updated_at := now();
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;

-- Algunas tablas usan user_id como clave primaria (una fila por usuario).
create or replace function private.touch_singleton()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    new.version := 1;
  else
    if new.user_id is distinct from old.user_id then
      raise exception 'user_id is immutable' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    new.updated_at := now();
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;

-- JSON «objeto» y de tamaño acotado (ajustes, límites de datos…).
create or replace function private.is_small_object(j jsonb, max_bytes int)
returns boolean
language sql
immutable
set search_path = ''
as $$ select jsonb_typeof(j) = 'object' and octet_length(j::text) <= max_bytes $$;

-- -----------------------------------------------------------------------------
-- profiles: perfil en la nube (opcional). Sin correo: ese vive en auth.users.
-- -----------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 30),
  -- Ruta del avatar en Storage (bucket privado «avatars»), nunca una URL externa.
  avatar_path text check (avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/avatar-[0-9a-z-]{1,40}\.(webp|jpg|png)$'),
  -- Id del perfil local de Atlas del que procede (para conservar la identidad local).
  local_profile_id text check (local_profile_id is null or char_length(local_profile_id) <= 40),
  -- Consentimientos explícitos (versionados).
  terms_version text check (terms_version is null or char_length(terms_version) <= 20),
  terms_accepted_at timestamptz,
  sync_consent boolean not null default false,
  sync_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
create trigger profiles_touch before insert or update on public.profiles
  for each row execute function private.touch_singleton();

-- -----------------------------------------------------------------------------
-- user_settings: ajustes sincronizados (los mismos que guarda la app en local).
-- -----------------------------------------------------------------------------
create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (private.is_small_object(settings, 16384)),
  -- Qué tipos de datos quiere sincronizar este usuario.
  sync_prefs jsonb not null default '{"favorites": true, "rally": true, "settings": true, "profile": true}'::jsonb
    check (private.is_small_object(sync_prefs, 1024)),
  -- Momento del cambio en el dispositivo (para mostrar y para auditoría).
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
create trigger user_settings_touch before insert or update on public.user_settings
  for each row execute function private.touch_singleton();

-- -----------------------------------------------------------------------------
-- favorites: lugares guardados con nombre propio. Borrado lógico (tombstone).
-- -----------------------------------------------------------------------------
create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Id local del favorito en el dispositivo: hace idempotente la migración/sincronización.
  client_id text not null check (char_length(client_id) between 1 and 64),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  address text check (address is null or char_length(address) <= 200),
  source_place_id text check (source_place_id is null or char_length(source_place_id) <= 120),
  source_kind text check (source_kind is null or char_length(source_kind) <= 40),
  client_created_at timestamptz,
  client_updated_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (user_id, client_id)
);
create index favorites_user_updated_idx on public.favorites (user_id, updated_at);
create trigger favorites_touch before insert or update on public.favorites
  for each row execute function private.touch_row();

-- -----------------------------------------------------------------------------
-- vehicles: solo esquema por ahora (sin pantallas en la app).
-- -----------------------------------------------------------------------------
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text check (client_id is null or char_length(client_id) between 1 and 64),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null default 'car' check (kind in ('car', 'motorbike', 'van', 'truck', 'bicycle', 'other')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  -- Para que un recorrido solo pueda apuntar a un vehículo del mismo usuario.
  unique (id, user_id),
  unique (user_id, client_id)
);
create trigger vehicles_touch before insert or update on public.vehicles
  for each row execute function private.touch_row();

-- -----------------------------------------------------------------------------
-- rally_sessions: recorridos guardados. El trazado NO va aquí: es un archivo
-- privado en Storage (bucket «tracks»); aquí solo su ruta y su tamaño.
-- -----------------------------------------------------------------------------
create table public.rally_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null check (char_length(client_id) between 1 and 64),
  vehicle_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  distance_m double precision not null check (distance_m >= 0 and distance_m <= 5000000),
  avg_kmh double precision check (avg_kmh is null or (avg_kmh >= 0 and avg_kmh <= 450)),
  moving_avg_kmh double precision check (moving_avg_kmh is null or (moving_avg_kmh >= 0 and moving_avg_kmh <= 450)),
  -- Máxima validada en el dispositivo (sostenida en lecturas fiables).
  max_kmh double precision check (max_kmh is null or (max_kmh >= 0 and max_kmh <= 450)),
  duration_ms bigint not null check (duration_ms >= 0),
  moving_ms bigint not null default 0 check (moving_ms >= 0),
  stopped_ms bigint not null default 0 check (stopped_ms >= 0),
  gap_ms bigint not null default 0 check (gap_ms >= 0),
  gps_quality text not null check (gps_quality in ('good', 'limited', 'insufficient')),
  data_limits jsonb not null default '[]'::jsonb check (jsonb_typeof(data_limits) = 'array' and octet_length(data_limits::text) <= 8192),
  start_lat double precision check (start_lat is null or start_lat between -90 and 90),
  start_lng double precision check (start_lng is null or start_lng between -180 and 180),
  end_lat double precision check (end_lat is null or end_lat between -90 and 90),
  end_lng double precision check (end_lng is null or end_lng between -180 and 180),
  destination text check (destination is null or char_length(destination) <= 120),
  -- Archivo del trazado en Storage: «<user_id>/<session_id>.json» (bucket «tracks»).
  track_path text check (track_path is null or track_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(json|gpx)$'),
  track_bytes integer check (track_bytes is null or (track_bytes >= 0 and track_bytes <= 10485760)),
  client_created_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  check (ended_at >= started_at),
  check (moving_avg_kmh is null or max_kmh is null or moving_avg_kmh <= max_kmh + 1),
  unique (id, user_id),
  unique (user_id, client_id),
  foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete set null (vehicle_id)
);
create index rally_sessions_user_updated_idx on public.rally_sessions (user_id, updated_at);
create index rally_sessions_user_started_idx on public.rally_sessions (user_id, started_at desc) where deleted_at is null;
create trigger rally_sessions_touch before insert or update on public.rally_sessions
  for each row execute function private.touch_row();

-- -----------------------------------------------------------------------------
-- rally_speed_buckets: perfil de velocidades de cada recorrido (intervalo,
-- porcentaje del tiempo en movimiento y tiempo acumulado).
-- -----------------------------------------------------------------------------
create table public.rally_speed_buckets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null,
  bucket_index smallint not null check (bucket_index between 0 and 15),
  from_kmh double precision not null check (from_kmh >= 0),
  -- null = sin límite superior («250 km/h o más»).
  to_kmh double precision check (to_kmh is null or to_kmh > from_kmh),
  label text not null check (char_length(label) between 1 and 40),
  color text not null check (color ~ '^#[0-9a-fA-F]{3,8}$'),
  percent numeric(4, 1) not null check (percent >= 0 and percent <= 100),
  time_ms bigint not null check (time_ms >= 0),
  created_at timestamptz not null default now(),
  unique (session_id, bucket_index),
  -- Mismo usuario que el recorrido (no se puede colgar de un recorrido ajeno).
  foreign key (session_id, user_id) references public.rally_sessions (id, user_id) on delete cascade
);
create index rally_speed_buckets_user_idx on public.rally_speed_buckets (user_id);

-- -----------------------------------------------------------------------------
-- sync_metadata: estado de sincronización de cada dispositivo y tipo de dato.
-- -----------------------------------------------------------------------------
create table public.sync_metadata (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id text not null check (char_length(device_id) between 8 and 64),
  entity text not null check (entity in ('profile', 'settings', 'favorites', 'rally_sessions', 'vehicles')),
  last_pulled_at timestamptz,
  last_pushed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  primary key (user_id, device_id, entity)
);
create trigger sync_metadata_touch before insert or update on public.sync_metadata
  for each row execute function private.touch_singleton();

-- -----------------------------------------------------------------------------
-- Límites de volumen por usuario (protegen frente a abusos y errores de bucle).
-- -----------------------------------------------------------------------------
create or replace function private.enforce_row_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  quota int := tg_argv[0]::int;
  n int;
begin
  execute format('select count(*) from %I.%I where user_id = $1', tg_table_schema, tg_table_name) into n using new.user_id;
  if n >= quota then
    raise exception 'quota exceeded for %', tg_table_name using errcode = 'P0001', hint = 'quota';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_row_quota() from public;

create trigger favorites_quota before insert on public.favorites
  for each row execute function private.enforce_row_quota('5000');
create trigger vehicles_quota before insert on public.vehicles
  for each row execute function private.enforce_row_quota('50');
create trigger rally_sessions_quota before insert on public.rally_sessions
  for each row execute function private.enforce_row_quota('10000');
create trigger sync_metadata_quota before insert on public.sync_metadata
  for each row execute function private.enforce_row_quota('200');
