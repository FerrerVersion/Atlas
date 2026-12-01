import { UserRound } from 'lucide-react'
import { initials } from '@/features/profile/profile'
import { useAvatar } from '@/hooks/useAvatar'
import { useAppStore } from '@/store/useAppStore'

/**
 * Avatar circular: la foto guardada en el dispositivo o, si no hay (o no se puede leer),
 * uno predeterminado con las iniciales del nombre o un icono.
 */
export function Avatar({ size = 36, className = '' }: { size?: number; className?: string }) {
  const profile = useAppStore((s) => s.profile)
  const avatar = useAvatar()
  const style = { width: size, height: size }
  if (profile?.hasPhoto && avatar.status === 'ok') {
    return <img src={avatar.url} alt="" style={style} className={`shrink-0 rounded-full object-cover ring-2 ring-white/70 dark:ring-white/15 ${className}`} data-testid="avatar-photo" />
  }
  return (
    <span
      style={{ ...style, fontSize: size * 0.38 }}
      className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent/60 font-semibold text-on-accent ring-2 ring-white/70 dark:ring-white/15 ${className}`}
      aria-hidden="true"
      data-testid="avatar-default"
    >
      {profile ? initials(profile.name) : <UserRound style={{ width: size * 0.55, height: size * 0.55 }} />}
    </span>
  )
}

/** Botón del avatar en la cabecera: abre el Perfil. */
export function AvatarButton({ size = 36 }: { size?: number }) {
  const profile = useAppStore((s) => s.profile)
  return (
    <button
      type="button"
      className="focus-ring shrink-0 rounded-full"
      aria-label={profile ? `Perfil de ${profile.name}` : 'Crear tu perfil'}
      title={profile ? profile.name : 'Perfil'}
      onClick={() => useAppStore.getState().setPanelTab('profile')}
      data-testid="avatar-button"
    >
      <Avatar size={size} />
    </button>
  )
}
