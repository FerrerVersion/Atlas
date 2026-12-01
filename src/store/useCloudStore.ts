import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Estado de Atlas Cloud en el dispositivo. La cuenta es opcional: sin sesión (o sin nube
 * configurada) Atlas funciona igual. `entitlements` solo sirve para MOSTRAR la interfaz:
 * la autoridad es el servidor (RLS y Edge Functions vuelven a comprobarlo todo).
 */
export type CloudStatus = 'off' | 'idle' | 'loading' | 'signed-out' | 'signed-in'

export interface CloudUser {
  id: string
  email: string
  confirmed: boolean
  /** Verificación en dos pasos: sin activar, pendiente del código en esta sesión, o completada. */
  mfa: 'none' | 'pending' | 'ok'
}

export interface SubscriptionView {
  status: string
  plan: 'monthly' | 'yearly'
  current_period_end: string | null
  cancel_at_period_end: boolean
  trial_end: string | null
  has_access: boolean
}

export type SyncKind = 'favorites' | 'rally' | 'settings' | 'profile'

export interface SyncState {
  /** El usuario activó la sincronización en este dispositivo. */
  enabled: boolean
  /** Qué tipos de datos se sincronizan. */
  prefs: Record<SyncKind, boolean>
  lastSyncAt: number | null
  running: boolean
  pending: number
  error: string | null
  /** Conflictos resueltos recientemente (para informar, no para ocultar). */
  conflicts: string[]
}

interface CloudState {
  status: CloudStatus
  user: CloudUser | null
  /** Vuelta desde el enlace «recuperar contraseña»: hay que pedir la nueva. */
  recovery: boolean
  entitlements: string[]
  subscription: SubscriptionView | null
  entitlementsAt: number | null
  sync: SyncState
  /** Migración de datos locales ya completada para este usuario (por id). */
  migratedFor: string[]
  /** Últimos permisos conocidos (para la interfaz sin conexión); nunca autorizan nada en la nube. */
  cachedEntitlements: { userId: string; list: string[]; at: number } | null
  setStatus: (s: CloudStatus) => void
  setUser: (u: CloudUser | null) => void
  setRecovery: (v: boolean) => void
  setEntitlements: (e: string[], sub: SubscriptionView | null) => void
  setSync: (p: Partial<SyncState>) => void
  markMigrated: (userId: string) => void
}

export const defaultSync = (): SyncState => ({
  enabled: false,
  prefs: { favorites: true, rally: true, settings: true, profile: true },
  lastSyncAt: null,
  running: false,
  pending: 0,
  error: null,
  conflicts: [],
})

export const useCloudStore = create<CloudState>()(
  persist(
    (set) => ({
      status: 'idle',
      user: null,
      recovery: false,
      entitlements: [],
      subscription: null,
      entitlementsAt: null,
      sync: defaultSync(),
      migratedFor: [],
      cachedEntitlements: null,
      setStatus: (status) => set({ status }),
      setUser: (user) =>
        set((s) => {
          if (!user) return { user: null, entitlements: [], subscription: null, entitlementsAt: null, cachedEntitlements: null }
          // Sin conexión, mientras el servidor no responda: los últimos permisos de ESTE usuario.
          const c = s.cachedEntitlements
          const cached = c && c.userId === user.id && !s.entitlementsAt ? { entitlements: c.list, entitlementsAt: c.at } : {}
          return { user, ...cached }
        }),
      setRecovery: (recovery) => set({ recovery }),
      setEntitlements: (entitlements, subscription) => set({ entitlements, subscription, entitlementsAt: Date.now() }),
      setSync: (p) => set((s) => ({ sync: { ...s.sync, ...p } })),
      markMigrated: (id) => set((s) => ({ migratedFor: s.migratedFor.includes(id) ? s.migratedFor : [...s.migratedFor, id] })),
    }),
    {
      name: 'atlas-cloud:prefs',
      version: 1,
      // Solo preferencias de este dispositivo (nunca permisos: esos se piden al servidor).
      // Los permisos se guardan SOLO para mostrar la interfaz sin conexión (máx. 3 días); la
      // nube los vuelve a comprobar en cada operación y la app los revalida al conectar.
      partialize: (s) => ({
        sync: { ...defaultSync(), enabled: s.sync.enabled, prefs: s.sync.prefs, lastSyncAt: s.sync.lastSyncAt },
        migratedFor: s.migratedFor,
        cachedEntitlements: s.user && s.entitlementsAt ? { userId: s.user.id, list: s.entitlements, at: s.entitlementsAt } : null,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<CloudState>
        const prefs = p.sync?.prefs
        const ok = (v: unknown) => typeof v === 'boolean'
        return {
          ...current,
          sync: {
            ...current.sync,
            enabled: ok(p.sync?.enabled) ? !!p.sync!.enabled : false,
            prefs: {
              favorites: ok(prefs?.favorites) ? !!prefs!.favorites : true,
              rally: ok(prefs?.rally) ? !!prefs!.rally : true,
              settings: ok(prefs?.settings) ? !!prefs!.settings : true,
              profile: ok(prefs?.profile) ? !!prefs!.profile : true,
            },
            lastSyncAt: typeof p.sync?.lastSyncAt === 'number' ? p.sync.lastSyncAt : null,
          },
          migratedFor: Array.isArray(p.migratedFor) ? p.migratedFor.filter((x): x is string => typeof x === 'string').slice(0, 20) : [],
          cachedEntitlements: validCache((persisted as { cachedEntitlements?: unknown } | null)?.cachedEntitlements),
        }
      },
    },
  ),
)

export const hasEntitlement = (e: string) => useCloudStore.getState().entitlements.includes(e)

export const ENTITLEMENT_CACHE_MS = 3 * 24 * 3600 * 1000
function validCache(v: unknown): CloudState['cachedEntitlements'] {
  if (typeof v !== 'object' || v === null) return null
  const c = v as Record<string, unknown>
  if (typeof c.userId !== 'string' || typeof c.at !== 'number' || !Array.isArray(c.list)) return null
  if (Date.now() - c.at > ENTITLEMENT_CACHE_MS || c.at > Date.now() + 60_000) return null
  return { userId: c.userId, at: c.at, list: c.list.filter((x): x is string => typeof x === 'string').slice(0, 20) }
}
