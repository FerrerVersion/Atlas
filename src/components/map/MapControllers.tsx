import { useCallback, useEffect, useRef } from 'react'
import { useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { setMapInstance } from '@/features/map/mapInstance'
import { prefersReducedMotion } from '@/features/map/mapUtils'
import { useMediaQuery } from '@/hooks/useUiTheme'
import { useAppStore } from '@/store/useAppStore'
import { useNavStore } from '@/store/useNavStore'

/** Padding para que el panel lateral/inferior no tape la zona de interés. */
function usePanelPadding() {
  const desktop = useMediaQuery('(min-width: 768px)')
  const ref = useRef(desktop)
  useEffect(() => {
    ref.current = desktop
  }, [desktop])
  // Se lee en el momento de animar, sin forzar nuevas animaciones al redimensionar.
  return useCallback(
    () =>
      ref.current
        ? { paddingTopLeft: L.point(440, 60), paddingBottomRight: L.point(80, 60) }
        : { paddingTopLeft: L.point(30, 110), paddingBottomRight: L.point(30, 220) },
    [],
  )
}

/** Publica la instancia del mapa y sincroniza vista ↔ store. */
export function MapSync() {
  const map = useMap()
  const setLastView = useAppStore((s) => s.setLastView)
  const setViewBBox = useAppStore((s) => s.setViewBBox)

  useEffect(() => {
    setMapInstance(map)
    const b = map.getBounds()
    setViewBBox({ south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() })
    return () => setMapInstance(null)
  }, [map, setViewBBox])

  // La vista se guarda cuando el mapa se detiene (en navegación se mueve en cada fotograma).
  // Mientras la navegación sigue al vehículo no se guarda: el mapa lo mueve la app, no la
  // persona, y en equipos lentos las pausas entre fotogramas superan la espera y escribirían
  // en localStorage durante el trayecto.
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null)
  useMapEvents({
    moveend: () => {
      if (settle.current) clearTimeout(settle.current)
      settle.current = setTimeout(() => {
        const c = map.getCenter()
        const b = map.getBounds()
        const { active, following } = useNavStore.getState().navigation
        if (!(active && following)) setLastView({ lat: c.lat, lng: c.lng, zoom: map.getZoom() })
        setViewBBox({ south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() })
      }, 150)
    },
  })
  return null
}

/** Centra el mapa en el destino solicitado (búsquedas, favoritos, GPS). */
export function MapTargetController() {
  const map = useMap()
  const target = useAppStore((s) => s.mapTarget)
  const padding = usePanelPadding()

  useEffect(() => {
    if (!target) return
    const animate = !prefersReducedMotion()
    const b = target.bbox
    if (b && Number.isFinite(b.south) && b.north - b.south > 0.002 && b.north - b.south < 3) {
      map.flyToBounds(
        [
          [b.south, b.west],
          [b.north, b.east],
        ],
        { ...padding(), maxZoom: target.zoom ?? 17, animate, duration: 1.1 },
      )
    } else {
      map.flyTo([target.lat, target.lng], target.zoom ?? Math.max(map.getZoom(), 15), { animate, duration: 1.1 })
    }
    // `target` cambia de identidad solo con cada petición nueva.
  }, [map, target, padding])
  return null
}

/** Ajusta el zoom para mostrar la ruta completa. */
export function FitRouteController() {
  const map = useMap()
  const nonce = useAppStore((s) => s.fitRouteNonce)
  const padding = usePanelPadding()
  useEffect(() => {
    const { route, fitPoints } = useAppStore.getState()
    const pts = fitPoints ?? route?.geometry
    if (!nonce || !pts || pts.length < 2) return
    // Navegando, la cámara sigue al usuario: una ruta recalculada no debe alejar el mapa.
    if (useNavStore.getState().navigation.active) return
    map.flyToBounds(L.latLngBounds(pts), { ...padding(), maxZoom: 17, animate: !prefersReducedMotion(), duration: 0.9 })
  }, [map, nonce, padding])
  return null
}
