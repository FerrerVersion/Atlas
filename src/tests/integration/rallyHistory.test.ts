import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SPEED_BINS } from '@/features/rally/config'
import { trackRuns, UNKNOWN_SPEED_COLOR } from '@/features/rally/trackRuns'
import { computeTripStats, type TripSample } from '@/features/rally/tripStats'
import {
  checkTripName,
  deleteTrip,
  getTrip,
  listTrips,
  loadDraft,
  newTrip,
  renameTrip,
  sanitizeTrip,
  saveTrip,
  setTripBackendForTests,
} from '@/features/rally/tripStore'
import { sessionSamples, useRallyStore } from '@/store/useRallyStore'
import type { KVBackend } from '@/utils/storage'

/** Almacén en memoria con la misma interfaz que IndexedDB (clonado estructurado). */
function memory(): KVBackend & { raw: Map<string, unknown> } {
  const raw = new Map<string, unknown>()
  return {
    raw,
    get: async <T,>(k: string) => structuredClone(raw.get(k)) as T | undefined,
    set: async (k, v) => void raw.set(k, structuredClone(v)),
    del: async (k) => void raw.delete(k),
    keys: async () => [...raw.keys()],
  }
}

const M = 1 / 111_320
/** 3 min a 50 km/h hacia el norte, 1 lectura por segundo. */
function samples(t0 = 1_700_000_000_000): TripSample[] {
  return Array.from({ length: 181 }, (_, i) => ({ t: t0 + i * 1000, lat: ((i * 50) / 3.6) * M, lng: 0, accuracy: 6, speed: 50 / 3.6 }))
}
const stats = () => {
  const s = samples()
  return computeTripStats({ samples: s, startedAt: s[0].t, endedAt: s[s.length - 1].t })
}

let db: ReturnType<typeof memory>
beforeEach(() => {
  db = memory()
  setTripBackendForTests(db)
})

describe('Historial Rally: guardar y recuperar', () => {
  it('guardar, listar (índice ligero), recuperar el informe completo, renombrar y eliminar', async () => {
    const trip = newTrip(stats(), 'Ruta del domingo', { destination: 'Buñol', planned: [[0, 0], [0.001, 0]] })
    await saveTrip(trip)
    const list = await listTrips()
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: trip.id, name: 'Ruta del domingo' })
    expect('stats' in list[0]).toBe(false) // el índice no carga trazados

    const full = (await getTrip(trip.id))!
    expect(full.stats.distance).toBeCloseTo(trip.stats.distance, 6)
    expect(full.stats.profile!.map((p) => p.percent)).toEqual(trip.stats.profile!.map((p) => p.percent))
    expect(full.stats.track.length).toBeGreaterThan(1)
    expect(full.bins.map((b) => b.label)).toEqual(SPEED_BINS.map((b) => b.label))

    await renameTrip(trip.id, 'Vuelta nocturna')
    expect((await listTrips())[0].name).toBe('Vuelta nocturna')
    expect((await getTrip(trip.id))!.name).toBe('Vuelta nocturna')

    await deleteTrip(trip.id)
    expect(await listTrips()).toEqual([])
    expect(await getTrip(trip.id)).toBeNull()
  })

  it('dos guardados seguidos no se pisan el índice', async () => {
    await Promise.all([saveTrip(newTrip(stats(), 'A')), saveTrip(newTrip(stats(), 'B'))])
    expect((await listTrips()).map((t) => t.name).sort()).toEqual(['A', 'B'])
  })

  it('el nombre es obligatorio y con límite', () => {
    expect(checkTripName('  ').ok).toBe(false)
    expect(checkTripName('Viaje a   Valencia')).toEqual({ ok: true, name: 'Viaje a Valencia' })
    expect(checkTripName('x'.repeat(61)).ok).toBe(false)
  })

  it('datos dañados: se ignoran sin romper el historial', async () => {
    const good = newTrip(stats(), 'Bueno')
    await saveTrip(good)
    db.raw.set('trip:roto', { v: 1, id: 'roto', name: 'Roto', bins: 'no', stats: {} })
    db.raw.set('index', [...((db.raw.get('index') as unknown[]) ?? []), { id: 'roto', name: 'Roto', createdAt: 1, startedAt: 1, distance: 1, duration: 1 }, { basura: true }, null])
    expect((await listTrips()).map((t) => t.name)).toEqual(['Bueno', 'Roto'])
    expect(await getTrip('roto')).toBeNull()
    expect(sanitizeTrip({ ...good, stats: { ...good.stats, endedAt: good.stats.startedAt - 1 } })).toBeNull()
    expect(sanitizeTrip({ ...good, stats: { ...good.stats, maxKmh: 'mucho' } })).toBeNull()
    // Puntos del trazado inválidos se descartan uno a uno.
    const t = sanitizeTrip({ ...good, stats: { ...good.stats, track: [[0, 0, 0, 1], [999, 0, 0, 0], 'x', [0.001, 0, 9, 0]] } })!
    expect(t.stats.track).toEqual([[0, 0, 0, 1]])
  })
})

