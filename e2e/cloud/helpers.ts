import { expect, type Page } from '@playwright/test'

/** Mailpit de la pila local de Supabase: los correos de Auth llegan aquí, no a nadie real. */
const MAILPIT = 'http://127.0.0.1:54324/api/v1'

export const uniqueEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@atlas.test`
/** Contraseña de prueba (solo existe en la pila local). */
export const TEST_PASSWORD = 'pruebaAtlas2026'

/** Espera el último correo enviado a `to` y devuelve el primer enlace de Auth que contiene. */
export async function authLinkFor(to: string, subject?: RegExp): Promise<string> {
  let link = ''
  await expect
    .poll(
      async () => {
        const res = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${to}"`)}`)
        const { messages } = (await res.json()) as { messages: { ID: string; Subject: string }[] }
        const msg = messages.find((m) => !subject || subject.test(m.Subject))
        if (!msg) return ''
        const full = (await (await fetch(`${MAILPIT}/message/${msg.ID}`)).json()) as { HTML: string; Text: string }
        const m = (full.HTML || full.Text).match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/) ?? full.Text.match(/(https?:\/\/\S*\/auth\/v1\/verify\S*)/)
        link = m ? m[1].replace(/&amp;/g, '&') : ''
        return link
      },
      { timeout: 20_000, message: `correo de Auth para ${to}` },
    )
    .not.toBe('')
  return link
}

export async function openCloudPanel(page: Page) {
  await page.getByRole('tab', { name: 'Ajustes' }).click()
  await page.getByRole('button', { name: /Cuenta y nube/ }).click()
  await expect(page.getByTestId('cloud-panel')).toBeVisible()
}

/** Crea y confirma una cuenta desde la interfaz (como lo haría una persona). */
export async function registerAndConfirm(page: Page, email: string, password = TEST_PASSWORD) {
  await openCloudPanel(page)
  await page.getByRole('radio', { name: 'Crear cuenta' }).click()
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByTestId('cloud-mail-sent')).toBeVisible()
  await page.goto(await authLinkFor(email, /confirm/i))
  await expect(page.getByTestId('cloud-account')).toContainText(email)
}
