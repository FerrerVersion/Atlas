import { execSync } from 'node:child_process'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminClient, deleteUser, stack, testUser } from './localStack'
import { event, FakeStripe, localReconcileSecret, localWebhookSecret, signEvent } from './fakeStripe'

/**
 * Edge Functions de pagos REALES (servidas por la pila local de Supabase) contra un Stripe
 * de pruebas validado por stripe-mock. Ningún pago real.
 */
const stripe = new FakeStripe()
const secret = localWebhookSecret()
const billing = () => adminClient().schema('billing')

async function call(name: string, client: SupabaseClient | null, body: unknown = {}, headers: Record<string, string> = {}) {
  const token = client ? (await client.auth.getSession()).data.session!.access_token : stack().anon
  const res = await fetch(`${stack().functions}/${name}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, apikey: stack().anon, 'Content-Type': 'application/json', Origin: 'http://localhost:5173', ...headers },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null, headers: res.headers }
}

async function webhook(evt: unknown, sign = secret) {
  const payload = JSON.stringify(evt)
  const res = await fetch(`${stack().functions}/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signEvent(payload, sign) },
    body: payload,
  })
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null }
}

async function entitlements(client: SupabaseClient): Promise<string[]> {
  const { data, error } = await client.rpc('my_entitlements')
  if (error) throw error
  return data as string[]
}

async function customerOf(userId: string): Promise<string> {
  const { data } = await billing().from('billing_customers').select('stripe_customer_id').eq('user_id', userId).single()
  return data!.stripe_customer_id
}

beforeAll(async () => {
  await stripe.start()
})
afterAll(async () => {
  await stripe.stop()
})
beforeEach(() => {
  stripe.requests = []
  stripe.failNext = 0
})

