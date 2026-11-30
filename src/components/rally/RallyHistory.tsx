import { useEffect, useState } from 'react'
import { ArrowDownUp, Flag, FolderOpen, Pencil, Search, Trash2 } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { EmptyState, Section } from '@/components/ui/Controls'
import { formatMs } from '@/features/rally/tripStats'
import { checkTripName, deleteTrip, getTrip, listTrips, renameTrip, TRIP_NAME_MAX, TRIPS_CHANGED, tripsChanged, type TripSummary } from '@/features/rally/tripStore'
import { useAppStore } from '@/store/useAppStore'
import { useRallyStore } from '@/store/useRallyStore'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const km = (m: number) => `${(m / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km`

/**
 * Historial Rally: los recorridos que el usuario decidió guardar (IndexedDB). Solo se lee
 * la lista ligera; el informe completo se carga al abrirlo.
 */
export function RallyHistory() {
  const [trips, setTrips] = useState<TripSummary[] | null>(null)
  const [query, setQuery] = useState('')
  const [newestFirst, setNewestFirst] = useState(true)

  useEffect(() => {
    let alive = true
    const load = () => listTrips().then((t) => alive && setTrips(t)).catch(() => alive && setTrips([]))
    load()
    window.addEventListener(TRIPS_CHANGED, load)
    return () => {
      alive = false
      window.removeEventListener(TRIPS_CHANGED, load)
    }
  }, [])

  const list = (trips ?? [])
    .filter((t) => !query || norm(t.name).includes(norm(query)))
    .sort((a, b) => (newestFirst ? b.startedAt - a.startedAt : a.startedAt - b.startedAt))

  return (
    <Section title={`Historial Rally${trips?.length ? ` (${trips.length})` : ''}`}>
      {trips === null ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : trips.length === 0 ? (
        <EmptyState
          icon={<Flag className="h-6 w-6" />}
          title="Sin recorridos guardados"
          text="Al finalizar un recorrido en el Modo Rally puedes guardar su informe aquí con el nombre que quieras."
        />
      ) : (
        <>
          <div className="mb-2 flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Buscar recorridos</span>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar recorrido"
                className="focus-ring h-9 w-full rounded-xl border border-slate-300/70 bg-white/70 pr-2 pl-8 text-sm dark:border-white/15 dark:bg-slate-900/50"
              />
            </label>
            <IconButton label={newestFirst ? 'Ver los más antiguos primero' : 'Ver los más recientes primero'} size="sm" onClick={() => setNewestFirst(!newestFirst)}>
              <ArrowDownUp className="h-4 w-4" />
            </IconButton>
          </div>
          <ul className="divide-y divide-slate-200/70 dark:divide-white/5" aria-label="Recorridos guardados">
            {list.map((t) => (
              <TripRow key={t.id} trip={t} />
            ))}
          </ul>
        </>
      )}
    </Section>
  )
}

function TripRow({ trip }: { trip: TripSummary }) {
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view')
  const [name, setName] = useState(trip.name)
  const [error, setError] = useState<string | null>(null)
  const notify = useAppStore.getState().notify
  const open = async () => {
    const full = await getTrip(trip.id)
    if (full) useRallyStore.getState().openSaved(full)
    else notify('No se ha podido abrir este recorrido (datos dañados).', 'error')
  }
  if (mode === 'rename') {
    return (
      <li className="py-2">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            const check = checkTripName(name)
            if (!check.ok) return setError(check.error)
            await renameTrip(trip.id, check.name)
            tripsChanged()
            setMode('view')
          }}
        >
          <label className="sr-only" htmlFor={`rename-${trip.id}`}>
            Nuevo nombre de {trip.name}
          </label>
          <input
            id={`rename-${trip.id}`}
            value={name}
            maxLength={TRIP_NAME_MAX}
            autoFocus
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            className="focus-ring h-9 min-w-0 flex-1 rounded-xl border border-slate-300/70 bg-white/80 px-3 text-sm dark:border-white/15 dark:bg-slate-900/60"
          />
          <Button size="sm" variant="primary" type="submit">
            Guardar
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => setMode('view')}>
            Cancelar
          </Button>
          {error && <p className="w-full text-xs text-rose-600">{error}</p>}
        </form>
      </li>
    )
  }
  if (mode === 'delete') {
    return (
      <li className="flex items-center gap-2 py-2 text-sm" role="group" aria-label={`Eliminar ${trip.name}`}>
        <span className="min-w-0 flex-1 truncate">¿Eliminar «{trip.name}»?</span>
        <Button size="sm" variant="ghost" onClick={() => setMode('view')}>
          No
        </Button>
        <Button
          size="sm"
          className="text-rose-600 dark:text-rose-400"
          onClick={async () => {
            await deleteTrip(trip.id)
            tripsChanged()
          }}
        >
          Eliminar
        </Button>
      </li>
    )
  }
  const date = new Date(trip.startedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <li className="flex items-center gap-2 py-2" data-testid="trip-row">
      <button type="button" className="min-w-0 flex-1 text-left" onClick={open} aria-label={`Abrir el informe de ${trip.name}`}>
        <span className="block truncate text-sm font-medium">{trip.name}</span>
        <span className="block truncate text-xs text-slate-600 dark:text-slate-400">
          {date} · {km(trip.distance)} · {formatMs(trip.duration)}
        </span>
      </button>
      <IconButton label={`Abrir el informe de ${trip.name}`} size="sm" onClick={open}>
        <FolderOpen className="h-4 w-4" />
      </IconButton>
      <IconButton label={`Renombrar ${trip.name}`} size="sm" onClick={() => setMode('rename')}>
        <Pencil className="h-4 w-4" />
      </IconButton>
      <IconButton label={`Eliminar ${trip.name}`} size="sm" onClick={() => setMode('delete')}>
        <Trash2 className="h-4 w-4" />
      </IconButton>
    </li>
  )
}
