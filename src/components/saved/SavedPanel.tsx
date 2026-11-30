import { useState } from 'react'
import { ArrowDownAZ, CalendarClock, Clock, Crosshair, Eye, EyeOff, Flag, LocateFixed, Move, Pencil, Search, Star, Trash2 } from 'lucide-react'
import { RallyHistory } from '@/components/rally/RallyHistory'
import { Button, IconButton } from '@/components/ui/Button'
import { EmptyState, Section } from '@/components/ui/Controls'
import { PlaceIcon } from '@/components/search/SearchResults'
import { favoriteToPlace, filterFavorites, sortFavorites, type Favorite, type FavoriteSort } from '@/features/favorites/favorites'
import type { Place } from '@/features/geocoding/geocodingService'
import { requestPosition } from '@/hooks/useGeolocation'
import { useAppStore } from '@/store/useAppStore'

function PlaceRow({ place, actions }: { place: Place; actions?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-900/5 dark:bg-white/8">
        <PlaceIcon place={place} />
      </span>
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => useAppStore.getState().selectPlace(place, { addToHistory: false })}>
        <span className="block truncate text-sm font-medium">{place.name}</span>
        <span className="block truncate text-xs text-slate-600 dark:text-slate-400">
          {place.kindLabel}
          {place.address ? ` · ${place.address}` : ''}
        </span>
      </button>
      <IconButton label={`Ir a ${place.name}`} size="sm" onClick={() => useAppStore.getState().goTo(place)}>
        <Flag className="h-4 w-4" />
      </IconButton>
      {actions}
    </li>
  )
}

/** Favoritos con nombre propio e historial de búsquedas (persistidos en el navegador). */
export function SavedPanel() {
  const history = useAppStore((s) => s.history)
  const clearHistory = useAppStore((s) => s.clearHistory)
  return (
    <div className="space-y-6">
      <FavoritesSection />
      <RallyHistory />
      <Section
        title="Historial"
        action={
          history.length > 0 && (
            <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={clearHistory}>
              Borrar
            </Button>
          )
        }
      >
        {history.length === 0 ? (
          <EmptyState icon={<Clock className="h-6 w-6" />} title="Sin búsquedas recientes" />
        ) : (
          <ul className="divide-y divide-slate-200/70 dark:divide-white/5">
            {history.map((h) => (
              <PlaceRow key={h.id} place={h} />
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

function FavoritesSection() {
  const favorites = useAppStore((s) => s.favorites)
  const show = useAppStore((s) => s.showFavorites)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<FavoriteSort>('date')
  const list = sortFavorites(filterFavorites(favorites, query), sort)
  const s = useAppStore.getState

  const saveMyLocation = async () => {
    const p = await requestPosition()
    if (p) s().openFavoriteDialog({ id: undefined, name: '', lat: p.lat, lng: p.lng, kind: 'coordinates', kindLabel: 'Mi ubicación' })
  }

  return (
    <Section
      title={`Favoritos${favorites.length ? ` (${favorites.length})` : ''}`}
      action={
        <IconButton
          label={show ? 'Ocultar favoritos en el mapa' : 'Mostrar favoritos en el mapa'}
          size="sm"
          active={show}
          onClick={() => s().setPref('showFavorites', !show)}
        >
          {show ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </IconButton>
      }
    >
      <Button size="sm" icon={<LocateFixed className="h-3.5 w-3.5" />} onClick={saveMyLocation} className="mb-3">
        Guardar mi ubicación
      </Button>
      {favorites.length === 0 ? (
        <EmptyState
          icon={<Star className="h-6 w-6" />}
          title="Aún no tienes favoritos"
          text="Guarda un lugar con la estrella de su ficha, desde el menú al pulsar el mapa o desde una parada de la ruta, y ponle el nombre que quieras."
        />
      ) : (
        <>
          <div className="mb-2 flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Buscar en favoritos</span>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre"
                className="focus-ring h-9 w-full rounded-xl border border-slate-300/70 bg-white/70 pr-2 pl-8 text-sm dark:border-white/15 dark:bg-slate-900/50"
              />
            </label>
            <IconButton
              label={sort === 'date' ? 'Ordenar por nombre' : 'Ordenar por fecha'}
              size="sm"
              onClick={() => setSort(sort === 'date' ? 'name' : 'date')}
            >
              {sort === 'date' ? <ArrowDownAZ className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
            </IconButton>
          </div>
          {list.length === 0 ? (
            <p className="py-3 text-sm text-slate-600 dark:text-slate-400">Ningún favorito coincide con «{query}».</p>
          ) : (
            <ul className="divide-y divide-slate-200/70 dark:divide-white/5" aria-label="Lista de favoritos">
              {list.map((f) => (
                <FavoriteRow key={f.id} fav={f} />
              ))}
            </ul>
          )}
        </>
      )}
    </Section>
  )
}

function FavoriteRow({ fav }: { fav: Favorite }) {
  const [confirm, setConfirm] = useState(false)
  const s = useAppStore.getState
  const place = favoriteToPlace(fav)
  if (confirm) {
    return (
      <li className="flex items-center gap-2 py-2 text-sm" role="group" aria-label={`Eliminar ${fav.name}`}>
        <span className="min-w-0 flex-1 truncate">¿Eliminar «{fav.name}»?</span>
        <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
          No
        </Button>
        <Button
          size="sm"
          className="text-rose-600 dark:text-rose-400"
          onClick={() => {
            s().removeFavorite(fav.id)
            s().notify(`«${fav.name}» eliminado de favoritos.`, 'info')
          }}
        >
          Eliminar
        </Button>
      </li>
    )
  }
  return (
    <li className="flex items-center gap-2 py-2" data-testid="favorite-row">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
        <Star className="h-4 w-4 fill-current" aria-hidden="true" />
      </span>
      <button
        type="button"
        className="min-w-0 flex-1 text-left"
        aria-label={`Ver ${fav.name} en el mapa`}
        onClick={() => s().selectPlace(place, { addToHistory: false })}
      >
        <span className="block truncate text-sm font-medium">{fav.name}</span>
        <span className="block truncate text-xs text-slate-600 dark:text-slate-400">
          {fav.address ?? `${fav.lat.toFixed(5)}, ${fav.lng.toFixed(5)}`}
        </span>
      </button>
      <IconButton label={`Ir a ${fav.name}`} size="sm" onClick={() => s().goTo(place)}>
        <Flag className="h-4 w-4" />
      </IconButton>
      <IconButton label={`Centrar el mapa en ${fav.name}`} size="sm" onClick={() => s().flyTo(fav.lat, fav.lng, 17)}>
        <Crosshair className="h-4 w-4" />
      </IconButton>
      <IconButton label={`Editar ${fav.name}`} size="sm" onClick={() => s().editFavorite(fav.id)}>
        <Pencil className="h-4 w-4" />
      </IconButton>
      <IconButton label={`Cambiar la ubicación de ${fav.name}`} size="sm" onClick={() => s().setRelocatingFavorite(fav.id)}>
        <Move className="h-4 w-4" />
      </IconButton>
      <IconButton label={`Eliminar ${fav.name}`} size="sm" onClick={() => setConfirm(true)}>
        <Trash2 className="h-4 w-4" />
      </IconButton>
    </li>
  )
}
