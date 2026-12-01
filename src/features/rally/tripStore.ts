import { openLocalStore } from '@/utils/localStore'
import type { KVBackend } from '@/utils/storage'
import type { LatLngTuple } from '@/utils/distance'
import { SPEED_BINS, type SpeedBin } from './config'
import type { DataLimit, SpeedShare, TrackPoint, TripPause, TripSample, TripStats } from './tripStats'

/**
 * Historial Rally: recorridos que el usuario decide guardar, en IndexedDB (un almacén
 * propio, `atlas-rally`). NUNCA en localStorage: un trazado de horas no cabe ahí.
 *
 *  - `index`: lista ligera (nombre, fecha, distancia, duración) para pintar el historial
 *    sin cargar los trazados;
 *  - `trip:<id>`: el informe completo (estadísticas, trazado simplificado y la ruta
 *    planificada), lo necesario para reconstruirlo, no una captura.
 *  - `draft`: el recorrido en curso, por si la app se cierra antes de terminarlo.
 * Todo lo que se lee se valida: un registro dañado se ignora sin romper el resto.
 */

export const TRIP_NAME_MAX = 60

/** Aviso para la lista del historial: algo se ha guardado, renombrado o borrado. */
export const TRIPS_CHANGED = 'atlas:trips-changed'
export const tripsChanged = () => window.dispatchEvent(new Event(TRIPS_CHANGED))

/**
 * Cambios del historial para quien quiera seguirlos (la sincronización opcional): se avisa
 * tras guardar, renombrar o borrar. `remote` = el cambio viene de la nube (no se reenvía).
 */
export type TripMutation = { op: 'save' | 'delete'; id: string; remote: boolean }
const mutationListeners = new Set<(m: TripMutation) => void>()
export function onTripMutation(fn: (m: TripMutation) => void): () => void {
  mutationListeners.add(fn)
  return () => mutationListeners.delete(fn)
}
const emit = (m: TripMutation) => mutationListeners.forEach((l) => l(m))
export const MAX_TRIPS = 300

export interface SavedTrip {
  v: 1
  id: string
  name: string
  createdAt: number
  updatedAt: number
  /** Intervalos de velocidad con los que se calculó (por si la configuración cambia). */
  bins: SpeedBin[]
  stats: TripStats
  /** Ruta planificada (simplificada), para comparar con lo recorrido. */
  planned?: LatLngTuple[]
  destination?: string
}

export interface TripSummary {
  id: string
  name: string
  createdAt: number
  startedAt: number
  distance: number
  duration: number
}

/** Recorrido en curso guardado de vez en cuando (para no perderlo si se cierra la app). */
export interface TripDraft {
  v: 1
  id: string
  startedAt: number
  samples: TripSample[]
  pauses: TripPause[]
  planned?: LatLngTuple[]
  destination?: string
}

let backend: KVBackend | null | undefined

function db(): KVBackend {
  if (backend === undefined || backend === null) backend = openLocalStore('atlas-rally', 'trips')
  return backend
}

/** Solo para tests. */
export function setTripBackendForTests(b: KVBackend | null) {
  backend = b
}

export const isPersistent = () => typeof indexedDB !== 'undefined'

/* ------------------------------ Validación ------------------------------ */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown): v is number => typeof v === 'number' && !Number.isNaN(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const coord = (v: unknown): v is LatLngTuple => Array.isArray(v) && v.length >= 2 && finite(v[0]) && finite(v[1]) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180
const nullableNum = (v: unknown) => (v === null ? null : finite(v) ? v : undefined)

export function checkTripName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.replace(/\s+/g, ' ').trim()
  if (!name) return { ok: false, error: 'Escribe un nombre para el recorrido.' }
  if (name.length > TRIP_NAME_MAX) return { ok: false, error: `Máximo ${TRIP_NAME_MAX} caracteres.` }
  return { ok: true, name }
}

