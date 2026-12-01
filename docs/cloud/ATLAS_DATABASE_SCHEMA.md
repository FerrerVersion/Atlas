# Atlas Cloud — Esquema de base de datos

PostgreSQL (Supabase).

- Migraciones: `supabase/migrations/`, que se aplican en orden.
- Pruebas: `supabase/tests/database/`.

## Convenciones

- **Identificadores.** UUID (`gen_random_uuid()`). El id local del dispositivo (`f…`, `t…`) va en `client_id`, con `unique (user_id, client_id)`. Así, subir dos veces el mismo elemento nunca lo duplica (idempotencia).
- **Propiedad.** Toda fila tiene `user_id` con FK a `auth.users(id)` y `on delete cascade`. Un trigger impide cambiar `user_id` después de crear la fila (error 42501).
- **Tiempos.** `created_at` y `updated_at` los pone el servidor; `client_*_at` son la hora del cambio en el dispositivo.
- **Versión.** `version` empieza en 1 y el trigger `private.touch_row` la sube en cada `UPDATE`; el cliente no puede fijarla. Es la base de la concurrencia optimista: se actualiza `where version = <la que conozco>`.
- **Borrado lógico.** `deleted_at` (lápida) en favoritos, vehículos y recorridos. `private.purge_deleted()` elimina del todo lo borrado hace más de 30 días. Lo ejecuta `pg_cron` a diario a las 03:17 (job `atlas-purge-deleted`).
- **Sin coordenadas masivas en tablas.** El trazado de cada recorrido es un archivo JSON en Storage. La tabla guarda el resumen y la ruta del archivo.

## Tablas de usuario (`public`)

| Tabla | Clave | Contenido | Restricciones destacadas |
|---|---|---|---|
| `profiles` | `user_id` | `display_name`, `avatar_path`, `local_profile_id`, `terms_version`, `terms_accepted_at`, `sync_consent`, `sync_consent_at` | `display_name` de 1 a 30 caracteres; `avatar_path` debe ser `<uuid>/avatar-….(webp\|jpg\|png)` |
| `user_settings` | `user_id` | `settings` jsonb (ajustes sincronizados), `sync_prefs`, `client_updated_at` | objeto JSON de 16 KB como máximo |
| `favorites` | `id` (UUID) | `client_id`, `name`, `lat`, `lng`, `address`, `source_place_id`, `source_kind`, `client_created_at`, `client_updated_at`, `deleted_at` | nombre de 1 a 40; lat/lng en rango; `unique (user_id, client_id)`; índice `(user_id, updated_at)` |
| `vehicles` | `id` (UUID) | `client_id`, `name`, `kind`, `deleted_at` | solo el esquema (sin interfaz todavía); cuota de 50 |
| `rally_sessions` | `id` (UUID) | `client_id`, `name`, inicio y fin, distancia, velocidades (media, en movimiento, máxima), duraciones (ms), `gps_quality`, `data_limits` jsonb, coordenadas de inicio y fin, `destination`, `track_path`, `track_bytes`, `vehicle_id`, `deleted_at` | fin ≥ inicio; velocidades ≤ 450 km/h; media ≤ máxima + 1; `track_path` solo `<uuid>/<uuid>.(json\|gpx)`; archivo ≤ 10 MB; el vehículo, si lo hay, debe ser del mismo usuario (FK compuesta) |
| `rally_speed_buckets` | `id` (UUID) | `session_id`, `bucket_index` (0–15), `from_kmh`, `to_kmh` (null = sin tope), `label`, `color`, `percent` numeric(4,1), `time_ms` | FK compuesta `(session_id, user_id)`, así que no se puede colgar de un recorrido ajeno; `unique (session_id, bucket_index)` |
| `sync_metadata` | `(user_id, device_id, entity)` | `last_pulled_at`, `last_pushed_at` (informativo, por dispositivo) | cuota de 200 |

**Cuotas.** El trigger `private.enforce_row_quota` limita las filas por usuario: favoritos 5.000, vehículos 50, recorridos 10.000 y `sync_metadata` 200.

## Facturación (`billing`, privado)

| Tabla | Contenido |
|---|---|
| `billing_customers` | `user_id` ↔ `stripe_customer_id` (`cus_…`, único) |
| `subscriptions` | `id` (`sub_…`), `user_id`, cliente, `status`, `price_id`, `plan` (mensual o anual), periodo, cancelación, `trial_end`, `stripe_updated_at` (para no aplicar datos más viejos) |
| `billing_webhook_events` | `id` (`evt_…`), tipo, estado (`processing`, `processed`, `ignored` o `failed`), intentos y error. Garantiza la idempotencia de los webhooks. |
| `request_log` | Registro para limitar la frecuencia por usuario y acción. Se purga a los 7 días. |

Funciones:

- `billing.subscription_grants_access(s)`: `active` o `trialing` dentro del periodo (con un día de margen), o `past_due` hasta 3 días después del fin del periodo.
- `billing.entitlements_for(uid)`: si hay acceso, todos los permisos Premium de `billing.premium_entitlements()`.
- Para el cliente, solo a través de `public.my_entitlements()`, `public.my_subscription()` y `public.has_entitlement(text)`. Son `security definer` y siempre devuelven los datos del usuario del token.

## RPCs para la app

- `public.save_rally_session(session jsonb, buckets jsonb, expected_version int)` guarda el resumen y el perfil de velocidades en una transacción, con estas comprobaciones:
  - idempotente por `client_id`;
  - error 40001 si `expected_version` no coincide;
  - error 22023 si los porcentajes no suman exactamente 100,0.
  - Es `security invoker`: se aplican RLS y la exigencia de Premium.
- `public.export_my_data()`: todo lo del usuario en un JSON (portabilidad, RGPD).
- `private.purge_deleted(interval)`: solo `service_role` y `pg_cron`.

## Storage

| Bucket | Privado | Límite | Tipos | Ruta |
|---|---|---|---|---|
| `tracks` | sí | 10 MB | `application/json`, `application/gpx+xml` | `<user_id>/<uuid>.json` |
| `avatars` | sí | 512 KB | `image/webp`, `image/jpeg`, `image/png` | `<user_id>/avatar-<id local>.<ext>` |

Las políticas comprueban que `(storage.foldername(name))[1] = auth.uid()`. Escribir trazados exige el permiso `cloud_sync`; el avatar se permite también sin Premium.

## Pruebas

En total hay 94 aserciones pgTAP en 4 archivos. Se ejecutan con `npm run test:db`.
