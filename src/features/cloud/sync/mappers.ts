import { sanitizeFavorites, type Favorite } from '@/features/favorites/favorites'
import { sanitizeTrip, type SavedTrip } from '@/features/rally/tripStore'
import type { AppState } from '@/store/useAppStore'

/**
 * Conversión entre los datos locales de Atlas y las filas de la nube. Funciones puras:
 * sin red ni almacenamiento, para poder probarlas a fondo. Todo lo que llega de la nube se
 * valida con los mismos saneadores que los datos locales (nunca se confía en la fila).
 */

/* --------------------------------- Ajustes --------------------------------- */

/** Ajustes que viajan entre dispositivos. El historial y la última vista son de cada dispositivo. */
export const SYNCED_SETTINGS = ['themeId', 'uiMode', 'autoNightTheme', 'showLabels', 'autoLoadRoads', 'navPrefs', 'showFavorites'] as const
export type SyncedSettings = Pick<AppState, (typeof SYNCED_SETTINGS)[number]>

export function pickSettings(s: SyncedSettings): SyncedSettings {
  return {
    themeId: s.themeId,
    uiMode: s.uiMode,
    autoNightTheme: s.autoNightTheme,
    showLabels: s.showLabels,
    autoLoadRoads: s.autoLoadRoads,
    navPrefs: s.navPrefs,
    showFavorites: s.showFavorites,
  }
}

/** Huella estable de los ajustes (para detectar cambios reales, no re-renderizados). */
export const settingsKey = (s: SyncedSettings) => JSON.stringify(pickSettings(s))

/* -------------------------------- Favoritos -------------------------------- */

export interface FavoriteRow {
  client_id: string
  name: string
  lat: number
  lng: number
  address: string | null
  source_place_id: string | null
  source_kind: string | null
  client_created_at: string
  client_updated_at: string
  deleted_at?: string | null
  version?: number
  updated_at?: string
}

const iso = (ms: number) => new Date(ms).toISOString()
const ms = (s: string | null | undefined) => (s ? new Date(s).getTime() : 0)

export function favoriteToRow(f: Favorite): FavoriteRow {
  return {
    client_id: f.id,
    name: f.name.trim().slice(0, 40),
    lat: f.lat,
    lng: f.lng,
    address: f.address ? f.address.slice(0, 200) : null,
    source_place_id: f.source?.placeId?.slice(0, 120) ?? null,
    source_kind: f.source?.kind?.slice(0, 40) ?? null,
    client_created_at: iso(f.createdAt),
    client_updated_at: iso(f.updatedAt),
  }
}

/** Fila de la nube → favorito local (validado como cualquier favorito guardado). */
export function rowToFavorite(r: FavoriteRow): Favorite | null {
  const [fav] = sanitizeFavorites([
    {
      id: r.client_id,
      name: r.name,
      lat: r.lat,
      lng: r.lng,
      address: r.address ?? undefined,
      createdAt: ms(r.client_created_at) || Date.now(),
      updatedAt: ms(r.client_updated_at) || ms(r.updated_at) || Date.now(),
      source: r.source_place_id || r.source_kind ? { placeId: r.source_place_id ?? undefined, kind: (r.source_kind ?? undefined) as never } : undefined,
    },
  ])
  return fav ?? null
}

/* -------------------------------- Recorridos ------------------------------- */

/**
 * El trazado completo va a Storage como JSON. `Infinity` (el último intervalo de velocidad
 * no tiene tope) no existe en JSON: se guarda como la cadena "Infinity".
 */
export function encodeTrip(trip: SavedTrip): string {
  return JSON.stringify(trip, (_k, v) => (v === Infinity ? 'Infinity' : v))
}

export function decodeTrip(text: string): SavedTrip | null {
  try {
    return sanitizeTrip(JSON.parse(text, (_k, v) => (v === 'Infinity' ? Infinity : v)))
  } catch {
    return null
  }
}

const kmh = (v: number | null) => (v === null || !Number.isFinite(v) || v < 0 || v > 450 ? null : Math.round(v * 100) / 100)
const nonNeg = (v: number) => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0)

