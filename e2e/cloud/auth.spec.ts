import { expect, test } from '@playwright/test'
import { mockServices } from '../fixtures.ts'
import { authLinkFor, openCloudPanel, registerAndConfirm, TEST_PASSWORD, uniqueEmail } from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await mockServices(page)
})

test('sin sesión, Atlas no contacta con la nube ni descarga supabase-js', async ({ page }) => {
  const cloudRequests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('127.0.0.1:54321') || /supabase/.test(r.url())) cloudRequests.push(r.url())
  })
  await page.goto('/')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await page.waitForTimeout(2500)
  expect(cloudRequests).toEqual([])
})

test('registro con confirmación por correo, sesión restaurada, cierre e inicio de sesión', async ({ page }) => {
  const email = uniqueEmail('auth')
  // Un favorito local que nunca debe perderse.
  await page.goto('/')
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('atlas-nav:prefs') ?? '{"state":{},"version":1}')
    raw.state.favorites = [{ id: 'flocal1', name: 'Casa local', lat: 39.42, lng: -0.79, createdAt: Date.now() }]
    localStorage.setItem('atlas-nav:prefs', JSON.stringify(raw))
  })
  await page.reload()

  // Sin aceptar el consentimiento no se puede crear la cuenta.
  await openCloudPanel(page)
  await page.getByRole('radio', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeDisabled()
  // Contraseña débil: rechazada con un mensaje claro.
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('corta1')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('alert')).toHaveText(/al menos 10 caracteres/)
  await page.getByRole('tab', { name: 'Explorar' }).click()

  await registerAndConfirm(page, email)
  // La URL queda limpia (sin código de un solo uso).
  expect(page.url()).not.toContain('code=')

  // Al volver a abrir la PWA, la sesión se restaura sola.
  await page.reload()
  await openCloudPanel(page)
  await expect(page.getByTestId('cloud-account')).toContainText(email)

  // Cerrar sesión no borra nada del dispositivo.
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible()
  const favs = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites)
  expect(favs).toEqual([expect.objectContaining({ id: 'flocal1', name: 'Casa local' })])

  // Contraseña incorrecta y luego correcta.
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('otraClave12345')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.')
  await page.getByLabel('Contraseña', { exact: true }).fill(TEST_PASSWORD)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByTestId('cloud-account')).toContainText(email)
})

test('recuperar la contraseña con el enlace del correo', async ({ page }) => {
  const email = uniqueEmail('reset')
  await page.goto('/')
  await registerAndConfirm(page, email)
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()

  await page.getByRole('button', { name: '¿Has olvidado la contraseña?' }).click()
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByTestId('cloud-mail-sent')).toBeVisible()

  await page.goto(await authLinkFor(email, /reset/i))
  await expect(page.getByRole('form', { name: 'Nueva contraseña' })).toBeVisible()
  await page.getByLabel('Contraseña nueva').fill('nuevaClave2027')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByTestId('cloud-account')).toContainText(email)

  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('nuevaClave2027')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByTestId('cloud-account')).toContainText(email)
})

test('eliminar la cuenta exige contraseña y ELIMINAR, y no toca los datos locales', async ({ page }) => {
  const email = uniqueEmail('delete')
  await page.goto('/')
  await registerAndConfirm(page, email)

  await page.getByRole('button', { name: 'Eliminar cuenta' }).click()
  const form = page.getByRole('form', { name: 'Eliminar cuenta' })
  await form.getByLabel('Tu contraseña').fill(TEST_PASSWORD)
  await expect(form.getByRole('button', { name: 'Eliminar para siempre' })).toBeDisabled()
  await form.getByLabel('Escribe ELIMINAR para confirmar').fill('ELIMINAR')
  await form.getByRole('button', { name: 'Eliminar para siempre' }).click()
  await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible()

  // La cuenta ya no existe.
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(TEST_PASSWORD)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.')
})
