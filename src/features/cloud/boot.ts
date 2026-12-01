import { cloudConfig, hasStoredSession } from './config'

/**
 * Arranque de Atlas Cloud sin coste para quien no lo usa: solo se descarga supabase-js si
 * hay una sesión guardada o si se vuelve de un enlace de la cuenta (confirmación de
 * correo, recuperación de contraseña) o del pago. Nunca crea cuentas ni pide nada.
 */
export interface AuthReturn {
  /** Hay que abrir el panel de la cuenta (vuelta de un enlace de correo o del pago). */
  openPanel: boolean
  /** Hay parámetros de Auth en la URL que supabase-js debe procesar. */
  hasAuthParams: boolean
  /** Error que trae el enlace (p. ej. caducado). */
  error: string | null
  /** Vuelta de Stripe Checkout (solo informativo: el Premium lo concede el webhook). */
  checkout: 'success' | 'cancel' | null
}

export function readAuthReturn(href: string): AuthReturn {
  const url = new URL(href)
  const hash = new URLSearchParams(url.hash.replace(/^#/, '').replace(/^(cuenta|premium)&?/, ''))
  const q = url.searchParams
  const hasAuthParams = q.has('code') || hash.has('access_token') || q.has('error_description') || hash.has('error_description')
  const rawError = q.get('error_description') ?? hash.get('error_description')
  const premium = q.get('premium')
  return {
    openPanel: /^#(cuenta|premium)\b/.test(url.hash) || hasAuthParams || premium !== null,
    hasAuthParams,
    error: rawError ? linkError(rawError) : null,
    checkout: premium === 'checkout' ? 'success' : premium === 'cancelled' ? 'cancel' : null,
  }
}

function linkError(raw: string): string {
  const m = raw.toLowerCase()
  if (m.includes('expired') || m.includes('invalid')) return 'El enlace ha caducado o ya se usó. Pide uno nuevo.'
  return 'No se ha podido abrir el enlace de la cuenta.'
}

/** Quita de la barra de direcciones lo que ya se ha procesado (código, errores, avisos). */
export function cleanAuthUrl() {
  const url = new URL(location.href)
  for (const k of ['code', 'error', 'error_code', 'error_description', 'premium']) url.searchParams.delete(k)
  url.hash = ''
  history.replaceState(history.state, '', url.toString())
}

let focus: 'premium' | null = null
/** Sección a mostrar al abrir el panel (una sola vez). */
export function consumeFocus() {
  const f = focus
  focus = null
  return f
}

export async function bootCloud(): Promise<void> {
  if (!cloudConfig.enabled) return
  const ret = readAuthReturn(location.href)
  if (/^#premium\b/.test(location.hash) || ret.checkout) focus = 'premium'
  if (!hasStoredSession() && !ret.hasAuthParams && !ret.openPanel) return
  const [{ startCloud }, { useAppStore }] = await Promise.all([import('./auth'), import('@/store/useAppStore')])
  await startCloud()
  if (ret.error) useAppStore.getState().notify(ret.error, 'error')
  if (ret.checkout === 'success') {
    // Volver de Stripe no concede nada: se espera la confirmación del servidor (webhook).
    useAppStore.getState().notify('Comprobando el pago con Stripe…', 'info')
    void import('./premium').then(async (m) => {
      const ok = await m.waitForPremium()
      useAppStore
        .getState()
        .notify(ok ? '¡Atlas Premium activado!' : 'El pago aún se está confirmando. Si no se activa en unos minutos, usa «Restaurar acceso».', ok ? 'success' : 'info')
    })
  }
  if (ret.checkout === 'cancel') useAppStore.getState().notify('Pago cancelado. No se ha cobrado nada.', 'info')
  // Nunca interrumpe una navegación en curso: el panel solo se abre al arrancar.
  if (ret.openPanel) useAppStore.getState().setPanelTab('cloud')
  if (ret.openPanel || ret.hasAuthParams) cleanAuthUrl()
}
