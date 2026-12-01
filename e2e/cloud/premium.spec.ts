import { expect, test, type Page } from '@playwright/test'
import { mockServices } from '../fixtures.ts'
import { adminClient, stack } from '../../src/tests/cloud-integration/localStack.ts'
import { event, FakeStripe, localWebhookSecret, signEvent } from '../../src/tests/cloud-integration/fakeStripe.ts'
import { openCloudPanel, registerAndConfirm, uniqueEmail } from './helpers.ts'

/**
 * Compra de Premium de principio a fin con las Edge Functions reales y un Stripe de pruebas
 * (validado por stripe-mock). Ningún pago real: la página de pago de Stripe se sustituye.
 */
const stripe = new FakeStripe()
test.beforeAll(async () => {
  await stripe.start()
})
test.afterAll(async () => {
  await stripe.stop()
})
test.beforeEach(async ({ page }) => {
  await mockServices(page)
  // «Páginas de Stripe» de prueba (Checkout y portal): nunca se sale a Stripe real.
  await page.route(/^https:\/\/(checkout|billing)\.stripe\.test\//, (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Stripe (prueba)</h1>' }))
})

async function webhook(evt: unknown) {
  const payload = JSON.stringify(evt)
  const res = await fetch(`${stack().functions}/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signEvent(payload, localWebhookSecret()) },
    body: payload,
  })
  expect(res.status).toBe(200)
}

async function seedTrip(page: Page) {
  await page.evaluate(async () => {
    const { saveTrip } = await import(/* @vite-ignore */ '/src/features/rally/tripStore.ts' as string)
    const { SPEED_BINS } = await import(/* @vite-ignore */ '/src/features/rally/config.ts' as string)
    const start = Date.parse('2026-11-29T08:00:00Z')
    await saveTrip({
      v: 1, id: 'tgpx', name: 'Ruta GPX', createdAt: start, updatedAt: start, bins: [...SPEED_BINS],
      stats: {
        startedAt: start, endedAt: start + 6e5, duration: 6e5, movingMs: 6e5, stoppedMs: 0, gapMs: 0, distance: 5000,
        avgKmh: 30, movingAvgKmh: 30, maxKmh: 50, profile: null, quality: 'limited', limits: [], totalSamples: 10, validSamples: 10,
        start: [39.4189, -0.7909], end: [39.43, -0.78], track: [[39.4189, -0.7909, 0, 0], [39.43, -0.78, 0, 0]],
      },
    })
  })
}

async function openTripReport(page: Page) {
  await page.getByRole('tab', { name: 'Guardado' }).click()
  await page.getByRole('button', { name: 'Abrir el informe de Ruta GPX' }).first().click()
}

test('Premium: precios de la configuración, pago en Stripe, activación SOLO por webhook, portal y GPX', async ({ page }) => {
  const email = uniqueEmail('premium')
  await page.goto('/')
  await seedTrip(page)
  await registerAndConfirm(page, email)

  // GPX sin Premium: se explica, no se descarga.
  await openTripReport(page)
  await page.getByRole('button', { name: 'Exportar GPX' }).click()
  await expect(page.getByTestId('gpx-premium')).toContainText('Atlas Premium')
  await page.getByRole('button', { name: 'Ver Premium' }).click()

  // Oferta con los precios configurados (no escritos en el componente).
  const offer = page.getByTestId('premium-offer')
  await expect(offer.getByRole('radio', { name: '3,99 € al mes' })).toBeVisible()
  await expect(offer.getByRole('radio', { name: /29,99 € al año · −37 %/ })).toBeVisible()
  await offer.getByRole('radio', { name: '3,99 € al mes' }).click()
  await offer.getByRole('button', { name: 'Suscribirme' }).click()
  await page.waitForURL(/checkout\.stripe\.test/)
  const session = stripe.requests.find((r) => r.path === '/v1/checkout/sessions')!
  expect(session.params.get('line_items[0][price]')).toBe('price_atlas_monthly_test')

  // El usuario «vuelve» de Stripe ANTES de que llegue el webhook: no hay Premium todavía.
  const { data: users } = await adminClient().auth.admin.listUsers({ perPage: 1000 })
  const userId = users.users.find((u) => u.email === email)!.id
  const { data: cust } = await adminClient().schema('billing').from('billing_customers').select('stripe_customer_id').eq('user_id', userId).single()
  await page.goto('/?premium=checkout#premium')
  await expect(page.getByText('Comprobando el pago con Stripe…')).toBeVisible()
  await page.waitForTimeout(3500)
  await expect(page.getByTestId('premium-offer')).toBeVisible()

  // Llega el webhook firmado → el servidor concede Premium → la app lo ve sola.
  const sub = stripe.addSub(cust!.stripe_customer_id, { metadata: { user_id: userId } })
  await webhook(event('checkout.session.completed', { id: 'cs_test_e2e', mode: 'subscription', subscription: sub.id, customer: sub.customer }))
  await expect(page.getByText('¡Atlas Premium activado!')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('premium-active')).toContainText('Premium activo · plan mensual')
  await expect(page.getByTestId('premium-status')).toContainText(/Activa · se renueva el/)

  // GPX con Premium: se descarga un GPX válido.
  await openTripReport(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar GPX' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('atlas-ruta-gpx-2026-11-29.gpx')
  const gpx = await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString())
  expect(gpx).toContain('<trkpt lat="39.418900" lon="-0.790900"/>')
  await page.locator('.trip-actions').getByRole('button', { name: 'Cerrar' }).click()

  // Portal de Stripe para gestionar o cancelar.
  await openCloudPanel(page)
  await page.getByRole('button', { name: 'Gestionar suscripción' }).click()
  await page.waitForURL(/billing\.stripe\.test/)

  // Cancelación al final del periodo (desde el portal) → la app lo refleja.
  sub.cancelAtPeriodEnd = true
  await webhook(event('customer.subscription.updated', { id: sub.id }))
  // El enlace #premium abre solo el panel de la cuenta al arrancar: se espera a la app
  // (pulsar «Ajustes» a la vez competía con ella en máquinas lentas, como las de CI).
  await page.goto('/#premium')
  await expect(page.getByTestId('cloud-panel')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('premium-status')).toContainText(/Cancelada: Premium hasta el/)
})
