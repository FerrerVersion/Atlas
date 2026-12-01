import { createHmac } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { mockServices } from '../fixtures.ts'
import { adminClient } from '../../src/tests/cloud-integration/localStack.ts'
import { openCloudPanel, registerAndConfirm, TEST_PASSWORD, uniqueEmail } from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await mockServices(page)
})

/** Código TOTP (RFC 6238), como la app de autenticación del usuario. */
function totp(secret: string, at = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)))
  const h = createHmac('sha1', key).update(counter).digest()
  const o = h[h.length - 1] & 0xf
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000)).padStart(6, '0')
}

test('verificación en dos pasos: activar, iniciar sesión con código y desactivar', async ({ page }) => {
  const email = uniqueEmail('mfa')
  await page.goto('/')
  await registerAndConfirm(page, email)

  await page.getByTestId('cloud-security').locator('summary').click()
  await page.getByRole('button', { name: 'Activar verificación en dos pasos' }).click()
  await expect(page.getByRole('img', { name: 'Código QR para la app de autenticación' })).toBeVisible()
  const secret = (await page.getByTestId('mfa-secret').textContent())!.trim()
  await page.getByLabel('Código de la app').fill(totp(secret))
  await page.getByRole('button', { name: 'Activar', exact: true }).click()
  await expect(page.getByTestId('mfa-on')).toBeVisible()

  // Nuevo inicio de sesión: la contraseña sola no basta.
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(TEST_PASSWORD)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page.getByRole('form', { name: 'Código de verificación' })).toBeVisible()
  await expect(page.getByTestId('cloud-account')).toHaveCount(0)
  await page.getByLabel('Código', { exact: true }).fill('000000' === totp(secret) ? '111111' : '000000')
  await page.getByRole('button', { name: 'Verificar' }).click()
  await expect(page.getByRole('alert')).toHaveText('Código incorrecto o caducado.')
  await page.getByLabel('Código', { exact: true }).fill(totp(secret))
  await page.getByRole('button', { name: 'Verificar' }).click()
  await expect(page.getByTestId('cloud-account')).toContainText(email)

  await page.getByTestId('cloud-security').locator('summary').click()
  await page.getByRole('button', { name: 'Desactivar verificación en dos pasos' }).click()
  await expect(page.getByRole('button', { name: 'Activar verificación en dos pasos' })).toBeVisible()
})

test('dispositivo compartido: «cerrar sesión y borrar» deja el dispositivo limpio sin tocar la nube', async ({ page }) => {
  const email = uniqueEmail('wipe')
  await page.goto('/')
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('atlas-nav:prefs') ?? '{"state":{},"version":1}')
    raw.state.favorites = [{ id: 'fcasa', name: 'Casa', lat: 39.42, lng: -0.79, createdAt: 1, updatedAt: 1 }]
    raw.state.profile = { id: 'ulocal', name: 'Ana', createdAt: 1, updatedAt: 1, hasPhoto: false }
    raw.state.history = [{ id: 'h1', name: 'Valencia', lat: 39.47, lng: -0.37 }]
    localStorage.setItem('atlas-nav:prefs', JSON.stringify(raw))
  })
  await page.reload()
  await registerAndConfirm(page, email)
  const { data: users } = await adminClient().auth.admin.listUsers({ perPage: 1000 })
  const userId = users.users.find((u) => u.email === email)!.id
  await adminClient().from('profiles').insert({ user_id: userId, display_name: 'Ana' })

  await page.getByTestId('cloud-security').locator('summary').click()
  await page.getByRole('button', { name: 'Cerrar sesión y borrar los datos de este dispositivo' }).click()
  await page.getByRole('button', { name: 'Cerrar sesión y borrar' }).click()
  await expect(page.getByText('Sesión cerrada y datos borrados de este dispositivo.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible()

  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state)
  expect(state.favorites).toEqual([])
  expect(state.history).toEqual([])
  expect(state.profile).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('atlas-cloud:auth'))).toBeNull()
  // La nube no se ha tocado.
  expect((await adminClient().from('profiles').select('display_name').eq('user_id', userId)).data).toEqual([{ display_name: 'Ana' }])
  await openCloudPanel(page)
})
