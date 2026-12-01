/**
 * Eliminar la cuenta: cancela la suscripción en Stripe (para no seguir cobrando), borra
 * los archivos del usuario en Storage y la cuenta (en cascada: perfil, ajustes, favoritos,
 * recorridos, estado de sincronización y registros de facturación propios). Los datos
 * LOCALES del dispositivo no se tocan. Exige confirmación explícita.
 */
import { admin, rateLimit, requireRecentAuth, requireUser, stripe } from '../_shared/clients.ts'
import { logEvent } from '../_shared/audit.ts'
import { handle, HttpError, json, readJson } from '../_shared/http.ts'

Deno.serve(
  handle(async (req) => {
    const db = admin()
    const user = await requireUser(req, db)
    // Irreversible: contraseña introducida hace menos de 5 min (y MFA si lo tiene). Ver H-2.
    await requireRecentAuth(req, user, db, 300)
    const body = await readJson(req)
    if (body.confirm !== 'ELIMINAR') throw new HttpError(400, 'confirmation_required', 'Escribe ELIMINAR para confirmar.')
    await rateLimit(db, user.id, 'delete-account', 3, 60)

    // 1. Suscripciones activas: cancelación inmediata (no se cobra más).
    const cust = await db.schema('billing').from('billing_customers').select('stripe_customer_id').eq('user_id', user.id).maybeSingle()
    if (cust.error) throw cust.error
    if (cust.data) {
      const s = stripe()
      for await (const sub of s.subscriptions.list({ customer: cust.data.stripe_customer_id, status: 'all', limit: 100 })) {
        if (!['canceled', 'incomplete_expired'].includes(sub.status)) await s.subscriptions.cancel(sub.id)
      }
    }

    // 2. Archivos del usuario (trazados y avatar).
    for (const bucket of ['tracks', 'avatars']) {
      for (;;) {
        const list = await db.storage.from(bucket).list(user.id, { limit: 100 })
        if (list.error) throw list.error
        if (!list.data.length) break
        const rm = await db.storage.from(bucket).remove(list.data.map((f) => `${user.id}/${f.name}`))
        if (rm.error) throw rm.error
      }
    }

    // 3. La cuenta (y en cascada todas sus filas).
    const del = await db.auth.admin.deleteUser(user.id)
    if (del.error) throw del.error
    await logEvent(db, 'account_deleted', 'info', user.id)
    return json(req, 200, { deleted: true })
  }),
)
