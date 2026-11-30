import { create } from 'zustand'
import { computeTripStats, simplifyTrack, type TripPause, type TripSample, type TripStats } from '@/features/rally/tripStats'
import { clearDraft, loadDraft, saveDraft, type SavedTrip } from '@/features/rally/tripStore'
import type { LatLngTuple } from '@/utils/distance'

/**
 * Sesión de recorrido del Modo Rally (lecturas GPS reales) y el informe abierto.
 *
 *  recording ─ pausar ─► paused ─ reanudar ─► recording
 *      │ salir de la navegación (o cancelar sin querer)
 *      ▼
 *   stopped: se conserva; «Ver informe» o «Descartar» (nunca se genera un informe solo)
 *      │ «Finalizar recorrido»
 *      ▼
 *   informe (pendiente de guardar o descartar)
 *
 * Perder el GPS no cambia el estado: el hueco se anota en las estadísticas. Pasar del Modo
 * Rally a la navegación normal tampoco: la sesión sigue registrando hasta finalizarla.
 * La simulación nunca se registra (no son datos reales).
 */

export type SessionStatus = 'recording' | 'paused' | 'stopped'

export interface RallySession {
  id: string
  startedAt: number
  status: SessionStatus
  /** Las lecturas viven fuera de React (ver `samples`); aquí solo el recuento para pintar. */
  count: number
  pauses: TripPause[]
  pausedAt: number | null
  planned?: LatLngTuple[]
  destination?: string
}

export interface OpenReport {
  stats: TripStats
  /** 'new' = recién terminado (guardar / descartar); 'saved' = del historial. */
  mode: 'new' | 'saved'
  trip?: SavedTrip
  planned?: LatLngTuple[]
  destination?: string
  /** Informe nuevo cerrado con «Volver al mapa»: sigue pendiente de guardar o descartar. */
  hidden?: boolean
}

interface RallyState {
  session: RallySession | null
  report: OpenReport | null
  startSession: (opts: { planned?: LatLngTuple[]; destination?: string }) => void
  addSample: (s: TripSample) => void
  pause: () => void
  resume: () => void
  /** La navegación terminó sin finalizar el recorrido: se conserva. */
  stop: () => void
  /** Finaliza el recorrido y abre su informe. */
  finish: () => void
  discardSession: () => void
  openSaved: (trip: SavedTrip) => void
  hideReport: () => void
  showReport: () => void
  closeReport: () => void
  /** Recupera un recorrido sin terminar de una visita anterior (si lo hay). */
  restoreDraft: () => Promise<void>
}

/** Lecturas de la sesión: un array normal (sin copias en cada lectura ni renders). */
let samples: TripSample[] = []
export const sessionSamples = () => samples

let lastDraftAt = 0
/** Lecturas ya guardadas en el borrador (solo se escriben los bloques nuevos). */
let draftedUpTo = 0
const DRAFT_EVERY_MS = 20_000

function persistDraft(s: RallySession | null, force = false) {
  if (!s) return
  const now = Date.now()
  if (!force && now - lastDraftAt < DRAFT_EVERY_MS) return
  lastDraftAt = now
  const from = draftedUpTo
  draftedUpTo = samples.length
  saveDraft({ id: s.id, startedAt: s.startedAt, pauses: s.pauses, planned: s.planned, destination: s.destination }, samples, from).catch(() => undefined)
}

const closePause = (s: RallySession, now: number): TripPause[] => (s.pausedAt !== null ? [...s.pauses, { from: s.pausedAt, to: now }] : s.pauses)

export const useRallyStore = create<RallyState>()((set, get) => ({
  session: null,
  report: null,

  startSession: ({ planned, destination }) => {
    const now = Date.now()
    const cur = get().session
    if (cur) {
      // Ya hay uno sin terminar: se continúa (el tiempo sin registrar cuenta como pausa).
      if (cur.status !== 'recording') set({ session: { ...cur, status: 'recording', pauses: closePause(cur, now), pausedAt: null } })
      return
    }
    samples = []
    draftedUpTo = 0
    const session: RallySession = {
      id: `s${now.toString(36)}`,
      startedAt: now,
      status: 'recording',
      count: 0,
      pauses: [],
      pausedAt: null,
      planned: planned && planned.length > 1 ? simplifyPlanned(planned) : undefined,
      destination,
    }
    set({ session })
    persistDraft(session, true)
  },

  addSample: (s) => {
    const cur = get().session
    if (!cur || cur.status !== 'recording') return
    const last = samples[samples.length - 1]
    if (last && s.t <= last.t) return
    samples.push(s)
    set({ session: { ...cur, count: samples.length } })
    persistDraft(get().session)
  },

  pause: () => {
    const cur = get().session
    if (cur?.status === 'recording') {
      set({ session: { ...cur, status: 'paused', pausedAt: Date.now() } })
      persistDraft(get().session, true)
    }
  },
  resume: () => {
    const cur = get().session
    if (cur && cur.status !== 'recording') set({ session: { ...cur, status: 'recording', pauses: closePause(cur, Date.now()), pausedAt: null } })
  },
  stop: () => {
    const cur = get().session
    if (!cur || cur.status === 'stopped') return
    set({ session: { ...cur, status: 'stopped', pausedAt: cur.pausedAt ?? Date.now() } })
    persistDraft(get().session, true)
  },

  finish: () => {
    const cur = get().session
    if (!cur) return
    const now = Date.now()
    const pauses = closePause(cur, now)
    const end = samples.length ? Math.max(samples[samples.length - 1].t, cur.pausedAt ?? 0) : now
    const stats = computeTripStats({ samples, pauses, startedAt: cur.startedAt, endedAt: Math.min(now, Math.max(end, cur.startedAt)) })
    set({ session: null, report: { stats, mode: 'new', planned: cur.planned, destination: cur.destination } })
    samples = []
    draftedUpTo = 0
    clearDraft().catch(() => undefined)
  },

  discardSession: () => {
    samples = []
    draftedUpTo = 0
    set({ session: null })
    clearDraft().catch(() => undefined)
  },

  openSaved: (trip) => set({ report: { stats: trip.stats, mode: 'saved', trip, planned: trip.planned, destination: trip.destination } }),
  hideReport: () => set((s) => ({ report: s.report ? { ...s.report, hidden: true } : null })),
  showReport: () => set((s) => ({ report: s.report ? { ...s.report, hidden: false } : null })),
  closeReport: () => set({ report: null }),

  restoreDraft: async () => {
    if (get().session) return
    const d = await loadDraft().catch(() => null)
    if (!d || d.samples.length === 0) return
    samples = d.samples
    draftedUpTo = samples.length
    const last = d.samples[d.samples.length - 1].t
    set({
      session: { id: d.id, startedAt: d.startedAt, status: 'stopped', count: samples.length, pauses: d.pauses, pausedAt: last, planned: d.planned, destination: d.destination },
    })
  },
}))

/** Ruta planificada guardada con pocos puntos (solo para dibujarla de referencia). */
function simplifyPlanned(points: LatLngTuple[]): LatLngTuple[] {
  return simplifyTrack(points.map(([a, b], i) => [a, b, 0, i === 0 ? 1 : 0]), 800).map(([a, b]) => [a, b])
}
