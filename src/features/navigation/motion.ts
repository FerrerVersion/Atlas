import { haversine } from '@/utils/distance'

/**
 * ¿Está el usuario conduciendo? Máquina de estados sobre las lecturas del GPS que la app
 * ya recibe (no pide permisos nuevos ni mantiene el GPS encendido por su cuenta).
 *
 *   stationary ⇄ moving ⇄ driving        gps-unavailable (sin datos suficientes)
 *
 * Nunca decide con una sola lectura: usa la mediana de la velocidad en una ventana de
 * ~12 s, descarta lecturas imprecisas y exige que un estado nuevo se mantenga un tiempo
 * antes de cambiar. Salir de «conduciendo» cuesta más que entrar: un coche parado en un
 * semáforo sigue siendo un coche (90 s), y el tráfico lento no se confunde con caminar
 * (solo cuentan velocidades de paseo durante 30 s). Sin señal, «conduciendo» se mantiene
 * 60 s (un túnel) y después pasa a un estado neutral que no bloquea nada.
 */

export type MotionStatus = 'stationary' | 'moving' | 'driving' | 'gps-unavailable'
export type Activity = 'still' | 'walking' | 'running' | 'vehicle' | 'unknown'

export interface MotionConfig {
  /** Ventana de lecturas que se analizan. */
  windowMs: number
  /** Lecturas válidas mínimas en la ventana para decidir algo. */
  minFixes: number
  /** Lecturas con peor precisión se descartan. */
  maxAccuracy: number
  /** Sin lecturas desde hace este tiempo: no hay datos. */
  staleMs: number
  /** Umbrales de velocidad (m/s) de la mediana: parado < still ≤ caminar < run ≤ correr/bici < drive ≤ vehículo. */
  stillMs: number
  runMs: number
  driveMs: number
  /** Un pico sostenido por encima de esto (p90) también indica vehículo. */
  driveFastMs: number
  /** Tiempo que debe mantenerse la conducción para darla por buena. */
  enterDrivingMs: number
  /** Parado tras conducir: tiempo hasta dejar de considerarlo conducción (semáforos, atascos). */
  leaveDrivingStillMs: number
  /** Caminando tras conducir (velocidad de paseo): tiempo hasta dejar de conducir. */
  leaveDrivingWalkMs: number
  /** Sin señal tras conducir: tiempo que se mantiene «conduciendo». */
  leaveDrivingNoGpsMs: number
  /** Resto de cambios (parado ⇄ en movimiento ⇄ sin datos). */
  settleMs: number
}

export const MOTION_CONFIG: MotionConfig = {
  windowMs: 12_000,
  minFixes: 3,
  maxAccuracy: 50,
  staleMs: 10_000,
  stillMs: 0.8, // < 3 km/h
  runMs: 2.5, // 9 km/h: por encima ya no es caminar
  driveMs: 7, // 25 km/h sostenidos: no es correr
  driveFastMs: 11, // 40 km/h
  enterDrivingMs: 8_000,
  leaveDrivingStillMs: 90_000,
  leaveDrivingWalkMs: 30_000,
  leaveDrivingNoGpsMs: 60_000,
  settleMs: 4_000,
}

export interface MotionFix {
  lat: number
  lng: number
  accuracy: number
  /** m/s del dispositivo, si lo da. */
  speed: number | null
  timestamp: number
}

interface Sample {
  fix: MotionFix
  /** Velocidad estimada en esta lectura (m/s). */
  speed: number
}

export interface MotionState {
  status: MotionStatus
  activity: Activity
  /** Desde cuándo está en el estado actual. */
  since: number
  /** Estado al que tienden las lecturas y desde cuándo (para no cambiar a la primera). */
  candidate: { status: MotionStatus; since: number } | null
  samples: Sample[]
  lastFixAt: number | null
  /** Mediana de la velocidad en la ventana (m/s), o null sin datos suficientes. */
  speed: number | null
  /**
   * Confianza (0-1) en la estimación: cuántas lecturas hay, lo precisas que son y lo de
   * acuerdo que están entre sí. El GPS no «ve» un coche: solo estima por la velocidad.
   */
  confidence: number
}

export const initialMotion = (now = 0): MotionState => ({
  status: 'gps-unavailable',
  activity: 'unknown',
  since: now,
  candidate: null,
  samples: [],
  lastFixAt: null,
  speed: null,
  confidence: 0,
})

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const percentile = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]
}

/** Velocidad de una lectura: la del GPS si es fiable; si no, la del desplazamiento real. */
function sampleSpeed(prev: Sample | undefined, fix: MotionFix): number {
  if (fix.speed !== null && Number.isFinite(fix.speed) && fix.speed >= 0 && fix.accuracy <= 30) return fix.speed
  if (!prev) return 0
  const dt = (fix.timestamp - prev.fix.timestamp) / 1000
  if (dt < 0.5) return prev.speed
  const d = haversine(prev.fix.lat, prev.fix.lng, fix.lat, fix.lng)
  // Desplazamientos dentro del error del GPS no son movimiento.
  if (d < Math.max(4, Math.max(fix.accuracy, prev.fix.accuracy) * 0.6)) return 0
  return d / dt
}

type Raw = { status: MotionStatus; activity: Activity; speed: number | null; confidence: number }

