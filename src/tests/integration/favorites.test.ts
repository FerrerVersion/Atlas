import { beforeEach, describe, expect, it } from 'vitest'
import {
  checkName,
  duplicateName,
  FAVORITE_NAME_MAX,
  favoriteForPlace,
  favoriteToPlace,
  filterFavorites,
  sanitizeFavorites,
  sortFavorites,
  type Favorite,
} from '@/features/favorites/favorites'
import { sanitizePrefs } from '@/store/sanitizePrefs'
import { useAppStore } from '@/store/useAppStore'

const fav = (name: string, extra: Partial<Favorite> = {}): Favorite => ({
  id: name,
  name,
  lat: 39.42,
  lng: -0.79,
  createdAt: 1000,
  updatedAt: 1000,
  ...extra,
})

describe('favoritos: reglas', () => {
  it('el nombre es obligatorio, se recorta y tiene un límite', () => {
    expect(checkName('   ')).toEqual({ ok: false, error: 'Escribe un nombre para el lugar.' })
    expect(checkName('  Casa   de   Ana ')).toEqual({ ok: true, name: 'Casa de Ana' })
    expect(checkName('x'.repeat(FAVORITE_NAME_MAX + 1)).ok).toBe(false)
  })

  it('detecta nombres duplicados sin distinguir mayúsculas ni tildes', () => {
    const list = [fav('Jardín'), fav('Trabajo')]
    expect(duplicateName(list, 'jardin')?.name).toBe('Jardín')
    expect(duplicateName(list, 'Jardín', 'Jardín')).toBeUndefined() // él mismo al editar
    expect(duplicateName(list, 'Gimnasio')).toBeUndefined()
  })

  it('busca por nombre o dirección y ordena por nombre o fecha', () => {
    const list = [fav('Trabajo', { createdAt: 3 }), fav('casa', { createdAt: 1, address: 'Calle Mayor 1' }), fav('Árbol', { createdAt: 2 })]
    expect(filterFavorites(list, 'MAYOR').map((f) => f.name)).toEqual(['casa'])
    expect(sortFavorites(list, 'name').map((f) => f.name)).toEqual(['Árbol', 'casa', 'Trabajo'])
    expect(sortFavorites(list, 'date').map((f) => f.name)).toEqual(['Trabajo', 'Árbol', 'casa'])
  })

  it('reconoce un lugar ya guardado (mismo origen o el mismo punto)', () => {
    const list = [fav('Casa', { source: { placeId: 'osm:1' } })]
    expect(favoriteForPlace(list, { id: 'osm:1', lat: 0, lng: 0 })?.name).toBe('Casa')
    expect(favoriteForPlace(list, { lat: 39.42005, lng: -0.79 })?.name).toBe('Casa') // ~6 m
    expect(favoriteForPlace(list, { lat: 39.43, lng: -0.79 })).toBeUndefined()
  })

  it('como lugar de Atlas conserva el nombre propio (para la ficha y la ruta)', () => {
    const p = favoriteToPlace(fav('Gimnasio', { address: 'Av. del Prado 3' }))
    expect(p).toMatchObject({ name: 'Gimnasio', kindLabel: 'Favorito', address: 'Av. del Prado 3', lat: 39.42, lng: -0.79 })
  })
})

