import { ChevronLeft, ChevronRight, Flag, LocateFixed, Navigation, Volume2, VolumeX, X } from 'lucide-react'
import { resumeFollowing } from '@/components/map/cameraFollow'
import { IconButton } from '@/components/ui/Button'
import { navigationState, streetAt, type NavigationState } from '@/features/navigation/navigationProgress'
import { MOTION_TEXT, simulationBlocked } from '@/features/navigation/motion'
import { currentSpeed } from '@/features/navigation/telemetry'
import type { MultiRoute } from '@/features/routing/routeTypes'
import { useGeolocation } from '@/hooks/useGeolocation'
import { segmentSpeedKmh } from '@/hooks/useNavigationRunner'
import { formatDistance, formatDuration } from '@/utils/distance'
import { useMediaQuery, useNow } from '@/hooks/useMediaQuery'
import { useAppStore } from '@/store/useAppStore'
import { useNavStore } from '@/store/useNavStore'
import { useRallyStore } from '@/store/useRallyStore'
import { LiveTripStats } from './LiveTripStats'
import { ManeuverIcon } from './ManeuverIcon'
import { BLOCKED_LABEL, SimulationButton } from './SimulationButton'

/** Teléfono en horizontal (en un soporte del coche): poca altura, mucha anchura. */
export const LANDSCAPE_PHONE = '(orientation: landscape) and (max-height: 600px)'

/**
 * Modo navegación: próxima maniobra, distancia al giro, restante y tiempo.
 * En vertical (y en el ordenador): tarjeta arriba y barra abajo. En un teléfono en
 * horizontal: columna lateral compacta y el mapa en el resto de la pantalla, con la cámara
 * centrada en esa zona libre (`data-camera-window`). Cambiar de orientación solo cambia la
 * presentación: la ruta, el avance y el destino son los mismos.
 */
