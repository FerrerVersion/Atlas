import type { Place, PlaceKind } from '@/features/geocoding/geocodingService'
import { haversine } from '@/utils/distance'

/**
 * Lugares favoritos del usuario con nombre propio («Casa», «Trabajo», «Parking habitual»).
 * Se guardan con las preferencias (localStorage, solo cuando cambian: nunca con el GPS).
 * Lógica pura: validación, migración, duplicados, búsqueda y orden.
 */

export interface Favorite {
  id: string
  /** Nombre que le ha puesto el usuario. */
  name: string
  lat: number
  lng: number
  /** Dirección real (de OSM), si se conoce. */
  address?: string
  createdAt: number
  updatedAt: number
  /** De dónde salió (para el icono y para reconocer el lugar al volver a verlo). */
  source?: { placeId?: string; kind?: PlaceKind; kindLabel?: string }
}

export const FAVORITE_NAME_MAX = 40
export const MAX_FAVORITES = 500
/** A menos de esto, un lugar se considera el mismo que un favorito guardado. */
export const SAME_PLACE_M = 15

export type NameCheck = { ok: true; name: string } | { ok: false; error: string }

/** Nombre obligatorio, sin espacios sobrantes y con un límite razonable. */
export function checkName(raw: string): NameCheck {
  const name = raw.replace(/\s+/g, ' ').trim()
  if (!name) return { ok: false, error: 'Escribe un nombre para el lugar.' }
  if (name.length > FAVORITE_NAME_MAX) return { ok: false, error: `Máximo ${FAVORITE_NAME_MAX} caracteres.` }
  return { ok: true, name }
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/** Otro favorito con el mismo nombre (sin distinguir mayúsculas ni tildes). */
export function duplicateName(list: readonly Favorite[], name: string, exceptId?: string): Favorite | undefined {
  const n = norm(name)
  return list.find((f) => f.id !== exceptId && norm(f.name) === n)
}

/** Favorito que corresponde a un lugar (mismo origen o el mismo punto). */
export function favoriteForPlace(list: readonly Favorite[], p: { id?: string; lat: number; lng: number }): Favorite | undefined {
  return list.find((f) => (p.id && f.source?.placeId === p.id) || f.id === p.id || haversine(f.lat, f.lng, p.lat, p.lng) < SAME_PLACE_M)
}

export type FavoriteSort = 'name' | 'date'

export function sortFavorites(list: readonly Favorite[], by: FavoriteSort): Favorite[] {
  return [...list].sort((a, b) => (by === 'name' ? a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }) : b.createdAt - a.createdAt))
}

export function filterFavorites(list: readonly Favorite[], query: string): Favorite[] {
  const q = norm(query)
  if (!q) return [...list]
  return list.filter((f) => norm(f.name).includes(q) || (f.address && norm(f.address).includes(q)))
}

/** El favorito como lugar de Atlas (para centrar el mapa, la ficha o una ruta). */
export function favoriteToPlace(f: Favorite): Place {
  return {
    id: `fav:${f.id}`,
    name: f.name,
    kind: f.source?.kind ?? 'coordinates',
    kindLabel: 'Favorito',
    address: f.address,
    lat: f.lat,
    lng: f.lng,
    source: 'custom',
  }
}

let seq = 0
export const newFavoriteId = (now = Date.now()) => `f${now.toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`

/* ------------------------------------------------------------------ */
/* Carga segura (datos guardados, de versiones antiguas o dañados)      */
/* ------------------------------------------------------------------ */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const validCoords = (lat: unknown, lng: unknown) => finite(lat) && finite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

/**
 * Convierte lo guardado en favoritos válidos. Admite el formato anterior (un `Place` con
 * su nombre de OSM, de cuando los favoritos eran solo una estrella) y descarta lo que no
 * sirve sin romper el resto: un favorito dañado nunca tumba la app.
 */
export function sanitizeFavorites(raw: unknown, now = Date.now()): Favorite[] {
  if (!Array.isArray(raw)) return []
  const out: Favorite[] = []
  const ids = new Set<string>()
  for (const v of raw) {
    if (!isObj(v) || !validCoords(v.lat, v.lng) || typeof v.name !== 'string') continue
    const checked = checkName(v.name.slice(0, FAVORITE_NAME_MAX * 2))
    const name = checked.ok ? checked.name : v.name.trim().slice(0, FAVORITE_NAME_MAX)
    if (!name) continue
    const legacy = !finite(v.createdAt)
    let id = typeof v.id === 'string' && v.id ? (legacy ? `f-${v.id}` : v.id) : newFavoriteId(now)
    if (ids.has(id)) id = newFavoriteId(now)
    ids.add(id)
    const src = isObj(v.source) ? v.source : {}
    out.push({
      id,
      name: name.slice(0, FAVORITE_NAME_MAX),
      lat: v.lat as number,
      lng: v.lng as number,
      address: typeof v.address === 'string' && v.address ? v.address.slice(0, 200) : undefined,
      createdAt: legacy ? now : (v.createdAt as number),
      updatedAt: finite(v.updatedAt) ? v.updatedAt : legacy ? now : (v.createdAt as number),
      source: legacy
        ? { placeId: typeof v.id === 'string' ? v.id : undefined, kind: typeof v.kind === 'string' ? (v.kind as PlaceKind) : undefined, kindLabel: typeof v.kindLabel === 'string' ? v.kindLabel : undefined }
        : {
            placeId: typeof src.placeId === 'string' ? src.placeId : undefined,
            kind: typeof src.kind === 'string' ? (src.kind as PlaceKind) : undefined,
            kindLabel: typeof src.kindLabel === 'string' ? src.kindLabel : undefined,
          },
    })
    if (out.length >= MAX_FAVORITES) break
  }
  return out
}
