import type { SupabaseClient } from '@supabase/supabase-js'
import type { Favorite } from '@/features/favorites/favorites'
import type { UserProfile } from '@/features/profile/profile'
import type { SavedTrip } from '@/features/rally/tripStore'
import type { KVBackend } from '@/utils/storage'
import { decodeTrip, encodeTrip, favoriteToRow, localWins, rowToFavorite, settingsKey, tripToSession, type FavoriteRow, type SyncedSettings } from './mappers'

/**
 * Motor de sincronización local-first.
 *
 *  - Lo local manda: la app nunca espera a la red. Cada cambio deja una operación en la
 *    cola (outbox) de IndexedDB, que sobrevive a cierres y a días sin conexión.
 *  - Subida (push): cada operación con concurrencia optimista (`version`). Si la nube
 *    cambió entretanto → conflicto → gana el cambio más reciente (ver mappers.localWins).
 *  - Bajada (pull): filas cambiadas desde el último cursor, incluidas las borradas
 *    (tombstones `deleted_at`), sin reenviar lo que ya conocemos (versión).
 *  - Los recorridos se suben enteros al terminar (archivo en Storage + resumen en tabla).
 *    Nunca hay escrituras por cada lectura del GPS.
 */

export type EntityKey = `fav:${string}` | `trip:${string}` | 'settings' | 'profile'

export interface OutboxOp {
  key: EntityKey
  op: 'upsert' | 'delete'
  /** Momento del cambio en el dispositivo. */
  at: number
  tries: number
}

export interface RemoteRef {
  version: number
  /** Momento (local) del cambio que se subió o se bajó. */
  localAt: number
  /** Archivo del trazado (UUID estable aunque se reintente la subida). */
  trackId?: string
  uploaded?: boolean
  /** Huella del contenido subido (ajustes y perfil, que no tienen fecha de cambio propia). */
  hash?: string
}

export interface UserSyncState {
  outbox: OutboxOp[]
  refs: Record<string, RemoteRef>
  cursors: { favorites?: string; rally_sessions?: string }
}

/** Acceso a los datos locales de Atlas (inyectable para probar el motor). */
export interface LocalData {
  favorites(): Favorite[]
  /** Aplica un favorito llegado de la nube (sin volver a encolarlo). */
  putFavoriteFromCloud(f: Favorite): void
  removeFavoriteFromCloud(id: string): void
  getTrip(id: string): Promise<SavedTrip | null>
  tripIds(): Promise<string[]>
  putTripFromCloud(t: SavedTrip): Promise<void>
  removeTripFromCloud(id: string): Promise<void>
  settings(): SyncedSettings
  settingsChangedAt(): number
  applySettingsFromCloud(s: unknown): void
  profile(): UserProfile | null
  createProfileFromCloud(name: string): void
  /** Foto del perfil local (o null). */
  avatar(): Promise<Blob | null>
  setAvatarFromCloud(b: Blob): Promise<void>
}

export type SyncKind = 'favorites' | 'rally' | 'settings' | 'profile'

export interface SyncReport {
  pushed: number
  pulled: number
  conflicts: string[]
}

/** Error que no se arregla reintentando ya (sin Premium, datos inválidos…). */
export class SyncStop extends Error {
  readonly reason: 'no-entitlement' | 'auth' | 'quota'
  constructor(message: string, reason: 'no-entitlement' | 'auth' | 'quota') {
    super(message)
    this.reason = reason
  }
}

const emptyState = (): UserSyncState => ({ outbox: [], refs: {}, cursors: {} })
/** Columnas que el cliente puede cambiar (las demás solo se fijan al crear; ver la migración 000600). */
const editable = ({ client_id: _id, client_created_at: _created, ...rest }: FavoriteRow) => rest
const profileHash = (p: UserProfile) => `${p.name}|${p.hasPhoto ? 1 : 0}|${p.updatedAt}`
const PAGE = 500
const OVERLAP_MS = 5_000
const MAX_TRACK_BYTES = 10 * 1024 * 1024

interface PgError {
  code?: string
  message?: string
  status?: number
}
const isNoEntitlement = (e: PgError) => e.code === '42501' || /row-level security|permission denied/i.test(e.message ?? '')
const isConflict = (e: PgError) => e.code === '40001' || e.code === '23505'
const isBadData = (e: PgError) => e.code === '23514' || e.code === '22023' || e.code === '22P02' || e.code === '23502'
const isQuota = (e: PgError) => e.code === 'P0001' && /quota/i.test(e.message ?? '')

