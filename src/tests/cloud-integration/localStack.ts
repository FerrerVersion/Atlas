import { execSync } from 'node:child_process'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Acceso a la pila local de Supabase para las pruebas. Las claves son las de demostración
 * que la CLI genera para el entorno local (no sirven para ningún proyecto real).
 */
let status: Record<string, string> | null = null
export function stack() {
  status ??= JSON.parse(execSync('npx supabase status -o json', { stdio: ['ignore', 'pipe', 'ignore'] }).toString()) as Record<string, string>
  return { url: status.API_URL, anon: status.ANON_KEY, service: status.SERVICE_ROLE_KEY, functions: status.FUNCTIONS_URL }
}

const noPersist = { auth: { persistSession: false, autoRefreshToken: false } }

export const adminClient = () => createClient(stack().url, stack().service, noPersist)

export const TEST_PASSWORD = 'pruebaAtlas2026'

/** Usuario de prueba confirmado; con `premium`, una suscripción activa (como la dejaría el webhook). */
export async function testUser(tag: string, opts: { premium?: boolean } = {}): Promise<{ id: string; email: string; client: () => Promise<SupabaseClient> }> {
  const admin = adminClient()
  const email = `it-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@atlas.test`
  const { data, error } = await admin.auth.admin.createUser({ email, password: TEST_PASSWORD, email_confirm: true })
  if (error) throw error
  const id = data.user.id
  if (opts.premium) await setSubscription(id, 'active')
  const client = async () => {
    const c = createClient(stack().url, stack().anon, noPersist)
    const { error: e } = await c.auth.signInWithPassword({ email, password: TEST_PASSWORD })
    if (e) throw e
    return c
  }
  return { id, email, client }
}

export async function setSubscription(userId: string, status: string, periodEndDays = 20) {
  const billing = adminClient().schema('billing')
  const sub = `sub_it${userId.replace(/-/g, '').slice(0, 16)}`
  const cus = `cus_it${userId.replace(/-/g, '').slice(0, 16)}`
  const { error: e1 } = await billing.from('billing_customers').upsert({ user_id: userId, stripe_customer_id: cus })
  if (e1) throw e1
  const { error } = await billing.from('subscriptions').upsert({
    id: sub,
    user_id: userId,
    stripe_customer_id: cus,
    status,
    price_id: 'price_atlas_monthly_test',
    plan: 'monthly',
    current_period_end: new Date(Date.now() + periodEndDays * 864e5).toISOString(),
    stripe_updated_at: new Date().toISOString(),
  })
  if (error) throw error
}

export async function deleteUser(id: string) {
  await adminClient().auth.admin.deleteUser(id)
}
