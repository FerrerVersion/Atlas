/**
 * Configuración central de los informes de recorrido (Modo Rally). Cambiar aquí los
 * intervalos o los umbrales cambia el informe entero (cálculo, gráfico y leyenda).
 */

export interface SpeedBin {
  /** km/h, incluido. */
  from: number
  /** km/h, excluido (Infinity = sin límite). */
  to: number
  label: string
  /** Color del tramo en el gráfico y en el mapa del recorrido. */
  color: string
}

/** Intervalos del perfil de velocidades (de menor a mayor, contiguos). */
export const SPEED_BINS: readonly SpeedBin[] = [
  { from: 0, to: 60, label: '0–60 km/h', color: '#22d3ee' },
  { from: 60, to: 100, label: '60–100 km/h', color: '#22c55e' },
  { from: 100, to: 200, label: '100–200 km/h', color: '#facc15' },
  { from: 200, to: 250, label: '200–250 km/h', color: '#ef4444' },
  { from: 250, to: Infinity, label: '250 km/h o más', color: '#a855f7' },
]

export const STATS_CONFIG = {
  /** Lecturas con peor precisión (m) no cuentan para la distancia ni la velocidad. */
  maxAccuracy: 50,
  /** Para la velocidad máxima se exige mejor precisión (m). */
  maxSpeedAccuracy: 25,
  /** La velocidad del dispositivo se usa si la precisión es al menos esta (m); si no, la del desplazamiento. */
  deviceSpeedAccuracy: 30,
  /** Sin lecturas durante más de esto (ms): interrupción del GPS (no se suma distancia por encima del hueco). */
  gapMs: 15_000,
  /** Tiempo máximo (ms) que representa una lectura a cada lado (lecturas espaciadas no pesan de más). */
  maxHalfWeightMs: 5_000,
  /** Velocidad físicamente imposible para un coche (km/h): un salto de posición así es un error. */
  maxPlausibleKmh: 400,
  /** Aceleración incoherente (m/s²) entre dos lecturas: más de ~1,3 g no es real. */
  maxAccel: 13,
  /** Por debajo de esto (km/h) se considera detenido. */
  movingKmh: 3,
  /** La máxima tiene que mantenerse en dos lecturas seguidas separadas como mucho esto (ms). */
  maxSpeedPairMs: 5_000,
  /** Datos mínimos para un informe fiable. */
  minValidSamples: 20,
  minMovingMs: 60_000,
  minValidRatio: 0.6,
  /** Puntos máximos del trazado guardado (se simplifica sin perder la forma). */
  maxTrackPoints: 2_000,
} as const
