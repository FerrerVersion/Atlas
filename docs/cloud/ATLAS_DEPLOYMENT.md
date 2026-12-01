# Atlas Cloud — Despliegue

Sin las variables de la nube, Atlas se publica exactamente como hasta ahora. Estos pasos son para activarla.

Recomendación:

1. Hazlo primero con Stripe en **modo prueba**.
2. Pasa a modo real solo cuando todo funcione y tengas los textos legales (privacidad y condiciones de venta).

## 0. Desarrollo local (sin cuentas)

```bash
npx supabase start        # pila local: Postgres, Auth, Storage, Functions, Mailpit
npm run stripe:mock       # stripe-mock 0.206.0 (validación oficial de la API de Stripe)
cp supabase/functions/.env.example supabase/functions/.env   # y rellénalo con valores de PRUEBA
npm run dev               # lee .env.development.local (URL y clave anon locales)
```

En `.env.development.local` (no versionado):

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<ANON_KEY de npx supabase status>
```

Herramientas locales:

- **Correos de Auth:** Mailpit, en http://127.0.0.1:54324.
- **Studio:** http://127.0.0.1:54323.

Pruebas:

```bash
npm test
npm run test:db
npm run test:cloud
npm run test:e2e
npm run test:e2e:cloud
```

## 1. Proyecto de Supabase (lo creas tú)

1. Crea el proyecto en https://supabase.com/dashboard. Mejor en la región UE (por ejemplo, Frankfurt) por el RGPD.
2. Vincula y sube las migraciones:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
3. **Authentication → URL Configuration:**
   - Site URL: `https://ferrerversion.github.io/Atlas/`
   - Redirect URLs: `https://ferrerversion.github.io/Atlas/`
4. **Authentication → Providers → Email:**
   - activa «Confirm email»;
   - contraseña mínima de 10 caracteres, con letras y dígitos.
5. **Authentication → SMTP:** configura un proveedor de correo propio. El de Supabase está muy limitado y es solo para pruebas.
6. **API → Exposed schemas:** añade `billing` y `audit`. Solo `service_role` tiene permisos; las pruebas de seguridad lo comprueban.
   - **Authentication → Providers → Email:** activa «Secure password change» y «Require current password»; deja 60 s como mínimo entre correos.
   - **Authentication → Multi-Factor:** activa TOTP.
   - **Authentication → Hooks:** activa «Password verification attempt» → `audit.hook_password_verification_attempt` (bloqueo por cuenta). Según el plan de Supabase puede no estar disponible; si no lo está, activa el CAPTCHA.
   - **Authentication → Attack Protection:** CAPTCHA (Turnstile o hCaptcha, con una cuenta del proveedor) y revisión de los límites por IP.
   - **Lista completa:** [ATLAS_SECURITY_CHECKLIST.md](../security/ATLAS_SECURITY_CHECKLIST.md).
7. **Database → Extensions:** comprueba que `pg_cron` está activa. La migración 000500 programa la purga diaria.

## 2. Stripe en modo prueba (lo creas tú)

1. Crea el producto «Atlas Premium» con dos precios recurrentes en EUR:
   - 3,99 €/mes;
   - 29,99 €/año.

   Apunta sus **Price IDs** (`price_…`).
2. **Customer portal** (Settings → Billing → Customer portal): permite cancelar, cambiar entre los dos precios, actualizar el método de pago y ver facturas.
3. **Webhook** (Developers → Webhooks):
   - endpoint: `https://<ref>.supabase.co/functions/v1/stripe-webhook`;
   - eventos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` e `invoice.payment_failed`;
   - apunta el **signing secret** (`whsec_…`).
4. Si vas a cobrar impuestos con Stripe Tax, actívalo y pon `STRIPE_AUTOMATIC_TAX=true`.

## 3. Secretos y funciones

Crea `supabase/functions/.env.production` a partir de `.env.example`. Este archivo **no se sube a git**: `.gitignore` ya lo excluye. Después:

```bash
npx supabase secrets set --env-file supabase/functions/.env.production
npx supabase functions deploy create-checkout-session create-customer-portal get-entitlements sync-subscription delete-account
npx supabase functions deploy stripe-webhook --no-verify-jwt
```

El webhook no lleva JWT de Supabase: se autentica con la firma de Stripe.

Valores:

- `SITE_URL=https://ferrerversion.github.io/Atlas`
- `ALLOWED_ORIGINS=https://ferrerversion.github.io`
- `RECONCILE_SECRET`: una cadena aleatoria larga, generada por ti.
- Deja vacías las variables `STRIPE_API_*`: son solo para las pruebas locales.

Comprueba el CORS en producción:

```bash
curl -s -i -X OPTIONS https://<ref>.supabase.co/functions/v1/get-entitlements -H "Origin: https://evil.example" | grep -i access-control-allow-origin
```

Debe responder con tu origen, no con `https://evil.example`.

## 4. Reconciliación programada (recomendada)

Programa una llamada diaria a `sync-subscription` con la cabecera `x-reconcile-secret: <RECONCILE_SECRET>` y el cuerpo `{"page": 0}`. Repítela mientras la respuesta traiga `next_page`. Puede hacerse desde:

- un «Cron» de Supabase con `pg_net`, guardando el secreto en Vault;
- o un flujo programado de GitHub Actions, con el secreto en *Actions secrets*.

## 5. Publicar la app

En GitHub → Settings → Secrets and variables → Actions → **Variables** (no secrets: son públicas):

| Variable | Valor |
|---|---|
| `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | clave anon (o *publishable*) del proyecto |
| `VITE_PREMIUM_PRICE_MONTHLY` | `3,99 €` (opcional) |
| `VITE_PREMIUM_PRICE_YEARLY` | `29,99 €` (opcional) |

El flujo `.github/workflows/deploy.yml` ya las pasa a la compilación. Sin ellas, la nube no aparece.

## 6. Antes de cobrar de verdad

- Prueba completa en modo prueba:
  - registro;
  - sincronización en dos dispositivos;
  - compra con la tarjeta de prueba `4242 4242 4242 4242`;
  - renovación (Test clocks);
  - pago fallido (`4000 0000 0000 0341`);
  - cancelación;
  - restaurar acceso;
  - eliminar la cuenta.
- Textos legales:
  - política de privacidad (qué se guarda, dónde, cuánto tiempo y cómo exportar o borrar);
  - condiciones de venta y derecho de desistimiento (UE);
  - datos del responsable.
- Cambia a las claves `sk_live_…`, los Price IDs reales y el webhook real.

## Mantenimiento

- **Lápidas y registros.** Se purgan solos (`atlas-purge-deleted`, a las 03:17 UTC).
- **Webhooks fallidos.** Consulta `select * from billing.billing_webhook_events where status = 'failed'`. Stripe los reintenta solo, y la reconciliación lo cubre.
- **Migraciones nuevas.** Añade un archivo en `supabase/migrations/` y un test pgTAP, y ejecuta `npx supabase db push`.
