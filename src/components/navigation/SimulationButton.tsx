import { Lock, Pause, Play } from 'lucide-react'
import { IconButton } from '@/components/ui/Button'
import { simulationBlocked } from '@/features/navigation/motion'
import { useAppStore } from '@/store/useAppStore'
import { useNavStore } from '@/store/useNavStore'

export const BLOCKED_LABEL = 'Simulación bloqueada: estás conduciendo'

/**
 * Botón ▶ de la simulación. Mientras se detecta que el usuario conduce (motion.ts) queda
 * deshabilitado con un candado: un toque accidental no puede sustituir la posición real
 * por un recorrido simulado. Con GPS insuficiente o caminando, funciona con normalidad.
 */
export function SimulationButton({ className, rally = false }: { className?: string; rally?: boolean }) {
  const simulating = useNavStore((s) => s.navigation.simulating)
  const lock = useAppStore((s) => s.navPrefs.playLock)
  const blocked = useNavStore((s) => simulationBlocked(s.motion, lock)) && !simulating
  const toggle = () => useNavStore.getState().setNavFlags({ simulating: !simulating, following: true })
  const label = blocked ? BLOCKED_LABEL : simulating ? 'Pausar simulación' : 'Simular recorrido'
  const icon = blocked ? <Lock className="h-5 w-5" /> : simulating ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />
  if (rally) {
    return (
      <button type="button" className={`rally-btn ${className ?? ''}`} aria-label={label} title={label} disabled={blocked} onClick={toggle} data-testid="sim-button">
        {icon}
      </button>
    )
  }
  return (
    <IconButton label={label} active={simulating} disabled={blocked} onClick={toggle} className={className} data-testid="sim-button">
      {icon}
    </IconButton>
  )
}
