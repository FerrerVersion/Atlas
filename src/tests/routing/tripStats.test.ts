import { describe, expect, it } from 'vitest'
import { SPEED_BINS } from '@/features/rally/config'
import { computeTripStats, shares, type TripSample } from '@/features/rally/tripStats'

/**
 * Recorridos sintéticos en línea recta hacia el norte (1° de latitud = 111 320 m).
 * Cada tramo: duración (s), velocidad (km/h) e intervalo entre lecturas (s).
 */
const M = 1 / 111_320
type Leg = { s: number; kmh: number; every?: number; accuracy?: number; speed?: 'device' | 'none' }

function trip(legs: Leg[], t0 = 1_700_000_000_000) {
  const samples: TripSample[] = []
  let t = t0
  let y = 0
  // La primera lectura ya va a la velocidad del primer tramo (sin aceleraciones imposibles).
  samples.push({ t, lat: 0, lng: 0, accuracy: 6, speed: (legs[0]?.kmh ?? 0) / 3.6 })
  for (const leg of legs) {
    const every = leg.every ?? 1
    for (let k = every; k <= leg.s; k += every) {
      y += (leg.kmh / 3.6) * every
      t += every * 1000
      samples.push({ t, lat: y * M, lng: 0, accuracy: leg.accuracy ?? 6, speed: leg.speed === 'none' ? null : leg.kmh / 3.6 })
    }
  }
  return { samples, startedAt: t0, endedAt: t, meters: y }
}

/** Igualdad con tolerancia relativa (haversine usa el radio medio; aquí 1° = 111 320 m). */
const near = (a: number, b: number, rel = 0.005) => expect(Math.abs(a - b) / b).toBeLessThan(rel)
const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 10) / 10

describe('distancia y velocidades medias', () => {
  it('10 min a 50 km/h: distancia, media total, media en movimiento y máxima', () => {
    const r = trip([{ s: 600, kmh: 50 }])
    const st = computeTripStats(r)
    near(st.distance, r.meters)
    near(st.avgKmh!, 50)
    near(st.movingAvgKmh!, 50)
    near(st.maxKmh!, 50)
    expect(st.quality).toBe('good')
  })

  it('con paradas: la media total baja y la media en movimiento no (claramente distintas)', () => {
    const r = trip([{ s: 300, kmh: 60 }, { s: 300, kmh: 0 }, { s: 300, kmh: 60 }])
    const st = computeTripStats(r)
    expect(st.stoppedMs / 1000).toBeCloseTo(300, -1)
    expect(st.movingMs / 1000).toBeCloseTo(600, -1)
    expect(st.avgKmh!).toBeCloseTo(40, 0) // 10 km en 15 min
    expect(st.movingAvgKmh!).toBeCloseTo(60, 0)
  })

  it('el temblor del GPS estando parado no suma distancia', () => {
    const r = trip([{ s: 120, kmh: 0 }])
    const jittered = r.samples.map((s, i) => ({ ...s, lat: s.lat + Math.sin(i) * 3 * M, lng: Math.cos(i * 1.3) * 3 * M }))
    expect(computeTripStats({ ...r, samples: jittered }).distance).toBeLessThan(15)
  })

  it('sin velocidad del dispositivo: se calcula con el desplazamiento y se indica', () => {
    const r = trip([{ s: 300, kmh: 90, speed: 'none' }])
    const st = computeTripStats(r)
    expect(st.maxKmh!).toBeCloseTo(90, 0)
    expect(st.limits.map((l) => l.kind)).toContain('derived-speed')
  })
})

describe('velocidad máxima con lecturas válidas e inválidas', () => {
  it('un pico aislado (un salto del GPS) no se toma como máxima', () => {
    const r = trip([{ s: 300, kmh: 50 }])
    r.samples[150] = { ...r.samples[150], speed: 300 / 3.6 }
    const st = computeTripStats(r)
    expect(st.maxKmh!).toBeLessThan(55)
    expect(st.limits.map((l) => l.kind)).toContain('incoherent-speed')
  })

  it('una velocidad alta SOSTENIDA y coherente sí cuenta (no se descarta por ser alta)', () => {
    // Aceleración progresiva (coherente) hasta 260 km/h y 30 s a esa velocidad.
    const legs: Leg[] = []
    for (let v = 20; v <= 260; v += 20) legs.push({ s: 3, kmh: v })
    legs.push({ s: 30, kmh: 260 })
    const st = computeTripStats(trip([{ s: 60, kmh: 20 }, ...legs]))
    expect(st.maxKmh!).toBeCloseTo(260, 0)
  })

  it('lecturas imprecisas (±40 m) no cuentan para la máxima aunque sí para el trazado', () => {
    const r = trip([{ s: 200, kmh: 80 }, { s: 10, kmh: 140, accuracy: 40 }, { s: 200, kmh: 80 }])
    expect(computeTripStats(r).maxKmh!).toBeLessThan(85)
  })
})

