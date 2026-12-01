#!/usr/bin/env node
/**
 * Capturas REALES de Atlas para el manual de usuario (docs/atlas-documentation/screenshots).
 *
 * Requisitos: servidor de desarrollo (`npx vite --port 5173`, con .env.development.local de la
 * pila local) y `npx supabase start` para las pantallas de cuenta y Premium.
 *   node scripts/docs/capture-manual.mjs
 *   python3 scripts/docs/compress_screenshots.py   (PNG → WebP comprimido)
 *
 * Datos: calles y lugares REALES de OpenStreetMap (extracto de Buñol incluido en el repo y
 * teselas reales). La búsqueda usa el extracto en lugar de Photon (resultados estables). Las
 * cuentas son ficticias (@atlas.test) en la pila local y se borran al terminar. Junto a cada
 * imagen se guarda la posición de los controles (manifest.json) para anotarla después.
 */
import { chromium } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const OUT = resolve(ROOT, 'docs/atlas-documentation/screenshots')
const BASE = 'http://localhost:5173'
const DPR = 2
const manifest = {}
const failed = []

const roads = JSON.parse(readFileSync(resolve(ROOT, 'src/data/demoRoads.json'), 'utf8'))
const pois = JSON.parse(readFileSync(resolve(ROOT, 'src/data/demoPOIs.json'), 'utf8'))
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

async function mockSearch(page) {
  await page.route(/^https:\/\/photon\.komoot\.io\//, (route) => {
    const q = norm(new URL(route.request().url()).searchParams.get('q') ?? '')
    const features = []
    if ('bunol'.startsWith(q) || q.startsWith('bunol')) {
      features.push({
        geometry: { coordinates: [-0.7909637, 39.4189582] },
        properties: { osm_id: 346693, osm_type: 'R', osm_key: 'place', osm_value: 'town', name: 'Buñol', county: 'La Hoya de Buñol', state: 'Comunitat Valenciana', country: 'España', extent: [-0.81, 39.43, -0.77, 39.41] },
      })
    }
    const seen = new Set()
    for (const w of roads.elements) {
      const name = w.tags.name
      if (!name || seen.has(name) || !norm(name).includes(q)) continue
      seen.add(name)
      const mid = w.geometry[Math.floor(w.geometry.length / 2)]
      features.push({ geometry: { coordinates: [mid.lon, mid.lat] }, properties: { osm_id: features.length + 1, osm_type: 'W', osm_key: 'highway', osm_value: w.tags.highway, name, city: 'Buñol', country: 'España' } })
      if (features.length >= 6) break
    }
    return route.fulfill({ json: { features } })
  })
  await page.route(/^https:\/\/nominatim\.openstreetmap\.org\//, (route) => route.fulfill({ json: route.request().url().includes('/reverse') ? { error: 'Unable to geocode' } : [] }))
  await page.route(/^https:\/\/([^/]*overpass[^/]*|maps\.mail\.ru)\//, (route) => {
    const body = new URLSearchParams(route.request().postData() ?? '').get('data') ?? ''
    return route.fulfill({ json: body.includes('out center') ? pois : roads })
  })
}

const START_VIEW = { lat: 39.4185, lng: -0.7925, zoom: 16 }

async function newPage(browser, { viewport = { width: 1280, height: 800 }, mobile = false, geo = null, state = {} } = {}) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: DPR,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'es-ES',
    serviceWorkers: 'block',
    colorScheme: 'light',
    permissions: geo ? ['geolocation'] : [],
    geolocation: geo ?? undefined,
  })
  const page = await ctx.newPage()
  await mockSearch(page)
  await page.addInitScript((init) => {
    if (!sessionStorage.getItem('atlas-doc-init')) {
      sessionStorage.setItem('atlas-doc-init', '1')
      localStorage.setItem('atlas-nav:prefs', JSON.stringify({ state: { lastView: init.view, themeId: 'classic', ...init.state }, version: 1 }))
    }
  }, { view: START_VIEW, state })
  await page.goto(BASE + '/')
  await page.locator('.leaflet-container').waitFor()
  return { ctx, page }
}

async function settle(page, ms = 1800) {
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => undefined)
  await page.waitForTimeout(ms)
}

