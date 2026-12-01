import type { AuthError, Session } from '@supabase/supabase-js'
import { useCloudStore, type CloudUser } from '@/store/useCloudStore'
import { callFunction, getSupabase } from './client'
import { cloudConfig, TERMS_VERSION } from './config'

/**
 * Cuenta opcional (Supabase Auth, correo y contraseña). Nunca se crea una cuenta sin que
 * el usuario la pida. Cerrar sesión no borra nada del dispositivo.
 */

const appUrl = () => `${location.origin}${import.meta.env.BASE_URL}`

/** Mensajes comprensibles para los errores de Auth más habituales. */
export function authMessage(e: AuthError | Error | null | undefined): string {
  const m = (e?.message ?? '').toLowerCase()
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.'
  if (m.includes('email not confirmed')) return 'Confirma tu correo: te hemos enviado un enlace.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ya existe una cuenta con ese correo. Inicia sesión.'
  if (m.includes('password') && (m.includes('weak') || m.includes('characters') || m.includes('should'))) return 'La contraseña debe tener al menos 10 caracteres, con letras y números.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera unos minutos.'
  if (m.includes('fetch') || m.includes('network')) return 'Sin conexión con Atlas Cloud. Inténtalo más tarde.'
  return e?.message || 'No se ha podido completar la operación.'
}

const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254

export function checkCredentials(email: string, password: string): string | null {
  if (!validEmail(email.trim())) return 'Escribe un correo válido.'
  if (password.length < 10 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) return 'La contraseña debe tener al menos 10 caracteres, con letras y números.'
  return null
}

/** Claims del access token (solo para la interfaz: el servidor los valida de verdad). */
export function tokenClaims(token: string): { aal?: string; amr?: { method: string; timestamp: number }[] } {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)))
  } catch {
    return {}
  }
}

export function mfaStateOf(session: Session): CloudUser['mfa'] {
  const verified = (session.user.factors ?? []).some((f) => f.status === 'verified')
  if (!verified) return 'none'
  return tokenClaims(session.access_token).aal === 'aal2' ? 'ok' : 'pending'
}

function applySession(session: Session | null) {
  const s = useCloudStore.getState()
  if (session?.user) {
    s.setUser({ id: session.user.id, email: session.user.email ?? '', confirmed: !!session.user.email_confirmed_at, mfa: mfaStateOf(session) })
    s.setStatus('signed-in')
    void refreshEntitlements()
  } else {
    s.setUser(null)
    s.setStatus('signed-out')
  }
}

let started: Promise<void> | null = null

/** Arranca la nube (restaura la sesión guardada). Seguro llamarla varias veces. */
export function startCloud(): Promise<void> {
  const s = useCloudStore.getState()
  if (!cloudConfig.enabled) {
    s.setStatus('off')
    return Promise.resolve()
  }
  started ??= (async () => {
    s.setStatus('loading')
    try {
      const sb = await getSupabase()
      sb.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') useCloudStore.getState().setRecovery(true)
        applySession(session)
      })
      const { data } = await sb.auth.getSession()
      applySession(data.session)
      // Sincronización (solo actúa si el usuario la activa y tiene Premium) y revalidación de permisos.
      void import('./sync/controller').then((m) => m.startSyncController())
      void import('./premium').then((m) => m.startEntitlementRevalidation())
    } catch {
      useCloudStore.getState().setStatus('signed-out')
    }
  })()
  return started
}

/** Crear cuenta: solo a petición del usuario y con el consentimiento marcado. */
export async function signUp(email: string, password: string, acceptedTerms: boolean): Promise<{ needsConfirmation: boolean }> {
  if (!acceptedTerms) throw new Error('Para crear la cuenta tienes que aceptar cómo se tratan tus datos.')
  const invalid = checkCredentials(email, password)
  if (invalid) throw new Error(invalid)
  const sb = await getSupabase()
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: `${appUrl()}#cuenta`, data: { terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() } },
  })
  // Mismo mensaje exista o no la cuenta (la interfaz no ayuda a averiguarlo; ver M-10).
  if (error && /already (been )?registered|user_already_exists/i.test(`${error.message} ${(error as { code?: string }).code ?? ''}`)) return { needsConfirmation: true }
  if (error) throw new Error(authMessage(error))
  return { needsConfirmation: !data.session }
}

/**
 * Retraso progresivo tras fallos seguidos (en este dispositivo). Es una ayuda de interfaz:
 * el límite real lo pone Supabase Auth por IP (ver ATLAS_SECURITY_ARCHITECTURE.md).
 */
const throttle = { fails: 0, until: 0 }
export const loginWait = (now = Date.now()) => Math.max(0, Math.ceil((throttle.until - now) / 1000))
export function noteLoginResult(ok: boolean, now = Date.now()) {
  if (ok) {
    throttle.fails = 0
    throttle.until = 0
    return
  }
  throttle.fails++
  if (throttle.fails >= 3) throttle.until = now + Math.min(60, 2 ** (throttle.fails - 2)) * 1000
}

