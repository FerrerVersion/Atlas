/**
 * Lógica pura de facturación (sin Deno, sin Stripe SDK, sin red): la comparten las Edge
 * Functions y la prueban los tests de Node. Nada aquí confía en datos del navegador: todo
 * sale de objetos de Stripe ya verificados o leídos con la clave secreta.
 */

export type Plan = 'monthly' | 'yearly'

export const SUBSCRIPTION_STATUSES = ['incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused'] as const
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number]

/** Eventos de Stripe que Atlas procesa (el resto se registran como «ignored»). */
export const HANDLED_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
] as const
export type HandledEvent = (typeof HANDLED_EVENTS)[number]

export const isHandledEvent = (t: string): t is HandledEvent => (HANDLED_EVENTS as readonly string[]).includes(t)

/** Price IDs de Stripe (de variables de entorno, nunca del cliente). */
export interface PriceConfig {
  monthly: string
  yearly: string
}

export function priceForPlan(plan: unknown, prices: PriceConfig): string | null {
  if (plan === 'monthly') return prices.monthly || null
  if (plan === 'yearly') return prices.yearly || null
  return null
}

export function planForPrice(priceId: string, prices: PriceConfig): Plan | null {
  if (priceId && priceId === prices.monthly) return 'monthly'
  if (priceId && priceId === prices.yearly) return 'yearly'
  return null
}

/** Lo mínimo de una suscripción de Stripe que necesita Atlas. */
export interface StripeSubscriptionLike {
  id: string
  customer: string | { id: string }
  status: string
  metadata?: Record<string, string> | null
  cancel_at_period_end?: boolean | null
  cancel_at?: number | null
  canceled_at?: number | null
  ended_at?: number | null
  trial_end?: number | null
  start_date?: number | null
  // En las versiones recientes de la API el periodo va en cada elemento.
  current_period_start?: number | null
  current_period_end?: number | null
  items: { data: { price: { id: string }; current_period_start?: number | null; current_period_end?: number | null }[] }
}

export interface SubscriptionRow {
  id: string
  user_id: string
  stripe_customer_id: string
  status: SubscriptionStatus
  price_id: string
  plan: Plan
  current_period_start: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  cancel_at: string | null
  canceled_at: string | null
  ended_at: string | null
  trial_end: string | null
  stripe_updated_at: string
}

const iso = (s: number | null | undefined) => (typeof s === 'number' && s > 0 ? new Date(s * 1000).toISOString() : null)
export const customerId = (c: string | { id: string }) => (typeof c === 'string' ? c : c.id)

/**
 * Suscripción de Stripe → fila de billing.subscriptions. Devuelve null (y se registra)
 * si el precio no es de Atlas o el estado es desconocido: nunca se concede por defecto.
 */
export function toSubscriptionRow(
  sub: StripeSubscriptionLike,
  userId: string,
  prices: PriceConfig,
  stripeUpdatedAt: Date,
): SubscriptionRow | null {
  const item = sub.items?.data?.[0]
  const priceId = item?.price?.id ?? ''
  const plan = planForPrice(priceId, prices)
  if (!plan) return null
  if (!(SUBSCRIPTION_STATUSES as readonly string[]).includes(sub.status)) return null
  return {
    id: sub.id,
    user_id: userId,
    stripe_customer_id: customerId(sub.customer),
    status: sub.status as SubscriptionStatus,
    price_id: priceId,
    plan,
    current_period_start: iso(item?.current_period_start ?? sub.current_period_start),
    current_period_end: iso(item?.current_period_end ?? sub.current_period_end),
    cancel_at_period_end: !!sub.cancel_at_period_end,
    cancel_at: iso(sub.cancel_at),
    canceled_at: iso(sub.canceled_at),
    ended_at: iso(sub.ended_at),
    trial_end: iso(sub.trial_end),
    stripe_updated_at: stripeUpdatedAt.toISOString(),
  }
}

/**
 * ¿Debe aplicarse este cambio? Un evento antiguo que llega tarde (Stripe no garantiza el
 * orden) no sobrescribe un estado más nuevo. Las lecturas frescas de la API (reconciliación,
 * o el objeto recuperado al procesar el evento) usan la hora de lectura y siempre ganan.
 */
export const shouldApply = (incoming: string, stored: string | null | undefined) => !stored || new Date(incoming).getTime() >= new Date(stored).getTime()

/** Acceso Premium según el estado (espejo de billing.subscription_grants_access en SQL). */
export const PAST_DUE_GRACE_MS = 3 * 24 * 3600 * 1000
export function grantsAccess(row: Pick<SubscriptionRow, 'status' | 'current_period_end'>, now = Date.now()): boolean {
  const end = row.current_period_end ? new Date(row.current_period_end).getTime() : null
  if (row.status === 'active' || row.status === 'trialing') return end === null || end + 24 * 3600 * 1000 > now
  if (row.status === 'past_due') return end !== null && end + PAST_DUE_GRACE_MS > now
  return false
}

export const PREMIUM_ENTITLEMENTS = ['cloud_sync', 'rally_pro', 'advanced_analytics', 'unlimited_history', 'gpx_export', 'advanced_maps', 'advanced_route_planning'] as const
export type Entitlement = (typeof PREMIUM_ENTITLEMENTS)[number]

/** Descripción para el usuario del estado de su suscripción. */
export function describeStatus(row: { status: string; cancel_at_period_end: boolean; current_period_end: string | null } | null): string {
  if (!row) return 'Sin suscripción'
  const until = row.current_period_end ? new Date(row.current_period_end).toLocaleDateString('es-ES') : ''
  switch (row.status) {
    case 'trialing':
      return `En periodo de prueba${until ? ` hasta el ${until}` : ''}`
    case 'active':
      return row.cancel_at_period_end ? `Cancelada: Premium hasta el ${until}` : `Activa · se renueva el ${until}`
    case 'past_due':
      return 'Pago pendiente: actualiza tu método de pago'
    case 'unpaid':
      return 'Pago fallido: suscripción suspendida'
    case 'incomplete':
      return 'Pago sin completar'
    case 'incomplete_expired':
      return 'El pago no se completó a tiempo'
    case 'paused':
      return 'En pausa'
    case 'canceled':
      return 'Cancelada'
    default:
      return 'Estado de la suscripción desconocido'
  }
}

/** Comparación en tiempo constante (secretos de reconciliación). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