/** Captura + cajas de los controles indicados (para numerarlos en el manual). */
async function shot(page, cat, name, marks = [], opts = {}) {
  try {
    mkdirSync(resolve(OUT, cat), { recursive: true })
    const file = `${cat}/${name}.png`
    // Los avisos temporales se cierran como lo haría el usuario (botón «Cerrar aviso»).
    if (!opts.keepToasts) {
      for (const b of await page.getByRole('button', { name: 'Cerrar aviso' }).all()) await b.click().catch(() => undefined)
      await page.waitForTimeout(250)
    }
    const boxes = []
    for (const [n, label, locator] of marks) {
      const box = await locator.first().boundingBox().catch(() => null)
      if (box) boxes.push({ n, label, box })
      else console.warn(`  · sin caja para «${label}» en ${file}`)
    }
    const clip = opts.clip ? await opts.clip.boundingBox() : undefined
    await page.screenshot({ path: resolve(OUT, file), clip: clip ?? undefined, fullPage: !!opts.fullPage })
    const vp = page.viewportSize()
    manifest[file] = { width: clip?.width ?? vp.width, height: clip?.height ?? vp.height, dpr: DPR, offset: clip ? { x: clip.x, y: clip.y } : { x: 0, y: 0 }, marks: boxes, caption: opts.caption ?? '' }
    console.log('✓', file)
  } catch (e) {
    failed.push(`${cat}/${name}: ${e.message.split('\n')[0]}`)
    console.warn('✗', cat, name, e.message.split('\n')[0])
  }
}

async function step(label, fn) {
  try {
    await fn()
  } catch (e) {
    failed.push(`${label}: ${e.message.split('\n')[0]}`)
    console.warn('✗ paso', label, e.message.split('\n')[0])
  }
}

const tab = (page, name) => page.getByRole('tab', { name }).click()

async function loadDemo(page) {
  await tab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await page.waitForTimeout(1200)
}

async function demoRoute(page, { stop = false } = {}) {
  await tab(page, 'Ruta')
  await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
  await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
  await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
  await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
  await page.getByTestId('route-duration').waitFor({ timeout: 20000 })
  if (stop) {
    await page.getByRole('button', { name: 'Añadir parada' }).click()
    await page.getByRole('combobox', { name: 'Parada 1' }).fill('Severo Ochoa')
    await page.getByRole('option', { name: /Calle de Severo Ochoa/ }).click()
    await page.getByText('Tramo 2').waitFor({ timeout: 20000 })
  }
}

/* ===================================================================== */
const browser = await chromium.launch()

/* ---------------------------- 1. Principal ---------------------------- */
await step('principal escritorio', async () => {
  const { ctx, page } = await newPage(browser)
  await settle(page, 3000)
  await shot(page, 'dashboard', '01-inicio-escritorio', [
    [1, 'Buscador', page.getByRole('combobox', { name: 'Buscar un lugar' })],
    [2, 'Pestañas', page.getByRole('tab', { name: 'Explorar' })],
    [3, 'Accesos rápidos', page.getByRole('button', { name: 'Valencia' })],
    [4, 'Categorías de lugares', page.getByRole('button', { name: 'Gasolineras' })],
    [5, 'Perfil', page.getByRole('button', { name: /perfil/i })],
    [6, 'Estilo del mapa', page.getByRole('button', { name: 'Cambiar estilo del mapa' })],
    [7, 'Zoom', page.getByRole('button', { name: 'Acercar' })],
    [8, 'Mi ubicación', page.getByRole('button', { name: 'Mi ubicación' })],
    [9, 'Cargar calles', page.getByRole('button', { name: 'Cargar calles reales de esta zona' })],
    [10, 'Atribución', page.locator('.leaflet-control-attribution')],
  ], { caption: 'Pantalla principal en el ordenador' })

  // Búsqueda
  await page.getByRole('combobox', { name: 'Buscar un lugar' }).fill('Buñol')
  await page.getByRole('option').first().waitFor()
  await page.waitForTimeout(600)
  await shot(page, 'dashboard', '03-busqueda-resultados', [
    [1, 'Texto buscado', page.getByRole('combobox', { name: 'Buscar un lugar' })],
    [2, 'Resultado con tipo y lugar', page.getByRole('option').first()],
  ])
  await page.getByRole('option', { name: /Buñol.*Municipio/ }).click()
  await settle(page, 2500)
  await shot(page, 'dashboard', '04-ficha-lugar', [
    [1, 'Nombre real (OSM)', page.getByTestId('place-name')],
    [2, 'Ir aquí', page.getByRole('button', { name: /Ir aquí/ })],
    [3, 'Guardar en favoritos', page.getByRole('button', { name: /favorit/i })],
  ])

  // Lugares de interés
  await page.getByRole('combobox', { name: 'Buscar un lugar' }).fill('')
  await page.keyboard.press('Escape')
  await tab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await page.waitForTimeout(800)
  await tab(page, 'Explorar')
  await page.getByRole('button', { name: 'Restaurantes' }).click()
  await settle(page, 2500)
  await shot(page, 'dashboard', '05-lugares-interes', [[1, 'Categoría activa', page.getByRole('button', { name: 'Restaurantes' })]])
  await page.getByRole('button', { name: 'Restaurantes' }).click()

  // Menú del mapa
  const map = page.locator('.leaflet-container')
  const b = await map.boundingBox()
  await page.mouse.click(b.x + b.width * 0.6, b.y + b.height * 0.45)
  await page.getByRole('menuitem').first().waitFor()
  await page.waitForTimeout(400)
  await shot(page, 'dashboard', '06-menu-mapa', [[1, 'Menú del mapa', page.getByRole('menu')]])
  await page.keyboard.press('Escape')
  await ctx.close()
})

