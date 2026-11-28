import { useMemo, useState } from 'react'
import { Marker, useMapEvents } from 'react-leaflet'
import { favoriteToPlace, type Favorite } from '@/features/favorites/favorites'
import { favoriteIcon } from '@/features/map/mapUtils'
import type { MapTheme } from '@/features/themes/themeTypes'
import { useAppStore } from '@/store/useAppStore'

/** Con menos zoom solo se ve la estrella; el nombre aparece al acercarse (sin saturar). */
export const FAVORITE_LABEL_MIN_ZOOM = 15

/**
 * Favoritos en el mapa: estrella con el color de acento del tema y su nombre propio.
 * Se pueden ocultar (Guardado → «Mostrar en el mapa»). Pulsar uno abre su ficha.
 */
export function FavoritesLayer({ theme }: { theme: MapTheme }) {
  const favorites = useAppStore((s) => s.favorites)
  const show = useAppStore((s) => s.showFavorites)
  const relocating = useAppStore((s) => s.relocatingFavoriteId)
  const [zoom, setZoom] = useState<number | null>(null)
  const map = useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  const labels = (zoom ?? map.getZoom()) >= FAVORITE_LABEL_MIN_ZOOM
  if (!show) return null
  return (
    <>
      {favorites.map((f) =>
        f.id === relocating ? null : <FavoriteMarker key={f.id} fav={f} color={theme.colors.accent} labels={labels} />,
      )}
    </>
  )
}

function FavoriteMarker({ fav, color, labels }: { fav: Favorite; color: string; labels: boolean }) {
  const icon = useMemo(() => favoriteIcon(fav.name, color, labels), [fav.name, color, labels])
  return (
    <Marker
      position={[fav.lat, fav.lng]}
      icon={icon}
      keyboard
      title={`Favorito: ${fav.name}`}
      alt={`Favorito: ${fav.name}`}
      zIndexOffset={500}
      eventHandlers={{ click: () => useAppStore.getState().selectPlace(favoriteToPlace(fav), { addToHistory: false }) }}
    />
  )
}
