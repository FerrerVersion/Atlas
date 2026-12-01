/**
 * Configuración PÚBLICA de Atlas Cloud (se compila en la app). Solo la URL del proyecto y
 * la clave «anon», que son públicas por diseño: la seguridad la dan RLS y las Edge
 * Functions. Nunca van aquí la clave service_role, la de Stripe ni secretos de webhook.
 * Sin estas variables, Atlas funciona como siempre y la nube aparece como no disponible.
 */
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || ''

export const cloudConfig = {
  url,
  anonKey,
  enabled: !!url && !!anonKey,
  /** Clave de localStorage donde supabase-js guarda la sesión. */
  authStorageKey: 'atlas-cloud:auth',
}

/** Versión del texto de privacidad que acepta quien crea una cuenta. */
export const TERMS_VERSION = '2026-12-01'

/** Precios que se MUESTRAN (texto). El cobro real lo deciden los Price IDs del servidor. */
export const premiumPlans = {
  monthly: { price: (import.meta.env.VITE_PREMIUM_PRICE_MONTHLY as string | undefined) || '3,99 €', period: 'al mes' },
  yearly: { price: (import.meta.env.VITE_PREMIUM_PRICE_YEARLY as string | undefined) || '29,99 €', period: 'al año' },
} as const

/** ¿Hay una sesión guardada? (sin cargar supabase-js). */
export const hasStoredSession = () => {
  try {
    return cloudConfig.enabled && !!localStorage.getItem(cloudConfig.authStorageKey)
  } catch {
    return false
  }
}