export interface SessionPayload {
  client_id: string
  name: string
  started_at: string
  ended_at: string
  distance_m: number
  avg_kmh: number | null
  moving_avg_kmh: number | null
  max_kmh: number | null
  duration_ms: number
  moving_ms: number
  stopped_ms: number
  gap_ms: number
  gps_quality: 'good' | 'limited' | 'insufficient'
  data_limits: { kind: string; text: string }[]
  start_lat: number | null
  start_lng: number | null
  end_lat: number | null
  end_lng: number | null
  destination: string | null
  track_path: string | null
  track_bytes: number | null
  client_created_at: string
}

export interface BucketPayload {
  bucket_index: number
  from_kmh: number
  to_kmh: number | null
  label: string
  color: string
  percent: number
  time_ms: number
}

/** Resumen del recorrido (tabla) + perfil de velocidades. Sin coordenadas del trazado. */
export function tripToSession(trip: SavedTrip, trackPath: string | null, trackBytes: number | null): { session: SessionPayload; buckets: BucketPayload[] } {
  const s = trip.stats
  let max = kmh(s.maxKmh)
  let mavg = kmh(s.movingAvgKmh)
  // Restricción de la tabla: media en movimiento ≤ máxima (+1 de redondeo).
  if (max !== null && mavg !== null && mavg > max + 1) mavg = null
  if (max === null && mavg === null) max = null
  const session: SessionPayload = {
    client_id: trip.id,
    name: trip.name.trim().slice(0, 60) || 'Recorrido',
    started_at: iso(s.startedAt),
    ended_at: iso(Math.max(s.endedAt, s.startedAt)),
    distance_m: Math.min(5_000_000, Math.max(0, Math.round(s.distance))),
    avg_kmh: kmh(s.avgKmh),
    moving_avg_kmh: mavg,
    max_kmh: max,
    duration_ms: nonNeg(s.duration),
    moving_ms: nonNeg(s.movingMs),
    stopped_ms: nonNeg(s.stoppedMs),
    gap_ms: nonNeg(s.gapMs),
    gps_quality: s.quality,
    data_limits: s.limits.slice(0, 20).map((l) => ({ kind: l.kind, text: l.text.slice(0, 300) })),
    start_lat: s.start?.[0] ?? null,
    start_lng: s.start?.[1] ?? null,
    end_lat: s.end?.[0] ?? null,
    end_lng: s.end?.[1] ?? null,
    destination: trip.destination?.slice(0, 120) ?? null,
    track_path: trackPath,
    track_bytes: trackBytes,
    client_created_at: iso(trip.createdAt),
  }
  const buckets: BucketPayload[] = (s.profile ?? []).slice(0, 16).map((share, i) => ({
    bucket_index: i,
    from_kmh: Math.max(0, share.bin.from),
    to_kmh: Number.isFinite(share.bin.to) ? share.bin.to : null,
    label: share.bin.label.slice(0, 40) || `${share.bin.from} km/h`,
    color: share.bin.color,
    percent: Math.round(share.percent * 10) / 10,
    time_ms: nonNeg(share.ms),
  }))
  // La suma debe ser exactamente 100,0 (la nube lo comprueba); el redondeo se corrige en el mayor.
  if (buckets.length) {
    const total = Math.round(buckets.reduce((a, b) => a + b.percent * 10, 0))
    if (total !== 1000) {
      const big = buckets.reduce((a, b) => (b.percent > a.percent ? b : a))
      big.percent = Math.round(big.percent * 10 + (1000 - total)) / 10
    }
    if (buckets.some((b) => b.percent < 0 || b.percent > 100)) buckets.length = 0
  }
  return { session, buckets }
}

/* -------------------------------- Conflictos ------------------------------- */

/**
 * Política de conflictos (documentada en ATLAS_SYNC.md): gana el último cambio hecho en un
 * dispositivo (hora del cambio, no de subida). Empate → la nube (ya la tienen los demás).
 */
export const localWins = (localChangedAt: number, remoteChangedAt: number) => localChangedAt > remoteChangedAt
