import { useEffect, useMemo } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import { TILE_PROVIDERS } from '@/features/map/tileProviders'
import type { SpeedBin } from '@/features/rally/config'
import { trackRuns } from '@/features/rally/trackRuns'
import type { TrackPoint } from '@/features/rally/tripStats'
import type { LatLngTuple } from '@/utils/distance'

/** Mapa oscuro del recorrido: trazado real por colores, ruta planificada, inicio y fin. */
export function TripMap({ track, bins, planned, start, end }: { track: readonly TrackPoint[]; bins: readonly SpeedBin[]; planned?: LatLngTuple[]; start: LatLngTuple | null; end: LatLngTuple | null }) {
  const runs = useMemo(() => trackRuns(track, bins), [track, bins])
  const base = TILE_PROVIDERS['esri-dark-gray']
  const labels = TILE_PROVIDERS['esri-dark-gray-labels']
  const all = useMemo(() => [...track.map((p) => [p[0], p[1]] as LatLngTuple), ...(planned ?? [])], [track, planned])
  const center: LatLngTuple = start ?? all[0] ?? [40.4, -3.7]
  return (
    <MapContainer center={center} zoom={13} zoomControl attributionControl className="h-full w-full" preferCanvas>
      <TileLayer url={base.url} attribution={base.attribution} maxNativeZoom={base.maxNativeZoom} maxZoom={19} />
      <TileLayer url={labels.url} maxNativeZoom={labels.maxNativeZoom} maxZoom={19} opacity={0.75} />
      {planned && planned.length > 1 && <Polyline positions={planned} pathOptions={{ color: '#94a3b8', weight: 3, opacity: 0.55, dashArray: '6 8' }} interactive={false} />}
      {runs.map((r, i) => (
        <Polyline key={i} positions={r.points} pathOptions={{ color: r.color, weight: 5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }} interactive={false} />
      ))}
      {start && (
        <CircleMarker center={start} radius={7} pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#22c55e', fillOpacity: 1 }}>
          <Tooltip permanent direction="right" offset={[8, 0]} className="trip-tip">
            Inicio
          </Tooltip>
        </CircleMarker>
      )}
      {end && (
        <CircleMarker center={end} radius={8} pathOptions={{ color: '#ef4444', weight: 3, fillColor: '#ffffff', fillOpacity: 1 }}>
          <Tooltip permanent direction="right" offset={[8, 0]} className="trip-tip">
            Fin
          </Tooltip>
        </CircleMarker>
      )}
      <FitAll points={all} />
    </MapContainer>
  )
}

function FitAll({ points }: { points: LatLngTuple[] }) {
  const map = useMap()
  useEffect(() => {
    if (points.length < 2) return
    const fit = () => map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16, animate: false })
    fit()
    // Al girar el teléfono (o cambiar el tamaño) se vuelve a encuadrar el recorrido entero.
    let raf = 0
    const onResize = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        map.invalidateSize({ pan: false })
        fit()
      })
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(map.getContainer())
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [map, points])
  return null
}
