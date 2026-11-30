import { useEffect } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { useNavStore } from '@/store/useNavStore'
import { useRallyStore } from '@/store/useRallyStore'

/**
 * Registro del recorrido del Modo Rally con las lecturas REALES del GPS que ya recibe la
 * navegación (no enciende el GPS ni pide nada nuevo).
 *  - Empieza al activar el Modo Rally durante una navegación (o continúa uno sin terminar).
 *  - Volver a la navegación normal no lo detiene; salir de la navegación lo deja en
 *    «sin terminar» (nunca se genera un informe solo ni se pierde).
 *  - La simulación nunca se registra.
 */
export function useRallyRecorder() {
  const active = useNavStore((s) => s.navigation.active)
  const rally = useNavStore((s) => s.navigation.rally)
  const simulating = useNavStore((s) => s.navigation.simulating)
  const user = useNavStore((s) => s.userLocation)

  useEffect(() => {
    useRallyStore.getState().restoreDraft()
  }, [])

  useEffect(() => {
    if (!active || !rally) return
    const { route, waypoints } = useAppStore.getState()
    const dest = [...waypoints].reverse().find((w) => w.place)?.place?.name
    useRallyStore.getState().startSession({ planned: route?.geometry, destination: dest })
  }, [active, rally])

  useEffect(() => {
    if (!active) useRallyStore.getState().stop()
  }, [active])

  useEffect(() => {
    if (!user || !active || simulating) return
    useRallyStore.getState().addSample({
      t: user.timestamp ?? Date.now(),
      lat: user.lat,
      lng: user.lng,
      accuracy: user.accuracy,
      speed: user.speed ?? null,
    })
  }, [user, active, simulating])
}

/** Componente sin interfaz (las lecturas no repintan nada más). */
export function RallyRecorder() {
  useRallyRecorder()
  return null
}
