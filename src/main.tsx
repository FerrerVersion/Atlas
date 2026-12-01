import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/orbitron/600.css'
import '@fontsource/press-start-2p/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/caveat/700.css'
import './styles/globals.css'
import './styles/map.css'
import { App } from './app/App'
import { purgeCache } from './utils/storage'

/** Espera a que las hojas de estilos (cargadas sin bloquear, ver vite.config.ts) estén aplicadas. */
function stylesReady(): Promise<unknown> {
  // Activa las hojas precargadas (antes con un onload en línea, que la CSP no permite).
  for (const l of document.querySelectorAll<HTMLLinkElement>('link[data-atlas-css]')) l.rel = 'stylesheet'
  const pending = [...document.querySelectorAll<HTMLLinkElement>('link[as="style"]')].filter(
    (l) => !(l.rel === 'stylesheet' && l.sheet),
  )
  return Promise.all(
    pending.map(
      (link) =>
        new Promise<void>((resolve) => {
          link.addEventListener('load', () => resolve(), { once: true })
          link.addEventListener('error', () => resolve(), { once: true })
        }),
    ),
  ).then(() => new Promise((r) => requestAnimationFrame(r)))
}

/**
 * Anti-clickjacking: Atlas nunca se usa dentro de otra web. Si alguien la incrusta en un
 * <iframe> (para engañar al usuario con clics en «Eliminar cuenta» u otros botones), la app
 * no se muestra y solo ofrece abrirla aparte. Necesario porque GitHub Pages no permite la
 * cabecera X-Frame-Options ni `frame-ancestors` (que en <meta> no funciona).
 */
function isFramed(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

if (isFramed()) {
  const root = document.getElementById('root')!
  root.textContent = ''
  const box = document.createElement('div')
  box.setAttribute('role', 'alert')
  box.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#0b1020;color:#e2e8f0;font:600 15px system-ui,sans-serif;text-align:center;padding:24px'
  const link = document.createElement('a')
  link.href = location.href
  link.target = '_top'
  link.rel = 'noopener'
  link.style.color = '#7dd3fc'
  link.textContent = 'Abrir Atlas en su propia ventana'
  const p = document.createElement('p')
  p.textContent = 'Por seguridad, Atlas no funciona dentro de otras páginas. '
  p.appendChild(link)
  box.appendChild(p)
  root.appendChild(box)
} else stylesReady().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  // Limpieza de la caché (caducados, límites, claves antiguas) cuando la app está en reposo.
  const idle = (cb: () => void) =>
    'requestIdleCallback' in window ? window.requestIdleCallback(cb, { timeout: 10_000 }) : setTimeout(cb, 5_000)
  idle(() => void purgeCache().catch(() => undefined))
  // Atlas Cloud (opcional): solo se carga si hay sesión guardada o se vuelve de un enlace.
  void import('./features/cloud/boot').then((m) => m.bootCloud()).catch(() => undefined)
})
