/** Permisos del usuario calculados en el servidor (la app solo los muestra). */
import { describeStatus } from '../_shared/billing.ts'
import { admin, requireUser } from '../_shared/clients.ts'
import { handle, json } from '../_shared/http.ts'

Deno.serve(
  handle(async (req) => {
    const db = admin()
    const user = await requireUser(req, db)
    const [ents, subs] = await Promise.all([
      db.schema('billing').rpc('entitlements_for', { uid: user.id }),
      db.schema('billing').from('subscriptions').select('status, plan, current_period_end, cancel_at_period_end, trial_end, stripe_updated_at')
        .eq('user_id', user.id).order('stripe_updated_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (ents.error) throw ents.error
    if (subs.error) throw subs.error
    const sub = subs.data
    return json(req, 200, {
      entitlements: ents.data ?? [],
      subscription: sub ? { status: sub.status, plan: sub.plan, current_period_end: sub.current_period_end, cancel_at_period_end: sub.cancel_at_period_end, trial_end: sub.trial_end, description: describeStatus(sub) } : null,
      checked_at: new Date().toISOString(),
    })
  }),
)
