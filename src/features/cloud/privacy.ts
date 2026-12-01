import { deleteAvatar } from '@/features/profile/avatarStore'
import { clearDraft, deleteAllTrips } from '@/features/rally/tripStore'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore } from '@/store/useCloudStore'
import { signOut } from './auth'
import { getSupabase } from './client'

/**
 * Exportación de datos personales (RGPD, portabilidad): todo lo que hay en la nube de este
 * usuario en un JSON, más las rutas de sus archivos. Se genera en el servidor con SUS
 * permisos (RLS) y se descarga en su dispositivo.
 */
export async function exportMyCloudData(): Promise<void> {
  const sb = await getSupabase()
  const { data, error } = await sb.rpc('export_my_data')
  if (error) throw new Error('No se han podido exportar los datos. Inténtalo de nuevo.')
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `atlas-mis-datos-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * «Cerrar sesión y borrar los datos de este dispositivo» (dispositivos compartidos, M-2).
 * Orden: 1) se apaga la sincronización (ningún borrado local llega a la nube); 2) se borran
 * del dispositivo los datos personales; 3) se cierra la sesión. Así la interfaz solo muestra
 * «sesión cerrada» cuando ya no queda nada (si se cierra la pestaña antes, la sesión sigue
 * abierta y se puede repetir). Datos borrados: favoritos,
 * recorridos (y el que esté a medias), perfil, foto, historial de búsqueda, estado de
 * sincronización y permisos guardados. La nube no se toca. Los ajustes visuales se quedan.
 */
export async function signOutAndWipe(): Promise<void> {
  const user = useCloudStore.getState().user
  useCloudStore.getState().setSync({ enabled: false, running: false, pending: 0, error: null, conflicts: [] })
  if (user) {
    const { forgetSyncState } = await import('./sync/controller')
    await forgetSyncState(user.id)
    useCloudStore.setState((s) => ({ migratedFor: s.migratedFor.filter((id) => id !== user.id), cachedEntitlements: null }))
  }
  await wipeLocalPersonalData()
  await signOut().catch(() => undefined)
}

export async function wipeLocalPersonalData(): Promise<void> {
  useAppStore.setState({ favorites: [], history: [], profile: null })
  await Promise.all([deleteAllTrips(), deleteAvatar().catch(() => undefined)])
  await clearDraft()
  try {
    localStorage.removeItem('atlas-cloud:settings-at')
  } catch {
    /* sin almacenamiento */
  }
}
