import { expect, test, type Page } from '@playwright/test'
import { mockServices } from '../fixtures.ts'
import { adminClient, setSubscription } from '../../src/tests/cloud-integration/localStack.ts'
import { openCloudPanel, registerAndConfirm, TEST_PASSWORD, uniqueEmail } from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await mockServices(page)
})

/** Datos locales reales de Atlas: dos favoritos, un perfil y un recorrido Rally guardado. */
async function seedLocalData(page: Page) {
  await page.evaluate(() => {
    const now = Date.now()
    const raw = JSON.parse(localStorage.getItem('atlas-nav:prefs') ?? '{"state":{},"version":1}')
    raw.state.favorites = [
      { id: 'fcasa', name: 'Casa', lat: 39.4189, lng: -0.7909, createdAt: now, updatedAt: now },
      { id: 'ftrabajo', name: 'Trabajo', lat: 39.47, lng: -0.376, createdAt: now, updatedAt: now },
    ]
    raw.state.profile = { id: 'ulocal1', name: 'Ana', createdAt: now, updatedAt: now, hasPhoto: false }
    localStorage.setItem('atlas-nav:prefs', JSON.stringify(raw))
  })
  await page.reload()
  await page.evaluate(async () => {
    const { saveTrip } = await import(/* @vite-ignore */ '/src/features/rally/tripStore.ts' as string)
    const { SPEED_BINS } = await import(/* @vite-ignore */ '/src/features/rally/config.ts' as string)
    const start = Date.parse('2026-11-29T08:00:00Z')
    await saveTrip({
      v: 1, id: 'tlocal1', name: 'Buñol – Valencia', createdAt: start + 3.6e6, updatedAt: start + 3.6e6, bins: [...SPEED_BINS],
      stats: {
        startedAt: start, endedAt: start + 3.6e6, duration: 3.6e6, movingMs: 3.3e6, stoppedMs: 3e5, gapMs: 0, distance: 40123,
        avgKmh: 40.1, movingAvgKmh: 43.8, maxKmh: 104.2,
        profile: SPEED_BINS.map((bin: unknown, i: number) => ({ bin, ms: i === 0 ? 2e6 : i === 1 ? 1.3e6 : 0, percent: i === 0 ? 60.6 : i === 1 ? 39.4 : 0 })),
        quality: 'good', limits: [], totalSamples: 3600, validSamples: 3580,
        start: [39.4189, -0.7909], end: [39.47, -0.376],
        track: [[39.4189, -0.7909, 0, 0], [39.44, -0.6, 1, 0], [39.47, -0.376, 0, 0]],
      },
    })
  })
}

