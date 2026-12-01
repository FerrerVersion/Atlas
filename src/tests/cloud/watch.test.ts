import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appLocal, watchLocalChanges } from '@/features/cloud/sync/appLocal'
import type { EntityKey } from '@/features/cloud/sync/engine'
import { useAppStore } from '@/store/useAppStore'

describe('detección de cambios locales para la sincronización', () => {
  let ops: [EntityKey, string][]
  let stop: () => void
  beforeEach(() => {
    vi.useFakeTimers()
    useAppStore.setState({ favorites: [], profile: null })
    ops = []
    stop = watchLocalChanges((k, op) => ops.push([k, op]))
  })
  afterEach(() => {
    stop()
    vi.useRealTimers()
  })

  it('crear, editar y borrar favoritos encola cada cambio', () => {
    const f = useAppStore.getState().addFavorite({ name: 'Casa', lat: 39.4, lng: -0.7 })
    useAppStore.getState().updateFavorite(f.id, { name: 'Casa nueva' })
    useAppStore.getState().removeFavorite(f.id)
    expect(ops).toEqual([
      [`fav:${f.id}`, 'upsert'],
      [`fav:${f.id}`, 'upsert'],
      [`fav:${f.id}`, 'delete'],
    ])
  })

  it('lo que llega de la nube NO vuelve a la cola (sin ecos)', () => {
    appLocal.putFavoriteFromCloud({ id: 'fnube', name: 'De la nube', lat: 1, lng: 2, createdAt: 1, updatedAt: 1 })
    appLocal.removeFavoriteFromCloud('fnube')
    appLocal.applySettingsFromCloud({ uiMode: 'dark' })
    vi.advanceTimersByTime(5000)
    expect(ops).toEqual([])
    expect(useAppStore.getState().uiMode).toBe('dark')
  })

  it('los ajustes se agrupan: varios cambios seguidos → una sola subida', () => {
    useAppStore.setState({ showLabels: false })
    useAppStore.setState({ showLabels: true })
    useAppStore.setState({ autoLoadRoads: false })
    expect(ops).toEqual([])
    vi.advanceTimersByTime(2000)
    expect(ops).toEqual([['settings', 'upsert']])
  })

  it('cambiar la vista del mapa o el historial no se sincroniza (son de cada dispositivo)', () => {
    useAppStore.setState({ lastView: { lat: 1, lng: 2, zoom: 10 }, history: [] })
    vi.advanceTimersByTime(5000)
    expect(ops).toEqual([])
  })

  it('ajustes de la nube con valores inválidos se ignoran (se validan como los locales)', () => {
    const before = useAppStore.getState().navPrefs.navZoom
    appLocal.applySettingsFromCloud({ navPrefs: { navZoom: 99 }, uiMode: 'violeta', favorites: [] })
    expect(useAppStore.getState().navPrefs.navZoom).toBe(before)
    expect(['light', 'dark', 'system']).toContain(useAppStore.getState().uiMode)
  })
})
