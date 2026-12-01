import { useEffect, useRef, useState } from 'react'
import { Camera, Lock, Pencil, Settings, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Section } from '@/components/ui/Controls'
import { checkInputFile, decodeImage } from '@/features/profile/avatarImage'
import { avatarPersistent, deleteAvatar, saveAvatar } from '@/features/profile/avatarStore'
import { checkProfileName, newProfile, PROFILE_NAME_MAX } from '@/features/profile/profile'
import { listTrips, TRIPS_CHANGED } from '@/features/rally/tripStore'
import { useAvatar } from '@/hooks/useAvatar'
import { useAppStore } from '@/store/useAppStore'
import { Avatar } from './Avatar'
import { PhotoCropper } from './PhotoCropper'

const dateText = (t: number) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Perfil local: nombre (no tiene que ser real) y foto. Sin cuenta, correo ni contraseña;
 * nada sale del dispositivo ni necesita conexión.
 */
export function ProfilePanel() {
  const profile = useAppStore((s) => s.profile)
  return (
    <div className="space-y-6" aria-label="Perfil" role="region">
      {profile ? <ProfileView /> : <CreateProfile />}
      <p className="flex items-center gap-2 rounded-xl bg-slate-900/5 px-3 py-2 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300" data-testid="profile-privacy">
        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Tu perfil se guarda únicamente en este dispositivo.
      </p>
    </div>
  )
}

function CreateProfile() {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <section className="flex flex-col items-center gap-3 py-4 text-center" aria-label="Crear perfil">
      <Avatar size={88} />
      <h2 className="text-lg font-semibold">Crea tu perfil</h2>
      <p className="max-w-xs text-sm text-slate-600 dark:text-slate-400">Elige cómo quieres llamarte en Atlas. Puede ser un apodo: no hace falta tu nombre real ni ninguna cuenta.</p>
      <form
        className="flex w-full max-w-xs flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const check = checkProfileName(name)
          if (!check.ok) return setError(check.error)
          useAppStore.getState().setProfile(newProfile(check.name))
          useAppStore.getState().notify(`¡Hola, ${check.name}!`, 'success')
        }}
      >
        <NameInput value={name} onChange={(v) => (setName(v), setError(null))} error={error} />
        <Button type="submit" variant="primary">
          Crear perfil
        </Button>
      </form>
    </section>
  )
}

function NameInput({ value, onChange, error, autoFocus }: { value: string; onChange: (v: string) => void; error: string | null; autoFocus?: boolean }) {
  return (
    <div className="text-left">
      <label htmlFor="profile-name" className="text-xs font-medium text-slate-600 dark:text-slate-300">
        Nombre de usuario
      </label>
      <div className="relative mt-1">
        <input
          id="profile-name"
          value={value}
          maxLength={PROFILE_NAME_MAX}
          autoFocus={autoFocus}
          autoComplete="nickname"
          placeholder="Tu nombre o apodo"
          aria-invalid={!!error}
          aria-describedby="profile-name-error"
          onChange={(e) => onChange(e.target.value)}
          className="focus-ring h-11 w-full rounded-xl border border-slate-300/70 bg-white/80 px-3 pr-14 text-sm dark:border-white/15 dark:bg-slate-900/60"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-slate-500 tabular-nums" aria-hidden="true">
          {value.length}/{PROFILE_NAME_MAX}
        </span>
      </div>
      <p id="profile-name-error" className="mt-1 min-h-4 text-xs text-rose-600 dark:text-rose-400" role={error ? 'alert' : undefined}>
        {error}
      </p>
    </div>
  )
}

