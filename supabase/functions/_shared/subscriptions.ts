import type { Stripe, SupabaseClient } from './deps.ts'
import { customerId, shouldApply, toSubscriptionRow, type StripeSubscriptionLike } from './billing.ts'
import { env } from './env.ts'

/** Una suscripción que ya es de un usuario aparece ligada a otro: nunca se reasigna sola. */
export class OwnerMismatch extends Error {
  readonly subscriptionId: string
  constructor(subscriptionId: string) {
    super('subscription owner mismatch')
    this.subscriptionId = subscriptionId
  }
}

/** Usuario dueño de un cliente de Stripe (por la tabla propia; los metadatos solo de respaldo). */
export async function userForCustomer(db: SupabaseClient, customer: string, metadataUserId?: string | null): Promise<string | null> {
  const { data, error } = await db.schema('billing').from('billing_customers').select('user_id').eq('stripe_customer_id', customer).maybeSingle()
  if (error) throw error
  if (data) return data.user_id
  // Cliente creado por Atlas pero cuyo registro falló: solo si el usuario existe de verdad.
  if (metadataUserId) {
    const u = await db.auth.admin.getUserById(metadataUserId)
    if (u.data.user) {
      await db.schema('billing').from('billing_customers').upsert({ user_id: metadataUserId, stripe_customer_id: customer }, { onConflict: 'user_id', ignoreDuplicates: true })
      return metadataUserId
    }
  }
  return null
}

/**
 * Guarda el estado de una suscripción leída de Stripe. `observedAt` es el momento del
 * dato (hora del evento o de la lectura): si en la tabla hay algo más nuevo, no se toca.
 */
export async function upsertSubscription(db: SupabaseClient, sub: StripeSubscriptionLike, observedAt: Date): Promise<'applied' | 'stale' | 'unknown_user' | 'not_atlas'> {
  const customer = customerId(sub.customer)
  const userId = await userForCustomer(db, customer, sub.metadata?.user_id ?? null)
  if (!userId) return 'unknown_user'
  const row = toSubscriptionRow(sub, userId, env.prices(), observedAt)
  if (!row) return 'not_atlas'
  const current = await db.schema('billing').from('subscriptions').select('stripe_updated_at, user_id').eq('id', row.id).maybeSingle()
  if (current.error) throw current.error
  if (current.data && current.data.user_id !== userId) throw new OwnerMismatch(row.id)
  if (current.data && !shouldApply(row.stripe_updated_at, current.data.stripe_updated_at)) return 'stale'
  const { error } = await db.schema('billing').from('subscriptions').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'id' })
  if (error) throw error
  return 'applied'
}

/** Lee de Stripe todas las suscripciones del cliente y las guarda (restaurar / reconciliar). */
export async function reconcileCustomer(db: SupabaseClient, s: Stripe, customer: string): Promise<number> {
  let n = 0
  const now = new Date()
  for await (const sub of s.subscriptions.list({ customer, status: 'all', limit: 100 })) {
    const r = await upsertSubscription(db, sub as unknown as StripeSubscriptionLike, now)
    if (r === 'applied') n++
  }
  return n
}
