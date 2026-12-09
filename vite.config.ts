/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { contentSecurityPolicy } from './csp.config.ts'

// `npm run dev:movil`: HTTPS + red local, necesario para usar el GPS desde el móvil
// (los navegadores solo permiten la geolocalización en HTTPS o en localhost).
const mobile = process.env.ATLAS_MOBILE === '1'

// Ruta base de la web publicada (GitHub Pages sirve la app en /<repositorio>/).
// En local sigue siendo la raíz.
const base = process.env.BASE_PATH ?? '/'

/**
 * La hoja de estilos deja de bloquear el primer pintado: la pantalla de arranque del
 * HTML se ve al instante y la app (main.tsx) espera a que los estilos estén aplicados.
 */
const nonBlockingCss = (): Plugin => ({
  name: 'atlas-css-no-bloqueante',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      // Sin `onload` en línea (la CSP no permite JavaScript en el HTML): main.tsx activa estas
      // hojas en cuanto arranca.
      html.replace(/<link rel="stylesheet"([^>]*)>/g, `<link rel="preload" as="style" data-atlas-css$1><noscript><link rel="stylesheet"$1></noscript>`),
  },
})

/**
 * Política de seguridad de contenido (CSP) y de Referer, solo en la compilación (el servidor
 * de desarrollo necesita scripts en línea). GitHub Pages no permite cabeceras HTTP, así que
 * van en <meta>: `frame-ancestors` no funciona en <meta>; el anti-clickjacking lo hace
 * main.tsx (ver docs/security/ATLAS_SECURITY_ARCHITECTURE.md).
 */
const securityMeta = (): Plugin => {
  let supabaseUrl = ''
  return {
    name: 'atlas-seguridad-meta',
    apply: 'build',
    configResolved(c) {
      supabaseUrl = c.env.VITE_SUPABASE_URL ?? ''
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(supabaseUrl)}" />\n    <meta name="referrer" content="strict-origin-when-cross-origin" />`,
        ),
    },
  }
}

/**
 * Datos de la compilación para «Acerca de Atlas»: la versión de package.json tal cual, el
 * commit de git y la fecha. Sin git (p. ej. un ZIP), «desconocido»: nunca se inventa.
 */
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
})()

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_COMMIT__: JSON.stringify(commit),
    __APP_BUILT_AT__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    nonBlockingCss(),
    securityMeta(),
    tailwindcss(),
    ...(mobile ? [basicSsl()] : []),
    // PWA: la app y las teselas ya vistas se guardan en el dispositivo → las visitas
    // siguientes cargan casi al instante y el mapa visitado funciona sin conexión.
    VitePWA({
      registerType: 'autoUpdate',
      // Registro diferido: el script no bloquea el primer pintado.
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Atlas · Navegación',
        short_name: 'Atlas',
        description: 'Navegación con datos reales de OpenStreetMap, rutas A* y estilos de mapa.',
        lang: 'es',
        theme_color: '#0b1020',
        background_color: '#0b1020',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // La demo offline (300 kB) solo se descarga si se usa.
        // Tipografías: solo alfabetos latinos (los demás se bajan si alguna vez hacen falta).
        globPatterns: ['**/*.{js,css,html,svg}', 'pwa-192.png', '**/*-latin-*.woff2'],
        // La nube es opcional: su librería solo se guarda en quien la usa (ver runtimeCaching).
        globIgnores: ['**/demo-*.js', '**/supabase-*.js'],
        navigateFallback: `${base}index.html`,
        runtimeCaching: [
          {
            // Teselas: primero la red, que pasa por la caché HTTP del navegador y respeta las
            // cabeceras de cada servidor (OSM pide revalidar: `no-cache` con ETag; Esri, 1 día;
            // OpenTopoMap, 7). La copia del service worker solo se usa sin conexión o si el
            // servidor tarda más de 4 s, y se guarda como mucho 14 días.
            urlPattern: /^https:\/\/(tile\.openstreetmap\.org|server\.arcgisonline\.com|[abc]\.tile\.opentopomap\.org)\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'atlas-teselas',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 3000, maxAgeSeconds: 14 * 24 * 3600, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/assets\/supabase-.*\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'atlas-nube', expiration: { maxEntries: 4 } },
          },
          {
            urlPattern: /\/assets\/demo-.*\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'atlas-demo', expiration: { maxEntries: 2 } },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5173, host: mobile ? true : undefined },
  build: {
    rolldownOptions: {
      output: {
        // Librerías en paquetes propios: se descargan en paralelo y se quedan en
        // la caché del navegador aunque cambie el código de la app.
        advancedChunks: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'leaflet', test: /node_modules[\\/](leaflet|react-leaflet|@react-leaflet)[\\/]/ },
            // La nube es opcional: su librería no entra en la carga inicial.
            { name: 'supabase', test: /node_modules[\\/](@supabase|tslib|iceberg-js)[\\/]/ },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: process.env.ATLAS_BENCH === '1' ? [] : ['./src/tests/setup.ts'],
    // Los benchmarks (src/bench) solo se ejecutan con `npm run bench`.
    include: process.env.ATLAS_BENCH === '1' ? ['src/bench/**/*.test.ts'] : ['src/**/*.test.{ts,tsx}'],
    // La integración con la nube necesita la pila local de Supabase: `npm run test:cloud`.
    exclude: process.env.ATLAS_BENCH === '1' ? [] : ['src/bench/**', 'src/tests/cloud-integration/**', 'node_modules/**'],
    css: false,
  },
})
