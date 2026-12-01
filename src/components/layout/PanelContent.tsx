import { lazy, Suspense } from 'react'
import { Compass, Palette, Route, Settings, Star } from 'lucide-react'
import { ExplorePanel } from '@/components/explore/ExplorePanel'
import { ThemeGallery } from '@/components/themes/ThemeGallery'
import { Spinner } from '@/components/ui/Controls'

/*
 * Solo «Explorar» va en la carga inicial. El resto de paneles se descargan aparte y
 * se precargan en cuanto el navegador queda libre, así que al pulsar ya están listos.
 */
const loadRoute = () => import('@/components/navigation/RoutePanel')
const loadSaved = () => import('@/components/saved/SavedPanel')
const loadSettings = () => import('@/components/settings/SettingsPanel')
const loadProfile = () => import('@/components/profile/ProfilePanel')
const RoutePanel = lazy(() => loadRoute().then((m) => ({ default: m.RoutePanel })))
const SavedPanel = lazy(() => loadSaved().then((m) => ({ default: m.SavedPanel })))
const SettingsPanel = lazy(() => loadSettings().then((m) => ({ default: m.SettingsPanel })))
const ProfilePanel = lazy(() => loadProfile().then((m) => ({ default: m.ProfilePanel })))
// Cuenta y nube: solo se descarga al abrirlo (quien no lo usa no baja nada de la nube).
const CloudPanel = lazy(() => import('@/components/cloud/CloudPanel').then((m) => ({ default: m.CloudPanel })))

if (typeof window !== 'undefined') {
  const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1200))
  idle(() => {
    loadRoute()
    loadSaved()
    loadSettings()
  })
}
import { useAppStore, type PanelTab } from '@/store/useAppStore'

const TABS: { id: PanelTab; label: string; icon: typeof Compass }[] = [
  { id: 'explore', label: 'Explorar', icon: Compass },
  { id: 'route', label: 'Ruta', icon: Route },
  { id: 'styles', label: 'Estilos', icon: Palette },
  { id: 'saved', label: 'Guardado', icon: Star },
  { id: 'settings', label: 'Ajustes', icon: Settings },
]

export function PanelTabs({ variant = 'top' }: { variant?: 'top' | 'bottom' }) {
  const tab = useAppStore((s) => s.panelTab)
  const setTab = useAppStore((s) => s.setPanelTab)
  const hasRoute = useAppStore((s) => s.route !== null)
  return (
    <nav
      role="tablist"
      aria-label="Secciones"
      className={`flex ${variant === 'top' ? 'gap-1' : 'justify-around'}`}
      onKeyDown={(e) => {
        // Teclado (patrón WAI-ARIA de pestañas): flechas, Inicio y Fin.
        const i = TABS.findIndex((t) => t.id === tab)
        const next =
          e.key === 'ArrowRight' ? (i + 1) % TABS.length
          : e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length
          : e.key === 'Home' ? 0
          : e.key === 'End' ? TABS.length - 1
          : -1
        if (next < 0) return
        e.preventDefault()
        setTab(TABS[next].id)
        e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
      }}
    >
      {TABS.map((t) => {
        const active = tab === t.id
        return (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls="panel-content"
            tabIndex={active ? 0 : -1}
            onClick={() => setTab(t.id)}
            className={`focus-ring relative flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition ${
              active ? 'text-accent' : 'text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            } ${active && variant === 'top' ? 'bg-accent/10' : ''}`}
          >
            <t.icon className="h-5 w-5" />
            {t.label}
            {t.id === 'route' && hasRoute && <span className="absolute top-1 right-[30%] h-1.5 w-1.5 rounded-full bg-accent" />}
          </button>
        )
      })}
    </nav>
  )
}

export function PanelContent() {
  const tab = useAppStore((s) => s.panelTab)
  return (
    <div
      id="panel-content"
      role="tabpanel"
      // Perfil y Cuenta no son pestañas de la barra (se abren desde Ajustes): llevan su propio nombre.
      {...(tab === 'profile' ? { 'aria-label': 'Perfil' } : tab === 'cloud' ? { 'aria-label': 'Cuenta y nube' } : { 'aria-labelledby': `tab-${tab}` })}
      className="animate-fade-in"
      key={tab}
    >
      <Suspense fallback={<Spinner className="mx-auto my-8 block h-5 w-5 text-slate-400" />}>
        {tab === 'explore' && <ExplorePanel />}
        {tab === 'route' && <RoutePanel />}
        {tab === 'styles' && <ThemeGallery />}
        {tab === 'saved' && <SavedPanel />}
        {tab === 'settings' && <SettingsPanel />}
        {tab === 'profile' && <ProfilePanel />}
        {tab === 'cloud' && <CloudPanel />}
      </Suspense>
    </div>
  )
}
