import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { mockServices } from './fixtures.ts'

test.beforeEach(async ({ page }) => {
  await mockServices(page)
})

async function openTab(page: import('@playwright/test').Page, name: string) {
  await page.getByRole('tab', { name }).click()
}

test('carga el mapa interactivo con controles', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Acercar' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Buscar un lugar' })).toBeVisible()
  await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap')
})

test('busca Buñol y muestra su nombre real', async ({ page }) => {
  await page.goto('/')
  const input = page.getByRole('combobox', { name: 'Buscar un lugar' })
  await input.fill('Buñol')
  const option = page.getByRole('option', { name: /Buñol.*Municipio/ })
  await expect(option).toBeVisible()
  await option.click()
  await expect(page.getByTestId('place-name')).toHaveText('Buñol')
  await expect(page.getByText(/La Hoya de Buñol, Comunitat Valenciana, España/)).toBeVisible()
})

test('cambia de estilo sin perder la ruta y lo recuerda al recargar', async ({ page }) => {
  await page.goto('/')
  await openTab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await openTab(page, 'Ruta')

  const origin = page.getByRole('combobox', { name: 'Origen' })
  await origin.fill('Blasco')
  await page.getByRole('option', { name: /Avenida de Vicente Blasco Ibáñez/ }).click()
  const dest = page.getByRole('combobox', { name: 'Destino' })
  await dest.fill('Doctor Beltr')
  await page.getByRole('option', { name: /Avenida del Doctor Beltrán Báguena/ }).click()

  await expect(page.getByTestId('route-duration')).toBeVisible({ timeout: 15_000 })
  // Solo la distancia (la hora de llegada cambia con el reloj).
  const distanceOf = async () => (await page.getByTestId('route-distance').textContent())!.split(' · ')[0]
  const distance = await distanceOf()
  await expect(page.getByTestId('instructions').locator('li').last()).toContainText('Has llegado a tu destino')
  await expect(page.locator('path.route-line')).toHaveCount(1)

  for (const name of ['Cyberpunk', 'Blueprint', 'Retro Arcade', 'Fantasía']) {
    await openTab(page, 'Estilos')
    await page.getByRole('heading', { name }).locator('xpath=ancestor::article').getByRole('button').click()
    await openTab(page, 'Ruta')
    await expect(page.getByTestId('route-distance')).toContainText(distance)
    expect(await distanceOf()).toBe(distance)
    await expect(page.locator('path.route-line')).toHaveCount(1)
  }
  await expect(page.locator('.atlas-map')).toHaveAttribute('data-theme', 'fantasy')
  await page.reload()
  await expect(page.locator('.atlas-map')).toHaveAttribute('data-theme', 'fantasy')
})

test('ruta con parada intermedia y modo navegación', async ({ page }) => {
  await page.goto('/')
  await openTab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await openTab(page, 'Ruta')
  await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
  await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
  await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
  await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
  await expect(page.getByTestId('route-duration')).toBeVisible({ timeout: 15_000 })
  const direct = (await page.getByTestId('route-distance').textContent())!.split(' · ')[0]

  await page.getByRole('button', { name: 'Añadir parada' }).click()
  await page.getByRole('combobox', { name: 'Parada 1' }).fill('Severo Ochoa')
  await page.getByRole('option', { name: /Calle de Severo Ochoa/ }).click()
  await expect(page.getByText('Tramo 2')).toBeVisible({ timeout: 15_000 })
  // Pasar por una parada nunca acorta la ruta (puede no alargarla si ya estaba de camino).
  const km = (t: string) => Number(t.replace(/[^\d,]/g, '').replace(',', '.')) * (t.includes('km') ? 1000 : 1)
  const withStop = (await page.getByTestId('route-distance').textContent())!.split(' · ')[0]
  expect(km(withStop)).toBeGreaterThanOrEqual(km(direct) - 50)
  await expect(page.getByTestId('instructions')).toContainText('Has llegado a la parada 1')

  await page.getByRole('button', { name: 'Iniciar' }).click()
  await expect(page.getByTestId('nav-hud')).toBeVisible()
  await page.getByRole('button', { name: 'Maniobra siguiente' }).click()
  await page.getByRole('button', { name: 'Salir de la navegación' }).click()
  await expect(page.getByTestId('nav-hud')).toBeHidden()
})

test('la simulación y el GPS no escriben en el almacenamiento del navegador', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __prefsWrites: number }
    w.__prefsWrites = 0
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'atlas-nav:prefs') w.__prefsWrites++
      return original.call(this, k, v)
    }
  })
  await page.goto('/')
  await openTab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await openTab(page, 'Ruta')
  await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
  await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
  await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
  await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
  await expect(page.getByTestId('route-duration')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await expect(page.getByTestId('nav-hud')).toBeVisible()
  await page.waitForTimeout(800)

  const writes = () => page.evaluate(() => (window as unknown as { __prefsWrites: number }).__prefsWrites)
  const remaining = () => page.getByTestId('nav-hud').innerText()
  const before = await writes()
  const hudBefore = await remaining()
  await page.getByRole('button', { name: 'Simular recorrido' }).click()
  await page.waitForTimeout(2500)
  // La simulación avanza (cambia el HUD)…
  expect(await remaining()).not.toBe(hudBefore)
  // …sin escribir nada en localStorage (antes eran ~60 escrituras por segundo).
  expect(await writes()).toBe(before)
})

test.describe('fase 7: flujo «Ir aquí», progreso y accesibilidad', () => {
  test('«Ir aquí» sin ubicación activa explica qué falta y permite salir desde mi ubicación', async ({ page }) => {
    await page.goto('/')
    const input = page.getByRole('combobox', { name: 'Buscar un lugar' })
    await input.fill('Buñol')
    await page.getByRole('option', { name: /Buñol.*Municipio/ }).click()
    await page.getByRole('button', { name: 'Ir aquí' }).click()
    await expect(page.getByRole('combobox', { name: 'Destino' })).toHaveValue('Buñol')
    await expect(page.getByRole('combobox', { name: 'Origen' })).toHaveValue('')
    await expect(page.getByTestId('origin-missing')).toContainText('Falta el punto de partida')
    // Pulsarlo es lo que pide la ubicación (el test la concede).
    await page.getByRole('button', { name: 'Salir desde mi ubicación' }).click()
    await expect(page.getByRole('combobox', { name: 'Origen' })).toHaveValue('Mi ubicación')
  })

  test('«Ir aquí» con la ubicación ya activa la usa como origen', async ({ page }) => {
    await page.goto('/')
    const collapse = page.getByRole('button', { name: 'Contraer panel' })
    if (await collapse.isVisible()) await collapse.click()
    await page.getByRole('button', { name: 'Mi ubicación', exact: true }).click()
    await expect(page.locator('.user-dot')).toBeVisible()
    const input = page.getByRole('combobox', { name: 'Buscar un lugar' })
    await input.fill('Buñol')
    await page.getByRole('option', { name: /Buñol.*Municipio/ }).click()
    await page.getByRole('button', { name: 'Ir aquí' }).click()
    await expect(page.getByRole('combobox', { name: 'Origen' })).toHaveValue('Mi ubicación')
    await expect(page.getByRole('combobox', { name: 'Destino' })).toHaveValue('Buñol')
  })

  test('mientras se calcula muestra el tiempo y, si tarda, explica por qué', async ({ page }) => {
    await page.clock.install()
    // Overpass no responde (servidores saturados): la ruta se queda calculando.
    await page.route(/overpass|maps\.mail\.ru/, () => undefined)
    await page.goto('/')
    await openTab(page, 'Ruta')
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Avenida de Vicente Blasco Ibáñez/ }).click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Avenida del Doctor Beltrán Báguena/ }).click()
    const progress = page.getByTestId('route-progress')
    await expect(progress).toBeVisible()
    await page.clock.runFor(5_000)
    await expect(progress).toContainText(/\d+ s/)
    await expect(progress).not.toContainText('servidores públicos')
    await page.clock.runFor(20_000)
    await expect(progress).toContainText('servidores públicos de OpenStreetMap')
  })

  test('la simulación muestra la velocidad real del tramo (no la media ×8)', async ({ page }) => {
    await page.goto('/')
    await openTab(page, 'Ajustes')
    await page.getByRole('button', { name: /Cargar demo offline/ }).click()
    await openTab(page, 'Ruta')
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
    await expect(page.getByTestId('route-duration')).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Iniciar' }).click()
    await page.getByRole('button', { name: 'Simular recorrido' }).click()
    await page.waitForTimeout(1200)
    await expect(page.getByTestId('live-gps')).toContainText('Simulación ×8')
    const kmh = Number((await page.getByTestId('live-speed').innerText()).replace(/\D/g, ''))
    // Calles urbanas de Buñol: velocidades de ciudad, no la media multiplicada por 8.
    expect(kmh).toBeGreaterThan(5)
    expect(kmh).toBeLessThan(70)
  })

  test('las pestañas se manejan con el teclado y el panel indica cuál es', async ({ page }) => {
    await page.goto('/')
    const explore = page.getByRole('tab', { name: 'Explorar' })
    await explore.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Ruta' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('tab', { name: 'Ruta' })).toBeFocused()
    await expect(page.getByRole('tabpanel', { name: 'Ruta' })).toBeVisible()
    await page.keyboard.press('End')
    await expect(page.getByRole('tab', { name: 'Ajustes' })).toHaveAttribute('aria-selected', 'true')
    // Solo la pestaña activa está en el orden de tabulación.
    await expect(page.getByRole('tab', { name: 'Explorar' })).toHaveAttribute('tabindex', '-1')
  })
})

