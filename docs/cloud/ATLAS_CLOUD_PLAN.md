# Atlas Cloud — Fase 1: diagnóstico y plan

Estado del repositorio auditado: rama `main`, commit `177e067` (1 de diciembre de 2026).

## 1. Diagnóstico

### Frontend

- React 19 + TypeScript 7 (estricto) + Vite 8 + Tailwind 4.
- Enrutado con react-router (`/` y `/custom`).
- PWA con Workbox: precarga la app; teselas en caché 14 días.
- Publicada como sitio **estático en GitHub Pages** (`.github/workflows/deploy.yml`). No hay servidor propio ni cabeceras HTTP configurables.
- Estado global con **Zustand 5**:
  - `useAppStore`: preferencias y datos persistentes, más el estado de la sesión;
  - `useNavStore`: GPS, avance y detección de movimiento; nunca se persiste;
  - `useRallyStore`: la sesión de recorrido y el informe abierto.
- Capas: `components/` → `hooks/` (orquestadores sin interfaz) → `store/` → `features/` (TypeScript puro) → `utils/`.

### Almacenamiento local actual (todo en el dispositivo)

| Dónde | Clave o almacén | Qué guarda | Notas para la nube |
|---|---|---|---|
| localStorage | `atlas-nav:prefs` (Zustand `persist` v1, validado por `sanitizePrefs`) | ajustes (tema, modo, `navPrefs`, Rally), `profile` (id, nombre, fechas, `hasPhoto`), `favorites[]`, `showFavorites`, `history[]` (≤ 25), `lastView` | Los ajustes **no tienen marca de tiempo**. Los ids de favoritos son `f…`, no UUID |
| IndexedDB `atlas-nav/kv` | caché con caducidad (`utils/storage.ts`) | respuestas de Overpass y **mapas personalizados** (`customMapService`) | La caché no se sincroniza |
| IndexedDB `atlas-rally/trips` | `index`, `trip:<id>`, `draft`, `draft:N` | Historial Rally: estadísticas, perfil de velocidades, trazado simplificado (≤ 2.000 puntos), ruta planificada y el borrador por bloques | Ids `t…`, no UUID |
| IndexedDB `atlas-profile/kv` | `avatar` | foto de perfil (Blob 256 × 256, ≤ 120 KB) | — |
| Memoria | `useNavStore`, `useRallyStore` | GPS, movimiento y sesión en curso | La nube nunca escucha esto |

Todos los datos guardados se validan al cargarlos. Los borrados locales son definitivos y **no dejan marca** de que algo se borró.

### Integraciones externas

Solo servicios públicos de mapas: OSM, Esri y OpenTopoMap (teselas), Overpass, Photon y Nominatim.

**No hay** backend, autenticación, pagos ni analítica, y no existe ninguna variable de entorno de la app. El `.gitignore` ya excluye `.env` y `*.local`.

### Dependencias

14 de ejecución; ninguna de nube. Para este proyecto harían falta:

- **`@supabase/supabase-js`** en el frontend. Es imprescindible para Auth, la base de datos y Storage. Se cargaría **solo cuando el usuario abre Cuenta, Sincronización o Premium**, así que quien no tiene cuenta no descarga nada nuevo.
- **`stripe`** (vía `npm:` en Deno), solo dentro de las Edge Functions, nunca en el navegador.
- **`supabase`** (la CLI, como dependencia de desarrollo) para migraciones, la pila local y las pruebas SQL.
- **No hace falta Stripe.js**: Checkout se abre con la URL que devuelve el servidor.

### Entorno de este equipo

- Docker 28 activo.
- No hay Supabase CLI, Deno, la CLI de Stripe ni `psql`. Todo puede ejecutarse con `npx supabase` y contenedores: Postgres, GoTrue, Storage, el runtime de las Edge Functions y `stripe-mock`.

## 2. Riesgos de la migración

