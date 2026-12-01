/**
 * Inicia la compra de Atlas Premium. Requiere sesión (y correo confirmado). El plan llega
 * del cliente, pero el precio, el cliente de Stripe, las URLs de vuelta y la asociación
 * con el usuario los decide el servidor. La redirección de vuelta NO concede Premium:
 * solo el webhook firmado (o la reconciliación) lo hace.
 */
import { priceForPlan } from '../_shared/billing.ts'
import { admin, getOrCreateCustomer, rateLimit, requireUser, stripe } from '../_shared/clients.ts'
import { env } from '../_shared/env.ts'
import { logEvent } from '../_shared/audit.ts'
import { handle, HttpError, json, readJson } from '../_shared/http.ts'

Deno.serve(
  handle(async (req) => {
    const db = admin()
    const user = await requireUser(req, db)
    const body = await readJson(req)
    const price = priceForPlan(body.plan, env.prices())
    if (!price) throw new HttpError(400, 'bad_plan', 'Plan no válido.')
    await rateLimit(db, user.id, 'checkout', 10, 60)

    // Ya tiene Premium: no se le cobra dos veces (se gestiona en el portal).
    const { data: ents, error } = await db.schema('billing').rpc('entitlements_for', { uid: user.id })
    if (error) throw error
    if (Array.isArray(ents) && ents.length > 0) throw new HttpError(409, 'already_premium', 'Ya tienes Atlas Premium. Gestiónalo desde «Gestionar suscripción».')

    const s = stripe()
    const customer = await getOrCreateCustomer(db, s, user)
    const site = env.siteUrl()
    const trial = env.trialDays()
    const session = await s.checkout.sessions.create(
      {
        mode: 'subscription',
        customer,
        client_reference_id: user.id,
        line_items: [{ price, quantity: 1 }],
        subscription_data: { metadata: { user_id: user.id }, ...(trial ? { trial_period_days: trial } : {}) },
        metadata: { user_id: user.id },
        allow_promotion_codes: true,
        automatic_tax: { enabled: env.automaticTax() },
        ...(env.automaticTax() ? { customer_update: { address: 'auto' } } : {}),
        success_url: `${site}/?premium=checkout#premium`,
        cancel_url: `${site}/?premium=cancelled#premium`,
      },
      // Un doble clic no crea dos sesiones (misma clave durante el mismo minuto).
      { idempotencyKey: `checkout-${user.id}-${body.plan}-${Math.floor(Date.now() / 60_000)}` },
    )
    if (!session.url) throw new HttpError(502, 'stripe_error', 'No se ha podido iniciar el pago.')
    await logEvent(db, 'checkout_started', 'info', user.id, { plan: String(body.plan) })
    return json(req, 200, { url: session.url })
  }),
)