test('la ruta animada (Cyberpunk) se detiene durante la navegación y vuelve al salir', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('atlas-nav:prefs', JSON.stringify({ state: { themeId: 'cyberpunk' }, version: 1 })),
  )
  await page.goto('/')
  await openTab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await openTab(page, 'Ruta')
  await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
  await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
  await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
  await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
  await expect(page.getByTestId('route-duration')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('path.route-line.route-animated')).toHaveCount(1)
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await expect(page.getByTestId('nav-hud')).toBeVisible()
  await expect(page.locator('path.route-line')).toHaveCount(1)
  await expect(page.locator('path.route-line.route-animated')).toHaveCount(0)
  await page.getByRole('button', { name: 'Salir de la navegación' }).click()
  await expect(page.locator('path.route-line.route-animated')).toHaveCount(1)
})

test('un tema fusionado guardado (Holográfico) se abre como su equivalente (Cyberpunk)', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('atlas-nav:prefs', JSON.stringify({ state: { themeId: 'holographic' }, version: 1 })),
  )
  await page.goto('/')
  await expect(page.locator('.atlas-map')).toHaveAttribute('data-theme', 'cyberpunk')
})

test('escribir en el buscador justo después de pulsar otro botón no cierra la lista', async ({ page }) => {
  await page.goto('/')
  const collapse = page.getByRole('button', { name: 'Contraer panel' })
  if (await collapse.isVisible()) await collapse.click()
  const input = page.getByRole('combobox', { name: 'Buscar un lugar' })
  // Sale del buscador (pulsa otro botón) y vuelve a escribir enseguida (< 120 ms).
  await input.focus()
  await page.getByRole('button', { name: 'Acercar' }).click()
  await input.fill('Buñol')
  await page.waitForTimeout(600)
  await expect(input).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('option', { name: /Buñol.*Municipio/ })).toBeVisible()
})

test('filtro de POIs muestra establecimientos reales', async ({ page }) => {
  await page.goto('/')
  await openTab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await openTab(page, 'Explorar')
  await page.getByRole('button', { name: 'Restaurantes' }).click()
  await expect(page.getByText('Mesón del Castillo').first()).toBeVisible({ timeout: 10_000 })
  // Cada marcador de POI lleva su icono dentro.
  await expect(page.locator('.poi svg').first()).toBeVisible()
})

test('editor de mapas personalizados: nodos, vías y ruta A*', async ({ page }) => {
  await page.goto('/custom')
  await expect(page.getByText(/no se envía a ningún servidor/)).toBeVisible()
  await page.locator('input[type=file][accept^="image"]').setInputFiles('e2e/assets/mapa-ficticio.png')
  const img = page.locator('img.leaflet-image-layer')
  await expect(img).toBeVisible()
  await page.waitForTimeout(500)
  const ib = (await img.boundingBox())!
  const s = ib.width / 900
  const pts = [[120, 330], [420, 300], [720, 330]]
  const click = (i: number) => page.mouse.click(ib.x + pts[i][0] * s, ib.y + pts[i][1] * s)

  await page.getByRole('radio', { name: 'Nodos' }).click()
  for (let i = 0; i < 3; i++) await click(i)
  await expect(page.getByRole('textbox', { name: /Nombre del nodo/ })).toHaveCount(3)

  await page.getByRole('radio', { name: 'Vías' }).click()
  await click(0)
  await click(1) // crea 0→1 y deja el 1 seleccionado
  await click(1) // vuelve a pulsar el 1: cancela (las vías no tapan los nodos)
  await expect(page.getByText(/Elige el nodo final/)).toHaveCount(0)
  await click(1)
  await click(2)
  await expect(page.getByText(/· ↔ ·/)).toHaveCount(2)

  await page.getByRole('radio', { name: 'Ruta' }).click()
  await click(0)
  await click(2)
  await expect(page.getByText(/Has llegado a tu destino/)).toBeVisible()
})

test('el menú del mapa fija origen y destino y se cierra (sin nombres inventados)', async ({ page }) => {
  await page.goto('/')
  const box = (await page.locator('.leaflet-container').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.4)
  await page.getByRole('menuitem', { name: 'Ruta desde aquí' }).click()
  await expect(page.locator('.leaflet-popup')).toHaveCount(0)
  // Nominatim (simulado) no devuelve nada: se muestran solo coordenadas.
  await expect(page.getByRole('combobox', { name: 'Origen' })).toHaveValue(/^Punto -?\d+\.\d{5}, -?\d+\.\d{5}$/)
})

test.describe('ubicación del dispositivo', () => {
  // Posición simulada: Plaça de l'Ajuntament (València).
  test.use({ geolocation: { latitude: 39.46975, longitude: -0.37739, accuracy: 25 }, permissions: ['geolocation'] })

  test('al abrir la web no usa el GPS; tras pulsar «Mi ubicación» centra el mapa y lo sigue', async ({ page, context }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __geoCalls: number }
      w.__geoCalls = 0
      const g = navigator.geolocation
      const watch = g.watchPosition.bind(g)
      const current = g.getCurrentPosition.bind(g)
      g.watchPosition = (...a) => (w.__geoCalls++, watch(...a))
      g.getCurrentPosition = (...a) => (w.__geoCalls++, current(...a))
    })
    await page.goto('/')
    await expect(page.locator('.leaflet-container')).toBeVisible()
    await page.waitForTimeout(1500)
    expect(await page.evaluate(() => (window as unknown as { __geoCalls: number }).__geoCalls)).toBe(0)
    await expect(page.locator('.user-dot')).toHaveCount(0)

    await page.getByRole('button', { name: 'Mi ubicación', exact: true }).click()
    await expect(page.locator('.user-dot')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mi ubicación' })).toHaveAttribute('aria-pressed', 'true')
    await expect
      .poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.lastView.lat))
      .toBeCloseTo(39.4697, 2)
    // El seguimiento continúa: al moverse el dispositivo se actualiza el punto.
    await context.setGeolocation({ latitude: 39.4189, longitude: -0.7909 })
    await page.getByRole('button', { name: 'Mi ubicación', exact: true }).click()
    await expect
      .poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.lastView.lng))
      .toBeCloseTo(-0.7909, 2)
  })

  test('«Mi ubicación» centra el mapa y muestra el punto azul', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Mi ubicación', exact: true }).click()
    await expect(page.locator('.user-dot')).toBeVisible()
    await expect
      .poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.lastView))
      .toMatchObject({ zoom: 16 })
    const view = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.lastView)
    expect(view.lat).toBeCloseTo(39.4697, 2)
    expect(view.lng).toBeCloseTo(-0.3774, 2)
  })

  test('se puede usar como origen de la ruta', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('tab', { name: 'Ruta' }).click()
    await page.getByRole('button', { name: 'Usar mi ubicación como origen' }).click()
    await expect(page.getByRole('combobox', { name: 'Origen' })).toHaveValue('Mi ubicación')
  })
})

test.describe('sin ubicación', () => {
  test.use({ permissions: [] })

  test('se abre el mapa, se busca y se calcula una ruta entre dos lugares sin conceder la ubicación', async ({ page, context }) => {
    await context.clearPermissions()
    const overpass: string[] = []
    page.on('request', (r) => {
      if (/overpass|maps\.mail\.ru/.test(r.url())) overpass.push(new URLSearchParams(r.postData() ?? '').get('data') ?? '')
    })
    await page.goto('/')
    await expect(page.locator('.leaflet-container')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await openTab(page, 'Ruta')
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Avenida de Vicente Blasco Ibáñez/ }).click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Avenida del Doctor Beltrán Báguena/ }).click()
    await expect(page.getByTestId('route-duration')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('instructions').locator('li').last()).toContainText('Has llegado a tu destino')

    // Ruta corta (dentro de Buñol): solo celdas de calles cercanas, sin anillos de 5 km, corredores
    // ni red regional (consultas con «convert» o «around»).
    await page.waitForTimeout(2000)
    expect(overpass.length).toBeLessThanOrEqual(4)
    for (const q of overpass) {
      expect(q).not.toMatch(/around:|convert /)
      expect(q).not.toMatch(/"\^\(secondary\|secondary_link\|tertiary\|tertiary_link\|unclassified\)\$"/)
    }
  })

  test('si se deniega al pulsar «Mi ubicación», se explica y el mapa sigue funcionando', async ({ page, context }) => {
    await context.clearPermissions()
    await page.goto('/')
    await page.getByRole('button', { name: 'Mi ubicación', exact: true }).click()
    await expect(page.getByText(/Permiso de ubicación denegado/)).toBeVisible()
    await expect(page.locator('.leaflet-container')).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Buscar un lugar' })).toBeEnabled()
  })
})

