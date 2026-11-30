import { FileBarChart, Trash2 } from 'lucide-react'
import { useNavStore } from '@/store/useNavStore'
import { useRallyStore } from '@/store/useRallyStore'

/**
 * Fuera de la navegación: un recorrido rally sin terminar (se salió de la navegación, o
 * de una visita anterior) o un informe sin guardar. Nunca se generan ni se pierden solos.
 */
export function RallyPending() {
  const session = useRallyStore((s) => s.session)
  const report = useRallyStore((s) => s.report)
  const navigating = useNavStore((s) => s.navigation.active)
  if (navigating) return null
  const s = useRallyStore.getState
  const pendingReport = report?.mode === 'new' && report.hidden
  const stopped = session?.status === 'stopped'
  if (!pendingReport && !stopped) return null
  return (
    <section
      aria-label="Recorrido rally pendiente"
      className="pointer-events-auto fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-[1100] flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900/94 py-1.5 pr-1.5 pl-4 text-sm text-white shadow-glass backdrop-blur-xl md:top-4"
      data-testid="rally-pending"
    >
      <span className="truncate">{pendingReport ? 'Informe rally sin guardar' : 'Recorrido rally sin terminar'}</span>
      <button
        type="button"
        className="flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 font-semibold hover:bg-white/20"
        onClick={() => (pendingReport ? s().showReport() : s().finish())}
      >
        <FileBarChart className="h-4 w-4" aria-hidden="true" /> Ver informe
      </button>
      <button
        type="button"
        aria-label={pendingReport ? 'Descartar el informe' : 'Descartar el recorrido'}
        className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/15"
        onClick={() => (pendingReport ? s().closeReport() : s().discardSession())}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </section>
  )
}
