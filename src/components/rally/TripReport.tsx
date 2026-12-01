import '@/styles/report.css'
import { useState } from 'react'
import { Download, Map as MapIcon, Pencil, Save, Sparkles, Trash2, X } from 'lucide-react'
import { cloudConfig } from '@/features/cloud/config'
import { downloadGpx } from '@/features/rally/gpx'
import { SPEED_BINS, type SpeedBin } from '@/features/rally/config'
import { formatMs, type SpeedShare, type TripStats } from '@/features/rally/tripStats'
import { checkTripName, deleteTrip, isPersistent, newTrip, renameTrip, saveTrip, TRIP_NAME_MAX, tripsChanged } from '@/features/rally/tripStore'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore } from '@/store/useCloudStore'
import { useRallyStore } from '@/store/useRallyStore'
import { TripMap } from './TripMap'


const kmh = (v: number | null) => (v === null ? '—' : `${Math.round(v)}`)
const km = (m: number) => (m >= 1000 ? `${(m / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km` : `${Math.round(m)} m`)
const time = (t: number) => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
const pct = (p: number) => `${p.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`

/**
 * Informe de un recorrido del Modo Rally: mapa del trazado REAL (y la ruta planificada de
 * referencia), perfil de velocidades por tiempo y estadísticas. Es descriptivo: no hay
 * clasificaciones, récords ni comparaciones.
 */
export function TripReport() {
  const report = useRallyStore((s) => s.report)
  if (!report || report.hidden) return null
  return <ReportView key={report.trip?.id ?? report.stats.startedAt} />
}

function ReportView() {
  const report = useRallyStore((s) => s.report)!
  const { stats, mode, trip, planned, destination } = report
  const bins = trip?.bins ?? SPEED_BINS
  const date = new Date(stats.startedAt)
  const day = date.toLocaleDateString('es-ES', { weekday: 'long' })
  const dateText = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="trip" role="dialog" aria-modal="true" aria-label="Informe del recorrido" data-testid="trip-report">
      <header className="trip-head">
        <h2 className="trip-tech">{trip ? trip.name : 'INFORME DE RECORRIDO'}</h2>
        <p className="when">
          <span className="capitalize">{day}</span>
          <b>
            {dateText} · <span className="trip-tech">{time(stats.startedAt)}</span>
          </b>
        </p>
        <button
          type="button"
          className="trip-btn trip-icon"
          aria-label={mode === 'new' ? 'Volver al mapa' : 'Cerrar informe'}
          onClick={() => (mode === 'new' ? useRallyStore.getState().hideReport() : useRallyStore.getState().closeReport())}
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="trip-body">
        <section className="trip-map" aria-label="Mapa del recorrido">
          {stats.track.length > 1 || (planned && planned.length > 1) ? (
            <TripMap track={stats.track} bins={bins} planned={planned} start={stats.start} end={stats.end} />
          ) : (
            <p className="grid h-full place-items-center text-sm text-[var(--tm)]">Sin trazado GPS que mostrar.</p>
          )}
          <p className="trip-map-note">
            <span>
              <i style={{ background: 'linear-gradient(90deg,#22d3ee,#facc15,#a855f7)' }} />
              Recorrido real (GPS)
            </span>
            {planned && planned.length > 1 && (
              <span>
                <i style={{ background: 'repeating-linear-gradient(90deg,#94a3b8 0 4px,transparent 4px 7px)' }} />
                Ruta planificada
              </span>
            )}
          </p>
        </section>

        <div className="trip-panel">
          <SpeedProfile profile={stats.profile} bins={bins} movingMs={stats.movingMs} />
          <StatCards stats={stats} />
          {stats.limits.length > 0 && (
            <section className="trip-card" aria-label="Calidad de los datos">
              <p className="trip-label">Calidad de los datos</p>
              <ul className="trip-notes mt-2" data-testid="trip-limits">
                {stats.limits.map((l) => (
                  <li key={l.kind}>⚠ {l.text}</li>
                ))}
              </ul>
            </section>
          )}
          {destination && <p className="trip-foot">Destino planificado: {destination}</p>}
          <p className="trip-foot">Informe descriptivo del recorrido, calculado con las lecturas del GPS. Respeta siempre los límites de velocidad.</p>
          {mode === 'new' ? <NewActions /> : <SavedActions />}
        </div>
      </div>
    </div>
  )
}