test.describe('pantallas retina', () => {
  test.use({ deviceScaleFactor: 2 })
  test('nunca pide teselas Esri por encima del zoom nativo (16)', async ({ page }) => {
    const zooms: number[] = []
    await page.route(/arcgisonline\.com/, (route) => {
      const m = route.request().url().match(/tile\/(\d+)\//)
      if (m) zooms.push(Number(m[1]))
      return route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) })
    })
    await page.addInitScript(() =>
      localStorage.setItem('atlas-nav:prefs', JSON.stringify({ state: { themeId: 'blueprint', lastView: { lat: 39.4185, lng: -0.7915, zoom: 18 } }, version: 1 })),
    )
    await page.goto('/')
    await expect.poll(() => zooms.length).toBeGreaterThan(0)
    expect(Math.max(...zooms)).toBeLessThanOrEqual(16)
  })
})

test('arranca aunque las preferencias guardadas estén dañadas', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    localStorage.setItem('atlas-nav:prefs', JSON.stringify({ state: { themeId: 'x', lastView: { lat: 'x', lng: null, zoom: 99 } }, version: 1 })),
  )
  await page.goto('/')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(page.locator('.atlas-map')).toHaveAttribute('data-theme', 'classic')
  expect(errors).toEqual([])
})

test('Enter elige el primer resultado (p. ej. coordenadas)', async ({ page }) => {
  await page.goto('/')
  const input = page.getByRole('combobox', { name: 'Buscar un lugar' })
  await input.fill('39.4189, -0.7909')
  await expect(page.getByRole('option')).toHaveCount(1)
  await input.press('Enter')
  await expect(page.getByTestId('place-name')).toHaveText('39.41890, -0.79090')
})

test('mismo origen y destino: aviso claro en lugar de una ruta de 0 m', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Ajustes' }).click()
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await page.getByRole('tab', { name: 'Ruta' }).click()
  for (const box of ['Origen', 'Destino']) {
    await page.getByRole('combobox', { name: box }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
  }
  await expect(page.getByTestId('route-error')).toContainText('mismo punto')
  await expect(page.getByRole('button', { name: 'Iniciar' })).toHaveCount(0)
})

test.describe('móvil pequeño (375×667)', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true })

  test('el desplegable de búsqueda no queda tapado por los controles del mapa', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('combobox', { name: 'Buscar un lugar' }).fill('Blasco')
    const option = page.getByRole('option', { name: /Blasco Ibáñez/ })
    await expect(option).toBeVisible()
    // El punto donde estaba el botón de estilos debe pertenecer al desplegable.
    const box = (await option.boundingBox())!
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role=option]') !== null, [box.x + box.width - 20, box.y + box.height / 2])
    expect(hit).toBe(true)
    await option.click()
    await expect(page.getByTestId('place-name')).toHaveText('Avenida de Vicente Blasco Ibáñez')
  })

  test('la barra de navegación cabe y se puede salir', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('tab', { name: 'Ajustes' }).click()
    await page.getByRole('button', { name: /Cargar demo offline/ }).click()
    await page.getByRole('tab', { name: 'Ruta' }).click()
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
    await page.getByRole('button', { name: 'Iniciar' }).click()
    const hud = page.getByTestId('nav-hud')
    await expect(hud).toBeVisible()
    // El tiempo restante no se parte en varias líneas.
    const time = page.locator('.glass-strong p.text-lg').first()
    expect((await time.boundingBox())!.height).toBeLessThan(40)
    await expect(page.getByRole('button', { name: 'Cargar calles reales de esta zona' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Salir de la navegación' }).click({ timeout: 3000 })
    await expect(hud).toBeHidden()
  })

  test('el asa del panel tiene una zona táctil de al menos 44 px', async ({ page }) => {
    await page.goto('/')
    const handle = page.getByRole('button', { name: /(Expandir|Contraer) panel/ })
    const box = await handle.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
  })

  test('un arrastre corto del asa no expande el panel', async ({ page }) => {
    await page.goto('/')
    const handle = page.getByRole('button', { name: 'Expandir panel' })
    const b = (await handle.boundingBox())!
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2, b.y - 40, { steps: 5 })
    await page.mouse.up()
    await expect(page.getByRole('button', { name: 'Expandir panel' })).toBeVisible()
    // Un toque simple sí lo expande.
    await page.getByRole('button', { name: 'Expandir panel' }).click()
    await expect(page.getByRole('button', { name: 'Contraer panel' })).toBeVisible()
  })
})

test.describe('editor de mapas: casos límite', () => {
  async function loadImage(page: import('@playwright/test').Page) {
    await page.locator('input[type=file][accept^="image"]').setInputFiles('e2e/assets/mapa-ficticio.png')
    const img = page.locator('img.leaflet-image-layer')
    await expect(img).toBeVisible()
    await page.waitForTimeout(400)
    return (await img.boundingBox())!
  }

  test('JSON roto: mensaje comprensible', async ({ page }) => {
    await page.goto('/custom')
    await page.locator('input[type=file][accept*="json"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{malo') })
    await expect(page.getByRole('alert')).toHaveText('El archivo no es un JSON válido.')
  })

  test('calibración: rechaza coordenadas imposibles y avisa de referencias inútiles', async ({ page }) => {
    await page.goto('/custom')
    const ib = await loadImage(page)
    const at = () => page.mouse.click(ib.x + ib.width * 0.3, ib.y + ib.height * 0.5)
    await at()
    await page.getByPlaceholder(/lat, lng/).fill('200, 500')
    await expect(page.getByRole('button', { name: 'Añadir referencia' })).toBeDisabled()
    await expect(page.getByText(/fuera de rango/)).toBeVisible()
    for (const c of ['39.40, -0.37', '39.41, -0.37']) {
      await page.getByPlaceholder(/lat, lng/).fill(c)
      await page.getByRole('button', { name: 'Añadir referencia' }).click()
      await at()
    }
    await expect(page.getByText(/no permiten calibrar/)).toBeVisible()
  })

  test('borrar un nodo elegido para la ruta no muestra errores técnicos', async ({ page }) => {
    await page.goto('/custom')
    const ib = await loadImage(page)
    const s = ib.width / 900
    const click = (x: number, y: number) => page.mouse.click(ib.x + x * s, ib.y + y * s)
    await page.getByRole('radio', { name: 'Nodos' }).click()
    await click(120, 330)
    await click(420, 300)
    await page.getByRole('radio', { name: 'Vías' }).click()
    await click(120, 330)
    await click(420, 300)
    await page.getByRole('radio', { name: 'Ruta' }).click()
    await click(120, 330)
    await click(420, 300)
    await expect(page.getByText('Has llegado a tu destino')).toBeVisible()
    await page.getByRole('radio', { name: 'Nodos' }).click()
    await page.getByRole('button', { name: 'Eliminar nodo 2' }).click()
    await page.getByRole('radio', { name: 'Ruta' }).click()
    await expect(page.getByText(/no existe en el grafo/)).toHaveCount(0)
  })

  test('importar un mapa sin imagen y añadirla conserva los nodos', async ({ page }) => {
    await page.goto('/custom')
    const json = {
      format: 'atlas-custom-map', version: 1, name: 'Sin imagen', fictional: true,
      calibration: { mode: 'manual', references: [] }, image: { width: 900, height: 600, fileName: 'x.png' },
      nodes: [{ id: 'a', name: 'Alfa', x: 120, y: 330 }, { id: 'b', name: 'Beta', x: 420, y: 300 }],
      roads: [{ id: 'r', from: 'a', to: 'b', name: 'Camino', roadType: 'residential', oneWay: false, speedLimit: 50 }],
      manualScale: 1, manualRotationDeg: 0,
    }
    await page.locator('input[type=file][accept*="json"]').setInputFiles({ name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) })
    await expect(page.getByRole('alert')).toContainText('se exportó sin imagen')
    await loadImage(page)
    await page.getByRole('radio', { name: 'Nodos' }).click()
    await expect(page.getByRole('textbox', { name: 'Nombre del nodo 1' })).toHaveValue('Alfa')
    await expect(page.getByRole('textbox', { name: /Nombre del nodo/ })).toHaveCount(2)
  })
})

