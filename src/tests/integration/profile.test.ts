import { beforeEach, describe, expect, it } from 'vitest'
import { checkInputFile, cropRect, dragCrop, MAX_ZOOM } from '@/features/profile/avatarImage'
import { deleteAvatar, loadAvatar, saveAvatar, setAvatarStoreForTests } from '@/features/profile/avatarStore'
import { checkProfileName, initials, newProfile, sanitizeProfile } from '@/features/profile/profile'
import { deleteAllTrips, listTrips, newTrip, saveTrip, setTripBackendForTests } from '@/features/rally/tripStore'
import { computeTripStats } from '@/features/rally/tripStats'
import { sanitizePrefs } from '@/store/sanitizePrefs'
import { defaultSettings, useAppStore } from '@/store/useAppStore'
import { memoryStore } from '@/utils/localStore'

const saved = () => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state

describe('perfil: datos', () => {
  it('nombre obligatorio (puede ser un apodo), sin espacios sobrantes y con límite', () => {
    expect(checkProfileName('   ').ok).toBe(false)
    expect(checkProfileName('  El   Piloto ')).toEqual({ ok: true, name: 'El Piloto' })
    expect(checkProfileName('x'.repeat(31)).ok).toBe(false)
  })

  it('iniciales del avatar predeterminado', () => {
    expect(initials('Jorge')).toBe('J')
    expect(initials('ana maría lópez')).toBe('AL')
  })

  it('un perfil dañado se descarta sin romper nada', () => {
    const p = newProfile('Jorge', 1000)
    expect(sanitizeProfile(p)).toEqual(p)
    expect(sanitizeProfile({ ...p, name: '' })).toBeNull()
    expect(sanitizeProfile({ name: 'Sin id' })).toBeNull()
    expect(sanitizeProfile('basura')).toBeNull()
    expect(sanitizeProfile({ ...p, createdAt: 'ayer', hasPhoto: 'sí' })).toMatchObject({ name: 'Jorge', hasPhoto: false })
  })

  it('no guarda nada personal innecesario (sin correo, contraseña ni datos de cuenta)', () => {
    expect(Object.keys(newProfile('Jorge')).sort()).toEqual(['createdAt', 'hasPhoto', 'id', 'name', 'updatedAt'])
  })
})

describe('foto de perfil: recorte y almacenamiento', () => {
  it('el recorte siempre queda dentro de la imagen, sea cual sea el zoom o el desplazamiento', () => {
    for (const [w, h] of [[4000, 3000], [600, 1200], [256, 256]]) {
      for (const crop of [{ zoom: 1, x: 0, y: 0 }, { zoom: MAX_ZOOM, x: 1, y: -1 }, { zoom: 9, x: 5, y: 5 }, { zoom: 0.2, x: -3, y: 0 }]) {
        const r = cropRect(w, h, crop)
        expect(r.sx).toBeGreaterThanOrEqual(-1e-9)
        expect(r.sy).toBeGreaterThanOrEqual(-1e-9)
        expect(r.sx + r.size).toBeLessThanOrEqual(w + 1e-9)
        expect(r.sy + r.size).toBeLessThanOrEqual(h + 1e-9)
      }
    }
    expect(cropRect(4000, 3000, { zoom: 1, x: 0, y: 0 })).toEqual({ sx: 500, sy: 0, size: 3000 })
  })

  it('arrastrar a la derecha muestra más de la izquierda de la foto', () => {
    const c = dragCrop({ zoom: 2, x: 0, y: 0 }, 50, 0, 240, 2000, 1000)
    expect(c.x).toBeLessThan(0)
    expect(c.y).toBe(0)
  })

  it('solo imágenes y con tamaño razonable', () => {
    expect(checkInputFile({ type: 'application/pdf', size: 10 }).ok).toBe(false)
    expect(checkInputFile({ type: 'image/jpeg', size: 30 * 1024 * 1024 }).ok).toBe(false)
    expect(checkInputFile({ type: 'image/heic', size: 3_000_000 }).ok).toBe(true)
  })

  it('guardar, leer y quitar la foto (como Blob, no como enlace a la galería); dañada → aviso', async () => {
    // jsdom no clona Blobs con structuredClone (IndexedDB real sí los guarda): mapa sin clonar.
    const m = new Map<string, unknown>()
    const store = { persistent: true, get: async <T,>(k: string) => m.get(k) as T, set: async (k: string, v: unknown) => void m.set(k, v), del: async (k: string) => void m.delete(k), keys: async () => [...m.keys()] }
    setAvatarStoreForTests(store)
    expect(await loadAvatar()).toEqual({ status: 'none' })
    const blob = new Blob([new Uint8Array(2000)], { type: 'image/webp' })
    await saveAvatar(blob)
    const r = await loadAvatar()
    expect(r.status).toBe('ok')
    if (r.status === 'ok') expect(r.blob.size).toBe(2000)
    await expect(saveAvatar(new Blob(['x'], { type: 'text/plain' }))).rejects.toThrow()
    await expect(saveAvatar(new Blob([new Uint8Array(500 * 1024)], { type: 'image/png' }))).rejects.toThrow()
    await store.set('avatar', 'no es una imagen')
    expect(await loadAvatar()).toEqual({ status: 'error' })
    await deleteAvatar()
    expect(await loadAvatar()).toEqual({ status: 'none' })
  })
})

