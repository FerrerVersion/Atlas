# Atlas — Arquitectura de seguridad

**Principio:** defensa en profundidad. El cliente no decide nada que importe: la base de datos (RLS, GRANT y restricciones), Auth y las Edge Functions vuelven a comprobarlo todo.

## Frontend (PWA en GitHub Pages)

| Control | Dónde | Notas |
|---|---|---|
| CSP en `<meta>` | `csp.config.ts`, inyectada por `vite.config.ts` solo al compilar | `script-src 'self'` (sin código en línea ni `eval`), `object-src 'none'`, `frame-src 'none'`, `base-uri 'self'`, `form-action 'self'`. `connect-src` e `img-src` limitados a los servicios reales; una prueba unitaria avisa si se añade un servicio sin actualizar la CSP |
| Referer | `<meta name="referrer" content="strict-origin-when-cross-origin">` | La política de teselas de OSM exige el Referer |
| Anti-clickjacking | `main.tsx` (`isFramed`) | Dentro de un iframe no se monta la app; solo un enlace para abrirla aparte. Necesario porque GitHub Pages no permite `X-Frame-Options` ni `frame-ancestors`. En un hosting con cabeceras: añadir `frame-ancestors 'none'` y `X-Frame-Options: DENY` |
| Sin HTML dinámico | todo `src/` (lo comprueba `check-config`) | React escapa el texto; el HTML de los marcadores de Leaflet usa `escapeHtml` |
| Datos guardados no confiables | `sanitizePrefs`, `sanitizeFavorites`, `sanitizeTrip`, `importCustomMap`, `useCloudStore.merge` | Lo que sale de localStorage, IndexedDB, archivos importados y la nube se valida igual |
| Archivos del usuario | `avatarImage.ts`, `customMapService.ts` | Tipos permitidos (PNG, JPEG, WebP), tamaño y píxeles máximos; la foto se recodifica en un canvas |
| Sesión | supabase-js, flujo PKCE, `localStorage` → `atlas-cloud:auth` | Se elige localStorage porque una PWA estática no tiene servidor propio para cookies `HttpOnly`; el riesgo está aceptado y mitigado por la CSP (T6) |
| CSRF | — | No aplica: no hay cookies de sesión. La API exige `Authorization: Bearer` |
| Redirecciones de pago | `premium.ts` (`isStripeUrl`) | Solo `checkout.stripe.com` y `billing.stripe.com` |
| Dispositivo compartido | `privacy.ts` (`signOutAndWipe`) | Borra los datos personales locales **antes** de cerrar la sesión |
| Service worker | Workbox (`vite.config.ts`) | Solo guarda teselas y el código de la app; nunca respuestas de Supabase ni de Stripe. La librería de la nube solo se guarda en quien la usa |
| Sincronización | `sync/controller.ts` | No actúa con MFA pendiente, sin Premium ni durante una navegación |

## Supabase Auth

| Control | Configuración |
|---|---|
| Contraseñas | 10 caracteres como mínimo, con letras y dígitos (servidor) |
| Confirmación de correo | obligatoria |
| Cambio de contraseña | `require_current_password` y `secure_password_change` (H-1) |
| Correos | 60 s como mínimo entre envíos al mismo usuario (`max_frequency`); enlaces de 30 min |
| MFA | TOTP opcional; con MFA activado, RLS exige `aal2` en todas las tablas de usuario y en sus archivos (`public.mfa_satisfied()`) |
| Bloqueo por cuenta | hook `audit.hook_password_verification_attempt`: 5 fallos en 15 min → 1 min de bloqueo, que se duplica con cada fallo nuevo (máx. 30 min). Durante el bloqueo se rechaza incluso la contraseña correcta |
| Tokens | Access token de 1 h; rotación de refresh tokens con detección de reutilización (10 s); revocación global |
| Enumeración | El inicio de sesión y la recuperación responden igual. El registro **no** (M-10, abierto) |

## PostgreSQL

