import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, CloudUpload, RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Section, Spinner, Toggle } from '@/components/ui/Controls'
import { disableSync, enableSync, previewLocal, verifyCloud, type LocalPreview, type Verification } from '@/features/cloud/sync/migration'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore, type SyncKind } from '@/store/useCloudStore'

const KIND_LABELS: Record<SyncKind, string> = {
  favorites: 'Favoritos',
  rally: 'Recorridos Rally (con su trazado)',
  settings: 'Ajustes',
  profile: 'Perfil (nombre y foto)',
}

const mb = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} kB` : `${(b / 1024 / 1024).toFixed(1)} MB`)
const timeText = (t: number) => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function SyncSection() {
  const enabled = useCloudStore((s) => s.sync.enabled)
  const canSync = useCloudStore((s) => s.entitlements.includes('cloud_sync'))
  if (!canSync && !enabled) {
    return (
      <Section title="Sincronización">
        <div className="flex items-start gap-3 rounded-2xl bg-slate-900/5 p-3 text-sm dark:bg-white/5" data-testid="sync-premium-only">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          <p>
            La copia en la nube de favoritos, recorridos y ajustes es parte de <strong>Atlas Premium</strong>. Sin Premium todo sigue guardándose en este dispositivo, como
            siempre.
          </p>
        </div>
      </Section>
    )
  }
  return <Section title="Sincronización">{enabled ? <SyncStatus /> : <EnableSync />}</Section>
}

function EnableSync() {
  const [preview, setPreview] = useState<LocalPreview | null>(null)
  const [kinds, setKinds] = useState<Record<SyncKind, boolean>>(() => useCloudStore.getState().sync.prefs)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (open) void previewLocal().then(setPreview)
  }, [open])

  if (!open) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-slate-600 dark:text-slate-400">Guarda una copia de tus datos en la nube y tenlos en todos tus dispositivos.</p>
        <Button variant="primary" icon={<CloudUpload className="h-4 w-4" />} onClick={() => setOpen(true)}>
          Activar sincronización
        </Button>
      </div>
    )
  }
  if (!preview) return <Spinner className="mx-auto my-4 block h-5 w-5 text-slate-400" />

  const counts: Record<SyncKind, string> = {
    favorites: `${preview.favorites} ${preview.favorites === 1 ? 'favorito' : 'favoritos'}`,
    rally: `${preview.trips} ${preview.trips === 1 ? 'recorrido' : 'recorridos'}${preview.trips ? ` · ${mb(preview.tripBytes)}` : ''}`,
    settings: 'Tema, modo, navegación y Rally',
    profile: preview.profileName ? `${preview.profileName}${preview.hasPhoto ? ' · con foto' : ''}` : 'Sin perfil local',
  }
  return (
    <div className="space-y-3" data-testid="sync-preview" role="group" aria-label="Datos de este dispositivo">
      <p className="text-sm">Esto es lo que hay en este dispositivo. Elige qué subir:</p>
      <ul className="divide-y divide-slate-900/5 rounded-2xl bg-slate-900/5 px-3 dark:divide-white/5 dark:bg-white/5">
        {(Object.keys(KIND_LABELS) as SyncKind[]).map((k) => (
          <li key={k}>
            <Toggle label={KIND_LABELS[k]} description={counts[k]} checked={kinds[k]} onChange={(v) => setKinds({ ...kinds, [k]: v })} />
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Nada se borra de este dispositivo. Si ya tienes datos en la nube de otro dispositivo, se combinan: no se duplican y, si algo cambió en los dos, se queda el cambio más
        reciente.
      </p>
      {error && (
        <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <Button
          variant="primary"
          disabled={busy || !Object.values(kinds).some(Boolean)}
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              await enableSync(kinds)
            } catch (e) {
              setError(e instanceof Error ? e.message : 'No se ha podido activar.')
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? <Spinner /> : 'Subir y activar'}
        </Button>
      </div>
    </div>
  )
}

function SyncStatus() {
  const sync = useCloudStore((s) => s.sync)
  const notify = useAppStore((s) => s.notify)
  const [check, setCheck] = useState<Verification | 'busy' | null>(null)

  const status = sync.running
    ? { icon: <Spinner className="h-4 w-4" />, text: sync.pending ? `Sincronizando… (${sync.pending} pendientes)` : 'Sincronizando…' }
    : sync.error
      ? { icon: <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />, text: sync.error }
      : sync.pending
        ? { icon: <RefreshCw className="h-4 w-4" aria-hidden="true" />, text: `${sync.pending} cambios esperando para subir` }
        : { icon: <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />, text: sync.lastSyncAt ? `Al día · ${timeText(sync.lastSyncAt)}` : 'Preparando la primera sincronización…' }

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 rounded-2xl bg-slate-900/5 px-3 py-2.5 text-sm dark:bg-white/5" role="status" data-testid="sync-status">
        {status.icon}
        <span className="min-w-0 flex-1">{status.text}</span>
      </p>
      {sync.conflicts.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200" aria-label="Avisos de la sincronización">
          {sync.conflicts.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          icon={<RefreshCw className="h-3.5 w-3.5" />}
          disabled={sync.running}
          onClick={() => void import('@/features/cloud/sync/controller').then((m) => m.syncNow())}
        >
          Sincronizar ahora
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={check === 'busy'}
          onClick={async () => {
            setCheck('busy')
            try {
              setCheck(await verifyCloud())
            } catch {
              setCheck(null)
              notify('No se ha podido comprobar la nube ahora.', 'error')
            }
          }}
        >
          Comprobar la nube
        </Button>
      </div>
      {check && check !== 'busy' && (
        <p className={`text-xs ${check.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-200'}`} data-testid="sync-verify">
          {check.ok ? 'Comprobado: ' : 'Aún no coincide (se completará en la próxima sincronización): '}
          {check.favorites.cloud}/{check.favorites.local} favoritos y {check.trips.cloud}/{check.trips.local} recorridos de este dispositivo están en la nube.
        </p>
      )}
      <details className="rounded-xl bg-slate-900/5 px-3 py-1 dark:bg-white/5">
        <summary className="cursor-pointer py-1.5 text-xs font-medium">Qué se sincroniza</summary>
        {(Object.keys(KIND_LABELS) as SyncKind[]).map((k) => (
          <Toggle key={k} label={KIND_LABELS[k]} checked={sync.prefs[k]} onChange={(v) => useCloudStore.getState().setSync({ prefs: { ...sync.prefs, [k]: v } })} />
        ))}
      </details>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          disableSync()
          notify('Sincronización desactivada. Tus datos siguen aquí y en la nube.', 'info')
        }}
      >
        Desactivar sincronización
      </Button>
    </div>
  )
}