function SpeedProfile({ profile, bins, movingMs }: { profile: SpeedShare[] | null; bins: readonly SpeedBin[]; movingMs: number }) {
  return (
    <section className="trip-card" aria-label="Perfil de velocidades" data-testid="speed-profile">
      <p className="trip-label">Perfil de velocidades</p>
      {profile ? (
        <>
          <div className="trip-bar" role="img" aria-label={profile.map((s) => `${s.bin.label}: ${pct(s.percent)}`).join(', ')}>
            {profile
              .filter((s) => s.percent > 0)
              .map((s) => (
                <span key={s.bin.label} style={{ flexGrow: s.percent, background: s.bin.color }} />
              ))}
          </div>
          <div className="trip-legend">
            {profile.map((s) => (
              <div key={s.bin.label} data-testid="profile-row">
                <i style={{ background: s.bin.color }} aria-hidden="true" />
                <span>{s.bin.label}</span>
                <b>{pct(s.percent)}</b>
              </div>
            ))}
          </div>
          <p className="trip-foot">Porcentaje del tiempo en movimiento ({formatMs(movingMs)}).</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-[var(--tm)]" data-testid="profile-unavailable">
          No hay suficientes lecturas fiables del GPS para un perfil de velocidades.
          <span className="sr-only"> Intervalos: {bins.map((b) => b.label).join(', ')}.</span>
        </p>
      )}
    </section>
  )
}

function StatCards({ stats }: { stats: TripStats }) {
  const cards: [string, string, string?][] = [
    ['Distancia', km(stats.distance)],
    ['Duración', formatMs(stats.duration)],
    ['Velocidad media', `${kmh(stats.avgKmh)} km/h`, 'distancia / duración total'],
    ['Media en movimiento', `${kmh(stats.movingAvgKmh)} km/h`, 'sin el tiempo detenido'],
    ['Velocidad máxima', `${kmh(stats.maxKmh)} km/h`, 'sostenida en lecturas fiables'],
    ['En movimiento', formatMs(stats.movingMs)],
    ['Detenido', formatMs(stats.stoppedMs)],
    ['Inicio · fin', `${time(stats.startedAt)} · ${time(stats.endedAt)}`],
  ]
  return (
    <section className="trip-stats" aria-label="Estadísticas">
      {cards.map(([label, value, hint]) => (
        <div className="trip-stat" key={label} data-testid="trip-stat">
          <span className="trip-label">{label}</span>
          <b className="trip-tech">{value}</b>
          {hint && <small>{hint}</small>}
        </div>
      ))}
    </section>
  )
}