test.describe('medición en tiempo real con el GPS', () => {
  test.use({ geolocation: { latitude: 0, longitude: 0 }, permissions: ['geolocation'] })

  test('el avance se mide en vivo y, si te desvías, recalcula desde tu posición', async ({ page, context }) => {
    test.setTimeout(90_000)
    // Misma ruta que calculará la app (mismo motor y mismos datos reales de Buñol).
    // Módulos del motor cargados en ejecución (Playwright resuelve el alias @/ con tsconfig.json).
    const load = (p: string) => import(p) as Promise<Record<string, (...a: any[]) => any>>
    const { buildGraphFromOsm, nearestNode } = await load('../src/features/routing/graph.ts')
    const { findRoute } = await load('../src/features/routing/astar.ts')
    const { pointAlong } = await load('../src/utils/geometry.ts')
    type Way = { tags: Record<string, string>; geometry: { lat: number; lon: number }[] }
    const demoRoads = (JSON.parse(readFileSync('src/data/demoRoads.json', 'utf8')) as { elements: Way[] }).elements
    const mid = (name: string) => {
      const w = demoRoads.find((x) => x.tags.name === name)!
      const p = w.geometry[Math.floor(w.geometry.length / 2)]
      return { lat: p.lat, lng: p.lon }
    }
    const g = buildGraphFromOsm(demoRoads)
    const A = mid('Avenida de Vicente Blasco Ibáñez')
    const B = mid('Avenida del Doctor Beltrán Báguena')
    const r = findRoute(g, nearestNode(g, A.lat, A.lng)!.node.id, nearestNode(g, B.lat, B.lng)!.node.id)
    if (!r.ok) throw new Error('ruta')
    const at = async (meters: number) => {
      const [latitude, longitude] = pointAlong(r.geometry, meters)
      await context.setGeolocation({ latitude, longitude, accuracy: 8 })
    }

    await at(0)
    await page.goto('/')
    await page.getByRole('tab', { name: 'Ajustes' }).click()
    await page.getByRole('button', { name: /Cargar demo offline/ }).click()
    await page.getByRole('tab', { name: 'Ruta' }).click()
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
    await expect(page.getByTestId('route-duration')).toBeVisible()

    // El GPS solo se activa cuando el usuario lo pide («Mi ubicación» o «Iniciar»). Con él
    // activo, antes de pulsar «Iniciar» ya se mide en vivo si estás sobre la ruta.
    // En móvil los controles del mapa quedan bajo el panel desplegado: se contrae primero.
    const collapse = page.getByRole('button', { name: 'Contraer panel' })
    if (await collapse.isVisible()) await collapse.click()
    await page.getByRole('button', { name: 'Mi ubicación', exact: true }).click()
    await at(r.distance * 0.3)
    const expand = page.getByRole('button', { name: 'Expandir panel' })
    if (await expand.isVisible()) await expand.click()
    await expect(page.getByTestId('live-summary')).toContainText('En ruta ahora')

    await page.getByRole('button', { name: 'Iniciar' }).click()
    await expect(page.getByTestId('live-gps')).toContainText('GPS ±8 m')
    const remaining = async () => (await page.getByRole('region', { name: 'Resumen y controles de navegación' }).locator('p.text-xs').first().innerText()).split(' · ')[0]
    await at(r.distance * 0.4)
    const before = await remaining()
    // Avance realista: una lectura cada ~0,6 s, recorriendo el 30 % de la ruta.
    for (let k = 1; k <= 12; k++) {
      await at(r.distance * (0.4 + (0.3 * k) / 12))
      await page.waitForTimeout(600)
    }
    await expect.poll(remaining).not.toBe(before)
    await expect(page.getByTestId('live-traveled')).not.toHaveText('0 m')
    // El marcador de posición se ve (con su flecha) y el mapa lo sigue dentro de la pantalla.
    const puck = page.locator('.nav-puck svg')
    await expect(puck).toBeVisible()
    await expect
      .poll(async () => {
        const b = await puck.boundingBox()
        const v = page.viewportSize()!
        return !!b && b.y > 0 && b.y < v.height && b.x > 0 && b.x < v.width
      })
      .toBe(true)
    const speed = Number((await page.getByTestId('live-speed').innerText()).replace(/\D/g, '') || 0)
    expect(speed).toBeLessThanOrEqual(250)

    // Fluidez: tras una lectura del GPS (1 s después de la anterior), el mapa acompaña a
    // la posición de forma continua durante casi todo el segundo, sin quedarse parado.
    await page.waitForTimeout(1000)
    const motion = page.evaluate(
      () =>
        new Promise<{ changes: number; frames: number; lastChangeMs: number }>((resolve) => {
          const pane = document.querySelector('.leaflet-map-pane') as HTMLElement
          const t0 = performance.now()
          let prev = pane.style.transform
          let changes = 0
          let frames = 0
          let last = 0
          const tick = () => {
            const now = performance.now() - t0
            frames++
            if (pane.style.transform !== prev) {
              changes++
              last = now
              prev = pane.style.transform
            }
            if (now < 1000) requestAnimationFrame(tick)
            else resolve({ changes, frames, lastChangeMs: last })
          }
          requestAnimationFrame(tick)
        }),
    )
    await at(r.distance * 0.75) // ~60 m en 1 s (como un coche por ciudad)
    const m = await motion
    // Fluido, no un salto: varias posiciones distintas repartidas por todo el segundo. No se
    // exige un número fijo alto porque la tasa de fotogramas depende de la máquina (~60 en
    // un ordenador, bastantes menos en un servidor de CI sin GPU). Un salto daría 1 o 2.
    const detail = `${m.changes} cambios en ${m.frames} fotogramas`
    expect(m.changes, detail).toBeGreaterThanOrEqual(8)
    expect(m.lastChangeMs, detail).toBeGreaterThan(700) // sigue moviéndose casi hasta la siguiente lectura

    // Desvío: ~250 m al norte del punto actual durante más de 6 s → recalcula.
    const [lat, lng] = pointAlong(r.geometry, r.distance * 0.7)
    for (let i = 0; i < 4; i++) {
      await context.setGeolocation({ latitude: lat + 0.00225 + i * 0.00001, longitude: lng, accuracy: 8 })
      await page.waitForTimeout(2200)
    }
    await expect(page.getByTestId('live-gps')).toContainText(/Fuera de ruta|GPS/)
    await expect(page.getByText('Recalculando la ruta desde tu posición…')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Salir de la navegación' }).click()
    await expect(page.getByRole('combobox', { name: 'Origen' })).toHaveValue('Mi ubicación')
  })
})

test('al desplazar el mapa, las teselas del borde ya están cargadas (sin huecos)', async ({ page }) => {
  // Teselas lentas (0,4 s): sin margen precargado, lo que entra por el borde se vería en blanco.
  await page.unroute(/(tile\.openstreetmap\.org|arcgisonline\.com|opentopomap\.org)/)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
  await page.route(/(tile\.openstreetmap\.org|arcgisonline\.com|opentopomap\.org)/, async (route) => {
    await new Promise((r) => setTimeout(r, 400))
    await route.fulfill({ status: 200, contentType: 'image/png', body: png })
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(800)
  const map = page.locator('.leaflet-container')
  const box = (await map.boundingBox())!
  // Arrastre de un cuarto de pantalla hacia la izquierda (entra mapa por la derecha).
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5, { steps: 6 })
  await page.mouse.up()
  const blank = await page.evaluate(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    // Puntos de la mitad derecha (la zona que acaba de entrar en pantalla).
    // Las teselas no reciben eventos (pointer-events: none): se comprueba por geometría.
    const loaded = [...document.querySelectorAll('.leaflet-tile-pane img.leaflet-tile-loaded')].map((t) => t.getBoundingClientRect())
    let missing = 0
    for (let x = vw * 0.55; x < vw - 5; x += 60) {
      for (let y = 60; y < vh - 60; y += 80) {
        if (!loaded.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) missing++
      }
    }
    return missing
  })
  expect(blank).toBe(0)
})

test('cámara de navegación: rumbo arriba e inclinada, vista norte y vista libre con «Recentrar»', async ({ page }) => {
  await page.goto('/')
  await openTab(page, 'Ajustes')
  await page.getByRole('button', { name: /Cargar demo offline/ }).click()
  await openTab(page, 'Ruta')
  await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
  await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
  await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
  await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
  await expect(page.getByTestId('route-duration')).toBeVisible()
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await page.getByRole('button', { name: 'Simular recorrido' }).click()

  const camera = () =>
    page.evaluate(() => {
      const view = document.querySelector('.atlas-map') as HTMLElement
      const puck = document.querySelector('.nav-puck')!.getBoundingClientRect()
      const t = (document.querySelector('.map-camera') as HTMLElement).style.transform
      return {
        is3d: view.classList.contains('is-3d'),
        tilt: Number(/rotateX\(([-\d.]+)deg\)/.exec(t)?.[1] ?? 0),
        bearing: Number(/rotateZ\(([-\d.]+)deg\)/.exec(t)?.[1] ?? 0),
        puckY: (puck.y + puck.height / 2) / view.clientHeight,
        puckX: (puck.x + puck.width / 2) / view.clientWidth,
      }
    })

  // Vista de navegación: inclinada, girada según el rumbo y con el usuario abajo-centro.
  await expect.poll(async () => (await camera()).tilt).toBeGreaterThan(35)
  const nav = await camera()
  expect(nav.is3d).toBe(true)
  expect(nav.puckX).toBeGreaterThan(0.45)
  expect(nav.puckX).toBeLessThan(0.55)
  expect(nav.puckY).toBeGreaterThan(0.62)
  // El rumbo cambia con la ruta (no se queda fijo al norte).
  const bearings = new Set<number>()
  for (let i = 0; i < 6; i++) {
    bearings.add(Math.round((await camera()).bearing))
    await page.waitForTimeout(400)
  }
  expect(bearings.size).toBeGreaterThan(1)

  // Vista norte: plana y sin transformar (exactamente la vista de siempre).
  await page.getByRole('button', { name: 'Pausar simulación' }).click()
  await page.getByRole('button', { name: 'Cambiar a vista norte' }).click()
  await expect.poll(async () => (await camera()).is3d).toBe(false)

  // Vista libre: al arrastrar se deja de seguir; «Recentrar» vuelve a la vista de navegación.
  await page.getByRole('button', { name: 'Cambiar a vista de navegación' }).click()
  await expect.poll(async () => (await camera()).tilt).toBeGreaterThan(35)
  const box = (await page.locator('.atlas-map').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height * 0.5 + 40, { steps: 6 })
  await page.mouse.up()
  const recenter = page.getByRole('button', { name: 'Recentrar' })
  await expect(recenter).toBeVisible()
  await expect(page.getByRole('button', { name: 'Inclinar o aplanar el mapa' })).toBeVisible()
  // Arrastrar no abre el menú del punto (el clic tras el gesto se descarta).
  await expect(page.getByRole('menu', { name: 'Acciones del punto' })).toHaveCount(0)
  await recenter.click()
  await expect(recenter).toBeHidden()
  await expect.poll(async () => (await camera()).puckY).toBeGreaterThan(0.62)
  // La atribución de los datos sigue visible y derecha.
  await expect(page.locator('.leaflet-control-attribution')).toBeVisible()
})

test.describe('Modo Rally', () => {
  // Sin GPS (una ubicación lejana marcaría «fuera de ruta», que se prueba aparte).
  test.use({ permissions: [] })

  /** Ruta de la demo (calles reales de Buñol) e inicio de la navegación. */
  async function startRoute(page: import('@playwright/test').Page) {
    await page.goto('/')
    await openTab(page, 'Ajustes')
    await page.getByRole('button', { name: /Cargar demo offline/ }).click()
    await openTab(page, 'Ruta')
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
    await expect(page.getByTestId('route-duration')).toBeVisible()
    await page.getByRole('button', { name: 'Iniciar' }).click()
  }

  /** Ningún elemento del modo rally se sale de la pantalla ni desborda su columna. */
  const layoutIssues = (page: import('@playwright/test').Page) =>
    page.evaluate(() => {
      const out: string[] = []
      for (const el of document.querySelectorAll<HTMLElement>('.rally *')) {
        const r = el.getBoundingClientRect()
        if (r.width && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)) out.push(`fuera: ${el.className}`)
      }
      for (const s of document.querySelectorAll<HTMLElement>('.rally-body > section, .rally-top')) {
        if (s.scrollHeight > s.clientHeight + 2 || s.scrollWidth > s.clientWidth + 2) out.push(`desborda: ${s.className}`)
      }
      return out
    })

  for (const [name, viewport] of [
    ['teléfono en horizontal', { width: 915, height: 412 }],
    ['teléfono pequeño en horizontal', { width: 667, height: 375 }],
    ['tablet en horizontal', { width: 1180, height: 820 }],
    ['teléfono en vertical', { width: 412, height: 915 }],
  ] as const) {
    test(`se activa, avanza con la ruta y no se desordena (${name})`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await startRoute(page)
      await page.getByRole('button', { name: 'Modo Rally' }).click()
      const rally = page.getByTestId('rally')
      await expect(rally).toBeVisible()
      // La navegación normal se oculta (no hay dos interfaces a la vez).
      await expect(page.getByTestId('nav-hud')).toHaveCount(0)
      // Curva actual con su dirección o tipo, y la distancia hasta ella.
      await expect(page.getByTestId('rally-note')).toHaveText(/IZQUIERDA|DERECHA|HORQUILLA|ROTONDA|MANTENTE|CAMBIO|LLEGADA|INCORPORACIÓN|SALIDA|PARADA/)
      await expect(page.getByTestId('rally-distance')).toHaveText(/\d+(,\d)? k?m/)
      expect(await layoutIssues(page)).toEqual([])
      // Avanza: la nota o la distancia cambian con el progreso de la simulación.
      const before = `${await page.getByTestId('rally-note').innerText()}|${await page.getByTestId('rally-distance').innerText()}`
      await page.getByRole('button', { name: 'Simular recorrido' }).click()
      await expect
        .poll(async () => `${await page.getByTestId('rally-note').innerText()}|${await page.getByTestId('rally-distance').innerText()}`)
        .not.toBe(before)
      await expect(page.getByTestId('rally-speed')).toHaveText(/^\d+$/)
      expect(await layoutIssues(page)).toEqual([])
      if (viewport.width > viewport.height) {
        await expect(page.getByTestId('rally-next')).toBeVisible()
        await expect(page.getByText('Gira el teléfono en horizontal para el modo rally completo')).toBeHidden()
      } else {
        await expect(page.getByText('Gira el teléfono en horizontal para el modo rally completo')).toBeVisible()
      }
    })
  }

  test('pantalla limpia, temas y noche; al salir vuelve la navegación normal intacta', async ({ page }) => {
    await page.setViewportSize({ width: 915, height: 412 })
    await startRoute(page)
    await page.getByRole('button', { name: 'Modo Rally' }).click()
    const rally = page.getByTestId('rally')
    await page.getByRole('button', { name: 'Pantalla limpia' }).click()
    await expect(page.getByTestId('rally-next')).toHaveCount(0)
    await expect(page.getByTestId('rally-note')).toBeVisible()
    await expect(page.getByTestId('rally-speed')).toBeVisible()
    await expect(page.getByTestId('rally-distance')).toBeVisible()
    await page.getByRole('button', { name: /Color: Rally Red/ }).click()
    await expect(rally).toHaveAttribute('data-theme', 'yellow')
    await page.getByRole('button', { name: 'Modo nocturno' }).click()
    await expect(rally).toHaveClass(/is-night/)
    // Se recuerdan tras recargar (preferencias).
    const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.navPrefs.rally)
    expect(prefs).toEqual({ theme: 'yellow', night: true, clean: true, map: false })

    await page.getByRole('button', { name: 'Salir del modo rally' }).click()
    await expect(rally).toHaveCount(0)
    await expect(page.getByTestId('nav-hud')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cambiar a vista norte' })).toBeVisible()
  })

  test.describe('con el GPS real', () => {
    test.use({ geolocation: { latitude: 0, longitude: 0 }, permissions: ['geolocation'] })
    test('la velocidad sale del GPS; con señal débil muestra «—»', async ({ page, context }) => {
      test.setTimeout(60_000)
      await page.setViewportSize({ width: 915, height: 412 })
      const load = (p: string) => import(p) as Promise<Record<string, (...a: any[]) => any>>
      const { buildGraphFromOsm, nearestNode } = await load('../src/features/routing/graph.ts')
      const { findRoute } = await load('../src/features/routing/astar.ts')
      const { pointAlong } = await load('../src/utils/geometry.ts')
      type Way = { tags: Record<string, string>; geometry: { lat: number; lon: number }[] }
      const ways = (JSON.parse(readFileSync('src/data/demoRoads.json', 'utf8')) as { elements: Way[] }).elements
      const mid = (name: string) => {
        const w = ways.find((x) => x.tags.name === name)!
        const p = w.geometry[Math.floor(w.geometry.length / 2)]
        return { lat: p.lat, lng: p.lon }
      }
      const g = buildGraphFromOsm(ways)
      const A = mid('Avenida de Vicente Blasco Ibáñez')
      const B = mid('Avenida del Doctor Beltrán Báguena')
      const r = findRoute(g, nearestNode(g, A.lat, A.lng)!.node.id, nearestNode(g, B.lat, B.lng)!.node.id)
      const at = async (m: number, accuracy = 8) => {
        const [latitude, longitude] = pointAlong(r.geometry, m)
        await context.setGeolocation({ latitude, longitude, accuracy })
      }
      await at(0)
      await startRoute(page)
      await page.getByRole('button', { name: 'Modo Rally' }).click()
      // Lecturas reales cada ~1 s avanzando ~12 m: la velocidad mostrada sale de ellas.
      for (let k = 1; k <= 6; k++) {
        await at(r.distance * 0.2 + k * 12)
        await page.waitForTimeout(1000)
      }
      await expect.poll(async () => Number(await page.getByTestId('rally-speed').innerText())).toBeGreaterThan(20)
      await expect(page.getByTestId('rally-gps')).toContainText(/GPS bueno|GPS aceptable/)
      // Señal débil: no se inventa una velocidad.
      await at(r.distance * 0.2 + 84, 120)
      await expect(page.getByTestId('rally-speed')).toHaveText('—')
      await expect(page.getByText('Señal GPS insuficiente')).toBeVisible()

      // Desvío: el usuario se va por otra calle real (fuera de la ruta). Las notas viejas se
      // retiran («FUERA DE RUTA») y, tras recalcular desde su posición, salen las de la ruta nueva.
      const other = ways.find((x) => x.tags.name === 'Calle de Miguel Hernández')!.geometry
      const off = (i: number) => context.setGeolocation({ latitude: other[i % other.length].lat, longitude: other[i % other.length].lon, accuracy: 8 })
      await off(0)
      await page.waitForTimeout(1200)
      await off(1)
      await expect(page.getByTestId('rally-rerouting')).toBeVisible()
      await expect(page.getByTestId('rally-note')).toHaveCount(0)
      for (let i = 1; i < 6; i++) {
        await off(Math.min(i, other.length - 1))
        await page.waitForTimeout(2000)
      }
      await expect(page.getByTestId('rally-note')).toBeVisible({ timeout: 15_000 })
      await expect(page.getByTestId('rally')).toBeVisible()
      await expect(page.getByTestId('rally-rerouting')).toHaveCount(0)
    })
  })
})

