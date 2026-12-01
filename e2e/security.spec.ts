import { expect, test } from '@playwright/test'
import { mockServices } from './fixtures.ts'

/** Controles de seguridad del frontend, sobre la compilación real (con su CSP). */
test.beforeEach(async ({ page }) => {
  await mockServices(page)
})

test('la app publicada lleva CSP estricta y política de Referer', async ({ page }) => {
  await page.goto('/')
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toContain("script-src 'self'")
  expect(csp).toContain("object-src 'none'")
  expect(csp).not.toContain('unsafe-eval')
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'strict-origin-when-cross-origin')
})

test('uso normal sin ninguna violación de la CSP', async ({ page }) => {
  const violations: string[] = []
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => ((window as unknown as { __csp: string[] }).__csp ??= []).push(`${e.violatedDirective} ${e.blockedURI}`))
  })
  page.on('console', (m) => /Content Security Policy/i.test(m.text()) && violations.push(m.text()))
  await page.goto('/')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  for (const t of ['Ruta', 'Estilos', 'Guardado', 'Ajustes', 'Explorar']) await page.getByRole('tab', { name: t }).click()
  await page.getByRole('combobox', { name: 'Buscar un lugar' }).fill('Buñol')
  await expect(page.getByRole('option').first()).toBeVisible()
  const fromEvents = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])
  expect([...violations, ...fromEvents]).toEqual([])
})

test('un script inyectado en la página no se ejecuta (CSP)', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const s = document.createElement('script')
    s.textContent = 'window.__pwned = true'
    document.body.appendChild(s)
  })
  expect(await page.evaluate(() => (window as unknown as { __pwned?: boolean }).__pwned)).toBeUndefined()
})

test('anti-clickjacking: dentro de un iframe de otra web, Atlas no muestra su interfaz', async ({ page, baseURL }) => {
  // Página «atacante» (sin navegar antes: Chrome no deja a un about:blank navegado cargar localhost).
  await page.setContent(`<iframe src="${baseURL}/" style="width:900px;height:700px"></iframe>`)
  const frame = page.frameLocator('iframe')
  await expect(frame.getByRole('alert')).toContainText('Atlas no funciona dentro de otras páginas')
  await expect(frame.getByRole('combobox', { name: 'Buscar un lugar' })).toHaveCount(0)
  await expect(frame.getByRole('link', { name: 'Abrir Atlas en su propia ventana' })).toHaveAttribute('target', '_top')
})

test('XSS almacenado: HTML en el nombre de un favorito se muestra como texto y no se ejecuta', async ({ page }) => {
  const payload = '<img src=x onerror="window.__xss=1">'
  await page.goto('/')
  await page.evaluate((name) => {
    const raw = JSON.parse(localStorage.getItem('atlas-nav:prefs') ?? '{"state":{},"version":1}')
    raw.state.favorites = [{ id: 'fxss', name, lat: 39.4189, lng: -0.7909, createdAt: 1, updatedAt: 1 }]
    raw.state.lastView = { lat: 39.4189, lng: -0.7909, zoom: 17 }
    localStorage.setItem('atlas-nav:prefs', JSON.stringify(raw))
  }, payload.slice(0, 40))
  await page.reload()
  await page.getByRole('tab', { name: 'Guardado' }).click()
  await expect(page.getByText(payload.slice(0, 40)).first()).toBeVisible()
  await page.waitForTimeout(800)
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
  expect(await page.locator('img[src="x"]').count()).toBe(0)
})
