import { describe, expect, it } from 'vitest'
import { initialMotion, MOTION_CONFIG, simulationBlocked, tickMotion, updateMotion, type MotionFix, type MotionState } from '@/features/navigation/motion'

/**
 * Detección de conducción con lecturas sintéticas (1 por segundo, en el ecuador:
 * 1 m ≈ 1/111 320°). Cada escenario recorre una línea recta hacia el este.
 */
const M = 1 / 111_320

function trip(segments: { seconds: number; ms: number; accuracy?: number; gpsSpeed?: boolean; jitter?: number; gap?: boolean }[], start: MotionState = initialMotion()) {
  let s = start
  let x = 0
  let t = 1_000_000
  const timeline: { t: number; status: string; activity: string }[] = []
  for (const seg of segments) {
    for (let i = 0; i < seg.seconds; i++) {
      t += 1000
      if (seg.gap) {
        s = tickMotion(s, t)
      } else {
        x += seg.ms
        const j = seg.jitter ? Math.sin(t / 700) * seg.jitter : 0
        const fix: MotionFix = { lat: j * M, lng: (x + j) * M, accuracy: seg.accuracy ?? 8, speed: seg.gpsSpeed === false ? null : seg.ms, timestamp: t }
        s = updateMotion(s, fix)
      }
      timeline.push({ t, status: s.status, activity: s.activity })
    }
  }
  return { s, timeline, changes: timeline.filter((e, i) => i > 0 && e.status !== timeline[i - 1].status).length }
}

describe('detección de conducción', () => {
  it('usuario caminando (5 km/h): en movimiento, nunca «conduciendo»', () => {
    const { s, timeline } = trip([{ seconds: 120, ms: 1.4 }])
    expect(s.status).toBe('moving')
    expect(s.activity).toBe('walking')
    expect(timeline.some((e) => e.status === 'driving')).toBe(false)
    expect(simulationBlocked(s)).toBe(false)
  })

  it('usuario corriendo (11 km/h): en movimiento, no bloquea', () => {
    const { s, timeline } = trip([{ seconds: 120, ms: 3.1 }])
    expect(s.status).toBe('moving')
    expect(s.activity).toBe('running')
    expect(timeline.some((e) => e.status === 'driving')).toBe(false)
  })

  it('vehículo circulando (50 km/h): «conduciendo» tras unos segundos, no a la primera lectura', () => {
    const { timeline, s } = trip([{ seconds: 30, ms: 14 }])
    expect(timeline[2].status).not.toBe('driving')
    const first = timeline.findIndex((e) => e.status === 'driving')
    expect(first).toBeGreaterThanOrEqual(MOTION_CONFIG.enterDrivingMs / 1000)
    expect(first).toBeLessThan(15)
    expect(s.activity).toBe('vehicle')
    expect(simulationBlocked(s)).toBe(true)
  })

  it('también sin la velocidad del dispositivo (calculada con el desplazamiento)', () => {
    const { s } = trip([{ seconds: 30, ms: 14, gpsSpeed: false }])
    expect(s.status).toBe('driving')
  })

  it('vehículo detenido en un semáforo (60 s): sigue «conduciendo»', () => {
    const { s, timeline } = trip([{ seconds: 30, ms: 14 }, { seconds: 60, ms: 0, jitter: 3 }])
    expect(s.status).toBe('driving')
    expect(s.activity).toBe('vehicle')
    expect(timeline.slice(20).every((e) => e.status === 'driving')).toBe(true)
  })

  it('tráfico lento (15 km/h tras ir a 50) no se confunde con caminar', () => {
    const { s } = trip([{ seconds: 30, ms: 14 }, { seconds: 120, ms: 4.2 }])
    expect(s.status).toBe('driving')
  })

  it('aparca y se queda parado: deja de conducir tras el margen (Play vuelve)', () => {
    const { s, timeline } = trip([{ seconds: 30, ms: 14 }, { seconds: 120, ms: 0, jitter: 2 }])
    expect(s.status).toBe('stationary')
    expect(simulationBlocked(s)).toBe(false)
    const back = timeline.findIndex((e, i) => i > 30 && e.status === 'stationary')
    expect(back - 30).toBeGreaterThanOrEqual(MOTION_CONFIG.leaveDrivingStillMs / 1000)
  })

  it('aparca y se va caminando: deja de conducir a los ~30 s de caminar', () => {
    const { s } = trip([{ seconds: 30, ms: 14 }, { seconds: 50, ms: 1.3 }])
    expect(s.status).toBe('moving')
    expect(s.activity).toBe('walking')
  })

  it('usuario parado (con temblor del GPS de ±3 m): «detenido»', () => {
    const { s } = trip([{ seconds: 40, ms: 0, jitter: 3, gpsSpeed: false }])
    expect(s.status).toBe('stationary')
  })

  it('GPS impreciso (±80 m): no decide nada y no bloquea', () => {
    const { s, timeline } = trip([{ seconds: 60, ms: 14, accuracy: 80 }])
    expect(s.status).toBe('gps-unavailable')
    expect(timeline.some((e) => e.status === 'driving')).toBe(false)
  })

  it('sin señal: tras conducir se mantiene 60 s (túnel) y luego pasa a neutral', () => {
    const { timeline, s } = trip([{ seconds: 30, ms: 14 }, { seconds: 90, ms: 0, gap: true }])
    expect(timeline[30 + 40].status).toBe('driving')
    expect(s.status).toBe('gps-unavailable')
    expect(simulationBlocked(s)).toBe(false)
  })

  it('sin cambios constantes: velocidad que oscila alrededor de un umbral no hace parpadear el estado', () => {
    const segs = Array.from({ length: 30 }, (_, i) => ({ seconds: 2, ms: i % 2 ? 0.5 : 1.2 }))
    const { changes } = trip(segs)
    expect(changes).toBeLessThanOrEqual(2)
    const fast = Array.from({ length: 30 }, (_, i) => ({ seconds: 2, ms: i % 2 ? 6 : 8 }))
    expect(trip(fast).changes).toBeLessThanOrEqual(1)
  })

  it('un salto aislado del GPS no se toma por conducir', () => {
    const { s, timeline } = trip([{ seconds: 20, ms: 0, jitter: 2 }, { seconds: 1, ms: 300 }, { seconds: 20, ms: 0, jitter: 2 }])
    expect(timeline.some((e) => e.status === 'driving')).toBe(false)
    expect(s.status).toBe('stationary')
  })
})

describe('confianza de la estimación', () => {
  it('alta con muchas lecturas precisas y coherentes; baja con lecturas dudosas', () => {
    const good = trip([{ seconds: 20, ms: 14 }]).s
    expect(good.confidence).toBeGreaterThanOrEqual(0.9)
    const meh = trip([{ seconds: 20, ms: 14, accuracy: 45 }]).s
    expect(meh.confidence).toBeLessThan(good.confidence)
  })

  it('velocidades contradictorias (mitad parado, mitad rápido): no se da por «conduciendo»', () => {
    const segs = Array.from({ length: 20 }, (_, i) => ({ seconds: 1, ms: i % 2 ? 0 : 20, gpsSpeed: true }))
    const { timeline } = trip(segs)
    expect(timeline.some((e) => e.status === 'driving')).toBe(false)
  })
})
