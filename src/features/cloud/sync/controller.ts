import { useNavStore } from '@/store/useNavStore'
import { useRallyStore } from '@/store/useRallyStore'
import { useCloudStore } from '@/store/useCloudStore'
import { openLocalStore } from '@/utils/localStore'
import { getSupabase } from '../client'
import { appLocal, watchLocalChanges } from './appLocal'
import { SyncEngine, SyncStop } from './engine'

/**
 * Cuándo se sincroniza. Solo con sesión, con la sincronización ACTIVADA por el usuario y
 * con Premium (el servidor lo vuelve a comprobar). Nunca durante una navegación ni un
 * recorrido Rally en marcha: se espera a que terminen. Con red: al abrir, al volver a la
 * app, al recuperar la conexión, poco después de un cambio y cada 5 minutos. Con fallos de
 * red, reintentos cada vez más espaciados (hasta 5 minutos).
 */

const PERIOD_MS = 5 * 60_000
const DEBOUNCE_MS = 3_000
const BUSY_RECHECK_MS = 30_000
const MAX_BACKOFF_MS = 5 * 60_000

let engine: SyncEngine | null = null
let stopWatching: (() => void) | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let periodic: ReturnType<typeof setInterval> | null = null
let backoff = 0
let started = false

export const deviceId = (): string => {
  const KEY = 'atlas-cloud:device'
  try {
    let id = localStorage.getItem(KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    return 'device-sin-almacenamiento'
  }
}

const syncStore = openLocalStore('atlas-sync', 'state')

/** La app está guiando o grabando: no se gasta red ni batería en sincronizar. */
const busy = () => useNavStore.getState().navigation.active || useRallyStore.getState().session?.status === 'recording'

const wanted = () => {
  const c = useCloudStore.getState()
  // Con MFA pendiente no se toca nada (además, el servidor lo rechazaría: RLS exige AAL2).
  return c.status === 'signed-in' && !!c.user?.confirmed && c.user.mfa !== 'pending' && c.sync.enabled && c.entitlements.includes('cloud_sync')
}

export function engineFor(userId: string): Promise<SyncEngine> {
  return getSupabase().then(
    (sb) =>
      new SyncEngine({
        sb,
        userId,
        store: syncStore,
        local: appLocal,
        kinds: () => useCloudStore.getState().sync.prefs,
        deviceId: deviceId(),
      }),
  )
}

function schedule(ms: number) {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void run(), ms)
}

async function run(): Promise<void> {
  timer = null
  const e = engine
  if (!e || !wanted()) return
  if (busy()) return schedule(BUSY_RECHECK_MS)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    useCloudStore.getState().setSync({ error: 'Sin conexión: se sincronizará al volver la red.', pending: await e.pendingCount() })
    return
  }
  const set = useCloudStore.getState().setSync
  set({ running: true })
  try {
    const report = await e.sync()
    backoff = 0
    set({ running: false, error: null, lastSyncAt: Date.now(), pending: await e.pendingCount(), conflicts: report.conflicts.slice(-10) })
  } catch (err) {
    const pending = await e.pendingCount()
    if (err instanceof SyncStop) {
      set({ running: false, error: err.message, pending })
      if (err.reason === 'no-entitlement') void import('../auth').then((m) => m.refreshEntitlements())
      return
    }
    backoff = Math.min(MAX_BACKOFF_MS, backoff ? backoff * 2 : 5_000)
    set({ running: false, error: 'No se ha podido sincronizar. Se reintentará automáticamente.', pending })
    schedule(backoff)
  }
}

async function activate(userId: string) {
  if (engine?.userId === userId) return
  deactivate()
  const e = await engineFor(userId)
  if (!wanted() || useCloudStore.getState().user?.id !== userId) return
  engine = e
  stopWatching = watchLocalChanges((key, op, at) => {
    void e.enqueue(key, op, at).then(async () => {
      useCloudStore.getState().setSync({ pending: await e.pendingCount() })
      schedule(DEBOUNCE_MS)
    })
  })
  periodic = setInterval(() => schedule(0), PERIOD_MS)
  // Ponerse al día con lo que cambió mientras estaba apagada.
  await e.reconcileLocal()
  schedule(0)
}

function deactivate() {
  stopWatching?.()
  stopWatching = null
  if (timer) clearTimeout(timer)
  if (periodic) clearInterval(periodic)
  timer = periodic = null
  engine = null
  backoff = 0
}

/** Se llama al arrancar la nube; vigila sesión, permisos y el interruptor del usuario. */
export function startSyncController() {
  if (started) return
  started = true
  const evaluate = () => {
    const c = useCloudStore.getState()
    if (wanted() && c.user) void activate(c.user.id)
    else if (engine) deactivate()
  }
  useCloudStore.subscribe((s, prev) => {
    if (s.status !== prev.status || s.user?.id !== prev.user?.id || s.user?.mfa !== prev.user?.mfa || s.sync.enabled !== prev.sync.enabled || s.entitlements !== prev.entitlements) evaluate()
  })
  window.addEventListener('online', () => schedule(0))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule(1_000)
  })
  // Al terminar una navegación o un recorrido, lo pendiente sale enseguida.
  useNavStore.subscribe((s, prev) => {
    if (prev.navigation.active && !s.navigation.active && engine) schedule(5_000)
  })
  evaluate()
}

/** Olvida el estado de sincronización de un usuario en este dispositivo (cola, versiones, cursores). */
export async function forgetSyncState(userId: string): Promise<void> {
  if (engine?.userId === userId) deactivate()
  await syncStore.del(`user:${userId}`)
}

/** «Sincronizar ahora» (manual). */
export async function syncNow(): Promise<void> {
  if (!engine) return
  backoff = 0
  if (timer) clearTimeout(timer)
  await run()
}
