/** Portal de cliente de Stripe: cambiar de plan, método de pago, facturas o cancelar. */
import { admin, rateLimit, requireUser, stripe } from '../_shared/clients.ts'
import { env } from '../_shared/env.ts'
import { handle, HttpError, json } from '../_shared/http.ts'

Deno.serve(
  handle(async (req) => {
    const db = admin()
    const user = await requireUser(req, db)
    await rateLimit(db, user.id, 'portal', 20, 60)
    const { data, error } = await db.schema('billing').from('billing_customers').select('stripe_customer_id').eq('user_id', user.id).maybeSingle()
    if (error) throw error
    if (!data) throw new HttpError(404, 'no_customer', 'Aún no tienes ninguna suscripción.')
    const session = await stripe().billingPortal.sessions.create({ customer: data.stripe_customer_id, return_url: `${env.siteUrl()}/#premium` })
    return json(req, 200, { url: session.url })
  }),
)
