import { haversine, type LatLngTuple } from '@/utils/distance'
import { SPEED_BINS, STATS_CONFIG, type SpeedBin } from './config'

/**
 * Estadísticas de un recorrido a partir de las lecturas REALES del GPS (nunca de la
 * simulación). Lógica pura, O(n): un recorrido de horas se calcula en milisegundos.
 *
 * Validación de cada lectura (sin descartar una velocidad alta solo por ser alta):
 *  - precisión: peor de 50 m no cuenta (peor de 25 m no cuenta para la máxima);
 *  - continuidad: un hueco de más de 15 s es una interrupción del GPS; no se suma
 *    distancia por encima del hueco y se anota como limitación;
 *  - saltos de posición: un desplazamiento que implicaría > 400 km/h es un error del GPS
 *    (la lectura se aparta; si las siguientes confirman la nueva posición, se reancla);
 *  - coherencia física: un cambio de velocidad de más de ~1,3 g entre dos lecturas
 *    marca esa velocidad como no fiable (no cuenta para el perfil ni la máxima);
 *  - temblor en parado: desplazamientos dentro del error del GPS no suman distancia.
 * Cada lectura representa la mitad del intervalo hasta la anterior y hasta la siguiente
 * (con tope): las lecturas irregulares pesan lo que de verdad duran.
 */

export interface TripSample {
  t: number
  lat: number
  lng: number
  /** m */
  accuracy: number
  /** m/s del dispositivo (null si no lo da). */
  speed: number | null
}

/** Intervalo en que el registro estuvo en pausa (no cuenta como duración ni como hueco). */
export interface TripPause {
  from: number
  to: number
}

export interface SpeedShare {
  bin: SpeedBin
  /** Tiempo en el intervalo (ms). */
  ms: number
  /** Porcentaje con un decimal; la suma de todos es exactamente 100. */
  percent: number
}

export type LimitKind = 'gps-gap' | 'low-accuracy' | 'jumps' | 'incoherent-speed' | 'derived-speed' | 'insufficient'

export interface DataLimit {
  kind: LimitKind
  text: string
}

/** Punto del trazado guardado: [lat, lng, intervalo de velocidad, 1 = empieza tramo tras un hueco]. */
export type TrackPoint = [number, number, number, 0 | 1]

export interface TripStats {
  startedAt: number
  endedAt: number
  /** ms, sin las pausas del registro. */
  duration: number
  movingMs: number
  stoppedMs: number
  /** ms sin señal del GPS (huecos). */
  gapMs: number
  /** m */
  distance: number
  /** Distancia / duración total. */
  avgKmh: number | null
  /** Distancia / tiempo en movimiento. */
  movingAvgKmh: number | null
  maxKmh: number | null
  /** null si los datos no bastan para un perfil fiable. */
  profile: SpeedShare[] | null
  quality: 'good' | 'limited' | 'insufficient'
  limits: DataLimit[]
  totalSamples: number
  validSamples: number
  start: LatLngTuple | null
  end: LatLngTuple | null
  track: TrackPoint[]
}

interface Point {
  s: TripSample
  /** m/s usada para el perfil (null si no es fiable). */
  v: number | null
  derived: boolean
  segStart: boolean
  /** Tiempo (ms) que representa la lectura. */
  w: number
}

export const binIndex = (kmh: number, bins: readonly SpeedBin[] = SPEED_BINS) => {
  const i = bins.findIndex((b) => kmh >= b.from && kmh < b.to)
  return i === -1 ? (kmh < bins[0].from ? 0 : bins.length - 1) : i
}

const pausedBetween = (pauses: readonly TripPause[], a: number, b: number) => pauses.some((p) => p.to > a && p.from < b)