describe('sesión de recorrido (Modo Rally)', () => {
  beforeEach(() => {
    useRallyStore.getState().discardSession()
    useRallyStore.getState().closeReport()
  })

  it('finalizar genera el informe con las lecturas reales; el borrador se limpia', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const s0 = samples()
    vi.setSystemTime(s0[0].t)
    const st = useRallyStore.getState()
    st.startSession({ planned: [[0, 0], [0.01, 0]], destination: 'Casa' })
    for (const s of s0) st.addSample(s)
    expect(useRallyStore.getState().session!.count).toBe(181)
    vi.setSystemTime(s0[180].t)
    st.finish()
    const report = useRallyStore.getState().report!
    expect(report.mode).toBe('new')
    expect(report.stats.avgKmh!).toBeCloseTo(50, -0.5)
    expect(report.destination).toBe('Casa')
    expect(useRallyStore.getState().session).toBeNull()
    expect(sessionSamples()).toEqual([])
    await new Promise((r) => setTimeout(r, 0))
    expect(await loadDraft()).toBeNull()
    vi.useRealTimers()
  })

  it('en pausa no se registra y el tiempo en pausa no cuenta como duración', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const s0 = samples()
    vi.setSystemTime(s0[0].t)
    const st = useRallyStore.getState()
    st.startSession({})
    s0.slice(0, 91).forEach((s) => st.addSample(s))
    vi.setSystemTime(s0[90].t + 500)
    st.pause()
    st.addSample({ ...s0[91], t: s0[90].t + 30_000 }) // ignorada: en pausa
    vi.setSystemTime(s0[90].t + 60_000)
    st.resume()
    s0.slice(91).forEach((s) => st.addSample({ ...s, t: s.t + 60_000 }))
    vi.setSystemTime(s0[180].t + 60_000)
    st.finish()
    const r = useRallyStore.getState().report!.stats
    expect(r.duration / 1000).toBeCloseTo(180, -1)
    expect(r.gapMs).toBe(0)
    vi.useRealTimers()
  })

  it('cancelar la navegación no genera informe ni pierde datos; se puede ver después o descartar', () => {
    const st = useRallyStore.getState()
    st.startSession({})
    samples().slice(0, 30).forEach((s) => st.addSample(s))
    st.stop()
    expect(useRallyStore.getState().report).toBeNull()
    expect(useRallyStore.getState().session!.status).toBe('stopped')
    expect(useRallyStore.getState().session!.count).toBe(30)
    // Volver a entrar en el Modo Rally continúa el mismo recorrido.
    st.startSession({})
    expect(useRallyStore.getState().session!.status).toBe('recording')
    expect(useRallyStore.getState().session!.count).toBe(30)
    st.discardSession()
    expect(useRallyStore.getState().session).toBeNull()
  })

  it('un recorrido sin terminar se guarda como borrador y se recupera al volver a abrir Atlas', async () => {
    const st = useRallyStore.getState()
    st.startSession({ destination: 'Trabajo' })
    samples().slice(0, 40).forEach((s) => st.addSample(s))
    st.stop()
    await new Promise((r) => setTimeout(r, 0))
    // «Recarga»: se pierde el estado en memoria y se recupera del almacén.
    useRallyStore.setState({ session: null })
    await useRallyStore.getState().restoreDraft()
    const s = useRallyStore.getState().session!
    expect(s.status).toBe('stopped')
    expect(s.count).toBe(40)
    expect(s.destination).toBe('Trabajo')
  })
})

describe('borrador por bloques (recorridos largos)', () => {
  it('guarda solo los bloques nuevos y recupera todas las lecturas', async () => {
    const { saveDraft, DRAFT_CHUNK } = await import('@/features/rally/tripStore')
    const all = Array.from({ length: 1500 }, (_, i) => ({ t: 1e12 + i * 1000, lat: i * 1e-5, lng: 0, accuracy: 5, speed: 10 }))
    const meta = { id: 'd1', startedAt: 1e12, pauses: [] }
    await saveDraft(meta, all.slice(0, 700), 0)
    const writes: string[] = []
    const set = db.set
    db.set = async (k, v) => {
      writes.push(k)
      return set(k, v)
    }
    await saveDraft(meta, all, 700)
    // Solo el bloque incompleto (1) y el nuevo (2), más la cabecera: el bloque 0 no se reescribe.
    expect(writes.sort()).toEqual(['draft', 'draft:1', 'draft:2'])
    const d = (await loadDraft())!
    expect(d.samples).toHaveLength(1500)
    expect(d.samples[1499].t).toBe(all[1499].t)
    expect(DRAFT_CHUNK).toBe(600)
  })
})

describe('trazado coloreado', () => {
  it('cambia de color por intervalo de velocidad y se corta en las interrupciones del GPS', () => {
    const runs = trackRuns(
      [
        [0, 0, 0, 1],
        [0, 0.001, 0, 0],
        [0, 0.002, 1, 0],
        [0, 0.003, 1, 0],
        [0, 0.01, 1, 1], // tras un hueco
        [0, 0.011, -1, 0],
      ],
      SPEED_BINS,
    )
    // Tras el hueco solo hay un punto de ese color: el trazo siguiente sale de él (sin unir el hueco).
    expect(runs.map((r) => r.color)).toEqual([SPEED_BINS[0].color, SPEED_BINS[1].color, UNKNOWN_SPEED_COLOR])
    // El tramo de color nuevo empieza donde acaba el anterior.
    expect(runs[1].points[0]).toEqual([0, 0.001])
    expect(runs[1].points.at(-1)).toEqual([0, 0.003])
    expect(runs[2].points[0]).toEqual([0, 0.01])
  })
})
