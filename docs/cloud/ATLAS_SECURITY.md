# Atlas Cloud — Seguridad

> Auditoría completa, modelo de amenazas, pentest y respuesta a incidentes: ver [docs/security/](../security/). Este documento resume los controles de la nube.

## Modelo

- El navegador es territorio del usuario y no es de fiar: todo lo que envía se valida en el servidor.
- Lo que el navegador **muestra** puede venir de una caché. Lo que **concede** acceso lo deciden siempre Postgres (RLS) o las Edge Functions.

## Secretos

| Valor | Dónde vive | Nunca en |
|---|---|---|
| URL del proyecto y clave **anon** | variables `VITE_*`, compiladas en el JavaScript; son públicas por diseño | — |
| `service_role` | inyectada por Supabase en las Edge Functions | navegador, repositorio |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RECONCILE_SECRET`, Price IDs | secretos de las Edge Functions (`supabase secrets set`) | navegador, repositorio |

- `.gitignore` excluye `.env*` (salvo `.env.example`), `supabase/functions/.env*` (salvo el ejemplo) y `supabase/.temp`.
- Los archivos locales de prueba solo contienen las claves de demostración de la CLI y valores aleatorios locales.

## Base de datos

- **RLS activado en todas las tablas** de `public`. Hay una prueba que falla si alguna tabla no lo tiene.
- **GRANT/REVOKE mínimos**, además de RLS:
  - `anon` no tiene ningún permiso sobre tablas;
  - `authenticated` no puede borrar perfiles (solo a través de la eliminación de la cuenta);
  - el perfil de velocidades no se edita: se reemplaza por la RPC;
  - la purga es solo de `service_role`.
- **Políticas:**
  - leer: solo lo propio;
  - crear o modificar: lo propio **y** con `cloud_sync` (Premium), salvo el perfil y el avatar;
  - sin Premium solo se permite marcar como borrado (`deleted_at`) y borrar;
  - leer, exportar y borrar se permite siempre: los datos son del usuario aunque Premium termine.
- **Esquema `billing`:**
  - sin `USAGE` para `anon` ni para `authenticated` (error 42501, comprobado con pgTAP y por HTTP);
  - RLS activado y sin políticas: solo `service_role` lo usa.
  - Se expone en la API (`api.schemas`) **únicamente** para que las Edge Functions lo lean con `service_role`.
- **Integridad:**
  - `user_id` inmutable y FKs compuestas, para que no se pueda colgar datos de un recorrido o vehículo ajeno;
  - `CHECK` de rangos, longitudes y formatos (rutas de Storage, ids de Stripe, colores, JSON acotados);
  - cuotas por usuario.
- Las funciones `security definer` llevan `set search_path = ''` y tienen el `EXECUTE` revocado a `public` y `anon`.

## Edge Functions

- **Identidad.** El usuario sale **solo** del JWT (`auth.getUser(token)`) y debe tener el correo confirmado. Ninguna función acepta un `user_id` en el cuerpo.
- **Validación.** Cuerpo JSON de 4 KB como máximo y de tipo objeto. El plan solo puede ser `monthly` o `yearly`. Precio, URLs de vuelta y cliente de Stripe los decide el servidor.
- **Límites de frecuencia** (`billing.request_log`):
  - checkout: 10 por hora;
  - portal: 20 por hora;
  - restaurar: 5 cada 10 minutos;
  - eliminar la cuenta: 3 por hora.
- **Webhook:**
  - firma verificada con el cuerpo **original** y una tolerancia de 300 s;
  - idempotente por `event.id`;
  - lee la suscripción fresca de Stripe;
  - no aplica datos más viejos que los guardados;
  - responde 500 si falla, para que Stripe reintente.
- **CORS.** Solo los orígenes de `ALLOWED_ORIGINS`.
  - La pasarela **local** de Supabase (Kong) añade su propio `*`, así que la prueba consulta la función directamente dentro de la red Docker.
  - En Supabase alojado se respeta la cabecera de la función. Hay que comprobarlo tras el despliegue (ver ATLAS_DEPLOYMENT.md).
- **Errores.** El cliente recibe un mensaje sin detalles internos y el operador tiene el detalle en los registros.

## Pagos

- Atlas no ve datos de tarjeta: Checkout y el portal son páginas de Stripe.
- Volver de Checkout **no** concede Premium. La app espera a que el servidor lo confirme; hay una prueba e2e que lo comprueba.

## Cliente

- **Sesión.** Se guarda en localStorage (`atlas-cloud:auth`) con flujo **PKCE**, y la URL se limpia tras procesar los enlaces.
- **Contraseñas.** Al menos 10 caracteres, con letras y números. Se comprueba en el cliente, para dar un mensaje claro, y en Auth (`password_requirements`).
- **Lo que llega de la nube** se valida con los mismos saneadores que los datos locales (`sanitizePrefs`, `sanitizeFavorites`, `sanitizeTrip`). Un archivo dañado se descarta y se avisa.
- **Service worker.** No guarda en caché respuestas de Supabase ni de Stripe: solo teselas y el código de la app. El código de la nube se guarda únicamente en quien lo usa.

## Límites honestos

- **Exportar GPX** se genera en el dispositivo. El permiso `gpx_export` lo calcula el servidor, pero la comprobación final ocurre en el navegador: alguien que modifique la app podría saltársela. Se acepta así porque el GPX se hace con datos que ya son suyos y en su dispositivo; no da acceso a nada ajeno ni a recursos del servidor.
- **Permisos sin conexión.** La interfaz recuerda los últimos permisos del **mismo** usuario durante 3 días como máximo. No autorizan nada en la nube: allí todo se vuelve a comprobar.
- **CSP.** GitHub Pages no permite cabeceras propias. Si se añade una CSP en `<meta>`, `connect-src` debe incluir la URL de Supabase.