export function computeTripStats(
  input: { samples: readonly TripSample[]; pauses?: readonly TripPause[]; startedAt: number; endedAt: number },
  cfg = STATS_CONFIG,
  bins: readonly SpeedBin[] = SPEED_BINS,
): TripStats {
  const pauses = input.pauses ?? []
  const sorted = [...input.samples]
    .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng) && Math.abs(s.lat) <= 90 && Math.abs(s.lng) <= 180 && Number.isFinite(s.t))
    .sort((a, b) => a.t - b.t)
  const totalSamples = sorted.length
  const pausedMs = pauses.reduce((sum, p) => sum + Math.max(0, Math.min(p.to, input.endedAt) - Math.max(p.from, input.startedAt)), 0)
  const duration = Math.max(0, input.endedAt - input.startedAt - pausedMs)

  let lowAccuracy = 0
  let jumps = 0
  let incoherent = 0
  let gaps = 0
  let gapMs = 0
  let distance = 0
  const pts: Point[] = []
  let rejectedRun = 0

  for (const s of sorted) {
    if (pts.length && s.t <= pts[pts.length - 1].s.t) continue
    if (!Number.isFinite(s.accuracy) || s.accuracy > cfg.maxAccuracy) {
      lowAccuracy++
      continue
    }
    const prev = pts[pts.length - 1]
    if (!prev) {
      pts.push({ s, v: deviceSpeed(s, cfg), derived: false, segStart: true, w: 0 })
      continue
    }
    const dt = (s.t - prev.s.t) / 1000
    const paused = pausedBetween(pauses, prev.s.t, s.t)
    if (paused || dt * 1000 > cfg.gapMs) {
      // Nuevo tramo: la distancia del hueco no se suma.
      if (!paused) {
        gaps++
        gapMs += s.t - prev.s.t
      }
      rejectedRun = 0
      pts.push({ s, v: deviceSpeed(s, cfg), derived: false, segStart: true, w: 0 })
      continue
    }
    const d = haversine(prev.s.lat, prev.s.lng, s.lat, s.lng)
    const implied = dt > 0 ? d / dt : Infinity
    if (implied * 3.6 > cfg.maxPlausibleKmh) {
      jumps++
      // Varias lecturas seguidas en la posición nueva: era la anterior la que fallaba (o
      // hubo un salto real tras un túnel): se empieza un tramo nuevo sin sumar el salto.
      if (++rejectedRun >= 3) {
        rejectedRun = 0
        pts.push({ s, v: deviceSpeed(s, cfg), derived: false, segStart: true, w: 0 })
      }
      continue
    }
    rejectedRun = 0
    const dev = deviceSpeed(s, cfg)
    const jitter = d < Math.max(3, Math.max(s.accuracy, prev.s.accuracy) * 0.5)
    let v: number | null = dev ?? (dt >= 0.5 ? (jitter ? 0 : implied) : prev.v)
    // Coherencia física con la lectura anterior.
    if (v !== null && prev.v !== null && dt > 0 && Math.abs(v - prev.v) / dt > cfg.maxAccel) {
      incoherent++
      v = null
    }
    const moving = (v ?? implied) * 3.6 >= cfg.movingKmh
    // Parado (según la velocidad), un desplazamiento dentro del error del GPS es temblor.
    const tremor = !moving && d < Math.max(10, 2 * Math.max(s.accuracy, prev.s.accuracy))
    if (!(jitter && !moving) && !tremor) distance += d
    pts.push({ s, v, derived: dev === null, segStart: false, w: 0 })
  }

  // Peso temporal de cada lectura dentro de su tramo.
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const before = !p.segStart && i > 0 ? Math.min((p.s.t - pts[i - 1].s.t) / 2, cfg.maxHalfWeightMs) : 0
    const nextP = pts[i + 1]
    const after = nextP && !nextP.segStart ? Math.min((nextP.s.t - p.s.t) / 2, cfg.maxHalfWeightMs) : 0
    p.w = before + after
  }

  let movingMs = 0
  let stoppedMs = 0
  const binMs = bins.map(() => 0)
  for (const p of pts) {
    if (p.v === null) continue
    const kmh = p.v * 3.6
    if (kmh >= cfg.movingKmh) {
      movingMs += p.w
      binMs[binIndex(kmh, bins)] += p.w
    } else stoppedMs += p.w
  }

  // Máxima: sostenida en dos lecturas seguidas fiables (un pico aislado no cuenta).
  let maxMs: number | null = null
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (b.segStart || a.v === null || b.v === null) continue
    if (b.s.t - a.s.t > cfg.maxSpeedPairMs || a.s.accuracy > cfg.maxSpeedAccuracy || b.s.accuracy > cfg.maxSpeedAccuracy) continue
    const sustained = Math.min(a.v, b.v)
    if (maxMs === null || sustained > maxMs) maxMs = sustained
  }

  const validSamples = pts.length
  const derivedShare = pts.length ? pts.filter((p) => p.derived).length / pts.length : 0
  const insufficient =
    validSamples < cfg.minValidSamples || movingMs < cfg.minMovingMs || (totalSamples > 0 && validSamples / totalSamples < cfg.minValidRatio)

  const limits: DataLimit[] = []
  if (insufficient) {
    limits.push({
      kind: 'insufficient',
      text: 'Datos del GPS insuficientes o poco fiables: no se muestran el perfil ni las velocidades para no dar cifras engañosas.',
    })
  }
  if (gaps) limits.push({ kind: 'gps-gap', text: `${gaps} ${gaps === 1 ? 'interrupción' : 'interrupciones'} del GPS (${formatMs(gapMs)} sin señal): esa parte del trazado no se ha medido.` })
  if (lowAccuracy) limits.push({ kind: 'low-accuracy', text: `${lowAccuracy} ${lowAccuracy === 1 ? 'lectura descartada' : 'lecturas descartadas'} por baja precisión.` })
  if (jumps) limits.push({ kind: 'jumps', text: `${jumps} ${jumps === 1 ? 'salto' : 'saltos'} de posición del GPS ignorados.` })
  if (incoherent) limits.push({ kind: 'incoherent-speed', text: `${incoherent} ${incoherent === 1 ? 'velocidad incoherente descartada' : 'velocidades incoherentes descartadas'} (aceleración imposible).` })
  if (derivedShare > 0.5) limits.push({ kind: 'derived-speed', text: 'El dispositivo no daba la velocidad: se ha calculado con el desplazamiento entre lecturas.' })

  const kmh = (m: number, ms: number) => (ms > 0 ? (m / (ms / 1000)) * 3.6 : null)
  return {
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    duration,
    movingMs,
    stoppedMs,
    gapMs,
    distance,
    avgKmh: insufficient ? null : kmh(distance, duration),
    movingAvgKmh: insufficient ? null : kmh(distance, movingMs),
    maxKmh: insufficient || maxMs === null ? null : maxMs * 3.6,
    profile: insufficient ? null : shares(binMs, bins),
    quality: insufficient ? 'insufficient' : limits.length ? 'limited' : 'good',
    limits,
    totalSamples,
    validSamples,
    start: pts.length ? [pts[0].s.lat, pts[0].s.lng] : null,
    end: pts.length ? [pts[pts.length - 1].s.lat, pts[pts.length - 1].s.lng] : null,
    track: simplifyTrack(
      pts.map((p): TrackPoint => [p.s.lat, p.s.lng, p.v === null ? -1 : binIndex(p.v * 3.6, bins), p.segStart ? 1 : 0]),
      cfg.maxTrackPoints,
    ),
  }
}

