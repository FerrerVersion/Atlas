import { describe, expect, it } from 'vitest'
import { isStripeUrl } from '@/features/cloud/premium'

describe('L-2 · solo se redirige a páginas de Stripe', () => {
  it('acepta Checkout y el portal de Stripe', () => {
    expect(isStripeUrl('https://checkout.stripe.com/c/pay/cs_test_123', false)).toBe(true)
    expect(isStripeUrl('https://billing.stripe.com/p/session/test_123', false)).toBe(true)
  })
  it.each([
    'http://checkout.stripe.com/c/pay/x',
    'https://checkout.stripe.com.evil.example/c/pay/x',
    'https://evil.example/?next=https://checkout.stripe.com',
    'https://user:pass@checkout.stripe.com/x',
    'javascript:alert(1)',
    'https://checkout.stripe.test/c/pay/x',
    'no es una url',
  ])('rechaza %s', (url) => {
    expect(isStripeUrl(url, false)).toBe(false)
  })
  it('los hosts de prueba solo valen en desarrollo', () => {
    expect(isStripeUrl('https://checkout.stripe.test/c/pay/x', true)).toBe(true)
  })
})