function sanitizeBins(v: unknown): SpeedBin[] | null {
  if (!Array.isArray(v) || v.length === 0) return null
  const out: SpeedBin[] = []
  for (const b of v) {
    if (!isObj(b) || !finite(b.from) || !num(b.to) || typeof b.label !== 'string' || typeof b.color !== 'string') return null
    if (!/^#[0-9a-f]{3,8}$/i.test(b.color)) return null
    out.push({ from: b.from, to: b.to, label: b.label.slice(0, 40), color: b.color })
  }
  return out
}

function sanitizeStats(v: unknown, bins: SpeedBin[]): TripStats | null {
  if (!isObj(v)) return null
  const n = (k: string) => (finite(v[k]) && (v[k] as number) >= 0 ? (v[k] as number) : null)
  const startedAt = n('startedAt')
  const endedAt = n('endedAt')
  const duration = n('duration')
  const distance = n('distance')
  if (startedAt === null || endedAt === null || duration === null || distance === null || endedAt < startedAt) return null
  const avg = nullableNum(v.avgKmh)
  const mavg = nullableNum(v.movingAvgKmh)
  const max = nullableNum(v.maxKmh)
  if (avg === undefined || mavg === undefined || max === undefined) return null
  const track: TrackPoint[] = []
  if (Array.isArray(v.track)) {
    for (const p of v.track) {
      if (!Array.isArray(p) || !coord(p)) continue
      const bin: unknown = (p as unknown[])[2]
      if (typeof bin === 'number' && Number.isInteger(bin) && bin >= -1 && bin < bins.length) track.push([p[0], p[1], bin, (p as unknown[])[3] === 1 ? 1 : 0])
    }
  }
  let profile: SpeedShare[] | null = null
  if (Array.isArray(v.profile)) {
    if (v.profile.length !== bins.length) return null
    profile = v.profile.map((s, i) => ({ bin: bins[i], ms: isObj(s) && finite(s.ms) ? s.ms : 0, percent: isObj(s) && finite(s.percent) ? Math.min(100, Math.max(0, s.percent)) : 0 }))
  } else if (v.profile !== null) return null
  const limits: DataLimit[] = Array.isArray(v.limits)
    ? v.limits.filter((l): l is DataLimit => isObj(l) && typeof l.kind === 'string' && typeof l.text === 'string').map((l) => ({ kind: l.kind, text: l.text.slice(0, 300) }))
    : []
  const quality = v.quality === 'good' || v.quality === 'limited' || v.quality === 'insufficient' ? v.quality : 'limited'
  return {
    startedAt,
    endedAt,
    duration,
    movingMs: n('movingMs') ?? 0,
    stoppedMs: n('stoppedMs') ?? 0,
    gapMs: n('gapMs') ?? 0,
    distance,
    avgKmh: avg,
    movingAvgKmh: mavg,
    maxKmh: max,
    profile,
    quality,
    limits,
    totalSamples: n('totalSamples') ?? 0,
    validSamples: n('validSamples') ?? 0,
    start: coord(v.start) ? [v.start[0], v.start[1]] : null,
    end: coord(v.end) ? [v.end[0], v.end[1]] : null,
    track,
  }
}

/** Valida un recorrido leído del almacén; null si no se puede reconstruir el informe. */
export function sanitizeTrip(v: unknown): SavedTrip | null {
  if (!isObj(v) || v.v !== 1 || typeof v.id !== 'string' || !v.id || typeof v.name !== 'string') return null
  const bins = sanitizeBins(v.bins)
  if (!bins) return null
  const stats = sanitizeStats(v.stats, bins)
  if (!stats) return null
  const name = checkTripName(v.name)
  return {
    v: 1,
    id: v.id,
    name: name.ok ? name.name : v.name.slice(0, TRIP_NAME_MAX) || 'Recorrido',
    createdAt: finite(v.createdAt) ? v.createdAt : stats.endedAt,
    updatedAt: finite(v.updatedAt) ? v.updatedAt : stats.endedAt,
    bins,
    stats,
    planned: Array.isArray(v.planned) ? v.planned.filter(coord).map((p) => [p[0], p[1]] as LatLngTuple) : undefined,
    destination: typeof v.destination === 'string' ? v.destination.slice(0, 120) : undefined,
  }
}

const summaryOf = (t: SavedTrip): TripSummary => ({
  id: t.id,
  name: t.name,
  createdAt: t.createdAt,
  startedAt: t.stats.startedAt,
  distance: t.stats.distance,
  duration: t.stats.duration,
})

function sanitizeIndex(v: unknown): TripSummary[] {
  if (!Array.isArray(v)) return []
  return v.filter(
    (s): s is TripSummary =>
      isObj(s) && typeof s.id === 'string' && typeof s.name === 'string' && finite(s.createdAt) && finite(s.startedAt) && finite(s.distance) && finite(s.duration),
  )
}

/* ------------------------------ Operaciones ------------------------------ */

// Las escrituras del índice van en cola (dos guardados seguidos no se pisan).
let queue: Promise<unknown> = Promise.resolve()
const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
  const run = queue.then(fn, fn)
  queue = run.catch(() => undefined)
  return run
}

export async function listTrips(): Promise<TripSummary[]> {
  return sanitizeIndex(await db().get('index'))
}

export async function getTrip(id: string): Promise<SavedTrip | null> {
  return sanitizeTrip(await db().get(`trip:${id}`))
}

export function saveTrip(trip: SavedTrip, opts: { remote?: boolean } = {}): Promise<void> {
  return serial(async () => {
    await db().set(`trip:${trip.id}`, trip)
    const index = (await listTrips()).filter((s) => s.id !== trip.id)
    await db().set('index', [summaryOf(trip), ...index].slice(0, MAX_TRIPS))
  }).then(() => emit({ op: 'save', id: trip.id, remote: !!opts.remote }))
}

