import { useCloudStore } from '@/store/useCloudStore'
import { refreshEntitlements } from './auth'
import { callFunction } from './client'

/**
 * Atlas Premium en la app. El navegador NUNCA decide si hay Premium: solo pide al servidor
 * los permisos (calculados a partir de lo que Stripe confirmó por webhook) y los muestra.
 * Precios y Price IDs no están aquí: el plan se elige por nombre y el servidor pone el precio.
 */
export type Plan = 'monthly' | 'yearly'

export const PREMIUM_FEATURES: { id: string; title: string; text: string; available: boolean }[] = [
  { id: 'cloud_sync', title: 'Copia y sincronización en la nube', text: 'Favoritos, recorridos, ajustes y perfil en todos tus dispositivos.', available: true },
  { id: 'gpx_export', title: 'Exportar recorridos en GPX', text: 'Llévate tus trazados a otras apps y mapas.', available: true },
  { id: 'rally_pro', title: 'Rally Pro', text: 'Funciones avanzadas del Modo Rally.', available: false },
  { id: 'advanced_analytics', title: 'Análisis avanzado', text: 'Estadísticas más detalladas de tus recorridos.', available: false },
  { id: 'unlimited_history', title: 'Historial en la nube sin límite', text: 'Sin tope de recorridos guardados en la nube.', available: true },
  { id: 'advanced_maps', title: 'Mapas avanzados', text: 'Capas y estilos adicionales.', available: false },
  { id: 'advanced_route_planning', title: 'Planificación avanzada de rutas', text: 'Rutas con más opciones.', available: false },
]

/**
 * Solo se redirige a páginas de Stripe (L-2): aunque el servidor devolviera otra URL, la
 * app no llevaría al usuario a un sitio de phishing. En desarrollo se admiten los hosts de
 * prueba `*.stripe.test` de las pruebas e2e.
 */
const STRIPE_HOSTS = ['checkout.stripe.com', 'billing.stripe.com']
export function isStripeUrl(raw: string, dev = import.meta.env.DEV): boolean {
  try {
    const u = new URL(raw)
    if (u.protocol !== 'https:' || u.username || u.password) return false
    return STRIPE_HOSTS.includes(u.hostname) || (dev && /^(checkout|billing)\.stripe\.test$/.test(u.hostname))
  } catch {
    return false
  }
}

/** Lleva a Stripe Checkout (página de pago de Stripe; Atlas no ve datos de tarjeta). */
export async function startCheckout(plan: Plan): Promise<void> {
  const { url } = await callFunction<{ url: string }>('create-checkout-session', { plan })
  if (!isStripeUrl(url)) throw new Error('No se ha podido iniciar el pago.')
  location.assign(url)
}

/** Portal de Stripe: cambiar de plan, método de pago, facturas o cancelar. */
export async function openBillingPortal(): Promise<void> {
  const { url } = await callFunction<{ url: string }>('create-customer-portal')
  if (!isStripeUrl(url)) throw new Error('No se ha podido abrir la gestión de la suscripción.')
  location.assign(url)
}

/** «Restaurar acceso»: el servidor vuelve a leer Stripe (por si se perdió una notificación). */
export async function restoreAccess(): Promise<boolean> {
  await callFunction('sync-subscription')
  await refreshEntitlements()
  return useCloudStore.getState().entitlements.length > 0
}

/**
 * Tras volver del pago: espera a que el servidor confirme (webhook). No se concede nada
 * por haber vuelto: si no llega a tiempo, se ofrece «Restaurar acceso».
 */
export async function waitForPremium(timeoutMs = 60_000, everyMs = 3_000): Promise<boolean> {
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    await refreshEntitlements().catch(() => undefined)
    if (useCloudStore.getState().entitlements.length > 0) return true
    await new Promise((r) => setTimeout(r, everyMs))
  }
  return false
}

let revalidating = false
/** Revalida los permisos al volver a la app (si han pasado 10 min) y cada 30 min. */
export function startEntitlementRevalidation() {
  if (revalidating) return
  revalidating = true
  const stale = (ms: number) => {
    const c = useCloudStore.getState()
    return c.status === 'signed-in' && (!c.entitlementsAt || Date.now() - c.entitlementsAt > ms)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && stale(10 * 60_000)) void refreshEntitlements().catch(() => undefined)
  })
  setInterval(() => {
    if (document.visibilityState === 'visible' && stale(30 * 60_000)) void refreshEntitlements().catch(() => undefined)
  }, 5 * 60_000)
}