1. **Identificadores no UUID** (`f…` y `t…`). Cada entidad local recibirá un `cloud_id` UUID estable y un `client_id` con el id original. En la base de datos, `unique (user_id, client_id)` hace que la migración sea **idempotente** y no duplique nada.
2. **Ajustes sin `updated_at`.** Hay que añadir marcas de tiempo y versión antes de sincronizar; si no, una copia antigua podría pisar una nueva.
3. **Borrados sin tombstone.** La capa de sincronización registrará los borrados en la cola local; si no, un borrado se «resucitaría» al bajar los datos.
4. **Persistencia de Zustand v1.** El cambio de formato necesita una migración local, `version: 2`. Nunca debe perder datos, y hay pruebas de preferencias dañadas que lo cubren.
5. **GitHub Pages es estático.** El frontend solo puede llevar la **URL y la clave pública (anon)** de Supabase, puestas al compilar mediante variables de GitHub Actions. Todo lo secreto vive en los secretos de las Edge Functions. Como no hay cabeceras propias, la CSP solo puede ir en un `<meta>`.
6. **Service worker.** Hay que asegurarse de que Workbox nunca guarde en caché las respuestas de Supabase ni de Stripe. Hoy solo guarda teselas; se añadirá una prueba.
7. **Peso inicial de la app.** `supabase-js` y las pantallas de nube se cargarán de forma diferida, y la navegación no cambia.
8. **Datos que no existen en Atlas.** La tabla **`vehicles`** que pide el prompt no corresponde a ninguna función actual. Hay que decidir si se crea solo el esquema o la función completa (ver decisiones).
9. **Obligaciones legales de vender suscripciones en la UE** (no son de código, pero bloquean el lanzamiento):
   - términos y política de privacidad;
   - derecho de desistimiento de 14 días en contenido digital;
   - IVA (OSS, Stripe Tax);
   - datos fiscales en Stripe;
   - derechos del RGPD (exportación y supresión, que sí se implementan).

## 3. Arquitectura propuesta (resumen)

```
PWA (GitHub Pages)                              Supabase (proyecto)
┌──────────────────────────────┐   HTTPS + JWT  ┌────────────────────────────────────────┐
│ Atlas actual (local-first)   │───────────────▶│ Auth (email, confirmación, recuperación)│
│  · localStorage / IndexedDB  │                │ Postgres + RLS (por user_id)            │
│ Capa nube (carga diferida)   │                │ Storage privado: tracks/{uid}/…, avatars│
│  · supabase-js (anon key)    │                │ Edge Functions (secretos solo aquí):    │
│  · cola de sincronización    │                │   create-checkout-session               │
│    (IndexedDB atlas-sync)    │                │   stripe-webhook (firma + idempotencia) │
│  · entitlements (solo lectura)│               │   create-customer-portal                │
└──────────────────────────────┘                │   get-entitlements · sync-subscription  │
                                                └──────────────┬─────────────────────────┘
                                                               │ claves secretas
                                                         Stripe (Checkout, Billing, Portal)
```

- **Fuente de verdad del Premium:** la tabla `subscriptions`. Solo la escriben las Edge Functions con `service_role`, a partir de los eventos firmados de Stripe y de la reconciliación. El cliente **solo puede leer** sus derechos, mediante la vista `entitlements` o `get-entitlements`. La redirección de Checkout no concede nada.
- **Sincronización:**
  - una cola de operaciones en IndexedDB (`atlas-sync`), con cambios por entidad, `updated_at` y `version`;
  - los borrados son *tombstones* (`deleted_at`);
  - la regla de conflicto es «gana la versión más alta»; si dos cambios parten de la misma versión, se conserva la del servidor y la local se guarda como conflicto visible.
  - Nunca se escribe en la nube por cada lectura del GPS: los recorridos se suben **al guardarlos**, con el trazado como archivo en Storage.
- **Migración de los datos locales:**
  - es explícita, con vista previa de lo que se subirá;
  - es idempotente gracias a `client_id`;
  - se verifica antes de marcar nada como migrado;
  - **nunca borra los datos locales**.

## 4. Plan por fases (y cómo se verifica cada una)

