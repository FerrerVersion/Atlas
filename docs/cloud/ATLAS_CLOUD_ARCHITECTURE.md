# Atlas Cloud — Arquitectura

Atlas Cloud añade a Atlas tres cosas **opcionales**:

- una cuenta;
- la copia y sincronización en la nube;
- Atlas Premium.

Todo lo que existía sigue igual: funciona sin cuenta, sin conexión y con los datos en el dispositivo.

## Principios

1. **Local-first.** La app nunca espera a la red. IndexedDB y localStorage siguen siendo la fuente de la verdad en cada dispositivo. La nube es una copia que se sincroniza.
2. **Nada sin consentimiento.**
   - No se crean cuentas solas.
   - Nada se sube hasta que el usuario activa la sincronización y ve antes qué se va a subir.
   - Cerrar sesión o eliminar la cuenta nunca borra datos locales.
3. **El servidor es la autoridad.**
   - Premium solo lo conceden el webhook firmado de Stripe y la reconciliación, nunca el navegador.
   - RLS y las Edge Functions vuelven a comprobarlo todo.
4. **Coste cero para quien no lo usa.**
   - `supabase-js` (216 kB) se descarga solo con una sesión guardada o al abrir «Cuenta y nube».
   - No está en la carga inicial ni en la precarga del service worker.
5. **Nunca durante la conducción.**
   - No se sincroniza durante una navegación ni con un recorrido Rally grabando.
   - El panel de la cuenta solo se abre a petición del usuario.

## Piezas

```
Navegador (PWA, GitHub Pages)                       Supabase                                Stripe
┌──────────────────────────────┐   HTTPS + JWT    ┌───────────────────────────────┐        ┌──────────┐
│ React · Zustand · IndexedDB  │ ───────────────► │ PostgREST ─► Postgres (RLS)    │        │ Checkout │
│  features/cloud/             │                  │   public.*   (datos usuario)   │        │ Portal   │
│   boot · auth · premium      │ ───────────────► │   billing.*  (solo servidor)   │        │ Billing  │
│   sync/ engine · controller  │                  │ Storage (tracks/, avatars/)    │        └────┬─────┘
│   privacy                    │ ───────────────► │ Auth (correo + contraseña)     │             │ webhook
│  components/cloud/           │                  │ Edge Functions (Deno) ◄────────┼─────────────┘ firmado
└──────────────────────────────┘ ◄── redirección ─│  checkout · portal · webhook   │
                                                   │  entitlements · sync · delete  │
                                                   └───────────────────────────────┘
```

### Frontend (`src/`)

| Archivo | Qué hace |
|---|---|
| `features/cloud/config.ts` | Configuración pública: URL, clave anon y precios mostrados, todo por variables `VITE_*`. Sin ellas, la nube está desactivada. |
| `features/cloud/client.ts` | Cliente de Supabase cargado bajo demanda: sesión persistente, PKCE y `callFunction`. |
| `features/cloud/boot.ts` | Arranca la nube solo si hay sesión guardada o se vuelve de un enlace de correo o del pago, y limpia la URL. |
| `features/cloud/auth.ts` | Registro con consentimiento, inicio de sesión, cierre, recuperación, cambio de contraseña, permisos y eliminación de la cuenta. |
| `features/cloud/premium.ts` | Checkout, portal, «Restaurar acceso», espera de la confirmación tras pagar y revalidación de permisos. |
| `features/cloud/privacy.ts` | Exportación de los datos de la nube (RGPD). |
| `features/cloud/sync/mappers.ts` | Conversión entre datos locales y filas (pura y probada). |
| `features/cloud/sync/engine.ts` | Motor de sincronización: cola, versiones, conflictos, lápidas y cursores. |
| `features/cloud/sync/appLocal.ts` | Datos reales de Atlas para el motor y detección de cambios, sin ecos. |
| `features/cloud/sync/controller.ts` | Cuándo sincronizar: red, visibilidad, Premium, sin navegación y reintentos. |
| `features/cloud/sync/migration.ts` | Vista previa, activación, desactivación y comprobación de la primera subida. |
| `features/rally/gpx.ts` | Exportación GPX 1.1 (Premium). |
| `store/useCloudStore.ts` | Estado de la nube en el dispositivo: preferencias y la caché de permisos, que solo sirve para la interfaz. |
| `components/cloud/*` | Pantallas: Cuenta, Perfil en la nube, Sincronización, Premium, Privacidad. |

### Backend (`supabase/`)

| Ruta | Qué hace |
|---|---|
| `migrations/000100_core_schema.sql` | Tablas de usuario, triggers de versión y cuotas. |
| `migrations/000200_billing_schema.sql` | Esquema `billing` (privado) y cálculo de permisos. |
| `migrations/000300_rls_grants.sql` | GRANT/REVOKE, RLS, RPCs (`save_rally_session`, `export_my_data`, …) y purga. |
| `migrations/000400_storage.sql` | Buckets privados `tracks` y `avatars` con políticas por carpeta de usuario. |
| `migrations/000500_maintenance_jobs.sql` | Purga diaria con `pg_cron`. |
| `functions/*` | `create-checkout-session`, `stripe-webhook`, `create-customer-portal`, `get-entitlements`, `sync-subscription`, `delete-account`. |
| `functions/_shared/billing.ts` | Lógica de facturación pura (estados → acceso), compartida y probada en Node. |
| `tests/database/*.test.sql` | pgTAP: esquema, RLS, Storage y mantenimiento. |

## Flujos

- **Arranque.** `main.tsx` importa `boot.ts` de forma diferida.
  - Sin sesión ni enlace: no hace nada; ninguna petición a la nube (hay una prueba e2e de esto).
  - Con sesión: se restaura y empiezan la sincronización y la revalidación de permisos.
- **Cuenta.** Registro con correo, contraseña y una casilla de consentimiento.
  - Se envía un correo de confirmación, y el enlace vuelve a `#cuenta` con un código PKCE.
  - La recuperación de contraseña usa el mismo mecanismo.
  - Eliminar la cuenta pide la contraseña y escribir «ELIMINAR». Lo hace el servidor: cancela Stripe, borra los archivos y borra la cuenta, con todas sus filas en cascada.
- **Sincronización.** Ver [ATLAS_SYNC.md](ATLAS_SYNC.md).
- **Premium.** Ver [ATLAS_PREMIUM.md](ATLAS_PREMIUM.md).

## Pruebas

| Comando | Qué prueba | Necesita |
|---|---|---|
| `npm test` | Unitarias e integración de la app (jsdom), incluida la nube: arranque, credenciales, conversión de datos, detección de cambios, caché de permisos y GPX | — |
| `npm run test:db` | pgTAP: esquema, restricciones, RLS con usuarios suplantados, GRANT/REVOKE, Storage y purga | `npx supabase start` |
| `npm run test:cloud` | Motor de sincronización con dos «dispositivos» contra Supabase real, y Edge Functions de pago con firmas reales | pila local + `npm run stripe:mock` |
| `npm run test:e2e` | e2e de siempre (escritorio y móvil, sin nube) | — |
| `npm run test:e2e:cloud` | e2e de la cuenta, la migración y Premium en el navegador | pila local + `npm run stripe:mock` |

Ninguna prueba usa cuentas reales ni pagos reales:

- los correos llegan a Mailpit;
- Stripe se sustituye por un servidor de pruebas con estado, que valida cada escritura contra `stripe-mock`, la implementación oficial de Stripe basada en su OpenAPI.
