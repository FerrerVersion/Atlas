import type { Place } from '@/features/geocoding/geocodingService'
import { resolveThemeId } from '@/features/themes/themeRegistry'
import { sanitizeFavorites } from '@/features/favorites/favorites'
import { sanitizeProfile } from '@/features/profile/profile'
import type { AppState, MapView, NavPrefs, RallyPrefs, RallyTheme, UiMode } from './useAppStore'

type Prefs = Pick<
  AppState,
  'themeId' | 'uiMode' | 'autoNightTheme' | 'showLabels' | 'autoLoadRoads' | 'navPrefs' | 'profile' | 'favorites' | 'showFavorites' | 'history' | 'lastView'
>

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)

function validPlace(v: unknown): v is Place {
  return (
    isObj(v) && typeof v.id === 'string' && typeof v.name === 'string' && finite(v.lat) && finite(v.lng) &&
    Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180
  )
}

function validView(v: unknown, fallback: MapView): MapView {
  if (!isObj(v) || !finite(v.lat) || !finite(v.lng) || !finite(v.zoom)) return fallback
  if (Math.abs(v.lat) > 85 || Math.abs(v.lng) > 180) return fallback
  return { lat: v.lat, lng: v.lng, zoom: Math.min(19, Math.max(3, v.zoom)) }
}

/**
 * Valida las preferencias guardadas en el navegador antes de usarlas. Datos de
 * versiones antiguas o editados a mano nunca deben romper la app: lo que no es
 * válido se sustituye por el valor por defecto.
 */
const NAV_ZOOMS: readonly number[] = [15, 16, 17, 18]
const RALLY_THEMES: RallyTheme[] = ['red', 'yellow', 'blue', 'mono']
function sanitizeRally(v: unknown, current: RallyPrefs): RallyPrefs {
  const r = isObj(v) ? v : {}
  return {
    theme: RALLY_THEMES.includes(r.theme as RallyTheme) ? (r.theme as RallyTheme) : current.theme,
    night: bool(r.night, current.night),
    clean: bool(r.clean, current.clean),
    map: bool(r.map, current.map),
  }
}

export function sanitizePrefs(persisted: unknown, current: Prefs): Prefs {
  if (!isObj(persisted)) return current
  const p = persisted
  const nav = isObj(p.navPrefs) ? p.navPrefs : {}
  const navPrefs: NavPrefs = {
    profile: nav.profile === 'walk' || nav.profile === 'car' ? nav.profile : current.navPrefs.profile,
    cost: nav.cost === 'shortest' || nav.cost === 'fastest' ? nav.cost : current.navPrefs.cost,
    avoidHighways: bool(nav.avoidHighways, current.navPrefs.avoidHighways),
    voice: bool(nav.voice, current.navPrefs.voice),
    cameraView: nav.cameraView === 'north' || nav.cameraView === 'heading' ? nav.cameraView : current.navPrefs.cameraView,
    rally: sanitizeRally(nav.rally, current.navPrefs.rally),
    navZoom: NAV_ZOOMS.includes(nav.navZoom as NavPrefs['navZoom']) ? (nav.navZoom as NavPrefs['navZoom']) : current.navPrefs.navZoom,
    extraHints: bool(nav.extraHints, current.navPrefs.extraHints),
    autoRecenter: bool(nav.autoRecenter, current.navPrefs.autoRecenter),
    highAccuracy: bool(nav.highAccuracy, current.navPrefs.highAccuracy),
    playLock: bool(nav.playLock, current.navPrefs.playLock),
  }
  const list = (v: unknown, max: number) => (Array.isArray(v) ? v.filter(validPlace).slice(0, max) : [])
  return {
    // Un tema fusionado se cambia por su equivalente.
    themeId: (typeof p.themeId === 'string' && resolveThemeId(p.themeId)) || current.themeId,
    uiMode: (['light', 'dark', 'system'] as UiMode[]).includes(p.uiMode as UiMode) ? (p.uiMode as UiMode) : current.uiMode,
    autoNightTheme: bool(p.autoNightTheme, current.autoNightTheme),
    showLabels: bool(p.showLabels, current.showLabels),
    autoLoadRoads: bool(p.autoLoadRoads, current.autoLoadRoads),
    navPrefs,
    // Perfil dañado → sin perfil (se puede crear otro); nunca rompe la app.
    profile: p.profile === undefined ? current.profile : sanitizeProfile(p.profile),
    // Favoritos: formato actual o el antiguo (lugar con estrella); los dañados se descartan.
    favorites: sanitizeFavorites(p.favorites),
    showFavorites: bool(p.showFavorites, current.showFavorites),
    history: list(p.history, 25),
    lastView: validView(p.lastView, current.lastView),
  }
}