await step('principal móvil', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, mobile: true })
  await settle(page, 3000)
  await shot(page, 'dashboard', '02-inicio-movil', [
    [1, 'Buscador', page.getByRole('combobox', { name: 'Buscar un lugar' })],
    [2, 'Perfil', page.getByRole('button', { name: /perfil/i })],
    [3, 'Panel deslizable', page.getByRole('tab', { name: 'Explorar' })],
  ])
  await ctx.close()
})

await step('mi ubicación', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, mobile: true, geo: { latitude: 39.4189, longitude: -0.7909, accuracy: 15 } })
  await settle(page, 2000)
  await page.getByRole('button', { name: 'Mi ubicación' }).click()
  await settle(page, 2500)
  await shot(page, 'navigation', '06b-mi-ubicacion', [[1, 'Tu posición', page.locator('.user-dot')], [2, 'Mi ubicación', page.getByRole('button', { name: 'Mi ubicación' })]])
  await ctx.close()
})

/* ----------------------------- 2. Rutas ------------------------------- */
await step('rutas', async () => {
  const { ctx, page } = await newPage(browser)
  await loadDemo(page)
  await demoRoute(page, { stop: true })
  await settle(page, 2500)
  await shot(page, 'navigation', '07-ruta-con-parada', [
    [1, 'Origen', page.getByRole('combobox', { name: 'Origen' })],
    [2, 'Parada', page.getByRole('combobox', { name: 'Parada 1' })],
    [3, 'Destino', page.getByRole('combobox', { name: 'Destino' })],
    [4, 'Resumen', page.getByTestId('route-duration')],
    [5, 'Iniciar', page.getByRole('button', { name: 'Iniciar' })],
    [6, 'Ajustar a la ruta', page.getByRole('button', { name: 'Ajustar a la ruta' })],
  ])
  await page.getByTestId('instructions').scrollIntoViewIfNeeded().catch(() => undefined)
  await page.waitForTimeout(400)
  await shot(page, 'navigation', '08-instrucciones', [[1, 'Indicaciones paso a paso', page.getByTestId('instructions')]])
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await page.getByTestId('nav-hud').waitFor()
  await settle(page, 2500)
  await shot(page, 'navigation', '09-navegacion-escritorio', [
    [1, 'Próxima maniobra', page.getByTestId('nav-hud')],
    [2, 'Modo Rally', page.getByRole('button', { name: 'Modo Rally' })],
    [3, 'Simular recorrido', page.getByRole('button', { name: 'Simular recorrido' })],
    [4, 'Salir', page.getByRole('button', { name: 'Salir de la navegación' })],
  ])
  await ctx.close()
})

await step('navegación móvil', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, mobile: true })
  await loadDemo(page)
  await demoRoute(page)
  await settle(page, 1500)
  await shot(page, 'navigation', '10-ruta-movil', [])
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await page.getByTestId('nav-hud').waitFor()
  await page.getByRole('button', { name: 'Simular recorrido' }).click()
  await page.waitForTimeout(4000)
  await page.getByRole('button', { name: /Pausar|Detener simulación|Simular recorrido/ }).first().click().catch(() => undefined)
  await settle(page, 1500)
  await shot(page, 'navigation', '11-navegacion-movil', [
    [1, 'Maniobra y distancia', page.getByTestId('nav-hud')],
  ])
  await page.setViewportSize({ width: 844, height: 390 })
  await settle(page, 2000)
  await shot(page, 'navigation', '12-navegacion-horizontal', [])
  await ctx.close()
})

