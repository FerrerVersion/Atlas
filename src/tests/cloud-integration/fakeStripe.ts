import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'

/**
 * Stripe de pruebas para las Edge Functions locales (nunca toca Stripe de verdad).
 *
 *  - Cada petición de escritura se reenvía antes a `stripe-mock` (imagen oficial de
 *    Stripe que valida los parámetros contra la especificación OpenAPI real): si Stripe la
 *    rechazaría, aquí también falla.
 *  - Encima, guarda estado (clientes, suscripciones) para poder probar de verdad los
 *    cambios de estado: alta, prueba, pago fallido, cancelación, renovación, caducidad…
 *
 * Las funciones apuntan aquí con STRIPE_API_HOST=host.docker.internal y STRIPE_API_PORT=12111
 * (supabase/functions/.env, solo local). stripe-mock escucha en 12112.
 */

const STRIPE_MOCK = 'http://127.0.0.1:12112'

export interface FakeSub {
  id: string
  customer: string
  status: string
  priceId: string
  periodStart: number
  periodEnd: number
  cancelAtPeriodEnd?: boolean
  canceledAt?: number | null
  endedAt?: number | null
  trialEnd?: number | null
  metadata?: Record<string, string>
}

export interface Recorded {
  method: string
  path: string
  params: URLSearchParams
}

const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let b = ''
    req.on('data', (c) => (b += c))
    req.on('end', () => resolve(b))
  })

export class FakeStripe {
  subs = new Map<string, FakeSub>()
  customers = new Map<string, { id: string; email?: string; metadata: Record<string, string> }>()
  requests: Recorded[] = []
  /** Fallos simulados de la API (p. ej. Stripe caído durante un webhook). */
  failNext = 0
  private server: Server | null = null
  private idem = new Map<string, string>()
  private n = 0

  subscriptionObject(s: FakeSub) {
    return {
      id: s.id,
      object: 'subscription',
      customer: s.customer,
      status: s.status,
      metadata: s.metadata ?? {},
      cancel_at_period_end: !!s.cancelAtPeriodEnd,
      cancel_at: s.cancelAtPeriodEnd ? s.periodEnd : null,
      canceled_at: s.canceledAt ?? null,
      ended_at: s.endedAt ?? null,
      trial_end: s.trialEnd ?? null,
      start_date: s.periodStart,
      items: { object: 'list', data: [{ id: `si_${s.id.slice(4)}`, price: { id: s.priceId }, current_period_start: s.periodStart, current_period_end: s.periodEnd }] },
    }
  }