function deviceSpeed(s: TripSample, cfg: typeof STATS_CONFIG): number | null {
  return s.speed !== null && Number.isFinite(s.speed) && s.speed >= 0 && s.accuracy <= cfg.deviceSpeedAccuracy ? s.speed : null
}

/**
 * Porcentajes con un decimal que suman exactamente 100 (método del mayor resto): se
 * reparten las décimas que se pierden al redondear a los intervalos con más resto.
 */
export function shares(binMs: readonly number[], bins: readonly SpeedBin[] = SPEED_BINS): SpeedShare[] | null {
  const total = binMs.reduce((a, b) => a + b, 0)
  if (total <= 0) return null
  const exact = binMs.map((ms) => (ms / total) * 1000)
  const units = exact.map(Math.floor)
  let left = 1000 - units.reduce((a, b) => a + b, 0)
  const order = exact.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r)
  for (const { i } of order) {
    if (left <= 0) break
    units[i]++
    left--
  }
  return bins.map((bin, i) => ({ bin, ms: binMs[i], percent: units[i] / 10 }))
}

/* ------------------------------------------------------------------ */
/* Trazado guardado: simplificado sin perder la forma ni los colores    */
/* ------------------------------------------------------------------ */

/** Distancia aproximada (m) de un punto a un segmento, en proyección local. */
function segDist(p: TrackPoint, a: TrackPoint, b: TrackPoint): number {
  const k = Math.cos((a[0] * Math.PI) / 180) * 111_320
  const ax = a[1] * k
  const ay = a[0] * 111_320
  const bx = b[1] * k - ax
  const by = b[0] * 111_320 - ay
  const px = p[1] * k - ax
  const py = p[0] * 111_320 - ay
  const len = bx * bx + by * by
  const t = len ? Math.max(0, Math.min(1, (px * bx + py * by) / len)) : 0
  return Math.hypot(px - t * bx, py - t * by)
}

/**
 * Douglas-Peucker iterativo que conserva siempre los cambios de color (intervalo de
 * velocidad) y los inicios de tramo. Se aumenta la tolerancia hasta caber en `max` puntos.
 */
export function simplifyTrack(points: TrackPoint[], max: number): TrackPoint[] {
  if (points.length <= max) return points
  const forced = (i: number) => i === 0 || i === points.length - 1 || points[i][3] === 1 || (i > 0 && points[i][2] !== points[i - 1][2])
  let tol = 2
  for (let round = 0; round < 12; round++) {
    const keep = new Uint8Array(points.length)
    const anchors: number[] = []
    for (let i = 0; i < points.length; i++) if (forced(i)) anchors.push(i)
    for (const i of anchors) keep[i] = 1
    for (let k = 1; k < anchors.length; k++) {
      const stack: [number, number][] = [[anchors[k - 1], anchors[k]]]
      while (stack.length) {
        const [a, b] = stack.pop()!
        let best = -1
        let bestD = tol
        for (let i = a + 1; i < b; i++) {
          const d = segDist(points[i], points[a], points[b])
          if (d > bestD) [best, bestD] = [i, d]
        }
        if (best !== -1) {
          keep[best] = 1
          stack.push([a, best], [best, b])
        }
      }
    }
    const out = points.filter((_, i) => keep[i])
    if (out.length <= max || round === 11) return out.length <= max ? out : out.filter((_, i) => i % Math.ceil(out.length / max) === 0 || i === out.length - 1)
    tol *= 2
  }
  return points
}

export function formatMs(ms: number): string {
  const s = Math.round(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`
  if (m) return `${m} min ${String(sec).padStart(2, '0')} s`
  return `${sec} s`
}