test.describe('favoritos con nombre propio', () => {
  test('guardar desde el mapa, validar, duplicado, editar, buscar, mover, ocultar, recargar, ir y eliminar', async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto('/')
    const box = (await page.locator('.leaflet-container').boundingBox())!
    const saveFromMap = async (fx: number, fy: number) => {
      // Ritmo humano: el menú ignora a propósito el clic sobrante de su propio botón (~0,1 s).
      await page.waitForTimeout(250)
      await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
      // El menú se abre con una pequeña animación (y Leaflet lo reencuadra): se espera a verlo.
      await expect(page.getByRole('menu', { name: 'Acciones del punto' })).toBeVisible()
      await page.waitForTimeout(300)
      await page.getByRole('menuitem', { name: 'Guardar como favorito' }).click()
      await expect(page.getByRole('dialog', { name: 'Guardar en favoritos' })).toBeVisible()
    }
    const name = page.getByLabel('Nombre del lugar')

    // Crear: el nombre es obligatorio.
    await saveFromMap(0.6, 0.4)
    await expect(page.getByTestId('favorite-coords')).toHaveText(/^-?\d+\.\d{5}, -?\d+\.\d{5}$/)
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByText('Escribe un nombre para el lugar.')).toBeVisible()
    await name.fill('Casa')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText('Guardado en favoritos: Casa')).toBeVisible()
    await expect(page.locator('.fav-mk')).toHaveCount(1)

    // Duplicado: se avisa y hay que confirmarlo (no se pierde nada).
    await saveFromMap(0.45, 0.35)
    await name.fill('casa')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByText(/Ya tienes un favorito llamado «Casa»/)).toBeVisible()
    await page.getByRole('button', { name: 'Guardar igualmente' }).click()
    await expect(page.locator('.fav-mk')).toHaveCount(2)

    // Lista: editar el nombre y buscar.
    await openTab(page, 'Guardado')
    const expand = page.getByRole('button', { name: 'Expandir panel' })
    if (await expand.isVisible()) await expand.click()
    await expect(page.getByTestId('favorite-row')).toHaveCount(2)
    await page.getByRole('button', { name: 'Editar casa', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Editar favorito' })).toBeVisible()
    await name.fill('Trabajo')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await page.getByPlaceholder('Buscar por nombre').fill('trab')
    await expect(page.getByTestId('favorite-row')).toHaveCount(1)
    await expect(page.getByTestId('favorite-row')).toContainText('Trabajo')
    await page.getByPlaceholder('Buscar por nombre').fill('')

    // Cambiar la ubicación: se mueve el mapa y se guarda el centro.
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites.find((f: { name: string }) => f.name === 'Trabajo'))
    await page.getByRole('button', { name: 'Cambiar la ubicación de Trabajo' }).click()
    await expect(page.getByRole('region', { name: 'Cambiar la ubicación del favorito' })).toBeVisible()
    await page.waitForTimeout(1500)
    const b2 = (await page.locator('.leaflet-container').boundingBox())!
    await page.mouse.move(b2.x + b2.width * 0.5, b2.y + b2.height * 0.3)
    await page.mouse.down()
    await page.mouse.move(b2.x + b2.width * 0.5 + 80, b2.y + b2.height * 0.3 + 60, { steps: 6 })
    await page.mouse.up()
    await page.getByRole('button', { name: 'Guardar aquí' }).click()
    await expect(page.getByText('Ubicación de «Trabajo» actualizada.')).toBeVisible()
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites.find((f: { name: string }) => f.name === 'Trabajo'))
    expect(Math.abs(after.lat - before.lat) + Math.abs(after.lng - before.lng)).toBeGreaterThan(0.0001)
    expect(after.updatedAt).toBeGreaterThanOrEqual(before.updatedAt)

    // Ocultar y mostrar los marcadores.
    await openTab(page, 'Guardado')
    if (await expand.isVisible()) await expand.click()
    await page.getByRole('button', { name: 'Ocultar favoritos en el mapa' }).click()
    await expect(page.locator('.fav-mk')).toHaveCount(0)
    await page.getByRole('button', { name: 'Mostrar favoritos en el mapa' }).click()
    await expect(page.locator('.fav-mk')).toHaveCount(2)

    // Recargar: siguen ahí, con su nombre.
    await page.reload()
    await openTab(page, 'Guardado')
    if (await expand.isVisible()) await expand.click()
    await expect(page.getByTestId('favorite-row')).toHaveCount(2)
    await expect(page.getByTestId('favorite-row').filter({ hasText: 'Trabajo' })).toBeVisible()

    // Ir: el favorito es el destino de la ruta, con su nombre propio.
    await page.getByRole('button', { name: 'Ir a Trabajo' }).click()
    await expect(page.getByRole('combobox', { name: 'Destino' })).toHaveValue('Trabajo')

    // Eliminar (con confirmación).
    await openTab(page, 'Guardado')
    if (await expand.isVisible()) await expand.click()
    await page.getByRole('button', { name: 'Eliminar Trabajo' }).click()
    await page.getByRole('group', { name: 'Eliminar Trabajo' }).getByRole('button', { name: 'Eliminar' }).click()
    await expect(page.getByTestId('favorite-row')).toHaveCount(1)
  })

  test('datos guardados dañados: la app arranca y conserva los favoritos válidos', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'atlas-nav:prefs',
        JSON.stringify({ state: { favorites: [{ id: 'a', name: 'Casa', lat: 39.42, lng: -0.79, createdAt: 1, updatedAt: 1 }, { name: 7 }, null, { id: 'b', name: 'Lejos', lat: 999, lng: 0 }] }, version: 1 }),
      )
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/')
    await openTab(page, 'Guardado')
    const expand = page.getByRole('button', { name: 'Expandir panel' })
    if (await expand.isVisible()) await expand.click()
    await expect(page.getByTestId('favorite-row')).toHaveCount(1)
    await expect(page.getByTestId('favorite-row')).toContainText('Casa')
    expect(errors).toEqual([])
  })
})

