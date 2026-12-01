/**
 * Perfil local del usuario. Sin cuentas, correo ni contraseña: solo un nombre (que no
 * tiene por qué ser real) y, si quiere, una foto. El nombre y las fechas van con las
 * preferencias (localStorage); la foto, en IndexedDB (ver avatarStore.ts). Nada sale del
 * dispositivo.
 */
export interface UserProfile {
  /** Identificador local (no identifica a nadie fuera de este dispositivo). */
  id: string
  name: string
  createdAt: number
  updatedAt: number
  /** Hay una foto guardada en el dispositivo. */
  hasPhoto: boolean
}

export const PROFILE_NAME_MAX = 30

export function checkProfileName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.replace(/\s+/g, ' ').trim()
  if (!name) return { ok: false, error: 'Escribe un nombre (puede ser un apodo).' }
  if (name.length > PROFILE_NAME_MAX) return { ok: false, error: `Máximo ${PROFILE_NAME_MAX} caracteres.` }
  return { ok: true, name }
}

export function newProfile(name: string, now = Date.now()): UserProfile {
  return { id: `u${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`, name, createdAt: now, updatedAt: now, hasPhoto: false }
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Perfil guardado → perfil válido, o null (un perfil dañado no rompe la app: se puede crear otro). */
export function sanitizeProfile(v: unknown): UserProfile | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const p = v as Record<string, unknown>
  if (typeof p.id !== 'string' || !p.id || typeof p.name !== 'string') return null
  const name = checkProfileName(p.name)
  if (!name.ok) return null
  const createdAt = finite(p.createdAt) ? p.createdAt : Date.now()
  return {
    id: p.id.slice(0, 40),
    name: name.name,
    createdAt,
    updatedAt: finite(p.updatedAt) ? p.updatedAt : createdAt,
    hasPhoto: p.hasPhoto === true,
  }
}

/** Iniciales para el avatar predeterminado (sin foto). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '').slice(0, 1)
  return letters.toLocaleUpperCase('es-ES')
}