/** Recién terminado: guardar (con nombre), descartar o volver al mapa (queda pendiente). */
function NewActions() {
  const report = useRallyStore((s) => s.report)!
  const dest = report.destination
  const suggestion = dest ? `Ruta a ${dest}`.slice(0, TRIP_NAME_MAX) : `Recorrido del ${new Date(report.stats.startedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState(suggestion)
  const [error, setError] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const notify = useAppStore.getState().notify

  const save = async () => {
    const check = checkTripName(name)
    if (!check.ok) return setError(check.error)
    const trip = newTrip(report.stats, check.name, { planned: report.planned, destination: report.destination })
    try {
      await saveTrip(trip)
      tripsChanged()
      useRallyStore.getState().openSaved(trip)
      notify(isPersistent() ? `Recorrido guardado: ${check.name}` : 'Guardado solo en esta sesión: el navegador no permite almacenamiento permanente.', isPersistent() ? 'success' : 'info')
    } catch {
      setError('No se ha podido guardar el recorrido en este dispositivo.')
    }
  }

  if (naming) {
    return (
      <form
        className="trip-actions"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label className="sr-only" htmlFor="trip-name">
          Nombre del recorrido
        </label>
        <input
          id="trip-name"
          className="trip-input"
          value={name}
          maxLength={TRIP_NAME_MAX}
          autoFocus
          onChange={(e) => {
            setName(e.target.value)
            setError(null)
          }}
          aria-invalid={!!error}
        />
        <button type="submit" className="trip-btn primary">
          <Save className="h-4 w-4" /> Guardar
        </button>
        <button type="button" className="trip-btn" onClick={() => setNaming(false)}>
          Cancelar
        </button>
        {error && (
          <p className="trip-error" role="alert">
            {error}
          </p>
        )}
      </form>
    )
  }
  return (
    <div className="trip-actions">
      <button type="button" className="trip-btn primary" onClick={() => setNaming(true)}>
        <Save className="h-4 w-4" /> Guardar recorrido
      </button>
      <button
        type="button"
        className="trip-btn danger"
        onClick={() => {
          if (!confirmDiscard) return setConfirmDiscard(true)
          useRallyStore.getState().closeReport()
          notify('Recorrido descartado.', 'info')
        }}
      >
        <Trash2 className="h-4 w-4" /> {confirmDiscard ? '¿Descartar? Pulsa otra vez' : 'Descartar'}
      </button>
      <button type="button" className="trip-btn" onClick={() => useRallyStore.getState().hideReport()}>
        <MapIcon className="h-4 w-4" /> Volver al mapa
      </button>
    </div>
  )
}

/** Del historial: renombrar, eliminar o cerrar. */
/**
 * Exportar GPX (Atlas Premium). Se genera en el dispositivo: el permiso lo calcula el
 * servidor y aquí solo decide qué se muestra (ver ATLAS_PREMIUM.md, «límites honestos»).
 */
function GpxButton() {
  const trip = useRallyStore((s) => s.report?.trip)
  const allowed = useCloudStore((s) => s.entitlements.includes('gpx_export'))
  const [ask, setAsk] = useState(false)
  if (!trip) return null
  return (
    <>
      <button
        type="button"
        className="trip-btn"
        onClick={() => {
          if (!allowed) return setAsk(true)
          downloadGpx(trip)
          useAppStore.getState().notify('GPX descargado.', 'success')
        }}
      >
        <Download className="h-4 w-4" /> Exportar GPX
      </button>
      {ask && (
        <p className="trip-error" role="status" data-testid="gpx-premium">
          <Sparkles className="inline h-3.5 w-3.5" aria-hidden="true" /> Exportar en GPX es parte de Atlas Premium.{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              useRallyStore.getState().closeReport()
              useAppStore.getState().setPanelTab('cloud')
            }}
          >
            Ver Premium
          </button>
        </p>
      )}
    </>
  )
}

function SavedActions() {
  const report = useRallyStore((s) => s.report)!
  const trip = report.trip!
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(trip.name)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const notify = useAppStore.getState().notify

  if (renaming) {
    return (
      <form
        className="trip-actions"
        onSubmit={async (e) => {
          e.preventDefault()
          const check = checkTripName(name)
          if (!check.ok) return setError(check.error)
          const next = await renameTrip(trip.id, check.name)
          if (next) {
            tripsChanged()
            useRallyStore.getState().openSaved(next)
            notify('Recorrido renombrado.', 'success')
          }
          setRenaming(false)
        }}
      >
        <label className="sr-only" htmlFor="trip-rename">
          Nuevo nombre del recorrido
        </label>
        <input id="trip-rename" className="trip-input" value={name} maxLength={TRIP_NAME_MAX} autoFocus onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="trip-btn primary">
          Guardar
        </button>
        <button type="button" className="trip-btn" onClick={() => setRenaming(false)}>
          Cancelar
        </button>
        {error && (
          <p className="trip-error" role="alert">
            {error}
          </p>
        )}
      </form>
    )
  }
  return (
    <div className="trip-actions">
      <button type="button" className="trip-btn" onClick={() => setRenaming(true)}>
        <Pencil className="h-4 w-4" /> Renombrar
      </button>
      {cloudConfig.enabled && <GpxButton />}
      <button
        type="button"
        className="trip-btn danger"
        onClick={async () => {
          if (!confirmDelete) return setConfirmDelete(true)
          await deleteTrip(trip.id)
          tripsChanged()
          useRallyStore.getState().closeReport()
          notify('Recorrido eliminado.', 'info')
        }}
      >
        <Trash2 className="h-4 w-4" /> {confirmDelete ? '¿Eliminar? Pulsa otra vez' : 'Eliminar'}
      </button>
      <button type="button" className="trip-btn" onClick={() => useRallyStore.getState().closeReport()}>
        Cerrar
      </button>
    </div>
  )
}