test.describe('navegación en horizontal', () => {
  test.use({ permissions: [] })
  test('girar el teléfono durante la ruta reorganiza la vista sin perder la ruta, el destino ni el avance', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 })
    await page.goto('/')
    await openTab(page, 'Ajustes')
    await page.getByRole('button', { name: /Cargar demo offline/ }).click()
    await openTab(page, 'Ruta')
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
    await expect(page.getByTestId('route-duration')).toBeVisible()
    await page.getByRole('button', { name: 'Iniciar' }).click()
    await page.getByRole('button', { name: 'Simular recorrido' }).click()
    await page.waitForTimeout(1500)
    const hud = page.getByTestId('nav-hud')
    await expect(hud).not.toHaveAttribute('data-layout', 'landscape')

    const check = async (w: number, h: number, layout: 'landscape' | null) => {
      await page.setViewportSize({ width: w, height: h })
      if (layout) await expect(hud).toHaveAttribute('data-layout', layout)
      else await expect(hud).not.toHaveAttribute('data-layout', 'landscape')
      // Nada del panel se sale de la pantalla.
      const out = await page.evaluate(() =>
        [...document.querySelectorAll('[data-testid=nav-hud] *')]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)
          })
          .map((el) => `${el.tagName}.${el.className}`),
      )
      expect(out, `${w}×${h}`).toEqual([])
      // La flecha queda en la parte del mapa que no tapa el panel.
      const ok = await page.evaluate(() => {
        const p = document.querySelector('.nav-puck')!.getBoundingClientRect()
        const win = document.querySelector('[data-camera-window]')?.getBoundingClientRect()
        const cx = p.x + p.width / 2
        return win ? cx > win.left && cx < win.right : cx > 0 && cx < innerWidth
      })
      expect(ok).toBe(true)
    }
    const dist = async () => Number((await page.getByTestId('nav-hud').locator('p').first().innerText()).replace(/\D/g, ''))
    const d0 = await dist()
    await check(915, 412, 'landscape')
    await check(667, 375, 'landscape')
    await check(412, 915, null)
    await check(915, 412, 'landscape')
    // La navegación sigue: misma ruta (destino) y el avance no se ha reiniciado.
    await expect(page.getByRole('button', { name: 'Salir de la navegación' })).toBeVisible()
    await page.getByRole('button', { name: 'Pausar simulación' }).click()
    expect(await dist()).toBeLessThanOrEqual(d0)
    await page.getByRole('button', { name: 'Salir de la navegación' }).click()
    await page.setViewportSize({ width: 412, height: 915 })
    await expect(page.getByRole('combobox', { name: 'Destino' })).toHaveValue(/Doctor Beltrán/)
  })
})

