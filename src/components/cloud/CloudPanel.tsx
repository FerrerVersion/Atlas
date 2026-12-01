import { useEffect } from 'react'
import { ArrowLeft, CloudOff, ShieldCheck } from 'lucide-react'
import { Spinner } from '@/components/ui/Controls'
import { startCloud } from '@/features/cloud/auth'
import { consumeFocus } from '@/features/cloud/boot'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore } from '@/store/useCloudStore'
import { AccountSection } from './AccountSection'
import { PremiumSection } from './PremiumSection'
import { CloudProfileSection, PrivacySection } from './ProfileAndPrivacy'
import { SyncSection } from './SyncSection'

/**
 * Cuenta y nube (opcional). Todo Atlas funciona sin esto: la cuenta solo añade copia en la
 * nube y Premium. Nada se sube sin que el usuario lo active.
 */
export function CloudPanel() {
  const status = useCloudStore((s) => s.status)
  const signedIn = useCloudStore((s) => !!s.user && !s.recovery)
  useEffect(() => {
    void startCloud()
  }, [])
  // Vuelta del pago o enlace «#premium»: se lleva la vista a Premium.
  useEffect(() => {
    if (signedIn && consumeFocus() === 'premium') requestAnimationFrame(() => document.getElementById('premium')?.scrollIntoView({ block: 'start' }))
  }, [signedIn])

  return (
    <div className="space-y-6" data-testid="cloud-panel">
      <button
        type="button"
        onClick={() => useAppStore.getState().setPanelTab('settings')}
        className="focus-ring -ml-1 inline-flex items-center gap-1 rounded-lg px-1 py-0.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Ajustes
      </button>
      <header className="space-y-1">
        <h2 className="text-lg font-semibold">Cuenta y nube</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">Opcional. Sin cuenta, Atlas funciona igual y tus datos se quedan en este dispositivo.</p>
      </header>

      {status === 'off' ? (
        <div className="flex items-start gap-3 rounded-2xl bg-slate-900/5 p-4 text-sm dark:bg-white/5" data-testid="cloud-off">
          <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          <p>Atlas Cloud no está disponible en esta versión. Todo lo demás sigue funcionando sin conexión.</p>
        </div>
      ) : status === 'idle' || status === 'loading' ? (
        <Spinner className="mx-auto my-8 block h-5 w-5 text-slate-400" />
      ) : (
        <>
          <AccountSection />
          {signedIn && (
            <>
              <CloudProfileSection />
              <SyncSection />
              <PremiumSection />
              <PrivacySection />
            </>
          )}
        </>
      )}

      <p className="flex items-start gap-2 rounded-xl bg-slate-900/5 px-3 py-2 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Cerrar sesión o eliminar la cuenta nunca borra los datos de este dispositivo.
      </p>
    </div>
  )
}
