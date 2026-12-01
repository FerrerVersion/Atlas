import { describe, expect, it } from 'vitest'
import {
  describeStatus,
  grantsAccess,
  isHandledEvent,
  planForPrice,
  priceForPlan,
  shouldApply,
  timingSafeEqual,
  toSubscriptionRow,
  type StripeSubscriptionLike,
} from '../../../supabase/functions/_shared/billing'

/** Datos de prueba (no son ids reales de Stripe). */
const prices = { monthly: 'price_test_monthly', yearly: 'price_test_yearly' }
const now = Math.floor(Date.UTC(2026, 11, 1) / 1000)
const sub = (extra: Partial<StripeSubscriptionLike> = {}): StripeSubscriptionLike => ({
  id: 'sub_test1',
  customer: 'cus_test1',
  status: 'active',
  cancel_at_period_end: false,
  items: { data: [{ price: { id: prices.monthly }, current_period_start: now, current_period_end: now + 30 * 86400 }] },
  ...extra,
})

describe('planes y precios (configurables, nunca del cliente)', () => {
  it('plan ↔ precio', () => {
    expect(priceForPlan('monthly', prices)).toBe('price_test_monthly')
    expect(priceForPlan('yearly', prices)).toBe('price_test_yearly')
    expect(priceForPlan('lifetime', prices)).toBeNull()
    expect(priceForPlan('monthly', { monthly: '', yearly: '' })).toBeNull()
    expect(planForPrice('price_test_yearly', prices)).toBe('yearly')
    expect(planForPrice('price_otro', prices)).toBeNull()
  })
})

describe('suscripción de Stripe → fila', () => {
  it('copia estado, periodo y cancelación', () => {
    const row = toSubscriptionRow(sub({ cancel_at_period_end: true }), 'user-1', prices, new Date(now * 1000))!
    expect(row).toMatchObject({ id: 'sub_test1', user_id: 'user-1', stripe_customer_id: 'cus_test1', status: 'active', plan: 'monthly', cancel_at_period_end: true })
    expect(row.current_period_end).toBe(new Date((now + 30 * 86400) * 1000).toISOString())
  })
  it('un precio que no es de Atlas o un estado desconocido no generan fila (no se concede nada)', () => {
    expect(toSubscriptionRow(sub({ items: { data: [{ price: { id: 'price_ajeno' } }] } }), 'u', prices, new Date())).toBeNull()
    expect(toSubscriptionRow(sub({ status: 'inventado' }), 'u', prices, new Date())).toBeNull()
  })
  it('acepta el cliente como objeto expandido', () => {
    expect(toSubscriptionRow(sub({ customer: { id: 'cus_obj' } }), 'u', prices, new Date())!.stripe_customer_id).toBe('cus_obj')
  })
})

describe('acceso Premium por estado', () => {
  const end = (days: number) => new Date(Date.now() + days * 86400_000).toISOString()
  it.each([
    ['active', 10, true],
    ['trialing', 5, true],
    ['active', -3, false], // vencida sin renovar
    ['past_due', -1, true], // margen de 3 días
    ['past_due', -4, false],
    ['unpaid', 10, false],
    ['canceled', 10, false],
    ['incomplete', 10, false],
    ['incomplete_expired', 10, false],
    ['paused', 10, false],
  ] as const)('%s (fin del periodo en %i días) → %s', (status, days, expected) => {
    expect(grantsAccess({ status, current_period_end: end(days) })).toBe(expected)
  })
  it('cancelada al final del periodo: Premium hasta esa fecha', () => {
    expect(grantsAccess({ status: 'active', current_period_end: end(12) })).toBe(true)
    expect(describeStatus({ status: 'active', cancel_at_period_end: true, current_period_end: end(12) })).toMatch(/^Cancelada: Premium hasta el/)
  })
})

describe('webhooks: orden e idempotencia', () => {
  it('un evento antiguo que llega tarde no sobrescribe un estado más nuevo', () => {
    expect(shouldApply('2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z')).toBe(false)
    expect(shouldApply('2026-12-01T12:00:00Z', '2026-12-01T11:00:00Z')).toBe(true)
    expect(shouldApply('2026-12-01T12:00:00Z', null)).toBe(true)
  })
  it('solo se procesan los eventos previstos', () => {
    expect(isHandledEvent('invoice.payment_failed')).toBe(true)
    expect(isHandledEvent('customer.subscription.deleted')).toBe(true)
    expect(isHandledEvent('charge.refunded')).toBe(false)
  })
  it('comparación de secretos en tiempo constante', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true)
    expect(timingSafeEqual('abc', 'abd')).toBe(false)
    expect(timingSafeEqual('abc', 'abcd')).toBe(false)
  })
})