export async function signIn(email: string, password: string): Promise<void> {
  const wait = loginWait()
  if (wait) throw new Error(`Demasiados intentos fallidos. Espera ${wait} s.`)
  const sb = await getSupabase()
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
  noteLoginResult(!error)
  if (error) throw new Error(authMessage(error))
}

/* ------------------------- Verificación en dos pasos ------------------------- */

const totpFactor = async () => {
  const sb = await getSupabase()
  const { data, error } = await sb.auth.mfa.listFactors()
  if (error) throw new Error(authMessage(error))
  return { sb, verified: data.totp.find((f) => f.status === 'verified') ?? null, all: data.all }
}

/** Segundo paso del inicio de sesión: el código de 6 cifras de la app de autenticación. */
export async function verifyMfaCode(code: string): Promise<void> {
  if (!/^\d{6}$/.test(code.trim())) throw new Error('Escribe los 6 números del código.')
  const { sb, verified } = await totpFactor()
  if (!verified) throw new Error('No tienes la verificación en dos pasos activada.')
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: verified.id, code: code.trim() })
  if (error) throw new Error('Código incorrecto o caducado.')
}

/** Empieza a activar la verificación en dos pasos: QR y clave para la app de autenticación. */
export async function startMfaEnrollment(): Promise<{ factorId: string; qr: string; secret: string }> {
  const { sb, all } = await totpFactor()
  // Intentos anteriores sin terminar: se descartan para no acumular factores.
  for (const f of all.filter((x) => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Atlas ${new Date().toISOString().slice(0, 10)}` })
  if (error) throw new Error(authMessage(error))
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
}

export async function confirmMfaEnrollment(factorId: string, code: string): Promise<void> {
  if (!/^\d{6}$/.test(code.trim())) throw new Error('Escribe los 6 números del código.')
  const sb = await getSupabase()
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: code.trim() })
  if (error) throw new Error('Código incorrecto. Comprueba la hora del móvil y vuelve a intentarlo.')
  await sb.auth.refreshSession()
}

/** Desactivar exige una sesión verificada con el código (AAL2): lo comprueba Auth. */
export async function disableMfa(): Promise<void> {
  const { sb, verified } = await totpFactor()
  if (!verified) return
  const { error } = await sb.auth.mfa.unenroll({ factorId: verified.id })
  if (error) throw new Error('Para desactivarla, vuelve a iniciar sesión con tu código.')
  await sb.auth.refreshSession()
}

/** Cierra la sesión en TODOS los dispositivos (revoca todas las sesiones de la cuenta). */
export async function signOutEverywhere(): Promise<void> {
  const sb = await getSupabase()
  const { error } = await sb.auth.signOut({ scope: 'global' })
  if (error) throw new Error(authMessage(error))
  useCloudStore.getState().setSync({ enabled: false, running: false, pending: 0, error: null })
}

/** Cierra la sesión en este dispositivo. Los datos locales se quedan como estaban. */
export async function signOut(): Promise<void> {
  const sb = await getSupabase()
  await sb.auth.signOut({ scope: 'local' })
  useCloudStore.getState().setSync({ enabled: false, running: false, pending: 0, error: null })
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!validEmail(email.trim())) throw new Error('Escribe un correo válido.')
  const sb = await getSupabase()
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${appUrl()}#cuenta` })
  if (error) throw new Error(authMessage(error))
}

export async function updatePassword(password: string): Promise<void> {
  const invalid = checkCredentials('a@b.co', password)
  if (invalid) throw new Error(invalid)
  const sb = await getSupabase()
  const { error } = await sb.auth.updateUser({ password })
  if (error) throw new Error(authMessage(error))
  useCloudStore.getState().setRecovery(false)
}

/** Permisos según el servidor (la app solo los usa para mostrar la interfaz). */
export async function refreshEntitlements(): Promise<void> {
  const sb = await getSupabase()
  const [ents, sub] = await Promise.all([sb.rpc('my_entitlements'), sb.rpc('my_subscription')])
  // Sin conexión o error: se conservan los últimos permisos conocidos (solo para la interfaz).
  if (ents.error || sub.error) return
  const row = Array.isArray(sub.data) ? sub.data[0] ?? null : null
  useCloudStore.getState().setEntitlements(Array.isArray(ents.data) ? (ents.data as string[]) : [], row)
}

/**
 * Eliminar la cuenta: se vuelve a pedir la contraseña (para que nadie con el móvil
 * desbloqueado lo haga sin querer) y lo hace el servidor. Los datos LOCALES no se tocan.
 */
export async function deleteAccount(password: string, code?: string): Promise<void> {
  const { user } = useCloudStore.getState()
  if (!user) throw new Error('No hay ninguna sesión iniciada.')
  const sb = await getSupabase()
  // El servidor exige una contraseña introducida hace menos de 5 min (y el código si hay MFA).
  const re = await sb.auth.signInWithPassword({ email: user.email, password })
  if (re.error) throw new Error('Contraseña incorrecta.')
  if (user.mfa !== 'none') await verifyMfaCode(code ?? '')
  await callFunction('delete-account', { confirm: 'ELIMINAR' })
  await sb.auth.signOut({ scope: 'local' })
  useCloudStore.getState().setSync({ enabled: false })
}
