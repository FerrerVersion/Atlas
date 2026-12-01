/**
 * Webhook de Stripe: ÚNICA vía (junto a la reconciliación) para conceder o quitar Premium.
 *  1. Firma verificada con el cuerpo ORIGINAL (sin parsear) y el secreto del webhook.
 *  2. Idempotencia por id de evento: un evento repetido no se procesa dos veces.
 *  3. Se lee la suscripción fresca de Stripe (el orden de los eventos no está garantizado).
 */
import { isHandledEvent, type StripeSubscriptionLike } from '../_shared/billing.ts'
import { admin, stripe } from '../_shared/clients.ts'
import { Stripe } from '../_shared/deps.ts'
import { env } from '../_shared/env.ts'
import { logEvent } from '../_shared/audit.ts'
import { OwnerMismatch, upsertSubscription } from '../_shared/subscriptions.ts'

const cryptoProvider = Stripe.createSubtleCryptoProvider()
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' })
  const signature = req.headers.get('stripe-signature')
  if (!signature) return reply(400, { error: 'missing_signature' })
  // Tamaño antes de leer el cuerpo (L-4).
  if (Number(req.headers.get('content-length') ?? 0) > 512 * 1024) return reply(413, { error: 'too_large' })
  const raw = await req.text()
  if (raw.length > 512 * 1024) return reply(413, { error: 'too_large' })

  const s = stripe()
  let event: Stripe.Event
  try {
    event = await s.webhooks.constructEventAsync(raw, signature, env.stripeWebhookSecret(), 300, cryptoProvider)
  } catch {
    await logEvent(admin(), 'webhook_invalid_signature', 'warning', null, {})
    return reply(400, { error: 'invalid_signature' })
  }

  const db = admin()
  // Idempotencia: el primero que inserta el evento lo procesa; los demás lo ven.
  const ins = await db.schema('billing').from('billing_webhook_events')
    .insert({ id: event.id, type: event.type, stripe_created_at: new Date(event.created * 1000).toISOString() })
  if (ins.error) {
    if (ins.error.code !== '23505') throw ins.error
    const prev = await db.schema('billing').from('billing_webhook_events').select('status, attempts').eq('id', event.id).single()
    if (prev.error) throw prev.error
    // Ya procesado (o ignorado): respuesta 200 sin hacer nada.
    if (prev.data.status === 'processed' || prev.data.status === 'ignored') return reply(200, { received: true, duplicate: true })
    await db.schema('billing').from('billing_webhook_events').update({ status: 'processing', attempts: prev.data.attempts + 1, error: null }).eq('id', event.id)
  }

  try {
    if (!isHandledEvent(event.type)) {
      await mark(db, event.id, 'ignored')
      return reply(200, { received: true, ignored: true })
    }
    const subId = subscriptionIdOf(event)
    let result = 'no_subscription'
    if (subId) {
      // Estado actual leído de Stripe con la clave secreta (no el del evento, que puede ser viejo).
      const fresh = await s.subscriptions.retrieve(subId)
      result = await upsertSubscription(db, fresh as unknown as StripeSubscriptionLike, new Date())
    }
    await mark(db, event.id, 'processed')
    return reply(200, { received: true, result })
  } catch (e) {
    if (e instanceof OwnerMismatch) {
      // Incidente: no se reasigna nada y no se reintenta sin fin (L-8). Revisión manual.
      await mark(db, event.id, 'failed', 'owner mismatch')
      await logEvent(db, 'webhook_owner_mismatch', 'critical', null, { event: event.id, subscription: e.subscriptionId })
      return reply(200, { received: true, result: 'owner_mismatch' })
    }
    console.error('[atlas] webhook', event.id, (e as { code?: string }).code ?? '', String((e as Error).message ?? '').slice(0, 200))
    await logEvent(db, 'webhook_processing_failed', 'warning', null, { event: event.id, type: event.type })
    await mark(db, event.id, 'failed', String((e as Error).message ?? e).slice(0, 300))
    // 500 → Stripe reintentará más tarde.
    return reply(500, { error: 'processing_failed' })
  }
})

function subscriptionIdOf(event: Stripe.Event): string | null {
  const o = event.data.object as unknown as Record<string, unknown>
  switch (event.type) {
    case 'checkout.session.completed':
      return o.mode === 'subscription' && typeof o.subscription === 'string' ? o.subscription : null
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return typeof o.id === 'string' ? o.id : null
    case 'invoice.paid':
    case 'invoice.payment_failed': {
      // Según la versión de la API, la suscripción está en la factura o en sus «parent details».
      const direct = o.subscription
      if (typeof direct === 'string') return direct
      const parent = (o.parent as { subscription_details?: { subscription?: string } } | undefined)?.subscription_details?.subscription
      return typeof parent === 'string' ? parent : null
    }
    default:
      return null
  }
}

async function mark(db: ReturnType<typeof admin>, id: string, status: 'processed' | 'ignored' | 'failed', error?: string) {
  await db.schema('billing').from('billing_webhook_events').update({ status, processed_at: new Date().toISOString(), error: error ?? null }).eq('id', id)
}