describe('ajustes y datos sin tocar el perfil', () => {
  beforeEach(() => {
    localStorage.clear()
    useAppStore.setState({ ...defaultSettings(), profile: null, favorites: [] })
    setTripBackendForTests(memoryStore())
  })

  it('el perfil y los ajustes se guardan en el dispositivo (preferencias)', () => {
    const s = useAppStore.getState()
    s.setProfile(newProfile('Jorge'))
    s.setNavPrefs({ navZoom: 15, playLock: false, extraHints: false })
    expect(saved().profile.name).toBe('Jorge')
    expect(saved().navPrefs).toMatchObject({ navZoom: 15, playLock: false, extraHints: false })
    // La foto NO va en las preferencias (solo la marca de que existe).
    expect(JSON.stringify(saved()).length).toBeLessThan(5000)
  })

  it('restablecer ajustes conserva el perfil, los favoritos y el historial', () => {
    const s = useAppStore.getState()
    s.setProfile(newProfile('Jorge'))
    s.addFavorite({ name: 'Casa', lat: 39.4, lng: -0.7 })
    s.setTheme('cyberpunk')
    s.setUiMode('dark')
    s.setNavPrefs({ navZoom: 15, voice: true, cameraView: 'north' })
    s.resetSettings()
    const st = useAppStore.getState()
    expect(st.themeId).toBe(defaultSettings().themeId)
    expect(st.uiMode).toBe('system')
    expect(st.navPrefs).toEqual(defaultSettings().navPrefs)
    expect(st.profile!.name).toBe('Jorge')
    expect(st.favorites.map((f) => f.name)).toEqual(['Casa'])
  })

  it('eliminar favoritos no borra el perfil', () => {
    const s = useAppStore.getState()
    s.setProfile(newProfile('Jorge'))
    s.addFavorite({ name: 'Casa', lat: 39.4, lng: -0.7 })
    s.clearFavorites()
    expect(useAppStore.getState().favorites).toEqual([])
    expect(saved().profile.name).toBe('Jorge')
  })

  it('eliminar los recorridos guardados no borra el perfil', async () => {
    useAppStore.getState().setProfile(newProfile('Jorge'))
    const samples = Array.from({ length: 100 }, (_, i) => ({ t: 1e12 + i * 1000, lat: i * 1e-4, lng: 0, accuracy: 5, speed: 11 }))
    await saveTrip(newTrip(computeTripStats({ samples, startedAt: 1e12, endedAt: 1e12 + 99_000 }), 'Ruta'))
    expect(await listTrips()).toHaveLength(1)
    await deleteAllTrips()
    expect(await listTrips()).toEqual([])
    expect(useAppStore.getState().profile!.name).toBe('Jorge')
  })

  it('preferencias dañadas: valores por defecto, sin perder el resto', () => {
    const cur = { ...defaultSettings(), profile: null, favorites: [], history: [], lastView: { lat: 0, lng: 0, zoom: 5 } }
    const out = sanitizePrefs(
      { profile: { id: 'u1', name: '   ' }, navPrefs: { navZoom: 99, playLock: 'no', highAccuracy: false }, themeId: 'cyberpunk' },
      cur,
    )
    expect(out.profile).toBeNull()
    expect(out.navPrefs.navZoom).toBe(17)
    expect(out.navPrefs.playLock).toBe(true)
    expect(out.navPrefs.highAccuracy).toBe(false)
    expect(out.themeId).toBe('cyberpunk')
  })
})