describe('errores del GPS', () => {
  it('un salto de posición aislado (5 km) no se suma a la distancia', () => {
    const r = trip([{ s: 300, kmh: 50 }])
    r.samples[100] = { ...r.samples[100], lat: r.samples[100].lat + 5000 * M }
    const st = computeTripStats(r)
    near(st.distance, r.meters)
    expect(st.limits.map((l) => l.kind)).toContain('jumps')
  })

  it('una interrupción del GPS (60 s) se registra y no suma la distancia del hueco', () => {
    const r = trip([{ s: 300, kmh: 60 }, { s: 60, kmh: 60, every: 60 }, { s: 300, kmh: 60 }])
    const st = computeTripStats(r)
    expect(st.gapMs / 1000).toBeCloseTo(60, -1)
    near(st.distance, r.meters - 1000) // 60 s a 60 km/h sin medir
    expect(st.limits.find((l) => l.kind === 'gps-gap')!.text).toMatch(/1 interrupción del GPS/)
    expect(st.track.filter((p) => p[3] === 1)).toHaveLength(2) // inicio + reanudación
  })

  it('lecturas con precisión muy baja se descartan y se cuentan', () => {
    const r = trip([{ s: 200, kmh: 50 }, { s: 20, kmh: 50, accuracy: 90 }, { s: 200, kmh: 50 }])
    const st = computeTripStats(r)
    expect(st.limits.find((l) => l.kind === 'low-accuracy')!.text).toMatch(/^20 lecturas/)
  })

  it('pocas lecturas: sin perfil ni velocidades (nada engañoso) y con aviso', () => {
    const st = computeTripStats(trip([{ s: 10, kmh: 50 }]))
    expect(st.quality).toBe('insufficient')
    expect(st.profile).toBeNull()
    expect(st.maxKmh).toBeNull()
    expect(st.avgKmh).toBeNull()
    expect(st.limits[0].kind).toBe('insufficient')
  })

  it('las pausas del registro no cuentan como duración ni como interrupción', () => {
    const r = trip([{ s: 300, kmh: 60 }])
    const a = r.samples.slice(0, 151)
    const b = r.samples.slice(151).map((s) => ({ ...s, t: s.t + 120_000 }))
    const st = computeTripStats({ samples: [...a, ...b], pauses: [{ from: a[150].t + 1, to: b[0].t - 1 }], startedAt: r.startedAt, endedAt: r.endedAt + 120_000 })
    expect(st.duration / 1000).toBeCloseTo(300, -1)
    expect(st.gapMs).toBe(0)
  })
})

describe('perfil de velocidades', () => {
  it('por TIEMPO en cada intervalo (no por distancia): 2 min a 30, 2 min a 80, 1 min a 150', () => {
    const st = computeTripStats(trip([{ s: 120, kmh: 30 }, { s: 120, kmh: 80 }, { s: 60, kmh: 150 }]))
    const p = st.profile!.map((x) => x.percent)
    // ±1 punto: en el cambio de tramo la lectura se reparte (no se sabe el instante exacto).
    expect(Math.abs(p[0] - 40)).toBeLessThanOrEqual(1)
    expect(Math.abs(p[1] - 40)).toBeLessThanOrEqual(1)
    expect(Math.abs(p[2] - 20)).toBeLessThanOrEqual(1)
    expect(sum(p)).toBe(100)
  })

  it('lecturas irregulares: cada una pesa el tiempo que representa', () => {
    // 60 s a 50 km/h con lecturas cada segundo y 300 s a 120 km/h con lecturas cada 5 s:
    // por número de lecturas saldría 60/60; por tiempo, 60/300.
    const st = computeTripStats(trip([{ s: 60, kmh: 50 }, { s: 300, kmh: 120, every: 5 }]))
    const p = st.profile!
    expect(Math.abs(p[0].percent - 16.7)).toBeLessThanOrEqual(1)
    expect(Math.abs(p[2].percent - 83.3)).toBeLessThanOrEqual(1)
  })

  it('los porcentajes suman exactamente 100 con un decimal (redondeo repartido)', () => {
    for (const ms of [[1, 1, 1, 0, 0], [3, 3, 3, 1, 0], [1, 2, 3, 4, 5], [7, 0, 0, 0, 13], [999, 1, 1, 1, 1]]) {
      const out = shares(ms)!
      expect(sum(out.map((x) => x.percent))).toBe(100)
      for (const x of out) expect(Number.isInteger(Math.round(x.percent * 10))).toBe(true)
    }
    expect(shares([0, 0, 0, 0, 0])).toBeNull()
  })

  it('los intervalos salen de la configuración central', () => {
    expect(SPEED_BINS.map((b) => b.label)).toEqual(['0–60 km/h', '60–100 km/h', '100–200 km/h', '200–250 km/h', '250 km/h o más'])
    for (let i = 1; i < SPEED_BINS.length; i++) expect(SPEED_BINS[i].from).toBe(SPEED_BINS[i - 1].to)
  })
})

describe('recorridos largos', () => {
  it('4 h de lecturas a 1 Hz: se calcula rápido y el trazado guardado se simplifica', () => {
    const legs: Leg[] = []
    for (let i = 0; i < 240; i++) legs.push({ s: 60, kmh: 40 + (i % 7) * 15 })
    const r = trip(legs)
    // Curvas suaves para que la simplificación tenga trabajo real.
    r.samples.forEach((s, i) => (s.lng = Math.sin(i / 300) * 0.01))
    const t0 = performance.now()
    const st = computeTripStats(r)
    const ms = performance.now() - t0
    expect(r.samples.length).toBeGreaterThan(14_000)
    expect(ms).toBeLessThan(500)
    expect(st.track.length).toBeLessThanOrEqual(2000)
    expect(st.track[0][3]).toBe(1)
  })
})