  async start(port = 12111) {
    this.server = createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://x')
      const body = await readBody(req)
      const params = new URLSearchParams(body)
      this.requests.push({ method: req.method ?? 'GET', path: url.pathname, params })
      const send = (status: number, obj: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Request-Id': `req_${++this.n}` })
        res.end(JSON.stringify(obj))
      }
      if (this.failNext > 0) {
        this.failNext--
        return send(500, { error: { type: 'api_error', message: 'Simulated outage' } })
      }
      // Validación contra la especificación real (stripe-mock) de todo lo que escribe.
      if (req.method === 'POST' || req.method === 'DELETE') {
        const check = await fetch(`${STRIPE_MOCK}${url.pathname.replace(/\/(cus|sub)_[A-Za-z0-9]+/g, (m) => m.replace(/_[A-Za-z0-9]+$/, '_123'))}${url.search}`, {
          method: req.method,
          headers: { Authorization: req.headers.authorization ?? '', 'Content-Type': 'application/x-www-form-urlencoded' },
          body: req.method === 'POST' ? body : undefined,
        })
        if (check.status >= 400) return send(check.status, await check.json())
      }
      const key = req.headers['idempotency-key']
      const p = url.pathname
      if (req.method === 'POST' && p === '/v1/customers') {
        const k = typeof key === 'string' ? key : ''
        const existing = k && this.idem.get(k)
        if (existing) return send(200, { id: existing, object: 'customer' })
        const id = `cus_fake${++this.n}${Date.now().toString(36)}`
        this.customers.set(id, { id, email: params.get('email') ?? undefined, metadata: { user_id: params.get('metadata[user_id]') ?? '' } })
        if (k) this.idem.set(k, id)
        return send(200, { id, object: 'customer', email: params.get('email'), metadata: { user_id: params.get('metadata[user_id]') } })
      }
      if (req.method === 'POST' && p === '/v1/checkout/sessions') {
        const id = `cs_test_fake${++this.n}`
        return send(200, { id, object: 'checkout.session', url: `https://checkout.stripe.test/c/pay/${id}`, mode: params.get('mode'), customer: params.get('customer') })
      }
      if (req.method === 'POST' && p === '/v1/billing_portal/sessions') {
        return send(200, { id: `bps_fake${++this.n}`, object: 'billing_portal.session', url: 'https://billing.stripe.test/p/session/test' })
      }
      const subMatch = p.match(/^\/v1\/subscriptions\/(sub_[A-Za-z0-9]+)$/)
      if (subMatch) {
        const s = this.subs.get(subMatch[1])
        if (!s) return send(404, { error: { type: 'invalid_request_error', code: 'resource_missing', message: 'No such subscription' } })
        if (req.method === 'DELETE') {
          s.status = 'canceled'
          s.canceledAt = s.endedAt = Math.floor(Date.now() / 1000)
        }
        return send(200, this.subscriptionObject(s))
      }
      if (req.method === 'GET' && p === '/v1/subscriptions') {
        const customer = url.searchParams.get('customer')
        const data = [...this.subs.values()].filter((s) => s.customer === customer).map((s) => this.subscriptionObject(s))
        return send(200, { object: 'list', data, has_more: false, url: '/v1/subscriptions' })
      }
      return send(404, { error: { type: 'invalid_request_error', message: `Fake Stripe: ${req.method} ${p} no implementado` } })
    })
    await new Promise<void>((r) => this.server!.listen(port, '0.0.0.0', r))
  }

  async stop() {
    await new Promise<void>((r) => (this.server ? this.server.close(() => r()) : r()))
  }

  /** Crea una suscripción en el «Stripe» de pruebas. */
  addSub(customer: string, opts: Partial<FakeSub> = {}): FakeSub {
    const now = Math.floor(Date.now() / 1000)
    const s: FakeSub = { id: `sub_fake${++this.n}${Date.now().toString(36)}`, customer, status: 'active', priceId: 'price_atlas_monthly_test', periodStart: now, periodEnd: now + 30 * 86400, ...opts }
    this.subs.set(s.id, s)
    return s
  }
}

/** Secreto del webhook LOCAL (supabase/functions/.env, generado al azar, sin valor real). */
export function localWebhookSecret(): string {
  const env = readFileSync(new URL('../../../supabase/functions/.env', import.meta.url), 'utf8')
  const m = env.match(/^STRIPE_WEBHOOK_SECRET=(.+)$/m)
  if (!m) throw new Error('Falta STRIPE_WEBHOOK_SECRET en supabase/functions/.env')
  return m[1].trim()
}

export function localReconcileSecret(): string {
  const env = readFileSync(new URL('../../../supabase/functions/.env', import.meta.url), 'utf8')
  return env.match(/^RECONCILE_SECRET=(.+)$/m)![1].trim()
}

/** Firma un evento como lo hace Stripe (cabecera Stripe-Signature, HMAC-SHA256). */
export function signEvent(payload: string, secret: string, at = Math.floor(Date.now() / 1000)): string {
  const sig = createHmac('sha256', secret).update(`${at}.${payload}`).digest('hex')
  return `t=${at},v1=${sig}`
}

let evtN = 0
export function event(type: string, object: Record<string, unknown>, created = Math.floor(Date.now() / 1000)) {
  return { id: `evt_fake${Date.now().toString(36)}${++evtN}`, object: 'event', type, created, api_version: '2025-01-01', data: { object } }
}