describe('favoritos: carga segura', () => {
  it('datos dañados: se descartan los malos sin romper el resto', () => {
    const out = sanitizeFavorites([
      fav('Casa'),
      { id: 'x', name: '', lat: 1, lng: 1 },
      { name: 'Sin coordenadas' },
      { id: 'y', name: 'Fuera del mundo', lat: 200, lng: 0, createdAt: 1 },
      null,
      42,
      'basura',
      { id: 'Casa', name: 'Repetido', lat: 1, lng: 1, createdAt: 5 },
    ])
    expect(out.map((f) => f.name)).toEqual(['Casa', 'Repetido'])
    expect(new Set(out.map((f) => f.id)).size).toBe(2) // ids únicos
    expect(sanitizeFavorites('no es una lista')).toEqual([])
  })

  it('migra los favoritos antiguos (un lugar con estrella) sin perderlos', () => {
    const [f] = sanitizeFavorites([{ id: 'osm:way/1', name: 'Buñol', kind: 'town', kindLabel: 'Municipio', lat: 39.42, lng: -0.79, address: 'Valencia' }], 5000)
    expect(f).toMatchObject({ name: 'Buñol', address: 'Valencia', createdAt: 5000, updatedAt: 5000, source: { placeId: 'osm:way/1', kind: 'town' } })
  })

  it('las preferencias dañadas no tumban los favoritos válidos', () => {
    const s = useAppStore.getState()
    const out = sanitizePrefs(
      { favorites: [fav('Casa'), { roto: true }], showFavorites: 'quizá' },
      {
        themeId: 'classic', uiMode: 'system', autoNightTheme: false, showLabels: true, autoLoadRoads: true,
        navPrefs: s.navPrefs, profile: null, favorites: [], showFavorites: true, history: [], lastView: { lat: 0, lng: 0, zoom: 5 },
      },
    )
    expect(out.favorites.map((f) => f.name)).toEqual(['Casa'])
    expect(out.showFavorites).toBe(true)
  })
})

describe('favoritos: en la app', () => {
  beforeEach(() => {
    localStorage.clear()
    useAppStore.setState({ favorites: [], favoriteDraft: null, relocatingFavoriteId: null })
  })

  it('crear, renombrar, cambiar de ubicación y eliminar; todo se guarda en el navegador', () => {
    const s = useAppStore.getState()
    const f = s.addFavorite({ name: 'Casa', lat: 39.42, lng: -0.79, address: 'Calle Mayor 1' })
    expect(f.createdAt).toBe(f.updatedAt)
    s.updateFavorite(f.id, { name: 'Casa de Ana' })
    s.updateFavorite(f.id, { lat: 39.43, lng: -0.8, address: undefined })
    let saved = JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites
    expect(saved[0]).toMatchObject({ name: 'Casa de Ana', lat: 39.43, lng: -0.8 })
    expect(saved[0].updatedAt).toBeGreaterThanOrEqual(f.createdAt)
    s.removeFavorite(f.id)
    saved = JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites
    expect(saved).toEqual([])
  })

  it('guardar un lugar que ya es favorito abre la edición (no lo duplica)', () => {
    const s = useAppStore.getState()
    s.openFavoriteDialog({ id: 'osm:1', name: 'Gimnasio Central', lat: 39.4, lng: -0.7 })
    expect(useAppStore.getState().favoriteDraft).toMatchObject({ mode: 'create', name: 'Gimnasio Central' })
    s.addFavorite({ name: 'Gym', lat: 39.4, lng: -0.7, source: { placeId: 'osm:1' } })
    s.openFavoriteDialog({ id: 'osm:1', name: 'Gimnasio Central', lat: 39.4, lng: -0.7 })
    expect(useAppStore.getState().favoriteDraft).toMatchObject({ mode: 'edit', name: 'Gym' })
  })

  it('navegar hacia un favorito: es el destino de la ruta con su nombre propio', () => {
    const s = useAppStore.getState()
    const f = s.addFavorite({ name: 'Trabajo', lat: 39.41, lng: -0.78 })
    s.goTo(favoriteToPlace(f))
    const wps = useAppStore.getState().waypoints
    expect(wps[wps.length - 1].place).toMatchObject({ name: 'Trabajo', lat: 39.41, lng: -0.78 })
  })

  it('no van en el estado del GPS (no se escriben con cada lectura)', async () => {
    const { useNavStore } = await import('@/store/useNavStore')
    expect('favorites' in useNavStore.getState()).toBe(false)
  })
})
