import { useState } from 'react'
import { Check, CreditCard, RotateCcw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Section, Segmented, Spinner } from '@/components/ui/Controls'
import { premiumPlans } from '@/features/cloud/config'
import { openBillingPortal, PREMIUM_FEATURES, restoreAccess, startCheckout, type Plan } from '@/features/cloud/premium'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore, type SubscriptionView } from '@/store/useCloudStore'
import { describeStatus } from '../../../supabase/functions/_shared/billing'

/** Ahorro del plan anual frente a 12 meses (solo si los precios mostrados son números claros). */
function yearlySaving(): number | null {
  const n = (s: string) => Number(s.replace(/[^\d,.]/g, '').replace(',', '.'))
  const m = n(premiumPlans.monthly.price)
  const y = n(premiumPlans.yearly.price)
  if (!(m > 0 && y > 0) || y >= m * 12) return null
  return Math.round((1 - y / (m * 12)) * 100)
}

function useAction() {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = (id: string, fn: () => Promise<void>) => async () => {
    if (busy) return
    setBusy(id)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido completar la operación.')
    } finally {
      setBusy(null)
    }
  }
  return { busy, error, run }
}

export function PremiumSection() {
  const subscription = useCloudStore((s) => s.subscription)
  const premium = useCloudStore((s) => s.entitlements.length > 0)
  return (
    <section id="premium" aria-label="Atlas Premium" className="scroll-mt-4">
      <Section title="Atlas Premium">{premium ? <Active sub={subscription} /> : <Offer sub={subscription} />}</Section>
    </section>
  )
}

function Active({ sub }: { sub: SubscriptionView | null }) {
  const { busy, error, run } = useAction()
  return (
    <div className="space-y-3" data-testid="premium-active">
      <div className="flex items-start gap-3 rounded-2xl bg-accent/10 p-3">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Premium activo{sub ? ` · plan ${sub.plan === 'yearly' ? 'anual' : 'mensual'}` : ''}</p>
          <p className="text-xs text-slate-600 dark:text-slate-400" data-testid="premium-status">
            {describeStatus(sub)}
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <Button size="sm" icon={busy === 'portal' ? <Spinner /> : <CreditCard className="h-3.5 w-3.5" />} onClick={run('portal', openBillingPortal)}>
        Gestionar suscripción
      </Button>
      <p className="text-xs text-slate-600 dark:text-slate-400">Cambia de plan, actualiza el método de pago, descarga facturas o cancela desde la página segura de Stripe.</p>
    </div>
  )
}

function Offer({ sub }: { sub: SubscriptionView | null }) {
  const [plan, setPlan] = useState<Plan>('yearly')
  const confirmed = useCloudStore((s) => !!s.user?.confirmed)
  const notify = useAppStore((s) => s.notify)
  const { busy, error, run } = useAction()
  const saving = yearlySaving()
  return (
    <div className="space-y-3" data-testid="premium-offer">
      {sub && (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200" data-testid="premium-status">
          {describeStatus(sub)}
        </p>
      )}
      <ul className="space-y-2">
        {PREMIUM_FEATURES.map((f) => (
          <li key={f.id} className="flex items-start gap-2 text-sm">
            <Check className={`mt-0.5 h-4 w-4 shrink-0 ${f.available ? 'text-accent' : 'text-slate-400'}`} aria-hidden="true" />
            <span>
              <span className="font-medium">{f.title}</span>
              {!f.available && <span className="ml-1 rounded bg-slate-900/5 px-1 text-[10px] text-slate-600 uppercase dark:bg-white/10 dark:text-slate-300">próximamente</span>}
              <span className="block text-xs text-slate-600 dark:text-slate-400">{f.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-600 dark:text-slate-400">Todo lo que ya usas en Atlas sigue siendo gratis y sin cuenta.</p>
      <Segmented<Plan>
        label="Plan"
        value={plan}
        onChange={setPlan}
        options={[
          { value: 'monthly', label: `${premiumPlans.monthly.price} ${premiumPlans.monthly.period}` },
          { value: 'yearly', label: `${premiumPlans.yearly.price} ${premiumPlans.yearly.period}${saving ? ` · −${saving} %` : ''}` },
        ]}
      />
      {error && (
        <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <Button variant="primary" className="w-full" disabled={!!busy || !confirmed} onClick={run('checkout', () => startCheckout(plan))}>
        {busy === 'checkout' ? <Spinner /> : 'Suscribirme'}
      </Button>
      {!confirmed && <p className="text-xs text-slate-600 dark:text-slate-400">Confirma tu correo para poder suscribirte.</p>}
      <p className="text-xs text-slate-600 dark:text-slate-400">Pago seguro en Stripe (Atlas no ve los datos de tu tarjeta). Cancela cuando quieras desde «Gestionar suscripción».</p>
      <Button
        size="sm"
        variant="ghost"
        icon={busy === 'restore' ? <Spinner /> : <RotateCcw className="h-3.5 w-3.5" />}
        onClick={run('restore', async () => {
          const ok = await restoreAccess()
          notify(ok ? '¡Atlas Premium restaurado!' : 'No hay ninguna suscripción activa en esta cuenta.', ok ? 'success' : 'info')
        })}
      >
        Restaurar acceso
      </Button>
    </div>
  )
}