| Fase | Entrega | Pruebas que deben pasar antes de seguir |
|---|---|---|
| 2 | `supabase/` (`config.toml`), migraciones versionadas: las 10 tablas, UUID, claves foráneas, índices, `updated_at` por *trigger*, borrado lógico y purga | `supabase db reset` limpio; pruebas pgTAP de esquema |
| 3 | RLS en todas las tablas, `REVOKE` y `GRANT` explícitos, tablas de facturación sin acceso del cliente, *buckets* privados con políticas por `uid` | pgTAP: usuario A ≠ B, `anon` sin acceso y Storage cruzado denegado |
| 4 | Auth opcional (registro, inicio de sesión, salida, recuperación, confirmación, sesión restaurada); la app sin cuenta, intacta | Integración contra la Auth local (correo de prueba en Inbucket) y e2e sin cuenta |
| 5 | Repositorios en la nube, cola local, reintentos, detección de conexión, conflictos y sincronización manual o desactivada | Unitarias (cola y conflictos) e integración sin conexión, contra la pila local |
| 6 | Migración local → cuenta (vista previa, idempotente, verificación y reintento) | Migrar dos veces = mismos datos; un fallo a mitad se reanuda sin duplicar |
| 7 | Edge Functions de Stripe: Checkout, webhook (firma con el cuerpo original, idempotencia por `event.id`), portal y reconciliación | Contra `stripe-mock` y eventos firmados con un secreto de prueba: duplicados, pago fallido, cancelación, renovación, vencida |
| 8 | Entitlements centralizados; las operaciones protegidas se revalidan en el servidor | Pruebas de función y de RLS sobre las operaciones Premium |
| 9 | Pantallas: Cuenta, Perfil en la nube, Sincronización y Premium (planes, compra, estado, gestionar, restaurar), sin interrumpir la navegación | e2e con la pila local |
| 10 | `ATLAS_*.md`, `.env.example`, optimización y despliegue documentado | Todo el conjunto, con el resultado real |

**Lo que no puedo hacer yo:** crear la cuenta de Supabase ni la de Stripe, ni introducir claves secretas. Todo se puede construir y probar **en local, sin ninguna cuenta**:

- la pila local de Supabase en Docker;
- `stripe-mock` y eventos firmados con un secreto de prueba;
- correos de prueba en Inbucket.

Para publicarlo hace falta que tú crees el proyecto y la cuenta en modo prueba y pongas los secretos con la CLI. Lo dejaré documentado paso a paso en `ATLAS_DEPLOYMENT.md`.

## 5. Decisiones que dependen de ti

1. **Descargas:** la CLI de Supabase (dependencia de desarrollo) y las imágenes Docker de la pila local y de `stripe-mock`, unos 3–4 GB.
2. **Cuentas:** hacerlo todo en local primero, o usar ya un proyecto de Supabase y una cuenta de Stripe en modo prueba si los tienes.
3. **Qué es Premium:** si todo lo que Atlas hace hoy sigue gratis (Premium = nube y funciones nuevas), o si alguna función actual pasa a tener límites en el plan gratuito.
4. **Vehículos:** la tabla `vehicles` no corresponde a ninguna función de Atlas. Puede quedar solo el esquema o hacerse la función completa.

### Decisiones tomadas (1 de diciembre de 2026)

1. **Descargas:** sí. La CLI de Supabase se instala como dependencia de desarrollo y se usan las imágenes Docker de la pila local y de `stripe-mock`.
2. **Cuentas:** todo en local primero. La publicación (proyecto de Supabase, Stripe en modo prueba y secretos) la hace el propietario siguiendo `ATLAS_DEPLOYMENT.md`.
3. **Premium:** no se recorta nada de lo actual. Todo lo de hoy sigue gratis y sin cuenta. Premium añade la sincronización en la nube, la exportación GPX, las analíticas avanzadas y las futuras funciones Pro.
4. **`vehicles`:** solo el esquema (tabla, RLS y pruebas), sin pantallas.

## Cambios respecto al plan (al implementarlo)

- **Sin migración `persist` v2.** No hizo falta cambiar el formato local. Las versiones, marcas de tiempo y referencias de la nube viven aparte, en `atlas-sync/state` (IndexedDB, por usuario). El id local sigue siendo el `client_id`. Riesgo 4 eliminado.
- **Ajustes sin `updated_at` local.** Se guarda la hora del último cambio en `atlas-cloud:settings-at` y una huella del contenido para detectar cambios reales (riesgo 2).
- **Esquema `billing` expuesto a la API solo para `service_role`.** Las Edge Functions lo necesitan. `anon` y `authenticated` siguen sin `USAGE` (comprobado). Hay que replicarlo en producción (ver ATLAS_DEPLOYMENT.md).
- **Exportación GPX nueva.** No existía; se ha creado como función Premium (riesgo: la comprobación final es en el cliente, documentada en ATLAS_SECURITY.md).
- **Pruebas de Stripe.** stripe-mock (oficial) valida cada llamada, y un servidor de pruebas con estado permite probar los cambios de suscripción, que stripe-mock no guarda.