/* ----------------------------- 3. Rally ------------------------------- */
await step('rally', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 915, height: 412 }, mobile: true })
  await loadDemo(page)
  await demoRoute(page)
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await page.getByRole('button', { name: 'Modo Rally' }).click()
  await page.getByTestId('rally').waitFor()
  await page.getByRole('button', { name: 'Simular recorrido' }).click()
  await page.waitForTimeout(5000)
  await shot(page, 'rally', '13-rally-horizontal', [
    [1, 'Velocidad', page.getByTestId('rally-speed')],
    [2, 'Curva actual', page.getByTestId('rally-note')],
    [3, 'Distancia', page.getByTestId('rally-distance')],
    [4, 'Siguiente', page.getByTestId('rally-next')],
  ])
  // Variantes visuales: tema amarillo y pantalla limpia (los botones están en el propio HUD).
  await step('rally variantes', async () => {
    const theme = page.getByRole('button', { name: /Amarillo|Color|tema/i }).first()
    if (await theme.count()) {
      await theme.click()
      await page.waitForTimeout(800)
      await shot(page, 'rally', '14-rally-variante', [])
    }
  })
  await ctx.close()
})

await step('informe rally', async () => {
  const { ctx, page } = await newPage(browser)
  await loadDemo(page)
  // Recorrido guardado con lecturas generadas a lo largo de una ruta real de la demo y
  // calculado con el propio motor de Atlas (computeTripStats). Datos de ejemplo.
  await page.evaluate(async () => {
    const imp = (p) => import(/* @vite-ignore */ p)
    const roads = (await imp('/src/data/demoRoads.json')).default
    const { buildGraphFromOsm, nearestNode } = await imp('/src/features/routing/graph.ts')
    const { findRoute } = await imp('/src/features/routing/astar.ts')
    const { pointAlong } = await imp('/src/utils/geometry.ts')
    const { computeTripStats } = await imp('/src/features/rally/tripStats.ts')
    const { newTrip, saveTrip, tripsChanged } = await imp('/src/features/rally/tripStore.ts')
    const mid = (n) => {
      const w = roads.elements.find((x) => x.tags.name === n)
      const p = w.geometry[Math.floor(w.geometry.length / 2)]
      return { lat: p.lat, lng: p.lon }
    }
    const g = buildGraphFromOsm(roads.elements)
    const A = mid('Avenida de Vicente Blasco Ibáñez')
    const B = mid('Avenida del Doctor Beltrán Báguena')
    const r = findRoute(g, nearestNode(g, A.lat, A.lng).node.id, nearestNode(g, B.lat, B.lng).node.id)
    const t0 = Date.parse('2026-11-29T09:12:00')
    const samples = []
    let m = 0
    let t = t0
    const plan = [...Array(25).fill(32), ...Array(8).fill(0), ...Array(30).fill(48), ...Array(25).fill(38)]
    for (const kmh of plan) {
      m = Math.min(r.distance, m + kmh / 3.6)
      const [lat, lng] = pointAlong(r.geometry, m)
      samples.push({ t, lat, lng, accuracy: 6, speed: kmh / 3.6 })
      t += 1000
    }
    const stats = computeTripStats({ samples, startedAt: t0, endedAt: t })
    await saveTrip(newTrip(stats, 'Vuelta por Buñol', { planned: r.geometry.map((p) => [p[0], p[1]]), destination: 'Avenida del Doctor Beltrán Báguena' }))
    tripsChanged()
  })
  await tab(page, 'Guardado')
  await page.waitForTimeout(800)
  await shot(page, 'rally', '15-historial-rally', [[1, 'Recorrido guardado', page.getByRole('button', { name: /Abrir el informe de Vuelta por Buñol/ })]])
  await page.getByRole('button', { name: 'Abrir el informe de Vuelta por Buñol' }).first().click()
  await page.getByTestId('trip-report').waitFor()
  await settle(page, 3000)
  await shot(page, 'rally', '16-informe-recorrido', [
    [1, 'Trazado coloreado por velocidad', page.getByTestId('trip-report').locator('.leaflet-container')],
    [2, 'Perfil de velocidades', page.getByTestId('profile-row')],
    [3, 'Estadísticas', page.getByTestId('trip-stat')],
  ])
  await page.setViewportSize({ width: 1280, height: 1500 })
  await settle(page, 1500)
  await shot(page, 'rally', '17-informe-completo', [])
  await ctx.close()
})

