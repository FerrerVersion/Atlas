import { listTrips, tripsStorageBytes } from '@/features/rally/tripStore'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore, type SyncKind } from '@/store/useCloudStore'
import { getSupabase } from '../client'

/**
 * Primera subida de los datos locales (migración). El usuario ve antes qué hay en el
 * dispositivo y elige qué subir. Nada local se borra ni se sustituye: la subida es
 * idempotente (cada elemento lleva su id local), se reintenta sola si falla, y al final
 * se comprueba que la nube tiene lo mismo que el dispositivo.
 */

export interface LocalPreview {
  favorites: number
  trips: number
  tripBytes: number
  profileName: string | null
  hasPhoto: boolean
}

export async function previewLocal(): Promise<LocalPreview> {
  const s = useAppStore.getState()
  const [trips, bytes] = await Promise.all([listTrips().catch(() => []), tripsStorageBytes().catch(() => 0)])
  return { favorites: s.favorites.length, trips: trips.length, tripBytes: bytes, profileName: s.profile?.name ?? null, hasPhoto: !!s.profile?.hasPhoto }
}

/** Activa la sincronización con los tipos elegidos (el controlador hace la subida). */
export async function enableSync(kinds: Record<SyncKind, boolean>): Promise<void> {
  const c = useCloudStore.getState()
  if (!c.user) throw new Error('Inicia sesión primero.')
  if (!c.entitlements.includes('cloud_sync')) throw new Error('La sincronización es parte de Atlas Premium.')
  const sb = await getSupabase()
  // Consentimiento explícito y fechado (además del interruptor).
  const at = new Date().toISOString()
  await sb.auth.updateUser({ data: { sync_consent: true, sync_consent_at: at } })
  await sb.from('profiles').update({ sync_consent: true, sync_consent_at: at }).eq('user_id', c.user.id)
  c.setSync({ prefs: kinds, enabled: true, error: null, conflicts: [] })
  c.markMigrated(c.user.id)
}

/** Apagar la sincronización: no borra nada, ni aquí ni en la nube. */
export function disableSync() {
  useCloudStore.getState().setSync({ enabled: false, running: false, error: null })
}

export interface Verification {
  favorites: { local: number; cloud: number }
  trips: { local: number; cloud: number }
  ok: boolean
}

/** Comprueba que cada favorito y recorrido local está en la nube (por su id local). */
export async function verifyCloud(): Promise<Verification> {
  const sb = await getSupabase()
  const localFavs = useAppStore.getState().favorites.map((f) => f.id)
  const localTrips = (await listTrips()).map((t) => t.id)
  const prefs = useCloudStore.getState().sync.prefs
  const count = async (table: 'favorites' | 'rally_sessions', ids: string[]) => {
    let n = 0
    for (let i = 0; i < ids.length; i += 200) {
      const { count, error } = await sb.from(table).select('client_id', { count: 'exact', head: true }).is('deleted_at', null).in('client_id', ids.slice(i, i + 200))
      if (error) throw error
      n += count ?? 0
    }
    return n
  }
  const favorites = { local: localFavs.length, cloud: prefs.favorites ? await count('favorites', localFavs) : 0 }
  const trips = { local: localTrips.length, cloud: prefs.rally ? await count('rally_sessions', localTrips) : 0 }
  const ok = (!prefs.favorites || favorites.cloud === favorites.local) && (!prefs.rally || trips.cloud === trips.local)
  return { favorites, trips, ok }
}
