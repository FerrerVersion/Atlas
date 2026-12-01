import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Cloud, Database, ImagePlus, Info, Monitor, Moon, Navigation, Palette, RotateCcw, Satellite, Sun, Trash2 } from 'lucide-react'
import { Avatar } from '@/components/profile/Avatar'
import { Button } from '@/components/ui/Button'
import { Segmented, Toggle } from '@/components/ui/Controls'
import { cloudConfig } from '@/features/cloud/config'
import { loadDemoData } from '@/features/osm/demoData'
import { networkStore, useNetworkVersion } from '@/features/osm/networkStore'
import { OVERPASS_ENDPOINTS } from '@/features/osm/overpassService'
import { TILE_PROVIDERS } from '@/features/map/tileProviders'
import { geocoding } from '@/features/geocoding/geocodingService'
import { deleteAllTrips, listTrips, tripsChanged, tripsStorageBytes, TRIPS_CHANGED } from '@/features/rally/tripStore'
import { THEMES } from '@/features/themes/themeRegistry'
import { cacheClear } from '@/utils/storage'
import { NAV_ZOOMS, useAppStore, type NavPrefs, type RallyTheme, type UiMode } from '@/store/useAppStore'

/**
 * Ajustes por categorías. Solo aparecen opciones que funcionan de verdad; todo se guarda
 * en el dispositivo y se aplica al momento (salvo donde se indica).
 */
export function SettingsPanel() {
  return (
    <div className="space-y-7">
      <ProfileShortcut />
      {cloudConfig.enabled && <CloudShortcut />}
      <Appearance />
      <NavigationSettings />
      <GpsSettings />
      <DataSettings />
      <About />
    </div>
  )
}

