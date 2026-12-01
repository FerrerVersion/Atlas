/**
 * Reconciliación con Stripe (por si se perdió un webhook):
 *  · un usuario con sesión: «Restaurar acceso» → se leen de Stripe SUS suscripciones;
 *  · tarea programada: cabecera x-reconcile-secret → todos los clientes (por páginas).
 */
import { timingSafeEqual } from '../_shared/billing.ts'
import { admin, rateLimit, requireUser, stripe } from '../_shared/clients.ts'
import { env } from '../_shared/env.ts'
import { handle, HttpError, json, readJson } from '../_shared/http.ts'
import { reconcileCustomer } from '../_shared/subscriptions.ts'
import { logEvent, networkOf } from '../_shared/audit.ts'

Deno.serve(
  handle(async (req) => {
    const db = admin()
    const s = stripe()
    const secret = env.reconcileSecret()
    const given = req.headers.get('x-reconcile-secret')
    if (given !== null) {
      if (!secret || !timingSafeEqual(given, secret)) {
        await logEvent(db, 'reconcile_unauthorized', 'warning', null, { network: networkOf(req) })
        throw new HttpError(401, 'unauthorized', 'No autorizado.')
      }
      const body = await readJson(req)
      const page = Math.max(0, Number(body.page ?? 0) | 0)
      const size = 200
      const { data, error } = await db.schema('billing').from('billing_customers').select('stripe_customer_id').order('created_at').range(page * size, page * size + size - 1)
      if (error) throw error
      let updated = 0
      for (const c of data ?? []) updated += await reconcileCustomer(db, s, c.stripe_customer_id)
      return json(req, 200, { customers: data?.length ?? 0, updated, next_page: (data?.length ?? 0) === size ? page + 1 : null })
    }

    const user = await requireUser(req, db)
    await rateLimit(db, user.id, 'restore', 5, 10)
    const { data, error } = await db.schema('billing').from('billing_customers').select('stripe_customer_id').eq('user_id', user.id).maybeSingle()
    if (error) throw error
    if (!data) return json(req, 200, { updated: 0, entitlements: [] })
    const updated = await reconcileCustomer(db, s, data.stripe_customer_id)
    if (updated) await logEvent(db, 'access_restored', 'info', user.id, { updated })
    const ents = await db.schema('billing').rpc('entitlements_for', { uid: user.id })
    if (ents.error) throw ents.error
    return json(req, 200, { updated, entitlements: ents.data ?? [] })
  }),
)