test('migración: vista previa, subida, comprobación y un segundo dispositivo recibe todo', async ({ page, browser }) => {
  const email = uniqueEmail('migra')
  await page.goto('/')
  await seedLocalData(page)
  await registerAndConfirm(page, email)

  // Sin Premium: la sincronización no se ofrece (y nada se sube).
  await expect(page.getByTestId('sync-premium-only')).toBeVisible()

  // Premium concedido por el servidor (lo que haría el webhook de Stripe).
  const { data: users } = await adminClient().auth.admin.listUsers({ perPage: 1000 })
  const userId = users.users.find((u) => u.email === email)!.id
  await setSubscription(userId, 'active')
  await page.reload()
  await openCloudPanel(page)

  await page.getByRole('button', { name: 'Activar sincronización' }).click()
  const preview = page.getByTestId('sync-preview')
  await expect(preview).toContainText('2 favoritos')
  await expect(preview).toContainText('1 recorrido')
  await expect(preview).toContainText('Ana')
  await page.getByRole('button', { name: 'Subir y activar' }).click()
  await expect(page.getByTestId('sync-status')).toContainText('Al día', { timeout: 20_000 })

  await page.getByRole('button', { name: 'Comprobar la nube' }).click()
  await expect(page.getByTestId('sync-verify')).toHaveText(/Comprobado: 2\/2 favoritos y 1\/1 recorridos/)

  // Lo local sigue intacto.
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites.map((f: { id: string }) => f.id))
  expect(local.sort()).toEqual(['fcasa', 'ftrabajo'])

  // Segundo dispositivo (navegador limpio): inicia sesión, activa la sincronización y lo recibe todo.
  const other = await browser.newContext({ serviceWorkers: 'block', permissions: ['geolocation'], geolocation: { latitude: 39.4189, longitude: -0.7909 } })
  const p2 = await other.newPage()
  await mockServices(p2)
  await p2.goto('/')
  await openCloudPanel(p2)
  await p2.getByLabel('Correo electrónico').fill(email)
  await p2.getByLabel('Contraseña', { exact: true }).fill(TEST_PASSWORD)
  await p2.getByRole('button', { name: 'Iniciar sesión' }).click()
  await p2.getByRole('button', { name: 'Activar sincronización' }).click()
  await expect(p2.getByTestId('sync-preview')).toContainText('0 favoritos')
  await p2.getByRole('button', { name: 'Subir y activar' }).click()
  await expect(p2.getByTestId('sync-status')).toContainText('Al día', { timeout: 20_000 })

  const favs2 = await p2.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites.map((f: { name: string }) => f.name))
  expect(favs2.sort()).toEqual(['Casa', 'Trabajo'])
  const trip2 = await p2.evaluate(async () => (await import(/* @vite-ignore */ '/src/features/rally/tripStore.ts' as string)).getTrip('tlocal1'))
  expect(trip2?.name).toBe('Buñol – Valencia')
  expect(trip2?.stats.track).toHaveLength(3)
  expect(trip2?.bins.at(-1)?.to).toBe(Infinity)
  const profile2 = await p2.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.profile?.name)
  expect(profile2).toBe('Ana')

  // Un cambio en el segundo dispositivo llega al primero.
  await p2.evaluate(async () => {
    const { useAppStore } = await import(/* @vite-ignore */ '/src/store/useAppStore.ts' as string)
    useAppStore.getState().addFavorite({ name: 'Gimnasio', lat: 39.45, lng: -0.5 })
  })
  await expect(p2.getByTestId('sync-status')).toContainText('Al día', { timeout: 20_000 })
  await expect.poll(async () => (await adminClient().from('favorites').select('name').eq('user_id', userId).eq('name', 'Gimnasio')).data?.length, { timeout: 15_000 }).toBe(1)
  await page.getByRole('button', { name: 'Sincronizar ahora' }).click()
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('atlas-nav:prefs')!).state.favorites.map((f: { name: string }) => f.name).sort()), { timeout: 15_000 })
    .toEqual(['Casa', 'Gimnasio', 'Trabajo'])
  await other.close()
})

test('durante una navegación no se sincroniza: los cambios esperan a que termine', async ({ page }) => {
  const email = uniqueEmail('nav')
  await page.goto('/')
  await registerAndConfirm(page, email)
  const { data: users } = await adminClient().auth.admin.listUsers({ perPage: 1000 })
  const userId = users.users.find((u) => u.email === email)!.id
  await setSubscription(userId, 'active')
  await page.reload()
  await openCloudPanel(page)
  await page.getByRole('button', { name: 'Activar sincronización' }).click()
  await page.getByRole('button', { name: 'Subir y activar' }).click()
  await expect(page.getByTestId('sync-status')).toContainText('Al día', { timeout: 20_000 })

  // Navegación en curso (estado real de la app) y un favorito nuevo.
  await page.evaluate(async () => {
    const { useNavStore } = await import(/* @vite-ignore */ '/src/store/useNavStore.ts' as string)
    const { useAppStore } = await import(/* @vite-ignore */ '/src/store/useAppStore.ts' as string)
    useNavStore.setState((s: { navigation: object }) => ({ navigation: { ...s.navigation, active: true } }))
    useAppStore.getState().addFavorite({ name: 'Durante la ruta', lat: 39.4, lng: -0.7 })
  })
  await page.waitForTimeout(6_000)
  const during = await adminClient().from('favorites').select('name').eq('user_id', userId)
  expect(during.data).toEqual([])

  // Termina la navegación → se sube enseguida.
  await page.evaluate(async () => {
    const { useNavStore } = await import(/* @vite-ignore */ '/src/store/useNavStore.ts' as string)
    useNavStore.getState().stopNavigation()
  })
  await expect.poll(async () => (await adminClient().from('favorites').select('name').eq('user_id', userId)).data?.map((r) => r.name), { timeout: 20_000 }).toEqual(['Durante la ruta'])
})
