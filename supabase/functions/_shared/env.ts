/**
 * Variables de entorno de las Edge Functions. Los secretos (clave de Stripe, secreto del
 * webhook, service_role) solo existen aquí, como secretos de Supabase: nunca en el
 * navegador ni en el repositorio. Si falta uno obligatorio, la función falla al arrancar.
 */
const need = (name: string): string => {
  const v = Deno.env.get(name)
  if (!v) throw new Error(`Falta la variable de entorno ${name}`)
  return v
}
const opt = (name: string): string | undefined => Deno.env.get(name) || undefined

export const env = {
  supabaseUrl: () => need('SUPABASE_URL'),
  serviceRoleKey: () => need('SUPABASE_SERVICE_ROLE_KEY'),
  stripeSecretKey: () => need('STRIPE_SECRET_KEY'),
  stripeWebhookSecret: () => need('STRIPE_WEBHOOK_SECRET'),
  prices: () => ({ monthly: need('STRIPE_PRICE_MONTHLY'), yearly: need('STRIPE_PRICE_YEARLY') }),
  /** URL pública de Atlas (vuelta de Checkout y del portal). La fija el servidor, no el cliente. */
  siteUrl: () => need('SITE_URL').replace(/\/+$/, ''),
  allowedOrigins: () => (opt('ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  reconcileSecret: () => opt('RECONCILE_SECRET'),
  automaticTax: () => opt('STRIPE_AUTOMATIC_TAX') === 'true',
  trialDays: () => {
    const n = Number(opt('STRIPE_TRIAL_DAYS') ?? 0)
    return Number.isInteger(n) && n > 0 && n <= 30 ? n : 0
  },
  /** Solo para pruebas locales contra stripe-mock (host:puerto, sin https). */
  stripeApiOverride: () => {
    const host = opt('STRIPE_API_HOST')
    return host ? { host, port: Number(opt('STRIPE_API_PORT') ?? 12111), protocol: (opt('STRIPE_API_PROTOCOL') ?? 'http') as 'http' | 'https' } : null
  },
}