| Capa | Detalle |
|---|---|
| Esquemas | `public` (datos del usuario, con RLS); `billing` y `audit` (solo `service_role`); `private` (funciones internas, sin exponer) |
| RLS | Todas las tablas. Políticas permisivas por dueño; para escribir hace falta Premium (`cloud_sync`); políticas **restrictivas** de MFA |
| GRANT | `anon` sin tablas. `authenticated`: `SELECT`, `INSERT` y `DELETE` según la tabla, y `UPDATE` **solo por columnas** editables (M-5) |
| Integridad | `CHECK` (rangos, longitudes, formatos, JSON acotados, rutas atadas al dueño), FKs compuestas, `user_id` inmutable, `version` gestionada por trigger |
| Cuotas | Filas por usuario (trigger) y archivos por usuario (política de Storage) |
| Funciones | `SECURITY DEFINER` solo donde hace falta, siempre con `set search_path = ''`, y `EXECUTE` revocado a `anon`. Sin SQL dinámico concatenado (`check-config` lo vigila) |
| Mantenimiento | `pg_cron`: purga de lápidas (30 días), registros de frecuencia (7 días), eventos de seguridad (180 días) y alertas cada 10 min |

## Storage

| Bucket | Privado | Nombre exigido | Tipos | Tamaño | Cuota | Escribir |
|---|---|---|---|---|---|---|
| `tracks` | sí | `<uid>/<uuid>.(json\|gpx)` | JSON, GPX | 10 MB | 10.050 | dueño con Premium (y AAL2 si tiene MFA) |
| `avatars` | sí | `<uid>/avatar-<id>.(webp\|jpg\|png)` | WebP, JPEG, PNG (sin SVG) | 512 KB | 3 | dueño (y AAL2 si tiene MFA) |

## Stripe y Premium

- Las claves secretas solo existen en los secretos de las funciones.
- Checkout y el portal son páginas de Stripe: Atlas no toca datos de tarjeta.
- Premium solo se concede por el webhook (firma, idempotencia, lectura fresca, sin aplicar datos más viejos) o por la reconciliación con Stripe.
- Una suscripción nunca cambia de dueño sola (L-8).
- El plan lo elige el usuario por nombre; el precio lo fija el servidor.

## API (Edge Functions)

| Control | Implementación |
|---|---|
| Autenticación | JWT verificado por Auth (`requireUser`); correo confirmado; el usuario sale **solo** del token |
| Operaciones sensibles | `requireRecentAuth`: contraseña de menos de 5 min (claim `amr`) y AAL2 si hay MFA |
| Métodos | Solo `POST` (y `OPTIONS` para CORS) |
| Validación | Cuerpo JSON de 4 KB como máximo y de tipo objeto; listas cerradas (plan) |
| Límites | Por usuario y acción en `billing.request_log`, registrando antes de contar |
| CORS | Lista `ALLOWED_ORIGINS` |
| *Timeouts* | Stripe a 10 s, con 2 reintentos |
| Errores | `{ error, message }` sin trazas, SQL ni secretos. El registro interno no guarda `details` |
| SSRF | Ninguna URL procede del cliente |

## Monitorización

- **Eventos (`audit.security_events`):** sin contraseñas, tokens, correos ni IP completas (como mucho la red /24 o /48).
  - Desde las Edge Functions: `rate_limited`, `reauth_required`, `mfa_required`, `account_deleted`, `webhook_invalid_signature`, `webhook_owner_mismatch`, `webhook_processing_failed`, `reconcile_unauthorized`, `checkout_started`, `access_restored`.
  - Desde la base de datos: `login_locked` (hook) y `subscription_status_changed` (trigger).
- **Detección:** las vistas `audit.open_alerts` y `audit.open_alerts_auth` aplican las reglas de abuso, ataques de credenciales, firmas falsas, propiedad en pagos, fallos de webhook y borrados en masa.
- **Alertas:** `audit.raise_alerts()` cada 10 min → `audit.alerts_raised`. Cómo avisar por correo o Slack: ATLAS_INCIDENT_RESPONSE.md.
- **Qué no se registra aquí:** los errores 401 y 403 de PostgREST y de Auth. Están en los registros de Supabase (Log Explorer, con consultas en ATLAS_INCIDENT_RESPONSE.md). La app no envía telemetría propia (privacidad).

## CI/CD

El flujo `.github/workflows/security.yml` se ejecuta en cada push, en cada PR, cada semana y **antes de cada publicación**: `deploy.yml` depende de él. Incluye:

- escáner de secretos (archivos e historial);
- comprobación de la configuración de seguridad;
- oxlint, tipos y pruebas unitarias;
- `npm audit --audit-level=high`;
- compilación con CSP;
- linter de migraciones y pgTAP (RLS);
- integración y pentest;
- e2e de la nube y de la app.

Las acciones van fijadas por SHA y Dependabot avisa cada semana.