/** Lo que dicen las lecturas recientes, sin histéresis. */
function rawStatus(samples: Sample[], cfg: MotionConfig): Raw {
  if (samples.length < cfg.minFixes) return { status: 'gps-unavailable', activity: 'unknown', speed: null, confidence: 0 }
  const speeds = samples.map((s) => s.speed)
  const m = median(speeds)
  const p90 = percentile(speeds, 0.9)
  const raw: Omit<Raw, 'confidence'> =
    m < cfg.stillMs
      ? { status: 'stationary', activity: 'still', speed: m }
      : m >= cfg.driveMs || (p90 >= cfg.driveFastMs && m >= cfg.runMs)
        ? { status: 'driving', activity: 'vehicle', speed: m }
        : { status: 'moving', activity: m < cfg.runMs ? 'walking' : 'running', speed: m }
  return { ...raw, confidence: confidenceOf(samples, raw.status, cfg) }
}

/** Confianza: lecturas suficientes × precisión × acuerdo de las lecturas con el estado. */
function confidenceOf(samples: Sample[], status: MotionStatus, cfg: MotionConfig): number {
  const amount = Math.min(1, samples.length / (cfg.minFixes * 2))
  const acc = median(samples.map((s) => s.fix.accuracy))
  const precision = acc <= 15 ? 1 : acc <= 30 ? 0.8 : 0.6
  const agrees = (v: number) =>
    status === 'stationary' ? v < cfg.stillMs * 2 : status === 'driving' ? v >= cfg.runMs : v >= cfg.stillMs * 0.5 && v < cfg.driveFastMs
  const agreement = samples.filter((s) => agrees(s.speed)).length / samples.length
  return Math.round(amount * precision * agreement * 100) / 100
}

/** Tiempo que debe mantenerse `to` para cambiar desde `from`. */
function dwell(from: MotionStatus, to: MotionStatus, activity: Activity, cfg: MotionConfig): number {
  if (to === 'driving') return cfg.enterDrivingMs
  if (from === 'driving') {
    if (to === 'stationary') return cfg.leaveDrivingStillMs
    if (to === 'gps-unavailable') return cfg.leaveDrivingNoGpsMs
    // Tráfico lento (velocidades de correr/bici) sigue siendo conducir: solo cuenta caminar.
    return activity === 'walking' ? cfg.leaveDrivingWalkMs : Infinity
  }
  return cfg.settleMs
}

function transition(state: MotionState, raw: Raw, now: number, cfg: MotionConfig): MotionState {
  const next: MotionState = { ...state, speed: raw.speed, confidence: raw.confidence }
  if (raw.status === state.status) {
    next.candidate = null
    // La actividad se refina dentro del mismo estado (p. ej. de caminar a correr).
    next.activity = state.status === 'driving' ? 'vehicle' : raw.activity
    return next
  }
  // En un coche parado o en tráfico lento, la actividad sigue siendo «vehículo».
  if (state.status === 'driving') {
    next.activity = 'vehicle'
    // Tráfico lento (velocidades de correr o de bici): sigue conduciendo y no cuenta para salir.
    if (raw.status === 'moving' && raw.activity !== 'walking') {
      next.candidate = null
      return next
    }
  }
  const candidate = state.candidate?.status === raw.status ? state.candidate : { status: raw.status, since: now }
  next.candidate = candidate
  // Para «conduciendo» hace falta además una confianza mínima (si no, se queda como está).
  const confident = raw.status !== 'driving' || raw.confidence >= MIN_DRIVING_CONFIDENCE
  if (confident && now - candidate.since >= dwell(state.status, raw.status, raw.activity, cfg)) {
    next.status = raw.status
    next.activity = raw.activity
    next.since = now
    next.candidate = null
  }
  return next
}

/** Nueva lectura del GPS. */
export function updateMotion(state: MotionState, fix: MotionFix, cfg: MotionConfig = MOTION_CONFIG): MotionState {
  const now = fix.timestamp
  const kept = state.samples.filter((s) => now - s.fix.timestamp <= cfg.windowMs && s.fix.timestamp < now)
  const samples =
    fix.accuracy <= cfg.maxAccuracy && Number.isFinite(fix.lat) && Number.isFinite(fix.lng)
      ? [...kept, { fix, speed: sampleSpeed(kept[kept.length - 1], fix) }]
      : kept
  return transition({ ...state, samples, lastFixAt: now }, rawStatus(samples, cfg), now, cfg)
}

/** Paso del tiempo sin lecturas (señal perdida): se llama periódicamente. */
export function tickMotion(state: MotionState, now: number, cfg: MotionConfig = MOTION_CONFIG): MotionState {
  const samples = state.samples.filter((s) => now - s.fix.timestamp <= cfg.windowMs)
  const stale = state.lastFixAt === null || now - state.lastFixAt >= cfg.staleMs
  if (!stale && samples.length === state.samples.length) return state
  const raw: Raw = stale ? { status: 'gps-unavailable', activity: 'unknown', speed: null, confidence: 0 } : rawStatus(samples, cfg)
  return transition({ ...state, samples }, raw, now, cfg)
}

/** Confianza mínima para dar por buena la conducción (estado indeterminado si no). */
export const MIN_DRIVING_CONFIDENCE = 0.6

/** La simulación (▶) se bloquea solo cuando se está conduciendo con suficiente confianza. */
export const simulationBlocked = (m: MotionState, lockEnabled = true) => lockEnabled && m.status === 'driving'

export const MOTION_TEXT: Record<MotionStatus, string> = {
  stationary: 'Detenido',
  moving: 'En movimiento',
  driving: 'Conduciendo',
  'gps-unavailable': 'Sin datos de GPS',
}

export const ACTIVITY_TEXT: Record<Activity, string> = {
  still: 'parado',
  walking: 'caminando',
  running: 'corriendo o en bici',
  vehicle: 'en vehículo',
  unknown: 'sin datos',
}