test.describe('botón ▶ bloqueado al conducir', () => {
  test.use({ geolocation: { latitude: 0, longitude: 0 }, permissions: ['geolocation'] })
  test('caminando no bloquea; circulando en coche sí (deshabilitado y con aviso)', async ({ page, context }) => {
    test.setTimeout(90_000)
    const load = (p: string) => import(p) as Promise<Record<string, (...a: any[]) => any>>
    const { buildGraphFromOsm, nearestNode } = await load('../src/features/routing/graph.ts')
    const { findRoute } = await load('../src/features/routing/astar.ts')
    const { pointAlong } = await load('../src/utils/geometry.ts')
    type Way = { tags: Record<string, string>; geometry: { lat: number; lon: number }[] }
    const ways = (JSON.parse(readFileSync('src/data/demoRoads.json', 'utf8')) as { elements: Way[] }).elements
    const mid = (n: string) => {
      const w = ways.find((x) => x.tags.name === n)!
      const p = w.geometry[Math.floor(w.geometry.length / 2)]
      return { lat: p.lat, lng: p.lon }
    }
    const g = buildGraphFromOsm(ways)
    const A = mid('Avenida de Vicente Blasco Ibáñez')
    const B = mid('Avenida del Doctor Beltrán Báguena')
    const r = findRoute(g, nearestNode(g, A.lat, A.lng)!.node.id, nearestNode(g, B.lat, B.lng)!.node.id)
    const at = (m: number) => {
      const [latitude, longitude] = pointAlong(r.geometry, m)
      return context.setGeolocation({ latitude, longitude, accuracy: 8 })
    }
    await at(0)
    await page.goto('/')
    await openTab(page, 'Ajustes')
    await page.getByRole('button', { name: /Cargar demo offline/ }).click()
    await openTab(page, 'Ruta')
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
    await expect(page.getByTestId('route-duration')).toBeVisible()
    await page.getByRole('button', { name: 'Iniciar' }).click()
    const sim = page.getByTestId('sim-button')

    // Caminando (~1,4 m/s): el botón sigue disponible.
    let m = 0
    for (let k = 0; k < 14; k++) {
      m += 1.4
      await at(m)
      await page.waitForTimeout(1000)
    }
    await expect(sim).toBeEnabled()
    await expect(page.getByTestId('motion-notice')).toHaveCount(0)

    // En coche (~15 m/s durante unos segundos): bloqueado, con el motivo a la vista.
    for (let k = 0; k < 14; k++) {
      m += 15
      await at(m)
      await page.waitForTimeout(1000)
    }
    await expect(sim).toBeDisabled()
    await expect(sim).toHaveAccessibleName('Simulación bloqueada: estás conduciendo')
    await expect(page.getByTestId('motion-notice')).toContainText('Conduciendo')
    // Un toque no inicia nada.
    await sim.click({ force: true })
    await expect(page.getByTestId('live-gps')).not.toContainText('Simulación')
    // La navegación (y salir de ella) sigue disponible.
    await expect(page.getByRole('button', { name: 'Salir de la navegación' })).toBeEnabled()
  })
})

test.describe('informe de recorrido del Modo Rally', () => {
  test.use({ geolocation: { latitude: 0, longitude: 0 }, permissions: ['geolocation'] })

  /** Ruta de la demo y lecturas GPS reales a lo largo de ella. */
  async function setup(page: import('@playwright/test').Page, context: import('@playwright/test').BrowserContext) {
    const load = (p: string) => import(p) as Promise<Record<string, (...a: any[]) => any>>
    const { buildGraphFromOsm, nearestNode } = await load('../src/features/routing/graph.ts')
    const { findRoute } = await load('../src/features/routing/astar.ts')
    const { pointAlong } = await load('../src/utils/geometry.ts')
    type Way = { tags: Record<string, string>; geometry: { lat: number; lon: number }[] }
    const ways = (JSON.parse(readFileSync('src/data/demoRoads.json', 'utf8')) as { elements: Way[] }).elements
    const mid = (n: string) => {
      const w = ways.find((x) => x.tags.name === n)!
      const p = w.geometry[Math.floor(w.geometry.length / 2)]
      return { lat: p.lat, lng: p.lon }
    }
    const g = buildGraphFromOsm(ways)
    const A = mid('Avenida de Vicente Blasco Ibáñez')
    const B = mid('Avenida del Doctor Beltrán Báguena')
    const r = findRoute(g, nearestNode(g, A.lat, A.lng)!.node.id, nearestNode(g, B.lat, B.lng)!.node.id)
    const at = (m: number) => {
      const [latitude, longitude] = pointAlong(r.geometry, Math.min(m, r.distance))
      return context.setGeolocation({ latitude, longitude, accuracy: 6 })
    }
    await at(0)
    await page.goto('/')
    await openTab(page, 'Ajustes')
    await page.getByRole('button', { name: /Cargar demo offline/ }).click()
    await openTab(page, 'Ruta')
    await page.getByRole('combobox', { name: 'Origen' }).fill('Blasco')
    await page.getByRole('option', { name: /Blasco Ibáñez/ }).first().click()
    await page.getByRole('combobox', { name: 'Destino' }).fill('Doctor Beltr')
    await page.getByRole('option', { name: /Doctor Beltrán/ }).first().click()
    await expect(page.getByTestId('route-duration')).toBeVisible()
    await page.getByRole('button', { name: 'Iniciar' }).click()
    await page.getByRole('button', { name: 'Modo Rally' }).click()
    await expect(page.getByTestId('rally-rec')).toContainText('REC')
    return { at, distance: r.distance as number }
  }

  test('recorrido real → finalizar → informe → guardar con nombre → recargar → historial → renombrar → eliminar', async ({ page, context }, info) => {
    test.skip(info.project.name !== 'desktop', 'recorrido de ~75 s en tiempo real: basta con un proyecto')
    test.setTimeout(150_000)
    const { at } = await setup(page, context)
    // 75 s de lecturas reales a 1 Hz: 20 s a 35 km/h, 10 s parado, 25 s a 70 km/h y 20 s a 45 km/h.
    let m = 0
    for (const kmh of [...Array(20).fill(35), ...Array(10).fill(0), ...Array(25).fill(70), ...Array(20).fill(45)]) {
      m += kmh / 3.6
      await at(m)
      await page.waitForTimeout(1000)
    }
    await page.getByTestId('rally-finish').click()
    const report = page.getByTestId('trip-report')
    await expect(report).toBeVisible()
    // Perfil: porcentajes por tiempo que suman exactamente 100,0 %.
    const rows = await page.getByTestId('profile-row').allInnerTexts()
    expect(rows).toHaveLength(5)
    const pcts = rows.map((r) => Number(r.match(/([\d,]+)\s*%/)![1].replace(',', '.')))
    expect(Math.round(pcts.reduce((a, b) => a + b, 0) * 10) / 10).toBe(100)
    expect(pcts[0]).toBeGreaterThan(40) // < 60 km/h la mayor parte
    expect(pcts[1]).toBeGreaterThan(20) // el tramo a 70 km/h
    expect(pcts[2] + pcts[3] + pcts[4]).toBe(0)
    // Tarjetas: media total < media en movimiento (hubo una parada) y máxima ≈ 70.
    const stats = await page.getByTestId('trip-stat').allInnerTexts()
    const num = (label: string) => Number(stats.find((s) => s.toUpperCase().startsWith(label))!.match(/(\d+)\s*km\/h/)![1])
    expect(num('VELOCIDAD MEDIA')).toBeLessThan(num('MEDIA EN MOVIMIENTO'))
    expect(Math.abs(num('VELOCIDAD MÁXIMA') - 70)).toBeLessThanOrEqual(4)
    // El mapa muestra el recorrido real (trazos de colores) e inicio y fin.
    // Trazos dibujados en el lienzo del mapa (canvas).
    await expect(report.locator('.leaflet-overlay-pane canvas')).toBeAttached()
    await expect(report.getByText('Inicio', { exact: true })).toBeVisible()
    await expect(report.getByText('Fin', { exact: true })).toBeVisible()

    // Guardar con nombre.
    await page.getByRole('button', { name: 'Guardar recorrido' }).click()
    await page.getByLabel('Nombre del recorrido').fill('Ruta del domingo')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByText('Recorrido guardado: Ruta del domingo')).toBeVisible()
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await page.getByRole('button', { name: 'Salir de la navegación' }).click()

    // Recargar: sigue en el historial y se reabre con sus datos.
    await page.reload()
    await openTab(page, 'Guardado')
    const row = page.getByTestId('trip-row')
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('Ruta del domingo')
    await page.getByRole('button', { name: 'Abrir el informe de Ruta del domingo' }).first().click()
    await expect(page.getByTestId('trip-report')).toContainText('Ruta del domingo')
    await expect(page.getByTestId('profile-row')).toHaveCount(5)
    await page.getByTestId('trip-report').getByRole('button', { name: 'Renombrar', exact: true }).click()
    await page.getByLabel('Nuevo nombre del recorrido').fill('Vuelta por Buñol')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByTestId('trip-report')).toContainText('Vuelta por Buñol')
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await expect(page.getByTestId('trip-row')).toContainText('Vuelta por Buñol')
    await page.getByRole('button', { name: 'Eliminar Vuelta por Buñol' }).click()
    await page.getByRole('group', { name: 'Eliminar Vuelta por Buñol' }).getByRole('button', { name: 'Eliminar' }).click()
    await expect(page.getByTestId('trip-row')).toHaveCount(0)
  })

  test('cancelar la navegación no genera el informe ni pierde el recorrido; la simulación no se registra', async ({ page, context }) => {
    test.setTimeout(60_000)
    const { at } = await setup(page, context)
    for (let k = 1; k <= 6; k++) {
      await at(k * 12)
      await page.waitForTimeout(1000)
    }
    // La simulación nunca cuenta como recorrido real.
    await page.getByTestId('sim-button').click()
    await expect(page.getByTestId('rally-rec')).toContainText('NO SE REGISTRA')
    await page.getByTestId('sim-button').click()
    // Salir de la navegación «sin querer»: ni informe ni pérdida.
    await page.getByRole('button', { name: 'Salir de la navegación' }).click()
    await expect(page.getByTestId('trip-report')).toHaveCount(0)
    const pending = page.getByTestId('rally-pending')
    await expect(pending).toContainText('Recorrido rally sin terminar')
    // Con tan pocas lecturas el informe no inventa nada.
    await pending.getByRole('button', { name: 'Ver informe' }).click()
    await expect(page.getByTestId('profile-unavailable')).toBeVisible()
    await expect(page.getByTestId('trip-limits')).toContainText('insuficientes')
    await page.getByTestId('trip-report').getByText('Volver al mapa').click()
    await expect(pending).toContainText('Informe rally sin guardar')
    await pending.getByRole('button', { name: 'Descartar el informe' }).click()
    await expect(pending).toHaveCount(0)
  })
})

