import { useSyncExternalStore } from 'react'

/**
 * Enrutador mínimo. Atlas solo tiene dos páginas (el mapa y el editor de mapas
 * personalizados), así que no compensa una librería de rutas: estas líneas hacen lo
 * mismo con la API del historial del navegador.
 */

// La web publicada vive en una subcarpeta (p. ej. /Atlas/ en GitHub Pages).
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** Ruta dentro de la app, sin la subcarpeta ni la barra final: «/», «/custom»… */
export function appPath(pathname: string): string {
  const inside = BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname
  return inside.replace(/\/+$/, '') || '/'
}

/** URL completa de una ruta de la app. */
export const hrefFor = (to: string) => `${BASE}${to}`

const subscribe = (onChange: () => void) => {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

/** La ruta actual; vuelve a pintar al navegar o al usar atrás y adelante. */
export function usePath() {
  return useSyncExternalStore(subscribe, () => appPath(window.location.pathname))
}

export function navigate(to: string) {
  window.history.pushState(null, '', hrefFor(to))
  window.dispatchEvent(new PopStateEvent('popstate'))
}
