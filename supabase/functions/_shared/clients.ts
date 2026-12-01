import { createClient, Stripe, type SupabaseClient, type User } from './deps.ts'
import { env } from './env.ts'
import { logEvent } from './audit.ts'
import { HttpError } from './http.ts'

/** Cliente de servidor (service_role): omite RLS. Solo dentro de las Edge Functions. */
export function admin(): SupabaseClient {
  return createClient(env.supabaseUrl(), env.serviceRoleKey(), { auth: { persistSession: false, autoRefreshToken: false } })
}

export function stripe(): Stripe {
  const override = env.stripeApiOverride()
  return new Stripe(env.stripeSecretKey(), {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 2,
    // Sin esperas de 80 s si Stripe no responde (L-1).
    timeout: 10_000,
    ...(override ?? {}),
  })
}

/**
 * Usuario de la petición, a partir de SU token (Authorization: Bearer). Nunca se acepta
 * un user_id enviado en el cuerpo.
 */
export async function requireUser(req: Request, db: SupabaseClient): Promise<User> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) throw new HttpError(401, 'unauthenticated', 'Inicia sesión para continuar.')
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'unauthenticated', 'Tu sesión ha caducado. Vuelve a iniciar sesión.')
  if (!data.user.email_confirmed_at) throw new HttpError(403, 'email_unconfirmed', 'Confirma tu correo antes de continuar.')
  return data.user
}

/**
 * Operación sensible: exige que el usuario haya demostrado su identidad hace poco
 * (contraseña, enlace de recuperación u OTP en los últimos `maxAgeSec` segundos) y, si
 * tiene MFA activado, el nivel AAL2. Se mira `amr` (no `iat`): refrescar la sesión con un
 * refresh token robado da tokens nuevos, pero no cambia cuándo se introdujo la contraseña.
 * El token ya lo ha validado Auth en `requireUser`; aquí solo se leen sus claims.
 */
export async function requireRecentAuth(req: Request, user: User, db: SupabaseClient, maxAgeSec = 300) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  let claims: { amr?: { method: string; timestamp: number }[]; aal?: string } = {}
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    claims = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)))
  } catch {
    throw new HttpError(401, 'unauthenticated', 'Tu sesión no es válida. Vuelve a iniciar sesión.')
  }
  const now = Math.floor(Date.now() / 1000)
  const recent = (claims.amr ?? []).some((a) => ['password', 'recovery', 'otp', 'totp', 'mfa/totp'].includes(a.method) && now - a.timestamp <= maxAgeSec)
  if (!recent) {
    await logEvent(db, 'reauth_required', 'warning', user.id)
    throw new HttpError(401, 'reauthentication_required', 'Por seguridad, vuelve a introducir tu contraseña.')
  }
  const hasMfa = (user.factors ?? []).some((f) => f.status === 'verified')
  if (hasMfa && claims.aal !== 'aal2') {
    await logEvent(db, 'mfa_required', 'warning', user.id)
    throw new HttpError(401, 'mfa_required', 'Introduce el código de tu app de autenticación.')
  }
}

/** Límite de frecuencia por usuario y acción (tabla billing.request_log). */
export async function rateLimit(db: SupabaseClient, userId: string, action: string, max: number, windowMinutes: number) {
  // Primero se registra y luego se cuenta (incluida esta): peticiones simultáneas no se
  // cuelan todas por debajo del límite (L-3).
  const ins = await db.schema('billing').from('request_log').insert({ user_id: userId, action })
  if (ins.error) throw ins.error
  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString()
  const { count, error } = await db.schema('billing').from('request_log').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('action', action).gte('created_at', since)
  if (error) throw error
  if ((count ?? 0) > max) {
    await logEvent(db, 'rate_limited', 'warning', userId, { action })
    throw new HttpError(429, 'rate_limited', 'Demasiados intentos. Espera unos minutos.')
  }
}

/** Cliente de Stripe del usuario: lo recupera o lo crea (una sola vez, idempotente). */
export async function getOrCreateCustomer(db: SupabaseClient, s: Stripe, user: User): Promise<string> {
  const found = await db.schema('billing').from('billing_customers').select('stripe_customer_id').eq('user_id', user.id).maybeSingle()
  if (found.error) throw found.error
  if (found.data) return found.data.stripe_customer_id
  const customer = await s.customers.create(
    { email: user.email ?? undefined, metadata: { user_id: user.id } },
    // Si dos peticiones llegan a la vez, Stripe devuelve el mismo cliente.
    { idempotencyKey: `customer-${user.id}` },
  )
  const ins = await db.schema('billing').from('billing_customers').upsert({ user_id: user.id, stripe_customer_id: customer.id }, { onConflict: 'user_id', ignoreDuplicates: true })
  if (ins.error) throw ins.error
  const again = await db.schema('billing').from('billing_customers').select('stripe_customer_id').eq('user_id', user.id).single()
  if (again.error) throw again.error
  return again.data.stripe_customer_id
}
