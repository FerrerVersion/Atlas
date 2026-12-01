import { createStore, del, get, keys, set, type UseStore } from 'idb-keyval'
import type { KVBackend } from './storage'

/**
 * Almacén clave-valor persistente en el dispositivo (IndexedDB, con idb-keyval como el
 * resto de Atlas). Si el navegador no tiene IndexedDB (algún modo privado, tests), usa
 * memoria: funciona, pero solo dura la sesión (`persistent` lo indica).
 */
export interface LocalStore extends KVBackend {
  persistent: boolean
}

export function openLocalStore(dbName: string, storeName: string): LocalStore {
  if (typeof indexedDB !== 'undefined') {
    try {
      const store: UseStore = createStore(dbName, storeName)
      return {
        persistent: true,
        get: (k) => get(k, store),
        set: (k, v) => set(k, v, store),
        del: (k) => del(k, store),
        keys: async () => ((await keys(store)) as unknown[]).filter((k): k is string => typeof k === 'string'),
      }
    } catch {
      /* sin IndexedDB utilizable: memoria */
    }
  }
  return memoryStore()
}

export function memoryStore(): LocalStore {
  const m = new Map<string, unknown>()
  return {
    persistent: false,
    get: async <T,>(k: string) => structuredClone(m.get(k)) as T | undefined,
    set: async (k, v) => void m.set(k, structuredClone(v)),
    del: async (k) => void m.delete(k),
    keys: async () => [...m.keys()],
  }
}