export function NavigationHUD() {
  const nav = useNavStore((s) => s.navigation)
  const route = useAppStore((s) => s.route)
  const landscape = useMediaQuery(LANDSCAPE_PHONE)
  const now = useNow(15_000)
  if (!nav.active || !route) return null
  const st = navigationState(route, nav.progress)
  // Calle real en este punto (los cambios de nombre sin maniobra no generan instrucción).
  const street = streetAt(route, nav.progress) ?? st.current.street
  const eta = new Date(now + st.remainingTime * 1000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  return landscape ? (
    <LandscapeHUD route={route} st={st} street={street} eta={eta} />
  ) : (
    <PortraitHUD route={route} st={st} street={street} eta={eta} />
  )
}

interface HudProps {
  route: MultiRoute
  st: NavigationState
  street: string | undefined
  eta: string
}

function PortraitHUD({ route, st, street, eta }: HudProps) {
  const nav = useNavStore((s) => s.navigation)
  // «Indicaciones adicionales» (Ajustes): medición en vivo y maniobra siguiente.
  const extra = useAppStore((s) => s.navPrefs.extraHints)
  const live = useNavStore((s) => s.live)
  const accuracy = useNavStore((s) => s.userLocation?.accuracy ?? null)
  const target = st.next ?? st.current
  return (
    <>
      <section
        aria-label="Próxima maniobra"
        className="pointer-events-auto fixed inset-x-3 top-3 z-[1000] mx-auto max-w-xl animate-slide-up md:top-4"
        data-testid="nav-hud"
      >
        <div className="flex items-center gap-4 rounded-3xl bg-slate-900/92 p-4 text-white shadow-glass backdrop-blur-xl">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent">
            <ManeuverIcon type={st.arrived ? 'arrive' : target.type} className="h-8 w-8" />
          </span>
          <div className="min-w-0 flex-1">
            {!st.arrived && st.next && <p className="text-2xl font-bold tabular-nums">{formatDistance(st.distanceToNext)}</p>}
            <p className="truncate text-sm text-slate-200" aria-live="polite">
              {st.arrived ? 'Has llegado a tu destino' : target.text}
            </p>
            {!st.arrived && street && <p className="truncate text-xs text-slate-400">Por {street}</p>}
          </div>
        </div>
      </section>
      <RecenterButton className="bottom-44 md:bottom-32" />
      <section aria-label="Resumen y controles de navegación" className="pointer-events-auto fixed inset-x-3 bottom-3 z-[1000] mx-auto max-w-xl animate-slide-up md:bottom-6">
        {/* En pantallas estrechas: datos en una fila y botones en otra. */}
        <div className="glass-strong flex flex-wrap items-center gap-x-2 gap-y-1 rounded-3xl p-3">
          <div className="flex min-w-0 basis-full items-baseline gap-3 px-1 sm:block sm:flex-1 sm:basis-auto">
            <p className="text-lg font-bold whitespace-nowrap tabular-nums">{formatDuration(st.remainingTime)}</p>
            <p className="text-xs whitespace-nowrap text-slate-600 dark:text-slate-400">
              {formatDistance(st.remainingDistance)} · {eta}
            </p>
          </div>
          <div className="order-last basis-full border-t border-slate-200/60 pt-1.5 dark:border-white/10">
            {extra && <LiveTripStats live={live} simulating={nav.simulating} accuracy={accuracy} />}
            <MotionNotice />
            <RecordingChip />
          </div>
          <div className="flex w-full items-center justify-between sm:w-auto sm:justify-end sm:gap-1">
            <Controls route={route} st={st} />
          </div>
        </div>
      </section>
    </>
  )
}

function LandscapeHUD({ route, st, street, eta }: HudProps) {
  const nav = useNavStore((s) => s.navigation)
  const extra = useAppStore((s) => s.navPrefs.extraHints)
  const live = useNavStore((s) => s.live)
  const accuracy = useNavStore((s) => s.userLocation?.accuracy ?? null)
  const now = useNow(1000)
  const target = st.next ?? st.current
  // La maniobra que viene después de la próxima (anticipación).
  const after = !st.arrived && st.next ? route.instructions[st.nextIndex + 1] : undefined
  const speed = currentSpeed(live, now, { active: nav.simulating, kmh: segmentSpeedKmh(route, nav.progress) })
  return (
    <>
      <aside
        className="pointer-events-auto fixed top-[max(0.5rem,env(safe-area-inset-top))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-[1000] flex w-[clamp(17.5rem,34vw,21rem)] flex-col gap-2"
        // Sin animación de entrada: al girar el teléfono el panel aparece en su sitio (sin saltos).
        aria-label="Navegación"
        data-testid="nav-hud"
        data-layout="landscape"
      >
        <section aria-label="Próxima maniobra" className="flex items-center gap-3 rounded-3xl bg-slate-900/94 p-3 text-white shadow-glass backdrop-blur-xl">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent">
            <ManeuverIcon type={st.arrived ? 'arrive' : target.type} className="h-8 w-8" />
          </span>
          <div className="min-w-0 flex-1">
            {!st.arrived && st.next && <p className="text-3xl leading-none font-bold tabular-nums">{formatDistance(st.distanceToNext)}</p>}
            <p className="mt-1 line-clamp-2 text-sm leading-snug text-slate-100" aria-live="polite">
              {st.arrived ? 'Has llegado a tu destino' : target.text}
            </p>
            {!st.arrived && street && <p className="truncate text-xs text-slate-400">Por {street}</p>}
          </div>
        </section>
        {extra && after && after.type !== 'arrive' && (
          <section aria-label="Después" className="land-optional glass-strong flex items-center gap-2 rounded-2xl px-3 py-2">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Después</span>
            <ManeuverIcon type={after.type} className="h-5 w-5 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-sm">{after.text}</span>
            <span className="text-xs whitespace-nowrap text-slate-600 tabular-nums dark:text-slate-400">{formatDistance(after.offset - (st.next?.offset ?? 0))}</span>
          </section>
        )}
        <section aria-label="Resumen y controles de navegación" className="glass-strong mt-auto flex flex-col gap-2 rounded-3xl p-3">
          <div className="grid grid-cols-3 items-end gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">km/h</p>
              <p className="text-2xl leading-none font-bold tabular-nums" data-testid="hud-speed">
                {speed.kmh ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Restante</p>
              <p className="text-lg leading-none font-bold whitespace-nowrap tabular-nums">{formatDuration(st.remainingTime)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs whitespace-nowrap text-slate-600 tabular-nums dark:text-slate-400">{formatDistance(st.remainingDistance)}</p>
              <p className="text-lg leading-none font-bold tabular-nums">{eta}</p>
            </div>
          </div>
          {extra && (
            <div className="land-stats border-t border-slate-200/60 pt-1.5 dark:border-white/10">
              <LiveTripStats live={live} simulating={nav.simulating} accuracy={accuracy} />
            </div>
          )}
          <MotionNotice />
          <RecordingChip />
          <div className="flex items-center justify-between">
            <Controls route={route} st={st} />
          </div>
        </section>
      </aside>
      {/* Zona del mapa libre del panel: la cámara se centra aquí. */}
      <div
        data-camera-window
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 right-0 left-[calc(clamp(17.5rem,34vw,21rem)+1rem)] z-[1]"
      />
      <RecenterButton className="bottom-4 left-[calc(clamp(17.5rem,34vw,21rem)+1rem)]" />
    </>
  )
}

/** Botones de la navegación (iguales en las dos distribuciones). */
function Controls({ route, st }: { route: MultiRoute; st: NavigationState }) {
  const nav = useNavStore((s) => s.navigation)
  const voice = useAppStore((s) => s.navPrefs.voice)
  const { locate } = useGeolocation()
  const s = useNavStore.getState
  const jump = (dir: 1 | -1) => {
    const ins = route.instructions
    const idx = Math.max(0, Math.min(ins.length - 1, st.nextIndex - 1 + dir))
    s().setNavFlags({ simulating: false, following: true })
    s().setNavProgress(ins[idx].offset + 1)
  }
  return (
    <>
      <IconButton label="Maniobra anterior" onClick={() => jump(-1)}>
        <ChevronLeft className="h-5 w-5" />
      </IconButton>
      <SimulationButton />
      <IconButton label="Maniobra siguiente" onClick={() => jump(1)}>
        <ChevronRight className="h-5 w-5" />
      </IconButton>
      <IconButton
        label="Seguir mi ubicación GPS"
        active={nav.following && !nav.simulating}
        onClick={() => {
          s().setNavFlags({ simulating: false })
          resumeFollowing()
          locate({ fly: false, watch: true })
        }}
      >
        <LocateFixed className="h-5 w-5" />
      </IconButton>
      <IconButton label={voice ? 'Silenciar voz' : 'Activar voz'} onClick={() => useAppStore.getState().setNavPrefs({ voice: !voice })}>
        {voice ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
      </IconButton>
      <IconButton label="Modo Rally" onClick={() => s().setNavFlags({ rally: true })}>
        <Flag className="h-5 w-5" />
      </IconButton>
      <IconButton label="Salir de la navegación" onClick={() => s().stopNavigation()} className="text-rose-500">
        <X className="h-5 w-5" />
      </IconButton>
    </>
  )
}

/** Recorrido rally en curso (sigue registrando fuera del Modo Rally). */
function RecordingChip() {
  const session = useRallyStore((s) => s.session)
  if (!session || session.status === 'stopped') return null
  return (
    <p className="flex items-center gap-2 px-1 text-[11px] font-medium text-slate-600 dark:text-slate-300" data-testid="rally-recording-chip">
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${session.status === 'recording' ? 'bg-rose-500' : 'border border-slate-400'}`} />
      {session.status === 'recording' ? 'Registrando recorrido rally' : 'Registro rally en pausa'}
      <button type="button" className="ml-auto rounded-full px-2 py-0.5 font-semibold text-accent hover:bg-accent/10" onClick={() => useRallyStore.getState().finish()}>
        Finalizar
      </button>
    </p>
  )
}

/** Estado de la detección de conducción, solo cuando bloquea algo (no es ruido). */
function MotionNotice() {
  const lock = useAppStore((s) => s.navPrefs.playLock)
  const blocked = useNavStore((s) => simulationBlocked(s.motion, lock) && !s.navigation.simulating)
  const status = useNavStore((s) => s.motion.status)
  const confidence = useNavStore((s) => s.motion.confidence)
  if (!blocked) return null
  return (
    <p className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-amber-700 dark:text-amber-400" role="status" data-testid="motion-notice">
      <span aria-hidden="true">●</span> {MOTION_TEXT[status]} (probable, {Math.round(confidence * 100)} %) · {BLOCKED_LABEL.split(': ')[0]}
    </p>
  )
}

/** Vista libre: forma clara de volver a la navegación automática. */
function RecenterButton({ className }: { className: string }) {
  const following = useNavStore((s) => s.navigation.following)
  if (following) return null
  return (
    <div className={`pointer-events-none fixed right-0 z-[1000] flex justify-center ${className.includes('left-') ? '' : 'left-0'} ${className}`}>
      <button
        type="button"
        onClick={resumeFollowing}
        className="pointer-events-auto flex items-center gap-2 rounded-full bg-slate-900/92 px-4 py-2.5 text-sm font-semibold text-white shadow-glass backdrop-blur-xl focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Navigation className="h-4 w-4" aria-hidden="true" />
        Recentrar
      </button>
    </div>
  )
}