function Category({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="space-y-3" aria-label={title}>
      <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-slate-600 uppercase dark:text-slate-300">
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-accent/12 text-accent">{icon}</span>
        {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

/** Selector con su título visible (Segmented solo lo lleva para lectores de pantalla). */
function Choice<T extends string>(props: Parameters<typeof Segmented<T>>[0]) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-slate-600 dark:text-slate-300" aria-hidden="true">
        {props.label}
      </p>
      <Segmented<T> {...props} />
    </div>
  )
}

const Note = ({ children }: { children: ReactNode }) => <p className="text-xs text-slate-600 dark:text-slate-400">{children}</p>

function ProfileShortcut() {
  const profile = useAppStore((s) => s.profile)
  return (
    <button
      type="button"
      onClick={() => useAppStore.getState().setPanelTab('profile')}
      className="focus-ring flex w-full items-center gap-3 rounded-2xl bg-slate-900/5 p-3 text-left hover:bg-slate-900/8 dark:bg-white/5 dark:hover:bg-white/8"
    >
      <Avatar size={44} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{profile ? profile.name : 'Crea tu perfil'}</span>
        <span className="block text-xs text-slate-600 dark:text-slate-400">{profile ? 'Perfil local de este dispositivo' : 'Nombre y foto, solo en este dispositivo'}</span>
      </span>
      <ChevronRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
    </button>
  )
}

/** Cuenta y nube (opcional). Solo aparece si esta versión de Atlas tiene la nube configurada. */
function CloudShortcut() {
  return (
    <button
      type="button"
      onClick={() => useAppStore.getState().setPanelTab('cloud')}
      className="focus-ring -mt-4 flex w-full items-center gap-3 rounded-2xl bg-slate-900/5 p-3 text-left hover:bg-slate-900/8 dark:bg-white/5 dark:hover:bg-white/8"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent/12 text-accent">
        <Cloud className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">Cuenta y nube</span>
        <span className="block text-xs text-slate-600 dark:text-slate-400">Opcional: copia en la nube y Premium</span>
      </span>
      <ChevronRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
    </button>
  )
}

/* ------------------------------ Apariencia ------------------------------ */

const RALLY_COLORS: { value: RallyTheme; label: string }[] = [
  { value: 'red', label: 'Rojo' },
  { value: 'yellow', label: 'Amarillo' },
  { value: 'blue', label: 'Azul' },
  { value: 'mono', label: 'Mono' },
]

function Appearance() {
  const uiMode = useAppStore((s) => s.uiMode)
  const themeId = useAppStore((s) => s.themeId)
  const autoNight = useAppStore((s) => s.autoNightTheme)
  const showLabels = useAppStore((s) => s.showLabels)
  const rally = useAppStore((s) => s.navPrefs.rally)
  const s = useAppStore.getState
  return (
    <Category icon={<Palette className="h-3.5 w-3.5" />} title="Apariencia">
      <Choice<UiMode>
        label="Tema de la interfaz"
        value={uiMode}
        onChange={(v) => s().setUiMode(v)}
        options={[
          { value: 'light', label: 'Claro', icon: <Sun className="h-3.5 w-3.5" /> },
          { value: 'dark', label: 'Oscuro', icon: <Moon className="h-3.5 w-3.5" /> },
          { value: 'system', label: 'Automático', icon: <Monitor className="h-3.5 w-3.5" /> },
        ]}
      />
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
        Estilo del mapa
        <select
          value={themeId}
          onChange={(e) => s().setTheme(e.target.value)}
          className="focus-ring mt-1 h-10 w-full rounded-xl border border-slate-300/70 bg-white/80 px-3 text-sm dark:border-white/15 dark:bg-slate-900/60"
        >
          {THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <Note>El color de la interfaz se adapta al estilo del mapa (siempre con contraste suficiente). En «Estilos» verás una vista previa de cada uno.</Note>
      <Toggle label="Mapa nocturno automático" description="Entre las 20:00 y las 7:00 usa «Oscuro Premium» si el estilo elegido es claro." checked={autoNight} onChange={(v) => s().setPref('autoNightTheme', v)} />
      <Toggle label="Mostrar etiquetas" description="Nombres de lugares y calles (en los estilos con etiquetas separadas)." checked={showLabels} onChange={(v) => s().setPref('showLabels', v)} />
      <Choice<RallyTheme> label="Color del Modo Rally" value={rally.theme} onChange={(v) => s().setNavPrefs({ rally: { ...rally, theme: v } })} options={RALLY_COLORS} />
      <Toggle label="Modo Rally nocturno" description="Negro puro y colores atenuados para no deslumbrar." checked={rally.night} onChange={(v) => s().setNavPrefs({ rally: { ...rally, night: v } })} />
    </Category>
  )
}

/* ------------------------------ Navegación ------------------------------ */

function NavigationSettings() {
  const nav = useAppStore((s) => s.navPrefs)
  const set = (p: Partial<NavPrefs>) => useAppStore.getState().setNavPrefs(p)
  return (
    <Category icon={<Navigation className="h-3.5 w-3.5" />} title="Navegación">
      <Choice<NavPrefs['cameraView']>
        label="Vista al navegar"
        value={nav.cameraView}
        onChange={(v) => set({ cameraView: v })}
        options={[
          { value: 'heading', label: 'Rumbo arriba' },
          { value: 'north', label: 'Norte arriba' },
        ]}
      />
      <Note>Rumbo arriba: el mapa gira con tu dirección y se inclina en perspectiva. Norte arriba: plano y fijo. También se cambia con la brújula durante la navegación.</Note>
      <Choice<string>
        label="Zoom al navegar"
        value={String(nav.navZoom)}
        onChange={(v) => set({ navZoom: Number(v) as NavPrefs['navZoom'] })}
        options={NAV_ZOOMS.map((z) => ({ value: String(z), label: z === 15 ? 'Lejos' : z === 16 ? 'Medio' : z === 17 ? 'Cerca' : 'Muy cerca' }))}
      />
      <Toggle label="Volver a seguir automáticamente" description="Si mueves el mapa navegando, vuelve a tu posición tras 15 s sin tocarlo (si no, solo con «Recentrar»)." checked={nav.autoRecenter} onChange={(v) => set({ autoRecenter: v })} />
      <Toggle label="Indicaciones adicionales" description="La maniobra siguiente y la fila de medición en vivo (velocidad, recorrido, señal)." checked={nav.extraHints} onChange={(v) => set({ extraHints: v })} />
      <Toggle label="Guía por voz" description="Avisos hablados con la voz del dispositivo." checked={nav.voice} onChange={(v) => set({ voice: v })} />
      <Choice<NavPrefs['profile']> label="Medio de transporte por defecto" value={nav.profile} onChange={(v) => set({ profile: v })} options={[{ value: 'car', label: 'Coche' }, { value: 'walk', label: 'A pie' }]} />
      <Choice<NavPrefs['cost']> label="Tipo de ruta" value={nav.cost} onChange={(v) => set({ cost: v })} options={[{ value: 'fastest', label: 'Más rápida' }, { value: 'shortest', label: 'Más corta' }]} />
      <Toggle label="Evitar autopistas y autovías" checked={nav.avoidHighways} onChange={(v) => set({ avoidHighways: v })} />
      <p className="pt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Modo Rally</p>
      <Toggle label="Pantalla limpia" description="Solo la curva, la velocidad y la distancia." checked={nav.rally.clean} onChange={(v) => set({ rally: { ...nav.rally, clean: v } })} />
      <Toggle label="Mostrar el mapa en el Modo Rally" description="Una ventana con el mapa en lugar de la columna de datos." checked={nav.rally.map} onChange={(v) => set({ rally: { ...nav.rally, map: v } })} />
    </Category>
  )
}

/* ------------------------------ GPS ------------------------------ */

function GpsSettings() {
  const nav = useAppStore((s) => s.navPrefs)
  const set = (p: Partial<NavPrefs>) => useAppStore.getState().setNavPrefs(p)
  return (
    <Category icon={<Satellite className="h-3.5 w-3.5" />} title="GPS y movimiento">
      <Note>
        Atlas solo usa el GPS cuando lo pides («Mi ubicación», «Usar mi ubicación» o «Iniciar» la navegación) y nunca en segundo plano. Tu ubicación no se envía a ningún servidor.
      </Note>
      <Toggle
        label="Alta precisión al navegar"
        description="GPS de máxima precisión durante la navegación (más batería). Desactivado, usa la precisión normal. Se aplica al iniciar la siguiente navegación."
        checked={nav.highAccuracy}
        onChange={(v) => set({ highAccuracy: v })}
      />
      <Toggle
        label="Bloquear ▶ mientras conduces"
        description="La simulación del recorrido no se puede iniciar si Atlas detecta que vas en coche (evita un toque accidental que sustituya tu posición real). Desactívalo solo si viajas de acompañante."
        checked={nav.playLock}
        onChange={(v) => set({ playLock: v })}
      />
    </Category>
  )
}

/* ------------------------------ Datos ------------------------------ */

const bytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`)

/** Botón que pide confirmación (segunda pulsación) antes de borrar. */
function ConfirmButton({ label, confirm, onConfirm, disabled }: { label: string; confirm: string; onConfirm: () => Promise<void> | void; disabled?: boolean }) {
  const [asking, setAsking] = useState(false)
  if (asking) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-500/8 p-2" role="group" aria-label={confirm}>
        <span className="min-w-0 flex-1 text-xs text-rose-700 dark:text-rose-300">{confirm}</span>
        <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>
          Cancelar
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={async () => {
            await onConfirm()
            setAsking(false)
          }}
        >
          Sí, continuar
        </Button>
      </div>
    )
  }
  return (
    <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} disabled={disabled} onClick={() => setAsking(true)}>
      {label}
    </Button>
  )
}

function DataSettings() {
  const favorites = useAppStore((s) => s.favorites.length)
  const autoLoad = useAppStore((s) => s.autoLoadRoads)
  const notify = useAppStore((s) => s.notify)
  const s = useAppStore.getState
  useNetworkVersion()
  const [busy, setBusy] = useState(false)
  const [trips, setTrips] = useState<{ count: number; bytes: number } | null>(null)
  const [usage, setUsage] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    const load = async () => {
      const [list, size] = await Promise.all([listTrips().catch(() => []), tripsStorageBytes().catch(() => 0)])
      if (alive) setTrips({ count: list.length, bytes: size })
      const est = await navigator.storage?.estimate?.().catch(() => null)
      if (alive && est?.usage !== undefined) setUsage(est.usage)
    }
    load()
    window.addEventListener(TRIPS_CHANGED, load)
    return () => {
      alive = false
      window.removeEventListener(TRIPS_CHANGED, load)
    }
  }, [])

  return (
    <Category icon={<Database className="h-3.5 w-3.5" />} title="Datos y almacenamiento">
      <dl className="grid grid-cols-2 gap-2 text-sm" data-testid="storage-stats">
        <div className="rounded-xl bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <dt className="text-[11px] text-slate-600 dark:text-slate-400">Favoritos</dt>
          <dd className="font-semibold tabular-nums">{favorites}</dd>
        </div>
        <div className="rounded-xl bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <dt className="text-[11px] text-slate-600 dark:text-slate-400">Recorridos Rally</dt>
          <dd className="font-semibold tabular-nums">{trips ? trips.count : '…'}</dd>
        </div>
        <div className="rounded-xl bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <dt className="text-[11px] text-slate-600 dark:text-slate-400">Espacio de los recorridos</dt>
          <dd className="font-semibold tabular-nums">{trips ? bytes(trips.bytes) : '…'}</dd>
        </div>
        <div className="rounded-xl bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <dt className="text-[11px] text-slate-600 dark:text-slate-400">Total de Atlas en el navegador</dt>
          <dd className="font-semibold tabular-nums">{usage === null ? 'No disponible' : bytes(usage)}</dd>
        </div>
      </dl>
      <Note>Borrar recorridos o favoritos no toca tu perfil ni tus ajustes.</Note>
      <div className="flex flex-col items-start gap-2">
        <ConfirmButton
          label="Eliminar recorridos guardados"
          confirm={`¿Eliminar ${trips?.count ?? 0} recorridos del Historial Rally? No se puede deshacer.`}
          disabled={!trips?.count}
          onConfirm={async () => {
            await deleteAllTrips()
            tripsChanged()
            notify('Recorridos guardados eliminados.', 'info')
          }}
        />
        <ConfirmButton
          label="Eliminar favoritos"
          confirm={`¿Eliminar tus ${favorites} favoritos? No se puede deshacer.`}
          disabled={!favorites}
          onConfirm={() => {
            s().clearFavorites()
            notify('Favoritos eliminados.', 'info')
          }}
        />
        <ConfirmButton
          label="Restablecer ajustes"
          confirm="¿Volver a los ajustes de fábrica? Se conservan tu perfil, tus favoritos y tus recorridos."
          onConfirm={() => {
            s().resetSettings()
            notify('Ajustes restablecidos.', 'success')
          }}
        />
      </div>

      <p className="pt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">Datos cartográficos</p>
      <Toggle label="Cargar calles automáticamente" description="Al acercarte (zoom ≥ 15) descarga la red viaria real de OSM vía Overpass." checked={autoLoad} onChange={(v) => s().setPref('autoLoadRoads', v)} />
      <Note>{networkStore.size.toLocaleString('es-ES')} vías OSM en memoria.</Note>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            const meta = await loadDemoData()
            setBusy(false)
            notify(`Datos offline de ${meta.name} cargados (extracto OSM real).`, 'success')
          }}
        >
          Cargar demo offline (Buñol)
        </Button>
        <Button
          size="sm"
          variant="danger"
          icon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={async () => {
            await cacheClear('overpass:')
            networkStore.clear()
            notify('Caché de datos geográficos borrada.', 'success')
          }}
        >
          Vaciar caché
        </Button>
      </div>
      <Link
        to="/custom"
        className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-xl bg-slate-900/5 px-3 text-xs font-medium hover:bg-slate-900/10 dark:bg-white/8"
      >
        <ImagePlus className="h-3.5 w-3.5" /> Editor de mapas personalizados
      </Link>
    </Category>
  )
}

/* ------------------------------ Acerca de ------------------------------ */

function About() {
  const built = new Date(__APP_BUILT_AT__)
  return (
    <Category icon={<Info className="h-3.5 w-3.5" />} title="Acerca de Atlas">
      <div className="space-y-1 text-sm" data-testid="about">
        <p className="font-semibold">Atlas · Navegación</p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Versión {__APP_VERSION__}
          {__APP_COMMIT__ ? ` · compilación ${__APP_COMMIT__}` : ''} · {built.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Navegación web con datos reales de OpenStreetMap, motor de rutas A* propio, estilos de mapa, Modo Rally y editor de mapas. Funciona en el navegador, sin cuentas ni servidor propio.
        </p>
      </div>
      <p className="pt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Fuentes y licencias</p>
      <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
        <li>
          Datos: © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, ODbL 1.0.
        </li>
        <li>Geocodificación: {geocoding.autocompleteProvider.name} y {geocoding.searchProvider.name}.</li>
        <li>Red viaria y POIs: Overpass API ({OVERPASS_ENDPOINTS.map((u) => new URL(u).host).join(', ')}).</li>
        <li>Teselas: {[...new Set(Object.values(TILE_PROVIDERS).map((p) => p.name.split(' (')[0]))].join(', ')}.</li>
        <li>Los nombres geográficos se muestran tal y como figuran en OSM; nunca se generan.</li>
      </ul>
    </Category>
  )
}
