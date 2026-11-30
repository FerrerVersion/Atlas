import type { LatLngTuple } from '@/utils/distance'
import type { SpeedBin } from './config'
import type { TrackPoint } from './tripStats'

export interface TrackRun {
  color: string
  points: LatLngTuple[]
}

/** Lecturas sin velocidad fiable: color neutro. */
export const UNKNOWN_SPEED_COLOR = '#64748b'

/**
 * Trazos del recorrido REAL coloreados por intervalo de velocidad. Un tramo nuevo (tras
 * una interrupción del GPS) no se une con el anterior: el hueco se ve como hueco.
 */
export function trackRuns(track: readonly TrackPoint[], bins: readonly SpeedBin[]): TrackRun[] {
  const runs: TrackRun[] = []
  const colorOf = (b: number) => (b >= 0 && bins[b] ? bins[b].color : UNKNOWN_SPEED_COLOR)
  let cur: TrackRun | null = null
  for (const [lat, lng, bin, brk] of track) {
    const color = colorOf(bin)
    if (!cur || brk === 1) {
      cur = { color, points: [[lat, lng]] }
      runs.push(cur)
    } else if (color !== cur.color) {
      // El tramo nuevo empieza donde acaba el anterior (sin huecos entre colores).
      const last: LatLngTuple = cur.points[cur.points.length - 1]
      cur = { color, points: [last, [lat, lng]] }
      runs.push(cur)
    } else cur.points.push([lat, lng])
  }
  return runs.filter((r) => r.points.length > 1)
}