/* --------------------------- 4. Favoritos ----------------------------- */
await step('favoritos', async () => {
  const now = Date.now()
  const { ctx, page } = await newPage(browser, {
    state: {
      favorites: [
        { id: 'fdoc1', name: 'Casa', lat: 39.4196, lng: -0.7915, address: 'Calle de Severo Ochoa, Buñol', createdAt: now - 864e5 * 3, updatedAt: now - 864e5 * 3 },
        { id: 'fdoc2', name: 'Trabajo', lat: 39.4172, lng: -0.7893, createdAt: now - 864e5, updatedAt: now - 864e5 },
        { id: 'fdoc3', name: 'Gimnasio', lat: 39.4206, lng: -0.7951, createdAt: now, updatedAt: now },
      ],
    },
  })
  await settle(page, 2500)
  await shot(page, 'dashboard', '18-favoritos-mapa', [[1, 'Favorito en el mapa', page.locator('.fav-mk')]])
  await tab(page, 'Guardado')
  await page.waitForTimeout(800)
  await shot(page, 'dashboard', '19-favoritos-lista', [])
  // Guardar un favorito nuevo desde el menú del mapa.
  await tab(page, 'Explorar')
  const b = await page.locator('.leaflet-container').boundingBox()
  await page.mouse.click(b.x + b.width * 0.72, b.y + b.height * 0.3)
  await page.getByRole('menuitem', { name: 'Guardar como favorito' }).click()
  await page.waitForTimeout(800)
  await shot(page, 'dashboard', '20-guardar-favorito', [])
  await ctx.close()
})

/* ---------------------- 5. Estilos, perfil, ajustes ------------------- */
await step('estilos', async () => {
  const { ctx, page } = await newPage(browser)
  await loadDemo(page)
  await demoRoute(page)
  await tab(page, 'Estilos')
  await settle(page, 2000)
  await shot(page, 'settings', '21-galeria-estilos', [])
  for (const [id, title] of [['dark-premium', 'Oscuro Premium'], ['cyberpunk', 'Cyberpunk'], ['blueprint', 'Blueprint'], ['retro-arcade', 'Retro Arcade'], ['fantasy', 'Fantasía'], ['satellite', 'Satélite'], ['topographic', 'Topográfico'], ['hand-drawn', 'Dibujo a mano'], ['minimal', 'Minimalista'], ['classic', 'Clásico']]) {
    await step(`estilo ${id}`, async () => {
      const article = page.locator('article', { has: page.locator('h4', { hasText: new RegExp(`^${title}`) }) })
      await article.getByRole('button').first().click()
      await settle(page, 2600)
      await shot(page, 'settings', `tema-${id}`, [])
    })
  }
  await ctx.close()
})

await step('perfil y ajustes', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1280, height: 1600 } })
  await settle(page, 3500)
  await page.getByRole('button', { name: /perfil/i }).first().click()
  await page.waitForTimeout(800)
  await shot(page, 'profile', '22-crear-perfil', [])
  await page.getByLabel('Nombre de usuario').fill('Ana')
  await page.getByRole('button', { name: 'Crear perfil' }).click()
  await page.waitForTimeout(800)
  await shot(page, 'profile', '23-perfil', [])
  await tab(page, 'Ajustes')
  await page.waitForTimeout(800)
  await shot(page, 'settings', '24-ajustes', [], { clip: page.locator('#panel-content') })
  // Cada categoría de Ajustes por separado (el panel tiene su propio desplazamiento).
  for (const [i, title] of ['Apariencia', 'Navegación', 'GPS y movimiento', 'Datos y almacenamiento', 'Acerca de Atlas'].entries()) {
    await step(`ajustes ${title}`, async () => {
      const sec = page.locator(`section[aria-label="${title}"]`)
      await sec.scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
      await shot(page, 'settings', `24${'abcde'[i]}-ajustes-${title.toLowerCase().replace(/ /g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`, [], { clip: sec })
    })
  }
  await ctx.close()
})

await step('editor mapas', async () => {
  const { ctx, page } = await newPage(browser)
  await page.goto(BASE + '/custom')
  await page.waitForTimeout(1500)
  await shot(page, 'settings', '25-editor-mapas', [])
  await ctx.close()
})

