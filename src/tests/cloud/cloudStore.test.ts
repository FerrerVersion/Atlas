import { beforeEach, describe, expect, it } from 'vitest'
import { ENTITLEMENT_CACHE_MS, useCloudStore } from '@/store/useCloudStore'

const user = { id: 'u-1', email: 'a@atlas.test', confirmed: true, mfa: 'none' as const }

async function rehydrateWith(persisted: unknown) {
  // Primero se limpia el estado (persist lo escribe) y después se siembra lo guardado.
  useCloudStore.setState({ user: null, entitlements: [], entitlementsAt: null, cachedEntitlements: null })
  localStorage.setItem('atlas-cloud:prefs', JSON.stringify({ state: persisted, version: 1 }))
  await useCloudStore.persist.rehydrate()
}

describe('estado de la nube en el dispositivo', () => {
  beforeEach(() => localStorage.clear())

  it('los permisos guardados solo se usan para el MISMO usuario y caducan a los 3 días', async () => {
    await rehydrateWith({ cachedEntitlements: { userId: 'u-1', list: ['cloud_sync'], at: Date.now() - 1000 } })
    useCloudStore.getState().setUser(user)
    expect(useCloudStore.getState().entitlements).toEqual(['cloud_sync'])

    await rehydrateWith({ cachedEntitlements: { userId: 'otro', list: ['cloud_sync'], at: Date.now() } })
    useCloudStore.getState().setUser(user)
    expect(useCloudStore.getState().entitlements).toEqual([])

    await rehydrateWith({ cachedEntitlements: { userId: 'u-1', list: ['cloud_sync'], at: Date.now() - ENTITLEMENT_CACHE_MS - 1 } })
    useCloudStore.getState().setUser(user)
    expect(useCloudStore.getState().entitlements).toEqual([])
  })

  it('cerrar sesión borra los permisos y su copia', () => {
    useCloudStore.getState().setUser(user)
    useCloudStore.getState().setEntitlements(['cloud_sync'], null)
    useCloudStore.getState().setUser(null)
    const s = useCloudStore.getState()
    expect(s.entitlements).toEqual([])
    expect(s.cachedEntitlements).toBeNull()
  })

  it('datos guardados dañados no rompen nada', async () => {
    await rehydrateWith({ sync: { enabled: 'sí', prefs: { favorites: 3 } }, migratedFor: [1, 'u-1'], cachedEntitlements: { userId: 1 } })
    const s = useCloudStore.getState()
    expect(s.sync.enabled).toBe(false)
    expect(s.sync.prefs.favorites).toBe(true)
    expect(s.migratedFor).toEqual(['u-1'])
    expect(s.cachedEntitlements).toBeNull()
  })
})
