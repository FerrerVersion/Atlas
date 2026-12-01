import { MAX_FAVORITES, type Favorite } from '@/features/favorites/favorites'
import { loadAvatar, saveAvatar } from '@/features/profile/avatarStore'
import { newProfile } from '@/features/profile/profile'
import { deleteTrip, getTrip, listTrips, onTripMutation, saveTrip } from '@/features/rally/tripStore'
import { sanitizePrefs } from '@/store/sanitizePrefs'
import { useAppStore } from '@/store/useAppStore'
import type { EntityKey, LocalData } from './engine'
import { pickSettings, settingsKey, SYNCED_SETTINGS } from './mappers'

/**
 * Los datos reales de Atlas vistos por el motor de sincronización, y la detección de
 * cambios locales. Lo que llega de la nube se aplica marcado como «remoto» para que no
 * vuelva a la cola (sin ecos).
 */

let applyingRemote = 0
function fromCloud<T>(fn: () => T): T {
  applyingRemote++
  try {
    return fn()
  } finally {
    applyingRemote--
  }
}

const SETTINGS_AT_KEY = 'atlas-cloud:settings-at'
const readNum = (k: string) => {
  try {
    const n = Number(localStorage.getItem(k))
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}
const writeNum = (k: string, n: number) => {
  try {
    localStorage.setItem(k, String(n))
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

export const appLocal: LocalData = {
  favorites: () => useAppStore.getState().favorites,
  putFavoriteFromCloud: (f: Favorite) =>
    fromCloud(() =>
      useAppStore.setState((s) => {
        const i = s.favorites.findIndex((x) => x.id === f.id)
        if (i === -1) return { favorites: [f, ...s.favorites].slice(0, MAX_FAVORITES) }
        const next = [...s.favorites]
        next[i] = f
        return { favorites: next }
      }),
    ),
  removeFavoriteFromCloud: (id) => fromCloud(() => useAppStore.setState((s) => ({ favorites: s.favorites.filter((f) => f.id !== id) }))),
  getTrip: (id) => getTrip(id),
  tripIds: async () => (await listTrips()).map((t) => t.id),
  putTripFromCloud: (t) => saveTrip(t, { remote: true }),
  removeTripFromCloud: (id) => deleteTrip(id, { remote: true }),
  settings: () => pickSettings(useAppStore.getState()),
  settingsChangedAt: () => readNum(SETTINGS_AT_KEY),
  applySettingsFromCloud: (raw) => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return
    const cur = useAppStore.getState()
    const only = Object.fromEntries(SYNCED_SETTINGS.map((k) => [k, (raw as Record<string, unknown>)[k]]).filter(([, v]) => v !== undefined))
    // Se valida igual que lo guardado en el navegador; solo se toman los ajustes sincronizados.
    const clean = pickSettings(sanitizePrefs({ ...pickSettings(cur), ...only }, cur))
    fromCloud(() => useAppStore.setState(clean))
  },
  profile: () => useAppStore.getState().profile,
  createProfileFromCloud: (name) => fromCloud(() => useAppStore.getState().setProfile(newProfile(name))),
  avatar: async () => {
    const a = await loadAvatar()
    return a.status === 'ok' ? a.blob : null
  },
  setAvatarFromCloud: async (blob) => {
    await saveAvatar(blob)
    const p = useAppStore.getState().profile
    if (p) fromCloud(() => useAppStore.getState().setProfile({ ...p, hasPhoto: true }))
  },
}

/** Detecta cambios locales y los encola. Devuelve la función para dejar de escuchar. */
export function watchLocalChanges(enqueue: (key: EntityKey, op: 'upsert' | 'delete', at?: number) => void): () => void {
  let settingsTimer: ReturnType<typeof setTimeout> | null = null
  let lastSettings = settingsKey(useAppStore.getState())
  const unsubStore = useAppStore.subscribe((s, prev) => {
    if (applyingRemote) {
      lastSettings = settingsKey(s)
      return
    }
    if (s.favorites !== prev.favorites) {
      const before = new Map(prev.favorites.map((f) => [f.id, f]))
      const now = Date.now()
      for (const f of s.favorites) {
        const old = before.get(f.id)
        if (!old || old !== f) enqueue(`fav:${f.id}`, 'upsert', f.updatedAt)
        before.delete(f.id)
      }
      for (const id of before.keys()) enqueue(`fav:${id}`, 'delete', now)
    }
    // Nombre o foto (la foto cambia `updatedAt` y `hasPhoto` del perfil).
    if (s.profile !== prev.profile && s.profile) enqueue('profile', 'upsert')
    const key = settingsKey(s)
    if (key !== lastSettings) {
      lastSettings = key
      writeNum(SETTINGS_AT_KEY, Date.now())
      // Agrupa cambios seguidos (p. ej. mover un deslizador) en una sola subida.
      if (settingsTimer) clearTimeout(settingsTimer)
      settingsTimer = setTimeout(() => enqueue('settings', 'upsert'), 1500)
    }
  })
  const unsubTrips = onTripMutation((m) => {
    if (!m.remote) enqueue(`trip:${m.id}`, m.op === 'delete' ? 'delete' : 'upsert')
  })
  return () => {
    unsubStore()
    unsubTrips()
    if (settingsTimer) clearTimeout(settingsTimer)
  }
}
