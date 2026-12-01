# Atlas — Lista de comprobación antes de cada lanzamiento

Marca cada punto. Si uno **crítico** o **alto** no se cumple, no se publica, salvo con una excepción escrita y aprobada (motivo, riesgo, fecha límite).

## Automático (flujo «Seguridad», bloquea la publicación)

- [ ] El flujo **Seguridad** está en verde en el commit que se publica: `deploy.yml` lo exige.
- [ ] Sin secretos en los archivos ni en el historial (`scan-secrets --history`).
- [ ] Configuración de seguridad correcta (`check-config`).
- [ ] Sin vulnerabilidades altas ni críticas (`npm audit --audit-level=high`). Las moderadas están revisadas en la auditoría (M-9).
- [ ] Lint, tipos, pruebas unitarias y compilación con CSP.
- [ ] Linter de migraciones y pgTAP (RLS, Storage, endurecimiento).
- [ ] Integración y pentest automatizado: `M-10` como único fallo esperado.
- [ ] e2e de la app (navegación y offline) y de la nube.

## Manual: código y cambios

- [ ] ¿Tablas nuevas? RLS activado, políticas por dueño, `UPDATE` por columnas, cuota y una prueba pgTAP de aislamiento.
- [ ] ¿Funciones SQL nuevas? Sin SQL concatenado; si son `SECURITY DEFINER`, con `search_path = ''` y sin `EXECUTE` para `anon`.
- [ ] ¿Edge Functions nuevas? `requireUser`, validación del cuerpo, límite de frecuencia, solo `POST`, errores genéricos y eventos de seguridad. Para operaciones irreversibles, `requireRecentAuth`.
- [ ] ¿Servicios externos nuevos? Añadidos a `csp.config.ts` (la prueba de CSP avisa).
- [ ] ¿Algún dato del usuario en HTML? Escapado; nada de `dangerouslySetInnerHTML`.
- [ ] ¿Variables nuevas? Las `VITE_` solo pueden ser públicas; los secretos, en los secretos de las funciones.

## Manual: producción (Supabase)

- [ ] Migraciones aplicadas (`npx supabase db push`) y `npx supabase test db` en verde contra **staging**.
- [ ] Authentication:
  - Site URL y redirecciones **solo** las públicas (sin `localhost`);
  - confirmación de correo activada;
  - contraseña de 10 caracteres o más con letras y dígitos;
  - *Secure password change* y *Require current password* activados;
  - MFA TOTP activado;
  - SMTP propio.
- [ ] Authentication → Hooks → **Password verification attempt** → `audit.hook_password_verification_attempt`.
  - Si el plan no lo incluye, anótalo como riesgo y activa el CAPTCHA.
- [ ] Authentication → Rate limits revisados (inicios de sesión y registros por IP; correos).
- [ ] CAPTCHA (Turnstile o hCaptcha) activado, o la excepción M-3/M-10 aprobada.
- [ ] API → Exposed schemas: `public`, `graphql_public`, `billing` y `audit`. Comprueba que un usuario recibe 403 en ellos:
  ```bash
  curl -s https://<ref>.supabase.co/rest/v1/subscriptions -H "apikey: <anon>" -H "Accept-Profile: billing"
  ```
- [ ] GraphQL desactivado (o sin acceso para `anon`).
- [ ] `pg_cron` con `atlas-purge-deleted`, `atlas-raise-alerts` y `atlas-purge-audit`:
  ```sql
  select jobname, schedule from cron.job;
  ```
- [ ] Aviso de alertas configurado (*Database Webhook* sobre `audit.alerts_raised`).
- [ ] Copias de seguridad activas y una restauración de prueba hecha en los últimos 3 meses.
- [ ] Security Advisor del panel de Supabase sin errores.

## Manual: Stripe

- [ ] Webhook con los 6 eventos y el secreto en los secretos de la función.
- [ ] Claves `sk_live` solo en los secretos; claves restringidas si es posible.
- [ ] Portal de cliente configurado; Radar activado.
- [ ] Prueba completa en modo test: compra, renovación, impago, cancelación, restauración y eliminación de la cuenta.

## Manual: Edge Functions

- [ ] CORS en producción: con `Origin: https://evil.example` **no** se devuelve ese origen (comando en ATLAS_DEPLOYMENT.md).
- [ ] Sin `STRIPE_API_*` en producción (son solo para las pruebas locales).
- [ ] El webhook está desplegado con `--no-verify-jwt`; las demás funciones, con verificación JWT.

## Manual: publicación

- [ ] `dist/index.html` lleva la CSP y `connect-src` incluye la URL real de Supabase.
- [ ] La app incrustada en un iframe muestra el aviso.
- [ ] Hay una prueba rápida en el móvil real (iOS y Android): iniciar sesión, MFA, sincronizar y navegar sin conexión.

## Periódico

- [ ] Cada semana: revisar las PR de Dependabot y las alertas sin reconocer.
- [ ] Cada trimestre: revisar `audit.open_alerts`, rotar `RECONCILE_SECRET` y probar una restauración.
- [ ] Cada año, o antes de crecer: auditoría de seguridad **humana e independiente**.
