import { openLocalStore, type LocalStore } from '@/utils/localStore'

/**
 * Foto de perfil: un Blob ya reducido (≤ 256 px, unas decenas de KB) en IndexedDB
 * (almacén `atlas-profile`). Nunca en localStorage ni como enlace a la galería (esos
 * enlaces dejan de funcionar): se guarda la imagen misma.
 */
export const AVATAR_MAX_BYTES = 400 * 1024
export const AVATAR_CHANGED = 'atlas:avatar-changed'

let store: LocalStore | null = null
const db = () => (store ??= openLocalStore('atlas-profile', 'kv'))

/** Solo para tests. */
export function setAvatarStoreForTests(s: LocalStore | null) {
  store = s
}

export const avatarPersistent = () => db().persistent

export async function saveAvatar(blob: Blob): Promise<void> {
  if (!blob.type.startsWith('image/') || blob.size > AVATAR_MAX_BYTES) throw new Error('Imagen no válida o demasiado grande.')
  await db().set('avatar', blob)
  window.dispatchEvent(new Event(AVATAR_CHANGED))
}

export type AvatarLoad = { status: 'ok'; blob: Blob } | { status: 'none' } | { status: 'error' }

/** Lee la foto guardada; si está dañada o no se puede leer, lo dice (no rompe nada). */
export async function loadAvatar(): Promise<AvatarLoad> {
  try {
    const v = await db().get<unknown>('avatar')
    if (v === undefined) return { status: 'none' }
    if (!(v instanceof Blob) || !v.type.startsWith('image/') || v.size === 0 || v.size > AVATAR_MAX_BYTES) return { status: 'error' }
    return { status: 'ok', blob: v }
  } catch {
    return { status: 'error' }
  }
}

export async function deleteAvatar(): Promise<void> {
  await db().del('avatar')
  window.dispatchEvent(new Event(AVATAR_CHANGED))
}