test.describe('perfil local y ajustes', () => {
  /** En móvil el panel empieza contraído: se despliega para ver el contenido. */
  async function openProfile(page: import('@playwright/test').Page) {
    await page.getByTestId('avatar-button').click()
    const expand = page.getByRole('button', { name: 'Expandir panel' })
    if (await expand.isVisible()) await expand.click()
  }

  test('crear el perfil, foto (cancelar, elegir, cambiar, quitar), renombrar y recargar; todo local', async ({ page, context }) => {
    test.setTimeout(60_000)
    await page.goto('/')
    // Nada del perfil sale del dispositivo: ningún envío de datos a otro servidor ni
    // ninguna petición que lleve el nombre (las teselas del mapa sí se piden, como siempre).
    const leaks: string[] = []
    page.on('request', (r) => {
      const u = new URL(r.url())
      if (['localhost', '127.0.0.1'].includes(u.hostname) || u.protocol === 'blob:' || u.protocol === 'data:') return
      const body = r.postData() ?? ''
      if (r.method() !== 'GET' && !/overpass|nominatim|photon/.test(u.host)) leaks.push(`${r.method()} ${u.host}`)
      if (/piloto/i.test(r.url() + body)) leaks.push(r.url())
    })
    // Con Atlas ya cargado (en la app instalada, la caché sin conexión trae todas sus
    // partes), se corta la conexión: el perfil no la necesita.
    await openProfile(page)
    await expect(page.getByTestId('profile-privacy')).toBeVisible()
    await page.getByRole('tab', { name: 'Ajustes' }).click()
    await expect(page.getByTestId('about')).toBeVisible()
    await openProfile(page)
    await context.setOffline(true)
    await expect(page.getByTestId('profile-privacy')).toHaveText('Tu perfil se guarda únicamente en este dispositivo.')
    await page.getByRole('button', { name: 'Crear perfil' }).click()
    await expect(page.getByText('Escribe un nombre (puede ser un apodo).')).toBeVisible()
    await page.getByLabel('Nombre de usuario').fill('Piloto')
    await page.getByRole('button', { name: 'Crear perfil' }).click()
    await expect(page.getByTestId('profile-name')).toHaveText('Piloto')
    await expect(page.getByTestId('avatar-button')).toHaveAccessibleName('Perfil de Piloto')

    // Cancelar el recorte no cambia nada.
    await page.getByRole('button', { name: 'Editar perfil' }).click()
    await page.getByTestId('photo-input').setInputFiles('e2e/assets/mapa-ficticio.png')
    await expect(page.getByRole('dialog', { name: 'Ajustar la foto de perfil' })).toBeVisible()
    await page.getByRole('button', { name: 'Cancelar' }).last().click()
    await expect(page.getByTestId('avatar-photo')).toHaveCount(0)

    // Elegir y guardar la foto (recortada y reducida).
    await page.getByTestId('photo-input').setInputFiles('e2e/assets/mapa-ficticio.png')
    await page.getByLabel('Zoom de la foto').fill('2')
    await page.getByRole('button', { name: 'Usar foto' }).click()
    await expect(page.getByTestId('avatar-photo').first()).toBeVisible()
    const photo = await page.evaluate(async () => {
      const b = await (await fetch((document.querySelector('[data-testid=avatar-photo]') as HTMLImageElement).src)).blob()
      const img = await createImageBitmap(b)
      return { size: b.size, type: b.type, w: img.width, h: img.height }
    })
    expect(photo.w).toBe(256)
    expect(photo.h).toBe(256)
    expect(photo.size).toBeLessThan(150 * 1024)
    // Renombrar.
    await page.getByLabel('Nombre de usuario').fill('Copiloto')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByTestId('profile-name')).toHaveText('Copiloto')
    // La foto no va en localStorage (solo la marca de que existe).
    const prefs = await page.evaluate(() => localStorage.getItem('atlas-nav:prefs')!)
    expect(prefs).toContain('"name":"Copiloto"')
    expect(prefs.length).toBeLessThan(10_000)
    expect(leaks).toEqual([])

    // Recargar: nombre y foto siguen ahí.
    await context.setOffline(false)
    await page.reload()
    await openProfile(page)
    await expect(page.getByTestId('profile-name')).toHaveText('Copiloto')
    await expect(page.getByTestId('avatar-photo').first()).toBeVisible()

    // Cambiar la foto y quitarla (con confirmación).
    await page.getByRole('button', { name: 'Editar perfil' }).click()
    await expect(page.getByRole('button', { name: 'Cambiar foto' })).toBeVisible()
    await page.getByTestId('photo-input').setInputFiles('e2e/assets/mapa-ficticio.png')
    await page.getByRole('button', { name: 'Usar foto' }).click()
    await expect(page.getByTestId('avatar-photo').first()).toBeVisible()
    await page.getByRole('button', { name: 'Quitar foto' }).click()
    await page.getByRole('button', { name: '¿Quitar? Pulsa otra vez' }).click()
    await expect(page.getByTestId('avatar-photo')).toHaveCount(0)
    await expect(page.getByTestId('avatar-default').first()).toHaveText('C')
    await page.reload()
    await openProfile(page)
    await expect(page.getByTestId('avatar-photo')).toHaveCount(0)
  })

  test('datos dañados: perfil inválido → crear otro; foto que ya no existe → aviso para elegir otra', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('atlas-nav:prefs', JSON.stringify({ state: { profile: { id: 'u1', name: 42 } }, version: 1 }))
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/')
    await openProfile(page)
    await expect(page.getByRole('button', { name: 'Crear perfil' })).toBeVisible()
    // Perfil que dice tener foto, pero el navegador la ha borrado.
    await page.evaluate(() =>
      localStorage.setItem('atlas-nav:prefs', JSON.stringify({ state: { profile: { id: 'u2', name: 'Ana', createdAt: 1, updatedAt: 1, hasPhoto: true } }, version: 1 })),
    )
    await page.reload()
    await openProfile(page)
    await expect(page.getByTestId('profile-name')).toHaveText('Ana')
    await expect(page.getByTestId('photo-lost')).toBeVisible()
    await expect(page.getByTestId('avatar-default').first()).toBeVisible()
    expect(errors).toEqual([])
  })

  test('ajustes: se aplican y se guardan; borrar favoritos y restablecer con confirmación, sin tocar el perfil', async ({ page }) => {
    await page.goto('/')
    await openProfile(page)
    await page.getByLabel('Nombre de usuario').fill('Jorge')
    await page.getByRole('button', { name: 'Crear perfil' }).click()
    // Un favorito (en el móvil, con el panel contraído para pulsar el mapa).
    const collapse = page.getByRole('button', { name: 'Contraer panel' })
    if (await collapse.isVisible()) await collapse.click()
    const box = (await page.locator('.leaflet-container').boundingBox())!
    await page.waitForTimeout(250)
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.4)
    await page.getByRole('menuitem', { name: 'Guardar como favorito' }).click()
    await page.getByLabel('Nombre del lugar').fill('Casa')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()

    await openTab(page, 'Ajustes')
    const expand = page.getByRole('button', { name: 'Expandir panel' })
    if (await expand.isVisible()) await expand.click()
    await expect(page.getByTestId('about')).toContainText(/Versión 0\.0\.0/)
    // Aplicar ajustes (se guardan al momento).
    await page.getByRole('radiogroup', { name: 'Zoom al navegar' }).getByRole('radio', { name: 'Lejos' }).click()
    await page.getByRole('switch', { name: /Bloquear ▶ mientras conduces/ }).click()
    await page.getByRole('radiogroup', { name: 'Tema de la interfaz' }).getByRole('radio', { name: 'Oscuro' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    let prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state)
    expect(prefs.navPrefs.navZoom).toBe(15)
    expect(prefs.navPrefs.playLock).toBe(false)
    await page.reload()
    prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state)
    expect(prefs.navPrefs.navZoom).toBe(15)
    await expect(page.locator('html')).toHaveClass(/dark/)

    await openTab(page, 'Ajustes')
    if (await expand.isVisible()) await expand.click()
    await expect(page.getByTestId('storage-stats')).toContainText('Favoritos1')
    // Borrar favoritos: pide confirmación.
    await page.getByRole('button', { name: 'Eliminar favoritos' }).click()
    await page.getByRole('group', { name: /¿Eliminar tus 1 favoritos/ }).getByRole('button', { name: 'Sí, continuar' }).click()
    await expect(page.getByTestId('storage-stats')).toContainText('Favoritos0')
    // Restablecer ajustes: también con confirmación.
    await page.getByRole('button', { name: 'Restablecer ajustes' }).click()
    await page.getByRole('group', { name: /ajustes de fábrica/ }).getByRole('button', { name: 'Sí, continuar' }).click()
    prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state)
    expect(prefs.navPrefs.navZoom).toBe(17)
    expect(prefs.navPrefs.playLock).toBe(true)
    expect(prefs.uiMode).toBe('system')
    // El perfil sigue intacto.
    expect(prefs.profile.name).toBe('Jorge')
    await expect(page.getByTestId('avatar-button')).toHaveAccessibleName('Perfil de Jorge')
  })
})
