import { useEffect, useState } from 'react'
import { AVATAR_CHANGED, loadAvatar } from '@/features/profile/avatarStore'

export type AvatarState = { status: 'loading' | 'none' | 'error'; url: null } | { status: 'ok'; url: string }

/**
 * Foto de perfil guardada en el dispositivo, como URL local (blob:) que se libera al
 * cambiar o desmontar. Se actualiza en todos los sitios cuando la foto cambia.
 */
export function useAvatar(): AvatarState {
  const [state, setState] = useState<AvatarState>({ status: 'loading', url: null })
  useEffect(() => {
    let alive = true
    let url: string | null = null
    const load = async () => {
      const r = await loadAvatar()
      if (!alive) return
      if (url) URL.revokeObjectURL(url)
      url = null
      if (r.status === 'ok') {
        url = URL.createObjectURL(r.blob)
        setState({ status: 'ok', url })
      } else setState({ status: r.status, url: null })
    }
    load()
    window.addEventListener(AVATAR_CHANGED, load)
    return () => {
      alive = false
      window.removeEventListener(AVATAR_CHANGED, load)
      if (url) URL.revokeObjectURL(url)
    }
  }, [])
  return state
}
