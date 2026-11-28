import { useEffect } from 'react'
import { Check, Crosshair, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { getMapInstance } from '@/features/map/mapInstance'
import { useAppStore } from '@/store/useAppStore'

/**
 * Cambiar la ubicación de un favorito: una mira fija en el centro del mapa y una barra;
 * se mueve el mapa hasta el punto nuevo y se guarda. La dirección anterior deja de valer,
 * así que se borra (nunca se inventa una nueva).
 */
export function RelocateFavoriteBar() {
  const id = useAppStore((s) => s.relocatingFavoriteId)
  const fav = useAppStore((s) => s.favorites.find((f) => f.id === s.relocatingFavoriteId))
  useEffect(() => {
    if (fav) useAppStore.getState().flyTo(fav.lat, fav.lng, 17)
    // Solo al empezar a mover este favorito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  if (!id || !fav) return null
  const s = useAppStore.getState
  const save = () => {
    const c = getMapInstance()?.getCenter()
    if (!c) return
    s().updateFavorite(fav.id, { lat: c.lat, lng: c.lng, address: undefined })
    s().setRelocatingFavorite(null)
    s().notify(`Ubicación de «${fav.name}» actualizada.`, 'success')
  }
  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-[940] grid place-items-center" aria-hidden="true">
        <Crosshair className="h-10 w-10 text-accent drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]" strokeWidth={2.5} />
      </div>
      <section
        aria-label="Cambiar la ubicación del favorito"
        className="glass-strong fixed inset-x-3 bottom-3 z-[1150] mx-auto flex max-w-md flex-wrap items-center gap-2 rounded-3xl p-3 md:bottom-6"
      >
        <p className="min-w-0 flex-1 text-sm">
          Mueve el mapa hasta la nueva ubicación de <b>«{fav.name}»</b>
        </p>
        <Button size="sm" variant="ghost" icon={<X className="h-3.5 w-3.5" />} onClick={() => s().setRelocatingFavorite(null)}>
          Cancelar
        </Button>
        <Button size="sm" variant="primary" icon={<Check className="h-3.5 w-3.5" />} onClick={save}>
          Guardar aquí
        </Button>
      </section>
    </>
  )
}
