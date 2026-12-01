# Atlas Premium

## Qué es

- **Todo lo que Atlas ya hacía sigue gratis y sin cuenta.**
- Premium **añade**:
  - copia y sincronización en la nube;
  - exportar recorridos en GPX;
  - historial en la nube sin límite;
  - futuras funciones Pro (Rally Pro, análisis avanzado, mapas avanzados y planificación avanzada), marcadas como «próximamente» en la interfaz.

## Precios

| Plan | Precio mostrado por defecto | Variable (texto) | Precio real (servidor) |
|---|---|---|---|
| Mensual | 3,99 € al mes | `VITE_PREMIUM_PRICE_MONTHLY` | `STRIPE_PRICE_MONTHLY` (Price ID) |
| Anual | 29,99 € al año (−37 %) | `VITE_PREMIUM_PRICE_YEARLY` | `STRIPE_PRICE_YEARLY` (Price ID) |

- Ningún componente tiene precios ni Price IDs escritos.
- El navegador solo envía `plan: "monthly" | "yearly"` y el servidor pone el precio.
- Si cambias el precio en Stripe, cambia también el texto mostrado.
- Opcional: `STRIPE_TRIAL_DAYS` (de 0 a 30) y `STRIPE_AUTOMATIC_TAX` (Stripe Tax).

## Permisos (entitlements)

Los calcula **el servidor**:

- Si `billing.entitlements_for(uid)` encuentra una suscripción con acceso, devuelve todos: `cloud_sync`, `rally_pro`, `advanced_analytics`, `unlimited_history`, `gpx_export`, `advanced_maps` y `advanced_route_planning`.
- La app los pide con `my_entitlements()` y `my_subscription()`:
  - al iniciar sesión;
  - al volver a la app (si han pasado 10 min);
  - cada 30 min;
  - tras pagar.
- RLS y Storage exigen `cloud_sync` en cada escritura.

## Estados de Stripe → acceso

| Estado | Acceso | Qué ve el usuario |
|---|---|---|
| `active` | sí, hasta el fin del periodo (+1 día de margen) | «Activa · se renueva el …» |
| `active` con `cancel_at_period_end` | sí, hasta el fin del periodo | «Cancelada: Premium hasta el …» |
| `trialing` | sí | «En periodo de prueba hasta el …» |
| `past_due` (pago fallido, Stripe reintenta) | sí, hasta 3 días después del fin del periodo | «Pago pendiente: actualiza tu método de pago» |
| `unpaid` | no | «Pago fallido: suscripción suspendida» |
| `incomplete` / `incomplete_expired` | no | «Pago sin completar» / «El pago no se completó a tiempo» |
| `canceled` (inmediata o al terminar) | no | «Cancelada» |
| `paused` | no | «En pausa» |

## Flujos

1. **Compra.** «Suscribirme» → `create-checkout-session` → página de Stripe Checkout.
   - El servidor comprueba la sesión y el correo confirmado.
   - Elige el Price ID y crea o reutiliza el cliente de Stripe (idempotente).
   - Rechaza con 409 si ya tiene Premium.
   - Las URLs de vuelta son `SITE_URL/?premium=checkout#premium` y `?premium=cancelled`.
2. **Vuelta.** La app muestra «Comprobando el pago…» y consulta los permisos cada 3 s durante 1 minuto. **La vuelta no concede nada.** Si el webhook tarda, se ofrece «Restaurar acceso».
3. **Webhook (`stripe-webhook`):**
   1. verifica la firma;
   2. registra el evento (idempotente);
   3. lee la suscripción **fresca** de Stripe;
   4. la guarda si no es más vieja que la que hay.

   Eventos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` (renovación) e `invoice.payment_failed`. El resto se registra como `ignored`.
4. **Gestionar.** «Gestionar suscripción» → `create-customer-portal` → portal de Stripe: cambiar de plan, cambiar la tarjeta, ver facturas o cancelar.
5. **Restaurar acceso.** `sync-subscription` (con sesión) vuelve a leer de Stripe las suscripciones del usuario.
6. **Reconciliación programada.** `sync-subscription` con la cabecera `x-reconcile-secret` recorre todos los clientes por páginas, por si se perdió algún webhook.
7. **Eliminar la cuenta** cancela de inmediato las suscripciones en Stripe antes de borrar nada.

## Si Premium termina

- La sincronización se pausa con un aviso.
- Lo que hay en la nube se **conserva**: se puede ver, exportar y borrar.
- Nada se borra del dispositivo.
- Al volver a Premium, la sincronización continúa donde se quedó.

## Pruebas (sin pagos reales)

En `src/tests/cloud-integration/billing.functions.test.ts` hay 22 pruebas contra las funciones reales. Cubren:

- checkout (401, plan inventado, parámetros validados por stripe-mock, cliente único, CORS);
- firma falsa o ausente;
- activación por webhook y duplicados;
- renovación;
- `past_due` con margen y después de él;
- cancelación al final del periodo y borrado;
- eventos desordenados;
- `trialing`, `incomplete` y `unpaid`;
- precio ajeno;
- evento ignorado;
- fallo de Stripe → 500 → reintento correcto;
- 409 si ya es Premium;
- restaurar, reconciliar, portal, límite de frecuencia y eliminación con cancelación.

En `e2e/cloud/premium.spec.ts` está el flujo completo en el navegador. Comprueba, además, que volver de Checkout antes del webhook **no** da Premium.