export function renameTrip(id: string, name: string): Promise<SavedTrip | null> {
  return serial(async () => {
    const trip = await getTrip(id)
    if (!trip) return null
    const next = { ...trip, name, updatedAt: Date.now() }
    await db().set(`trip:${id}`, next)
    await db().set(
      'index',
      (await listTrips()).map((s) => (s.id === id ? { ...s, name } : s)),
    )
    return next
  }).then((next) => {
    if (next) emit({ op: 'save', id, remote: false })
    return next
  })
}

export function deleteTrip(id: string, opts: { remote?: boolean } = {}): Promise<void> {
  return serial(async () => {
    await db().del(`trip:${id}`)
    await db().set(
      'index',
      (await listTrips()).filter((s) => s.id !== id),
    )
  }).then(() => emit({ op: 'delete', id, remote: !!opts.remote }))
}

/** Borra todos los recorridos guardados (el recorrido en curso y lo demás no se tocan). */
export function deleteAllTrips(): Promise<void> {
  let ids: string[] = []
  return serial(async () => {
    ids = (await listTrips()).map((t) => t.id)
    for (const k of await db().keys()) if (k.startsWith('trip:')) await db().del(k)
    await db().set('index', [])
  }).then(() => ids.forEach((id) => emit({ op: 'delete', id, remote: false })))
}

/** Espacio aproximado (bytes) de los recorridos guardados, leyéndolos del almacén. */
export async function tripsStorageBytes(): Promise<number> {
  let total = 0
  for (const k of await db().keys()) {
    if (!k.startsWith('trip:') && k !== 'index') continue
    const v = await db().get<unknown>(k)
    if (v !== undefined) total += new Blob([JSON.stringify(v)]).size
  }
  return total
}

export function newTrip(stats: TripStats, name: string, extra: { planned?: LatLngTuple[]; destination?: string } = {}): SavedTrip {
  const now = Date.now()
  return {
    v: 1,
    id: `t${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    name,
    createdAt: now,
    updatedAt: now,
    bins: SPEED_BINS.map((b) => ({ ...b })),
    stats,
    planned: extra.planned,
    destination: extra.destination,
  }
}

/* ------------------------------ Borrador ------------------------------ */

/**
 * El recorrido en curso se guarda por bloques de lecturas: cada guardado escribe solo los
 * bloques nuevos o incompletos (un recorrido de horas no reescribe megas cada vez).
 */
export const DRAFT_CHUNK = 600

export interface DraftMeta {
  v: 1
  id: string
  startedAt: number
  pauses: TripPause[]
  planned?: LatLngTuple[]
  destination?: string
  /** Lecturas en total (los bloques son de DRAFT_CHUNK). */
  count: number
}

/** Guarda la cabecera y los bloques desde `fromSample` (lo ya guardado no se reescribe). */
export function saveDraft(meta: Omit<DraftMeta, 'v' | 'count'>, samples: readonly TripSample[], fromSample: number) {
  return serial(async () => {
    const first = Math.floor(Math.max(0, fromSample) / DRAFT_CHUNK)
    const last = Math.floor(Math.max(0, samples.length - 1) / DRAFT_CHUNK)
    for (let c = first; c <= last && samples.length; c++) await db().set(`draft:${c}`, samples.slice(c * DRAFT_CHUNK, (c + 1) * DRAFT_CHUNK))
    await db().set('draft', { v: 1, ...meta, count: samples.length } satisfies DraftMeta)
  })
}

export function clearDraft() {
  return serial(async () => {
    for (const k of await db().keys()) if (k === 'draft' || k.startsWith('draft:')) await db().del(k)
  })
}

export async function loadDraft(): Promise<TripDraft | null> {
  const v = await db().get<unknown>('draft')
  if (!isObj(v) || v.v !== 1 || typeof v.id !== 'string' || !finite(v.startedAt) || !finite(v.count)) return null
  const raw: unknown[] = []
  for (let c = 0; c * DRAFT_CHUNK < v.count; c++) {
    const chunk = await db().get<unknown>(`draft:${c}`)
    if (Array.isArray(chunk)) raw.push(...chunk)
  }
  const samples = raw.filter(
    (s): s is TripSample => isObj(s) && finite(s.t) && finite(s.lat) && finite(s.lng) && finite(s.accuracy) && (s.speed === null || finite(s.speed)),
  )
  const pauses = Array.isArray(v.pauses) ? v.pauses.filter((p): p is TripPause => isObj(p) && finite(p.from) && finite(p.to)) : []
  return {
    v: 1,
    id: v.id,
    startedAt: v.startedAt,
    samples,
    pauses,
    planned: Array.isArray(v.planned) ? v.planned.filter(coord) : undefined,
    destination: typeof v.destination === 'string' ? v.destination : undefined,
  }
}