function ProfileView() {
  const profile = useAppStore((s) => s.profile)!
  const favorites = useAppStore((s) => s.favorites.length)
  const avatar = useAvatar()
  const [editing, setEditing] = useState(false)
  const [trips, setTrips] = useState<{ count: number; meters: number } | null>(null)

  useEffect(() => {
    let alive = true
    const load = () =>
      listTrips()
        .then((t) => alive && setTrips({ count: t.length, meters: t.reduce((a, x) => a + x.distance, 0) }))
        .catch(() => alive && setTrips({ count: 0, meters: 0 }))
    load()
    window.addEventListener(TRIPS_CHANGED, load)
    return () => {
      alive = false
      window.removeEventListener(TRIPS_CHANGED, load)
    }
  }, [])

  // La foto debería estar y no se puede leer (borrada por el navegador o dañada).
  const photoLost = profile.hasPhoto && (avatar.status === 'none' || avatar.status === 'error')

  return (
    <>
      <section className="flex flex-col items-center gap-2 pt-2 text-center" aria-label="Tu perfil">
        <Avatar size={96} />
        <h2 className="max-w-full truncate text-xl font-semibold" data-testid="profile-name">
          {profile.name}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">Perfil local · desde {dateText(profile.createdAt)}</p>
        {!editing && (
          <Button size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(true)}>
            Editar perfil
          </Button>
        )}
      </section>
      {photoLost && (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300" role="status" data-testid="photo-lost">
          No se ha podido recuperar tu foto de este dispositivo (el navegador pudo borrarla). Elige otra en «Editar perfil».
        </p>
      )}
      {editing && <ProfileEditor onClose={() => setEditing(false)} />}

      <Section title="En este dispositivo">
        <dl className="grid grid-cols-2 gap-2 text-sm" data-testid="profile-stats">
          <Stat label="Favoritos" value={String(favorites)} />
          <Stat label="Recorridos Rally guardados" value={trips ? String(trips.count) : '…'} />
          <Stat
            label="Km en recorridos guardados"
            value={trips ? (trips.meters / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: trips.meters ? 1 : 0 }) : '…'}
          />
          <Stat label="Última modificación" value={new Date(profile.updatedAt).toLocaleDateString('es-ES')} />
        </dl>
      </Section>
      <Button icon={<Settings className="h-4 w-4" />} onClick={() => useAppStore.getState().setPanelTab('settings')} className="w-full">
        Ajustes
      </Button>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-900/5 px-3 py-2 dark:bg-white/5">
      <dt className="text-[11px] text-slate-600 dark:text-slate-400">{label}</dt>
      <dd className="text-base font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function ProfileEditor({ onClose }: { onClose: () => void }) {
  const profile = useAppStore((s) => s.profile)!
  const [name, setName] = useState(profile.name)
  const [error, setError] = useState<string | null>(null)
  const [image, setImage] = useState<ImageBitmap | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const s = useAppStore.getState

  useEffect(() => () => image?.close(), [image])

  const touch = (patch: Partial<typeof profile>) => s().setProfile({ ...s().profile!, ...patch, updatedAt: Date.now() })

  const pick = async (f: File | undefined) => {
    // Cancelar el selector no llega aquí (o llega sin archivo): no cambia nada.
    if (!f) return
    const check = checkInputFile(f)
    if (!check.ok) return setPhotoError(check.error)
    try {
      setPhotoError(null)
      setImage(await decodeImage(f))
    } catch (e) {
      setPhotoError((e as Error).message || 'No se ha podido abrir la imagen.')
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200/70 p-4 dark:border-white/10" aria-label="Editar perfil">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const check = checkProfileName(name)
          if (!check.ok) return setError(check.error)
          if (check.name !== profile.name) touch({ name: check.name })
          onClose()
        }}
      >
        <NameInput value={name} onChange={(v) => (setName(v), setError(null))} error={error} autoFocus />
        <div className="flex flex-wrap gap-2">
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Elegir foto de perfil"
            data-testid="photo-input"
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <Button type="button" size="sm" icon={<Camera className="h-3.5 w-3.5" />} onClick={() => file.current?.click()}>
            {profile.hasPhoto ? 'Cambiar foto' : 'Elegir foto'}
          </Button>
          {profile.hasPhoto && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-rose-600 dark:text-rose-400"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={async () => {
                if (!confirmRemove) return setConfirmRemove(true)
                await deleteAvatar().catch(() => undefined)
                touch({ hasPhoto: false })
                setConfirmRemove(false)
              }}
            >
              {confirmRemove ? '¿Quitar? Pulsa otra vez' : 'Quitar foto'}
            </Button>
          )}
        </div>
        {photoError && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400" role="alert">
            {photoError}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Guardar
          </Button>
        </div>
      </form>
      {image && (
        <PhotoCropper
          image={image}
          onCancel={() => setImage(null)}
          onDone={async (blob) => {
            await saveAvatar(blob)
            touch({ hasPhoto: true })
            setImage(null)
            s().notify(avatarPersistent() ? 'Foto de perfil guardada en este dispositivo.' : 'Foto guardada solo en esta sesión: el navegador no permite guardarla de forma permanente.', avatarPersistent() ? 'success' : 'info')
          }}
        />
      )}
    </section>
  )
}