export class SyncEngine {
  private state: UserSyncState = emptyState()
  private loaded: Promise<void> | null = null
  private chain: Promise<unknown> = Promise.resolve()

  private readonly sb: SupabaseClient
  readonly userId: string
  private readonly store: KVBackend
  private readonly local: LocalData
  private readonly kinds: () => Record<SyncKind, boolean>
  private readonly deviceId: string

  constructor(opts: { sb: SupabaseClient; userId: string; store: KVBackend; local: LocalData; kinds: () => Record<SyncKind, boolean>; deviceId: string }) {
    this.sb = opts.sb
    this.userId = opts.userId
    this.store = opts.store
    this.local = opts.local
    this.kinds = opts.kinds
    this.deviceId = opts.deviceId
  }

  private get storeKey() {
    return `user:${this.userId}`
  }

  private load(): Promise<void> {
    this.loaded ??= this.store.get<UserSyncState>(this.storeKey).then((s) => {
      if (s && Array.isArray(s.outbox) && s.refs && s.cursors) this.state = s
    })
    return this.loaded
  }

  private save() {
    return this.store.set(this.storeKey, this.state)
  }

  /** Serializa todo (cola, subida, bajada): nunca dos operaciones a la vez. */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn, fn)
    this.chain = next.catch(() => undefined)
    return next
  }

  async pendingCount(): Promise<number> {
    await this.load()
    return this.state.outbox.length
  }

  async snapshot(): Promise<UserSyncState> {
    await this.load()
    return structuredClone(this.state)
  }

  /** Encola un cambio local (el último cambio de una misma entidad sustituye al anterior). */
  enqueue(key: EntityKey, op: 'upsert' | 'delete', at = Date.now()): Promise<void> {
    return this.serial(async () => {
      await this.load()
      this.state.outbox = this.state.outbox.filter((o) => o.key !== key)
      this.state.outbox.push({ key, op, at, tries: 0 })
      await this.save()
    })
  }

  /**
   * Encola todo lo local que la nube aún no tiene (o tiene más antiguo). Sirve para la
   * primera subida (migración) y para ponerse al día tras tener la sincronización apagada.
   */
  reconcileLocal(): Promise<{ favorites: number; trips: number; settings: boolean; profile: boolean }> {
    return this.serial(async () => {
      await this.load()
      const k = this.kinds()
      const queued = new Set(this.state.outbox.map((o) => o.key))
      const add = (key: EntityKey, at: number) => {
        if (queued.has(key)) return false
        this.state.outbox.push({ key, op: 'upsert', at, tries: 0 })
        queued.add(key)
        return true
      }
      let favorites = 0
      let trips = 0
      if (k.favorites) {
        for (const f of this.local.favorites()) {
          const ref = this.state.refs[`fav:${f.id}`]
          if ((!ref || f.updatedAt > ref.localAt) && add(`fav:${f.id}`, f.updatedAt)) favorites++
        }
      }
      if (k.rally) {
        for (const id of await this.local.tripIds()) {
          const ref = this.state.refs[`trip:${id}`]
          if (ref?.uploaded) {
            const t = await this.local.getTrip(id)
            if (!t || t.updatedAt <= ref.localAt) continue
          }
          if (add(`trip:${id}`, Date.now())) trips++
        }
      }
      const sref = this.state.refs.settings
      const settings = k.settings && (!sref || sref.hash !== settingsKey(this.local.settings())) && add('settings', Math.max(this.local.settingsChangedAt(), sref ? Date.now() : 0) || Date.now())
      const p = this.local.profile()
      const profile = k.profile && !!p && this.state.refs.profile?.hash !== profileHash(p) && add('profile', Date.now())
      await this.save()
      return { favorites, trips, settings: !!settings, profile: !!profile }
    })
  }

  /** Sincronización completa: subir lo pendiente y bajar lo nuevo. */
  sync(): Promise<SyncReport> {
    return this.serial(async () => {
      await this.load()
      const report: SyncReport = { pushed: 0, pulled: 0, conflicts: [] }
      await this.push(report)
      await this.pull(report)
      return report
    })
  }

  /* --------------------------------- Subida --------------------------------- */

  private async push(report: SyncReport) {
    const k = this.kinds()
    for (const op of [...this.state.outbox]) {
      const kind: SyncKind = op.key.startsWith('fav:') ? 'favorites' : op.key.startsWith('trip:') ? 'rally' : (op.key as 'settings' | 'profile')
      if (!k[kind]) continue // tipo desactivado: se queda en la cola, no se pierde
      try {
        if (op.key.startsWith('fav:')) await this.pushFavorite(op.key.slice(4), op, report)
        else if (op.key.startsWith('trip:')) await this.pushTrip(op.key.slice(5), op, report)
        else if (op.key === 'settings') await this.pushSettings(op, report)
        else await this.pushProfile(report)
        this.state.outbox = this.state.outbox.filter((o) => o !== op)
        report.pushed++
      } catch (e) {
        const err = e as PgError
        if (e instanceof SyncStop) throw e
        if (isNoEntitlement(err)) throw new SyncStop('Sin Premium activo: la sincronización está en pausa.', 'no-entitlement')
        if (isQuota(err)) throw new SyncStop('Has llegado al límite de datos en la nube.', 'quota')
        if (isBadData(err)) {
          // Datos que la nube no admite: no se reintentan (se conservan en el dispositivo).
          report.conflicts.push(`No se pudo subir ${op.key} (datos no válidos para la nube)`)
          this.state.outbox = this.state.outbox.filter((o) => o !== op)
        } else {
          op.tries++
          await this.save()
          throw e // error de red o del servidor: se reintenta más tarde
        }
      }
      await this.save()
    }
  }

  private async pushFavorite(id: string, op: OutboxOp, report: SyncReport) {
    const key = `fav:${id}`
    const ref = this.state.refs[key]
    const fav = this.local.favorites().find((f) => f.id === id)
    if (op.op === 'delete' || !fav) {
      let q = this.sb.from('favorites').update({ deleted_at: new Date(op.at).toISOString(), client_updated_at: new Date(op.at).toISOString() }).eq('client_id', id).is('deleted_at', null)
      if (ref) q = q.eq('version', ref.version)
      const { data, error } = await q.select('version').maybeSingle()
      if (error) throw error
      if (data) this.state.refs[key] = { version: data.version, localAt: op.at }
      else if (ref) {
        // Cambió en la nube entretanto: ¿qué es más reciente, su cambio o este borrado?
        const remote = await this.remoteFavorite(id)
        if (remote && !remote.deleted_at && !localWins(op.at, Date.parse(remote.client_updated_at))) {
          const f = rowToFavorite(remote)
          if (f) this.local.putFavoriteFromCloud(f)
          this.state.refs[key] = { version: remote.version!, localAt: Date.parse(remote.client_updated_at) }
          report.conflicts.push(`«${remote.name}» se cambió en otro dispositivo después de borrarlo aquí: se ha conservado`)
        } else if (remote && !remote.deleted_at) {
          const { data: forced, error: e2 } = await this.sb.from('favorites').update({ deleted_at: new Date(op.at).toISOString() }).eq('client_id', id).eq('version', remote.version!).select('version').maybeSingle()
          if (e2) throw e2
          if (forced) this.state.refs[key] = { version: forced.version, localAt: op.at }
        }
      }
      return
    }
    const row = favoriteToRow(fav)
    if (ref) {
      const { data, error } = await this.sb.from('favorites').update({ ...editable(row), deleted_at: null }).eq('client_id', id).eq('version', ref.version).select('version').maybeSingle()
      if (error) throw error
      if (data) return void (this.state.refs[key] = { version: data.version, localAt: fav.updatedAt })
    } else {
      const { data, error } = await this.sb.from('favorites').insert({ ...row, user_id: this.userId }).select('version').maybeSingle()
      if (data) return void (this.state.refs[key] = { version: data.version, localAt: fav.updatedAt })
      if (error && !isConflict(error)) throw error
    }
    // Conflicto: la nube tiene otra versión.
    const remote = await this.remoteFavorite(id)
    if (!remote) throw new Error('favorite vanished')
    const remoteAt = Date.parse(remote.deleted_at ?? remote.client_updated_at)
    if (localWins(fav.updatedAt, remoteAt)) {
      const { data, error } = await this.sb.from('favorites').update({ ...editable(row), deleted_at: null }).eq('client_id', id).eq('version', remote.version!).select('version').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('concurrent change, retry')
      this.state.refs[key] = { version: data.version, localAt: fav.updatedAt }
      if (remote.deleted_at) report.conflicts.push(`«${fav.name}» se borró en otro dispositivo, pero lo cambiaste aquí después: se ha conservado`)
    } else {
      if (remote.deleted_at) this.local.removeFavoriteFromCloud(id)
      else {
        const f = rowToFavorite(remote)
        if (f) this.local.putFavoriteFromCloud(f)
      }
      this.state.refs[key] = { version: remote.version!, localAt: remoteAt }
      report.conflicts.push(`«${fav.name}» se cambió también en otro dispositivo: se ha quedado el cambio más reciente`)
    }
  }

  private async remoteFavorite(id: string): Promise<FavoriteRow | null> {
    const { data, error } = await this.sb.from('favorites').select('*').eq('client_id', id).maybeSingle()
    if (error) throw error
    return data as FavoriteRow | null
  }

  private async pushTrip(id: string, op: OutboxOp, report: SyncReport) {
    const key = `trip:${id}`
    let ref = this.state.refs[key]
    const trip = op.op === 'delete' ? null : await this.local.getTrip(id)
    if (!trip) {
      const { data, error } = await this.sb.from('rally_sessions').update({ deleted_at: new Date(op.at).toISOString() }).eq('client_id', id).is('deleted_at', null).select('version, track_path').maybeSingle()
      if (error) throw error
      if (data?.track_path) await this.sb.storage.from('tracks').remove([data.track_path])
      if (data) this.state.refs[key] = { version: data.version, localAt: op.at }
      return
    }
    // UUID del archivo, guardado ANTES de subir: un reintento sobrescribe el mismo archivo.
    if (!ref?.trackId) {
      ref = { version: ref?.version ?? 0, localAt: ref?.localAt ?? 0, trackId: crypto.randomUUID(), uploaded: false }
      this.state.refs[key] = ref
      await this.save()
    }
    const path = `${this.userId}/${ref.trackId}.json`
    let bytes: number | null = null
    if (!ref.uploaded) {
      const body = encodeTrip(trip)
      bytes = new Blob([body]).size
      if (bytes > MAX_TRACK_BYTES) {
        report.conflicts.push(`«${trip.name}» es demasiado grande para la nube; se conserva en este dispositivo`)
        return
      }
      const up = await this.sb.storage.from('tracks').upload(path, new Blob([body], { type: 'application/json' }), { upsert: true, contentType: 'application/json' })
      if (up.error) throw Object.assign(new Error(up.error.message), { code: /row-level|unauthorized|403/i.test(up.error.message) ? '42501' : undefined })
    }
    const { session, buckets } = tripToSession(trip, path, bytes)
    let res = await this.sb.rpc('save_rally_session', { session, buckets, expected_version: ref.version || null })
    if (res.error?.code === '40001') {
      // El recorrido no cambia, solo su nombre: gana el último renombrado.
      const { data: remote, error } = await this.sb.from('rally_sessions').select('name, version, updated_at').eq('client_id', id).single()
      if (error) throw error
      if (localWins(trip.updatedAt, Date.parse(remote.updated_at))) {
        res = await this.sb.rpc('save_rally_session', { session, buckets, expected_version: remote.version })
      } else {
        await this.local.putTripFromCloud({ ...trip, name: remote.name, updatedAt: Date.parse(remote.updated_at) })
        this.state.refs[key] = { ...ref, version: remote.version, localAt: Date.parse(remote.updated_at), uploaded: true }
        report.conflicts.push(`El recorrido «${trip.name}» se renombró en otro dispositivo: ahora es «${remote.name}»`)
        return
      }
    }
    if (res.error) throw res.error
    const saved = res.data as { version: number }
    this.state.refs[key] = { ...ref, version: saved.version, localAt: trip.updatedAt, uploaded: true }
  }

  private async pushSettings(op: OutboxOp, report: SyncReport) {
    const ref = this.state.refs.settings
    const settings = this.local.settings()
    const hash = settingsKey(settings)
    const at = Math.max(this.local.settingsChangedAt(), op.at)
    const row = { settings, client_updated_at: new Date(at).toISOString() }
    if (ref) {
      const { data, error } = await this.sb.from('user_settings').update(row).eq('user_id', this.userId).eq('version', ref.version).select('version').maybeSingle()
      if (error) throw error
      if (data) return void (this.state.refs.settings = { version: data.version, localAt: at, hash })
    } else {
      const { data, error } = await this.sb.from('user_settings').insert({ ...row, user_id: this.userId }).select('version').maybeSingle()
      if (data) return void (this.state.refs.settings = { version: data.version, localAt: at, hash })
      if (error && !isConflict(error)) throw error
    }
    const { data: remote, error } = await this.sb.from('user_settings').select('settings, version, client_updated_at').eq('user_id', this.userId).single()
    if (error) throw error
    const remoteAt = Date.parse(remote.client_updated_at ?? '') || 0
    if (localWins(at, remoteAt)) {
      const { data, error: e2 } = await this.sb.from('user_settings').update(row).eq('user_id', this.userId).eq('version', remote.version).select('version').maybeSingle()
      if (e2) throw e2
      if (!data) throw new Error('concurrent change, retry')
      this.state.refs.settings = { version: data.version, localAt: at, hash }
    } else {
      this.local.applySettingsFromCloud(remote.settings)
      this.state.refs.settings = { version: remote.version, localAt: remoteAt, hash: settingsKey(this.local.settings()) }
      report.conflicts.push('Los ajustes se cambiaron también en otro dispositivo: se han aplicado los más recientes')
    }
  }

  /** El perfil local es la identidad de este dispositivo: se sube tal cual (también sin Premium). */
  private async pushProfile(_report: SyncReport) {
    const p = this.local.profile()
    if (!p) return
    const version = await uploadProfile(this.sb, this.userId, p, p.hasPhoto ? await this.local.avatar() : null)
    this.state.refs.profile = { version, localAt: p.updatedAt, hash: profileHash(p) }
  }

  /* --------------------------------- Bajada --------------------------------- */

  private pending(key: string) {
    return this.state.outbox.some((o) => o.key === key)
  }

  private since(cursor: string | undefined) {
    return cursor ? new Date(Date.parse(cursor) - OVERLAP_MS).toISOString() : '1970-01-01T00:00:00Z'
  }

  private async pull(report: SyncReport) {
    const k = this.kinds()
    if (k.favorites) await this.pullFavorites(report)
    if (k.rally) await this.pullTrips(report)
    if (k.settings) await this.pullSettings(report)
    if (k.profile) await this.pullProfile()
    await this.save()
    // Registro informativo por dispositivo (si falla, no importa).
    const now = new Date().toISOString()
    void this.sb
      .from('sync_metadata')
      .upsert(['favorites', 'rally_sessions', 'settings', 'profile'].map((entity) => ({ user_id: this.userId, device_id: this.deviceId, entity, last_pulled_at: now, last_pushed_at: now })), {
        onConflict: 'user_id,device_id,entity',
      })
      .then(() => undefined, () => undefined)
  }

  private async pullFavorites(report: SyncReport) {
    for (;;) {
      const since = this.since(this.state.cursors.favorites)
      const { data, error } = await this.sb.from('favorites').select('*').gt('updated_at', since).order('updated_at').limit(PAGE)
      if (error) throw error
      const rows = (data ?? []) as FavoriteRow[]
      for (const r of rows) {
        const key = `fav:${r.client_id}`
        const ref = this.state.refs[key]
        if ((ref && ref.version >= r.version!) || this.pending(key)) continue
        if (r.deleted_at) this.local.removeFavoriteFromCloud(r.client_id)
        else {
          const f = rowToFavorite(r)
          if (!f) continue
          this.local.putFavoriteFromCloud(f)
        }
        this.state.refs[key] = { version: r.version!, localAt: Date.parse(r.deleted_at ?? r.client_updated_at) }
        report.pulled++
      }
      const last = rows.at(-1)?.updated_at
      if (last && last !== this.state.cursors.favorites) this.state.cursors.favorites = last
      if (rows.length < PAGE || !last) break
    }
  }

  private async pullTrips(report: SyncReport) {
    for (;;) {
      const since = this.since(this.state.cursors.rally_sessions)
      const { data, error } = await this.sb.from('rally_sessions').select('client_id, name, version, updated_at, deleted_at, track_path').gt('updated_at', since).order('updated_at').limit(PAGE)
      if (error) throw error
      const rows = (data ?? []) as { client_id: string; name: string; version: number; updated_at: string; deleted_at: string | null; track_path: string | null }[]
      for (const r of rows) {
        const key = `trip:${r.client_id}`
        const ref = this.state.refs[key]
        if ((ref && ref.version >= r.version) || this.pending(key)) continue
        const at = Date.parse(r.updated_at)
        if (r.deleted_at) {
          await this.local.removeTripFromCloud(r.client_id)
          this.state.refs[key] = { version: r.version, localAt: at }
          report.pulled++
          continue
        }
        const local = await this.local.getTrip(r.client_id)
        if (local) {
          if (local.name !== r.name) await this.local.putTripFromCloud({ ...local, name: r.name, updatedAt: at })
        } else {
          if (!r.track_path) continue
          const file = await this.sb.storage.from('tracks').download(r.track_path)
          if (file.error) throw file.error
          const trip = decodeTrip(await file.data.text())
          if (!trip || trip.id !== r.client_id) {
            report.conflicts.push(`Un recorrido de la nube está dañado y no se ha descargado (${r.name})`)
            this.state.refs[key] = { version: r.version, localAt: at }
            continue
          }
          await this.local.putTripFromCloud({ ...trip, name: r.name })
        }
        const trackId = r.track_path?.split('/')[1]?.replace(/\.json$/, '')
        this.state.refs[key] = { version: r.version, localAt: at, trackId, uploaded: true }
        report.pulled++
      }
      const last = rows.at(-1)?.updated_at
      if (last) this.state.cursors.rally_sessions = last
      if (rows.length < PAGE || !last) break
    }
  }

  private async pullSettings(report: SyncReport) {
    if (this.pending('settings')) return
    const { data, error } = await this.sb.from('user_settings').select('settings, version, client_updated_at').eq('user_id', this.userId).maybeSingle()
    if (error) throw error
    if (!data) return
    const ref = this.state.refs.settings
    if (ref && ref.version >= data.version) return
    const remoteAt = Date.parse(data.client_updated_at ?? '') || 0
    // Primera vez en este dispositivo: si los ajustes locales son más recientes, se suben.
    if (!ref && localWins(this.local.settingsChangedAt(), remoteAt)) {
      this.state.refs.settings = { version: data.version, localAt: remoteAt, hash: '' }
      this.state.outbox.push({ key: 'settings', op: 'upsert', at: this.local.settingsChangedAt(), tries: 0 })
      return
    }
    this.local.applySettingsFromCloud(data.settings)
    this.state.refs.settings = { version: data.version, localAt: remoteAt, hash: settingsKey(this.local.settings()) }
    report.pulled++
  }

  private async pullProfile() {
    if (this.local.profile()) return
    const { data, error } = await this.sb.from('profiles').select('display_name, avatar_path, version').eq('user_id', this.userId).maybeSingle()
    if (error) throw error
    if (data?.display_name) {
      // Dispositivo nuevo sin perfil: se crea con el nombre (y la foto) de la nube.
      this.local.createProfileFromCloud(data.display_name)
      if (data.avatar_path) {
        const file = await this.sb.storage.from('avatars').download(data.avatar_path)
        if (!file.error) await this.local.setAvatarFromCloud(file.data).catch(() => undefined)
      }
      const p = this.local.profile()
      this.state.refs.profile = { version: data.version, localAt: Date.now(), hash: p ? profileHash(p) : '' }
    }
  }

  /** Olvida el estado de sincronización de este usuario en el dispositivo (no toca los datos). */
  reset(): Promise<void> {
    return this.serial(async () => {
      this.state = emptyState()
      this.loaded = Promise.resolve()
      await this.store.del(this.storeKey)
    })
  }
}

/**
 * Sube el perfil local (nombre y, si hay, foto al bucket privado «avatars») a la nube.
 * Lo usa la sincronización y el botón «Subir perfil» (disponible sin Premium).
 */
export async function uploadProfile(sb: SupabaseClient, userId: string, p: UserProfile, photo: Blob | null): Promise<number> {
  let avatar_path: string | null = null
  if (photo) {
    const ext = photo.type === 'image/png' ? 'png' : photo.type === 'image/jpeg' ? 'jpg' : 'webp'
    avatar_path = `${userId}/avatar-${p.id.toLowerCase().replace(/[^0-9a-z-]/g, '').slice(0, 40) || 'local'}.${ext}`
    const up = await sb.storage.from('avatars').upload(avatar_path, photo, { upsert: true, contentType: photo.type })
    if (up.error) throw up.error
  }
  const { data, error } = await sb
    .from('profiles')
    .upsert({ user_id: userId, display_name: p.name, avatar_path, local_profile_id: p.id }, { onConflict: 'user_id' })
    .select('version')
    .single()
  if (error) throw error
  return data.version as number
}