describe('compra (Checkout)', () => {
  let user: Awaited<ReturnType<typeof testUser>>
  let sb: SupabaseClient
  beforeAll(async () => {
    user = await testUser('checkout')
    sb = await user.client()
  })
  afterAll(() => deleteUser(user.id))

  it('sin sesión: 401', async () => {
    expect((await call('create-checkout-session', null, { plan: 'monthly' })).status).toBe(401)
  })

  it('plan inventado: 400 (el precio lo decide el servidor)', async () => {
    const r = await call('create-checkout-session', sb, { plan: 'gratis', price: 'price_hack' })
    expect(r.status).toBe(400)
  })

  it('crea la sesión con el precio del servidor, el cliente del usuario y vuelta a Atlas; parámetros válidos para Stripe', async () => {
    const r = await call('create-checkout-session', sb, { plan: 'yearly' })
    expect(r.status).toBe(200)
    expect(r.body!.url).toMatch(/^https:\/\/checkout\.stripe\.test\//)
    const created = stripe.requests.find((q) => q.path === '/v1/checkout/sessions')!
    expect(created.params.get('mode')).toBe('subscription')
    expect(created.params.get('line_items[0][price]')).toBe('price_atlas_yearly_test')
    expect(created.params.get('client_reference_id')).toBe(user.id)
    expect(created.params.get('customer')).toBe(await customerOf(user.id))
    expect(created.params.get('success_url')).toBe('http://localhost:5173/?premium=checkout#premium')
  })

  it('CORS de las funciones: solo los orígenes de Atlas', () => {
    // La pasarela LOCAL (Kong) añade su propio «*»; en Supabase alojado se respeta la cabecera
    // de la función. Por eso se pregunta a la función directamente, dentro de la red Docker.
    const origin = (o: string) =>
      execSync(`docker exec supabase_db_Mapa curl -s -i -X OPTIONS http://supabase_edge_runtime_Mapa:8081/create-checkout-session -H "Origin: ${o}"`).toString()
    expect(origin('http://localhost:5173')).toMatch(/access-control-allow-origin: http:\/\/localhost:5173/i)
    expect(origin('https://evil.example')).not.toMatch(/access-control-allow-origin: https:\/\/evil\.example/i)
  })

  it('volver de Checkout NO concede Premium: solo el webhook firmado', async () => {
    expect(await entitlements(sb)).toEqual([])
  })

  it('el cliente de Stripe se crea una sola vez', async () => {
    const first = await customerOf(user.id)
    await call('create-checkout-session', sb, { plan: 'monthly' })
    expect(stripe.requests.filter((q) => q.path === '/v1/customers')).toHaveLength(0)
    expect(await customerOf(user.id)).toBe(first)
  })
})

describe('webhook de Stripe', () => {
  let user: Awaited<ReturnType<typeof testUser>>
  let sb: SupabaseClient
  let customer: string
  beforeAll(async () => {
    user = await testUser('webhook')
    sb = await user.client()
    await call('create-checkout-session', sb, { plan: 'monthly' })
    customer = await customerOf(user.id)
  })
  afterAll(() => deleteUser(user.id))

  it('rechaza eventos sin firma o con firma falsa (nadie puede darse Premium)', async () => {
    const sub = stripe.addSub(customer)
    const evt = event('customer.subscription.created', { id: sub.id })
    expect((await webhook(evt, 'whsec_falso')).status).toBe(400)
    const unsigned = await fetch(`${stack().functions}/stripe-webhook`, { method: 'POST', body: JSON.stringify(evt) })
    expect(unsigned.status).toBe(400)
    expect(await entitlements(sb)).toEqual([])
    stripe.subs.delete(sub.id)
  })

  it('checkout.session.completed → suscripción activa → Premium (leída fresca de Stripe)', async () => {
    const sub = stripe.addSub(customer, { metadata: { user_id: user.id } })
    const r = await webhook(event('checkout.session.completed', { id: 'cs_test_x', mode: 'subscription', subscription: sub.id, customer }))
    expect(r).toMatchObject({ status: 200, body: { result: 'applied' } })
    expect(await entitlements(sb)).toEqual(expect.arrayContaining(['cloud_sync', 'gpx_export', 'rally_pro', 'advanced_analytics', 'unlimited_history', 'advanced_maps', 'advanced_route_planning']))
    expect(stripe.requests.some((q) => q.method === 'GET' && q.path === `/v1/subscriptions/${sub.id}`)).toBe(true)
  })

  it('un evento repetido no se procesa dos veces', async () => {
    const sub = [...stripe.subs.values()].find((s) => s.customer === customer)!
    const evt = event('customer.subscription.updated', { id: sub.id })
    expect((await webhook(evt)).body).toMatchObject({ result: 'applied' })
    const again = await webhook(evt)
    expect(again).toMatchObject({ status: 200, body: { duplicate: true } })
    const { count } = await billing().from('billing_webhook_events').select('*', { count: 'exact', head: true }).eq('id', evt.id)
    expect(count).toBe(1)
  })

  it('renovación (invoice.paid): el nuevo periodo se guarda', async () => {
    const sub = [...stripe.subs.values()].find((s) => s.customer === customer)!
    sub.periodStart = sub.periodEnd
    sub.periodEnd += 30 * 86400
    await webhook(event('invoice.paid', { id: 'in_1', parent: { subscription_details: { subscription: sub.id } } }))
    const { data } = await billing().from('subscriptions').select('current_period_end').eq('id', sub.id).single()
    expect(Date.parse(data!.current_period_end)).toBe(sub.periodEnd * 1000)
  })

  it('pago fallido (past_due): se mantiene Premium durante el margen de 3 días; después, no', async () => {
    const sub = [...stripe.subs.values()].find((s) => s.customer === customer)!
    sub.status = 'past_due'
    sub.periodEnd = Math.floor(Date.now() / 1000) - 86400
    await webhook(event('invoice.payment_failed', { id: 'in_2', subscription: sub.id }))
    expect(await entitlements(sb)).toContain('cloud_sync')
    sub.periodEnd = Math.floor(Date.now() / 1000) - 4 * 86400
    await webhook(event('customer.subscription.updated', { id: sub.id }))
    expect(await entitlements(sb)).toEqual([])
  })

  it('cancelación al final del periodo: Premium hasta esa fecha; borrada: sin Premium', async () => {
    const sub = [...stripe.subs.values()].find((s) => s.customer === customer)!
    Object.assign(sub, { status: 'active', periodEnd: Math.floor(Date.now() / 1000) + 10 * 86400, cancelAtPeriodEnd: true })
    await webhook(event('customer.subscription.updated', { id: sub.id }))
    expect(await entitlements(sb)).toContain('cloud_sync')
    const view = await call('get-entitlements', sb)
    expect((view.body!.subscription as { description: string }).description).toMatch(/^Cancelada: Premium hasta el/)

    Object.assign(sub, { status: 'canceled', endedAt: Math.floor(Date.now() / 1000) })
    await webhook(event('customer.subscription.deleted', { id: sub.id }))
    expect(await entitlements(sb)).toEqual([])
  })

  it('eventos desordenados: un evento antiguo no revive una suscripción cancelada', async () => {
    const sub = [...stripe.subs.values()].find((s) => s.customer === customer)!
    // Llega tarde un «created» de hace una hora: se lee el estado actual (cancelada).
    await webhook(event('customer.subscription.created', { id: sub.id, status: 'active' }, Math.floor(Date.now() / 1000) - 3600))
    expect(await entitlements(sb)).toEqual([])
  })

  it('periodo de prueba (trialing) da acceso; pago incompleto o impagado no', async () => {
    for (const [status, access] of [['trialing', true], ['incomplete', false], ['unpaid', false], ['incomplete_expired', false]] as const) {
      const s = stripe.addSub(customer, { status, trialEnd: status === 'trialing' ? Math.floor(Date.now() / 1000) + 7 * 86400 : null })
      await webhook(event('customer.subscription.created', { id: s.id }))
      expect((await entitlements(sb)).includes('cloud_sync'), status).toBe(access)
      s.status = 'canceled'
      await webhook(event('customer.subscription.deleted', { id: s.id }))
    }
  })

  it('un precio que no es de Atlas no concede nada', async () => {
    const s = stripe.addSub(customer, { priceId: 'price_otro_producto' })
    const r = await webhook(event('customer.subscription.created', { id: s.id }))
    expect(r.body).toMatchObject({ result: 'not_atlas' })
    expect(await entitlements(sb)).toEqual([])
  })

  it('eventos que Atlas no usa se registran como ignorados', async () => {
    const r = await webhook(event('charge.refunded', { id: 'ch_1' }))
    expect(r).toMatchObject({ status: 200, body: { ignored: true } })
  })

  it('si Stripe falla al procesar: 500 (Stripe reintenta) y el reintento sí se aplica', async () => {
    const s = stripe.addSub(customer)
    const evt = event('customer.subscription.created', { id: s.id })
    stripe.failNext = 3 // el SDK reintenta 2 veces: las tres fallan
    expect((await webhook(evt)).status).toBe(500)
    const { data: failed } = await billing().from('billing_webhook_events').select('status, attempts').eq('id', evt.id).single()
    expect(failed).toMatchObject({ status: 'failed', attempts: 1 })
    expect((await webhook(evt)).body).toMatchObject({ result: 'applied' })
    const { data: ok } = await billing().from('billing_webhook_events').select('status, attempts').eq('id', evt.id).single()
    expect(ok).toMatchObject({ status: 'processed', attempts: 2 })
    expect(await entitlements(sb)).toContain('cloud_sync')
    s.status = 'canceled'
    await webhook(event('customer.subscription.deleted', { id: s.id }))
  })

  it('L-8 · una suscripción ya asignada que aparece en otro cliente NO se reasigna: incidente crítico y sin reintentos', async () => {
    const s = stripe.addSub(customer)
    await webhook(event('customer.subscription.created', { id: s.id }))
    const intruder = await testUser('webhook-intruso')
    try {
      const otherCustomer = `cus_intr${intruder.id.replace(/-/g, '').slice(0, 12)}`
      await billing().from('billing_customers').insert({ user_id: intruder.id, stripe_customer_id: otherCustomer })
      s.customer = otherCustomer // Stripe dice ahora que la suscripción es de otro cliente
      const r = await webhook(event('customer.subscription.updated', { id: s.id }))
      expect(r).toMatchObject({ status: 200, body: { result: 'owner_mismatch' } })
      const { data: row } = await billing().from('subscriptions').select('user_id').eq('id', s.id).single()
      expect(row!.user_id).toBe(user.id)
      const { data: ev } = await adminClient().schema('audit').from('security_events').select('severity').eq('kind', 'webhook_owner_mismatch')
      expect(ev!.some((e) => e.severity === 'critical')).toBe(true)
    } finally {
      s.customer = customer
      s.status = 'canceled'
      await webhook(event('customer.subscription.deleted', { id: s.id }))
      await deleteUser(intruder.id)
    }
  })

  it('con Premium activo no se puede volver a comprar (409)', async () => {
    const s = stripe.addSub(customer)
    await webhook(event('customer.subscription.created', { id: s.id }))
    expect((await call('create-checkout-session', sb, { plan: 'yearly' })).status).toBe(409)
    s.status = 'canceled'
    await webhook(event('customer.subscription.deleted', { id: s.id }))
  })
})

describe('restaurar, reconciliar, portal y borrado', () => {
  let user: Awaited<ReturnType<typeof testUser>>
  let sb: SupabaseClient
  let customer: string
  beforeAll(async () => {
    user = await testUser('restore')
    sb = await user.client()
    await call('create-checkout-session', sb, { plan: 'monthly' })
    customer = await customerOf(user.id)
  })
  afterAll(() => deleteUser(user.id))

  it('«Restaurar acceso»: un webhook perdido se recupera leyendo Stripe', async () => {
    stripe.addSub(customer) // pagó, pero el webhook nunca llegó
    expect(await entitlements(sb)).toEqual([])
    const r = await call('sync-subscription', sb)
    expect(r.status).toBe(200)
    expect(r.body!.entitlements).toContain('cloud_sync')
    expect(await entitlements(sb)).toContain('cloud_sync')
  })

  it('reconciliación programada: exige el secreto; con él, recorre los clientes', async () => {
    expect((await call('sync-subscription', null, {}, { 'x-reconcile-secret': 'incorrecto' })).status).toBe(401)
    const r = await call('sync-subscription', null, { page: 0 }, { 'x-reconcile-secret': localReconcileSecret() })
    expect(r.status).toBe(200)
    expect(r.body!.customers).toBeGreaterThan(0)
  })

  it('portal de cliente: URL de Stripe con vuelta a Atlas', async () => {
    const r = await call('create-customer-portal', sb)
    expect(r.status).toBe(200)
    expect(r.body!.url).toMatch(/^https:\/\/billing\.stripe\.test\//)
    const q = stripe.requests.find((x) => x.path === '/v1/billing_portal/sessions')!
    expect(q.params.get('customer')).toBe(customer)
    expect(q.params.get('return_url')).toBe('http://localhost:5173/#premium')
  })

  it('límite de frecuencia: restaurar muchas veces seguidas → 429', async () => {
    const codes: number[] = []
    for (let i = 0; i < 6; i++) codes.push((await call('sync-subscription', sb)).status)
    expect(codes).toContain(429)
  })

  it('eliminar la cuenta cancela la suscripción en Stripe (no se sigue cobrando)', async () => {
    const r = await call('delete-account', sb, { confirm: 'ELIMINAR' })
    expect(r.status).toBe(200)
    const deletes = stripe.requests.filter((q) => q.method === 'DELETE' && q.path.startsWith('/v1/subscriptions/'))
    expect(deletes.length).toBeGreaterThan(0)
    expect([...stripe.subs.values()].filter((s) => s.customer === customer).every((s) => s.status === 'canceled')).toBe(true)
    const { data } = await adminClient().auth.admin.getUserById(user.id)
    expect(data.user).toBeNull()
  })
})
