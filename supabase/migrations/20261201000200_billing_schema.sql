-- =============================================================================
-- Atlas Cloud · Fase 2 · Facturación (esquema «billing», NO expuesto por la API)
-- Solo lo escriben las Edge Functions con la clave service_role a partir de
-- eventos firmados de Stripe y de la reconciliación. El cliente nunca lo lee ni
-- lo escribe directamente: consulta sus permisos con public.my_entitlements().
-- =============================================================================

create schema if not exists billing;
revoke all on schema billing from public, anon, authenticated;
grant usage on schema billing to service_role;

-- Cliente de Stripe de cada usuario (uno por usuario y viceversa).
create table billing.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique check (stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  created_at timestamptz not null default now()
);

-- Estado de cada suscripción, reflejo de Stripe (la fuente de verdad es Stripe).
create table billing.subscriptions (
  id text primary key check (id ~ '^sub_[A-Za-z0-9]+$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_customer_id text not null,
  status text not null check (status in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')),
  price_id text not null,
  plan text not null check (plan in ('monthly', 'yearly')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  cancel_at timestamptz,
  canceled_at timestamptz,
  ended_at timestamptz,
  trial_end timestamptz,
  -- Momento (según Stripe) del último evento aplicado: un evento más antiguo que
  -- llegue tarde no sobrescribe un estado más nuevo.
  stripe_updated_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_user_idx on billing.subscriptions (user_id);

-- Eventos de Stripe recibidos: idempotencia por id de evento.
create table billing.billing_webhook_events (
  id text primary key check (id ~ '^evt_[A-Za-z0-9]+$'),
  type text not null,
  stripe_created_at timestamptz not null,
  status text not null default 'processing' check (status in ('processing', 'processed', 'ignored', 'failed')),
  attempts integer not null default 1,
  error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

-- Límite de frecuencia de las operaciones de pago (por usuario y acción).
create table billing.request_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now()
);
create index request_log_user_action_idx on billing.request_log (user_id, action, created_at desc);

-- RLS activado también aquí (defensa en profundidad), sin ninguna política para
-- clientes: aunque el esquema se expusiera por error, anon/authenticated no verían nada.
alter table billing.billing_customers enable row level security;
alter table billing.subscriptions enable row level security;
alter table billing.billing_webhook_events enable row level security;
alter table billing.request_log enable row level security;

revoke all on all tables in schema billing from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema billing to service_role;
grant usage, select on all sequences in schema billing to service_role;
alter default privileges in schema billing revoke all on tables from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Entitlements: catálogo central de permisos y cálculo a partir de la suscripción.
-- -----------------------------------------------------------------------------

-- Permisos que da Premium (cambiar aquí cambia la app entera).
create or replace function billing.premium_entitlements()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['cloud_sync', 'rally_pro', 'advanced_analytics', 'unlimited_history', 'gpx_export', 'advanced_maps', 'advanced_route_planning']
$$;

-- Margen tras un impago (Stripe reintenta el cobro): se mantiene el acceso unos días.
create or replace function billing.past_due_grace()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '3 days' $$;

-- ¿Da acceso esta suscripción ahora?
create or replace function billing.subscription_grants_access(s billing.subscriptions, at timestamptz default now())
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when s.status in ('active', 'trialing') then s.current_period_end is null or s.current_period_end + interval '1 day' > at
    when s.status = 'past_due' then s.current_period_end is not null and s.current_period_end + billing.past_due_grace() > at
    else false
  end
$$;

-- Permisos efectivos de un usuario (servidor: Edge Functions y RLS).
create or replace function billing.entitlements_for(uid uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from billing.subscriptions s where s.user_id = uid and billing.subscription_grants_access(s))
      then billing.premium_entitlements()
    else array[]::text[]
  end
$$;

create or replace function billing.has_entitlement(uid uuid, entitlement text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select entitlement = any (billing.entitlements_for(uid)) $$;

revoke all on all functions in schema billing from public, anon, authenticated;
grant execute on all functions in schema billing to service_role;