/* ----------------------- 6. Cuenta, nube, Premium --------------------- */
await step('cuenta y nube', async () => {
  const st = JSON.parse(execSync('npx supabase status -o json', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString())
  const admin = createClient(st.API_URL, st.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const email = `ana.manual-${Date.now()}@atlas.test`
  const password = 'pruebaAtlas2026'
  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  const uid = created.user.id
  try {
    const { ctx, page } = await newPage(browser, { viewport: { width: 1280, height: 2200 }, state: { profile: { id: 'udoc', name: 'Ana', createdAt: 1, updatedAt: 1, hasPhoto: false } } })
    await tab(page, 'Ajustes')
    await page.getByRole('button', { name: /Cuenta y nube/ }).click()
    await page.getByTestId('cloud-panel').waitFor()
    await page.waitForTimeout(800)
    await shot(page, 'profile', '26-cuenta-entrar', [], { clip: page.locator('#panel-content') })
    await page.getByRole('radio', { name: 'Crear cuenta' }).click()
    await page.waitForTimeout(300)
    await shot(page, 'profile', '27-cuenta-crear', [], { clip: page.locator('#panel-content') })
    await page.getByRole('radio', { name: 'Entrar' }).click()
    await page.getByLabel('Correo electrónico').fill(email)
    await page.getByLabel('Contraseña', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await page.getByTestId('cloud-account').waitFor()
    await page.waitForTimeout(1200)
    await shot(page, 'profile', '28-cuenta-gratis', [], { clip: page.locator('#panel-content') })
    // Premium activo (como lo dejaría el webhook de Stripe) → sincronización.
    const short = uid.replace(/-/g, '').slice(0, 16)
    await admin.schema('billing').from('billing_customers').upsert({ user_id: uid, stripe_customer_id: `cus_doc${short}` })
    await admin.schema('billing').from('subscriptions').upsert({ id: `sub_doc${short}`, user_id: uid, stripe_customer_id: `cus_doc${short}`, status: 'active', price_id: 'price_atlas_yearly_test', plan: 'yearly', current_period_end: new Date(Date.now() + 200 * 864e5).toISOString(), stripe_updated_at: new Date().toISOString() })
    await page.reload()
    await tab(page, 'Ajustes')
    await page.getByRole('button', { name: /Cuenta y nube/ }).click()
    await page.getByRole('button', { name: 'Activar sincronización' }).click()
    await page.getByTestId('sync-preview').waitFor()
    await page.waitForTimeout(500)
    await shot(page, 'profile', '29-sincronizacion-vista-previa', [], { clip: page.locator('#panel-content') })
    await page.getByRole('button', { name: 'Subir y activar' }).click()
    await page.getByTestId('sync-status').getByText(/Al día/).waitFor({ timeout: 20000 })
    await page.waitForTimeout(500)
    await shot(page, 'profile', '30-cuenta-premium-sincronizada', [], { clip: page.locator('#panel-content') })
    await page.getByTestId('cloud-security').locator('summary').click()
    await page.waitForTimeout(400)
    await shot(page, 'profile', '31-seguridad-cuenta', [], { clip: page.locator('#panel-content') })
    await ctx.close()

    // Oferta Premium (otra cuenta sin suscripción).
    const email2 = `luis.manual-${Date.now()}@atlas.test`
    const { data: c2 } = await admin.auth.admin.createUser({ email: email2, password, email_confirm: true })
    try {
      const { ctx: ctx2, page: p2 } = await newPage(browser, { viewport: { width: 1280, height: 2200 } })
      await tab(p2, 'Ajustes')
      await p2.getByRole('button', { name: /Cuenta y nube/ }).click()
      await p2.getByLabel('Correo electrónico').fill(email2)
      await p2.getByLabel('Contraseña', { exact: true }).fill(password)
      await p2.getByRole('button', { name: 'Iniciar sesión' }).click()
      await p2.getByTestId('premium-offer').waitFor()
      await p2.getByTestId('premium-offer').scrollIntoViewIfNeeded()
      await p2.waitForTimeout(600)
      await shot(p2, 'profile', '32-premium-oferta', [], { clip: p2.locator('#premium') })
      await ctx2.close()
    } finally {
      await admin.auth.admin.deleteUser(c2.user.id)
    }
  } finally {
    await admin.auth.admin.deleteUser(uid)
  }
})

await browser.close()
writeFileSync(resolve(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(`\n${Object.keys(manifest).length} capturas. Fallos: ${failed.length}`)
for (const f of failed) console.log('  -', f)
