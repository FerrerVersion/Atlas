import { useEffect, useState } from 'react'
import { CloudUpload, FileDown } from 'lucide-react'
import { Avatar } from '@/components/profile/Avatar'
import { Button } from '@/components/ui/Button'
import { Section, Spinner } from '@/components/ui/Controls'
import { getSupabase } from '@/features/cloud/client'
import { exportMyCloudData } from '@/features/cloud/privacy'
import { uploadProfile } from '@/features/cloud/sync/engine'
import { loadAvatar } from '@/features/profile/avatarStore'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore } from '@/store/useCloudStore'

/**
 * Perfil en la nube. El perfil LOCAL sigue siendo la identidad de Atlas en este dispositivo:
 * aquí solo se ve si hay una copia en la nube y se puede subir (también sin Premium).
 */
export function CloudProfileSection() {
  const profile = useAppStore((s) => s.profile)
  const user = useCloudStore((s) => s.user)!
  const [cloud, setCloud] = useState<{ name: string; photo: boolean } | null | 'loading'>('loading')
  const [busy, setBusy] = useState(false)
  const notify = useAppStore((s) => s.notify)

  const fetchCloud = async () => {
    const sb = await getSupabase()
    const { data } = await sb.from('profiles').select('display_name, avatar_path').eq('user_id', user.id).maybeSingle()
    return data ? { name: data.display_name as string, photo: !!data.avatar_path } : null
  }
  const load = async () => setCloud(await fetchCloud().catch(() => null))
  useEffect(() => {
    let alive = true
    fetchCloud()
      .catch(() => null)
      .then((c) => alive && setCloud(c))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id])

  return (
    <Section title="Perfil en la nube">
      <div className="flex items-center gap-3 rounded-2xl bg-slate-900/5 p-3 dark:bg-white/5" data-testid="cloud-profile">
        <Avatar size={44} />
        <span className="min-w-0 flex-1 text-sm">
          <span className="block truncate font-semibold">{profile ? profile.name : 'Sin perfil local'}</span>
          <span className="block text-xs text-slate-600 dark:text-slate-400">
            {cloud === 'loading' ? 'Comprobando…' : cloud ? `En la nube: ${cloud.name}${cloud.photo ? ' · con foto' : ''}` : 'Aún no está en la nube'}
          </span>
        </span>
      </div>
      {profile ? (
        <Button
          size="sm"
          icon={busy ? <Spinner /> : <CloudUpload className="h-3.5 w-3.5" />}
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              const photo = profile.hasPhoto ? await loadAvatar() : null
              await uploadProfile(await getSupabase(), user.id, profile, photo?.status === 'ok' ? photo.blob : null)
              await load()
              notify('Perfil guardado en la nube.', 'success')
            } catch {
              notify('No se ha podido subir el perfil. Inténtalo más tarde.', 'error')
            } finally {
              setBusy(false)
            }
          }}
        >
          {cloud && cloud !== 'loading' ? 'Actualizar perfil en la nube' : 'Subir mi perfil'}
        </Button>
      ) : (
        <p className="text-xs text-slate-600 dark:text-slate-400">Crea un perfil en Ajustes → Perfil para poder subirlo.</p>
      )}
    </Section>
  )
}

/** Privacidad: qué se guarda, exportación de datos y qué pasa si Premium termina. */
export function PrivacySection() {
  const [busy, setBusy] = useState(false)
  const notify = useAppStore((s) => s.notify)
  return (
    <Section title="Privacidad y datos">
      <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
        <li>En la nube solo se guarda lo que eliges sincronizar. Los trazados van en archivos privados que solo tú puedes leer.</li>
        <li>Si Premium termina, la sincronización se pausa y lo que ya está en la nube se conserva: puedes verlo, exportarlo o borrarlo. Nada se borra de tus dispositivos.</li>
        <li>Lo que borras en la nube se elimina del todo a los 30 días. Al eliminar la cuenta se borra todo al momento.</li>
        <li>Los pagos los gestiona Stripe: Atlas no guarda datos de tarjetas.</li>
      </ul>
      <Button
        size="sm"
        icon={busy ? <Spinner /> : <FileDown className="h-3.5 w-3.5" />}
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await exportMyCloudData()
            notify('Datos exportados.', 'success')
          } catch (e) {
            notify(e instanceof Error ? e.message : 'No se han podido exportar los datos.', 'error')
          } finally {
            setBusy(false)
          }
        }}
      >
        Descargar mis datos de la nube
      </Button>
    </Section>
  )
}
