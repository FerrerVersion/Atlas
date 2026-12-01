import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SyncEngine, SyncStop, type LocalData, type SyncKind } from '@/features/cloud/sync/engine'
import { pickSettings, type SyncedSettings } from '@/features/cloud/sync/mappers'
import type { Favorite } from '@/features/favorites/favorites'
import type { UserProfile } from '@/features/profile/profile'
import { SPEED_BINS } from '@/features/rally/config'
import type { SavedTrip } from '@/features/rally/tripStore'
import { memoryStore } from '@/utils/localStore'
import { adminClient, deleteUser, setSubscription, testUser } from './localStack'

/** Un «dispositivo»: sus propios datos locales y su propio estado de sincronización. */
class FakeDevice implements LocalData {
  favs: Favorite[] = []
  trips = new Map<string, SavedTrip>()
  prefs: SyncedSettings = pickSettings({
    themeId: 'atlas-dark',
    uiMode: 'system',
    autoNightTheme: true,
    showLabels: true,
    autoLoadRoads: true,
    showFavorites: true,
    navPrefs: { profile: 'car', cost: 'fastest', avoidHighways: false, voice: true, cameraView: 'heading', rally: { theme: 'red', night: false, clean: false, map: true }, navZoom: 17, extraHints: true, autoRecenter: true, highAccuracy: true, playLock: false },
  } as SyncedSettings)
  prefsAt = 0
  prof: UserProfile | null = null
  favorites = () => this.favs
  putFavoriteFromCloud = (f: Favorite) => void (this.favs = [f, ...this.favs.filter((x) => x.id !== f.id)])
  removeFavoriteFromCloud = (id: string) => void (this.favs = this.favs.filter((f) => f.id !== id))
  getTrip = async (id: string) => this.trips.get(id) ?? null
  tripIds = async () => [...this.trips.keys()]
  putTripFromCloud = async (t: SavedTrip) => void this.trips.set(t.id, t)
  removeTripFromCloud = async (id: string) => void this.trips.delete(id)
  settings = () => this.prefs
  settingsChangedAt = () => this.prefsAt
  applySettingsFromCloud = (s: unknown) => void (this.prefs = { ...this.prefs, ...(s as SyncedSettings) })
  profile = () => this.prof
  createProfileFromCloud = (name: string) => void (this.prof = { id: 'ucloud', name, createdAt: 1, updatedAt: 1, hasPhoto: false })
  photo: Blob | null = null
  avatar = async () => this.photo
  setAvatarFromCloud = async (b: Blob) => {
    this.photo = b
    if (this.prof) this.prof = { ...this.prof, hasPhoto: true }
  }

  engine: SyncEngine
  constructor(sb: SupabaseClient, userId: string, kinds: Partial<Record<SyncKind, boolean>> = {}) {
    const all = { favorites: true, rally: true, settings: true, profile: true, ...kinds }
    this.engine = new SyncEngine({ sb, userId, store: memoryStore(), local: this, kinds: () => all, deviceId: crypto.randomUUID() })
  }
  /** Cambio local (como lo haría la app): actualiza y encola. */
  async addFav(f: Partial<Favorite> & { id: string }) {
    const now = f.updatedAt ?? Date.now()
    const fav: Favorite = { name: 'Casa', lat: 39.42, lng: -0.79, createdAt: now, updatedAt: now, ...f }
    this.favs = [fav, ...this.favs.filter((x) => x.id !== fav.id)]
    await this.engine.enqueue(`fav:${fav.id}`, 'upsert', fav.updatedAt)
  }
  async delFav(id: string, at = Date.now()) {
    this.favs = this.favs.filter((f) => f.id !== id)
    await this.engine.enqueue(`fav:${id}`, 'delete', at)
  }
}

const trip = (id: string, name = 'Ruta de prueba'): SavedTrip => {
  const start = Date.parse('2026-11-29T08:00:00Z')
  return {
    v: 1,
    id,
    name,
    createdAt: start + 3_600_000,
    updatedAt: start + 3_600_000,
    bins: [...SPEED_BINS],
    stats: {
      startedAt: start,
      endedAt: start + 3_600_000,
      duration: 3_600_000,
      movingMs: 3_300_000,
      stoppedMs: 300_000,
      gapMs: 0,
      distance: 61_234,
      avgKmh: 61.2,
      movingAvgKmh: 66.8,
      maxKmh: 131.4,
      // 33,3 + 33,3 + 33,3 + 0 + 0 = 99,9: la subida corrige el redondeo para que sume 100.
      profile: SPEED_BINS.map((bin, i) => ({ bin, ms: i < 3 ? 1_100_000 : 0, percent: i < 3 ? 33.3 : 0 })),
      quality: 'good',
      limits: [],
      totalSamples: 3600,
      validSamples: 3550,
      start: [39.4189, -0.7909],
      end: [39.4701, -0.3763],
      track: [
        [39.4189, -0.7909, 0, 0],
        [39.43, -0.7, 1, 0],
        [39.45, -0.5, 2, 1],
        [39.4701, -0.3763, 4, 0],
      ],
    },
    destination: 'Valencia',
  }
}

describe('sincronización local-first contra Supabase local', () => {
  let user: Awaited<ReturnType<typeof testUser>>
  let a: FakeDevice
  let b: FakeDevice

  beforeAll(async () => {
    user = await testUser('sync', { premium: true })
    a = new FakeDevice(await user.client(), user.id)
    b = new FakeDevice(await user.client(), user.id)
  })
  afterAll(async () => {
    if (user) await deleteUser(user.id)
  })

  it('un favorito creado en A aparece en B (y no rebota a A)', async () => {
    await a.addFav({ id: 'f1', name: 'Casa' })
    expect((await a.engine.sync()).pushed).toBe(1)
    expect((await b.engine.sync()).pulled).toBe(1)
    expect(b.favs).toEqual([expect.objectContaining({ id: 'f1', name: 'Casa', lat: 39.42 })])
    const again = await a.engine.sync()
    expect(again).toMatchObject({ pushed: 0, pulled: 0 })
  })

  it('editar en B se refleja en A; borrar en A deja una lápida que B aplica', async () => {
    await b.addFav({ id: 'f1', name: 'Casa de Ana' })
    await b.engine.sync()
    await a.engine.sync()
    expect(a.favs[0].name).toBe('Casa de Ana')

    await a.delFav('f1')
    await a.engine.sync()
    const { data } = await (await user.client()).from('favorites').select('deleted_at').eq('client_id', 'f1').single()
    expect(data!.deleted_at).not.toBeNull()
    await b.engine.sync()
    expect(b.favs).toEqual([])
  })

  it('conflicto: el mismo favorito editado sin conexión en A y en B → gana el cambio más reciente', async () => {
    await a.addFav({ id: 'f2', name: 'Trabajo' })
    await a.engine.sync()
    await b.engine.sync()
    const t = Date.now()
    await a.addFav({ id: 'f2', name: 'Oficina (A)', updatedAt: t + 1000 })
    await b.addFav({ id: 'f2', name: 'Curro (B, antes)', updatedAt: t })
    await a.engine.sync()
    const report = await b.engine.sync()
    expect(report.conflicts.join()).toMatch(/otro dispositivo/)
    expect(b.favs.find((f) => f.id === 'f2')!.name).toBe('Oficina (A)')
    await a.engine.sync()
    expect(a.favs.find((f) => f.id === 'f2')!.name).toBe('Oficina (A)')
  })

  it('reinstalar (sin el estado local de sincronización) no duplica nada', async () => {
    const fresh = new FakeDevice(await user.client(), user.id)
    fresh.favs = a.favs.map((f) => ({ ...f }))
    await fresh.engine.reconcileLocal()
    await fresh.engine.sync()
    const { count } = await (await user.client()).from('favorites').select('*', { count: 'exact', head: true }).eq('client_id', 'f2')
    expect(count).toBe(1)
  })

  it('recorrido: archivo privado en Storage + resumen y perfil de velocidades en tablas; B lo reconstruye idéntico', async () => {
    const t = trip('t1')
    a.trips.set(t.id, t)
    await a.engine.enqueue('trip:t1', 'upsert')
    await a.engine.sync()

    const sb = await user.client()
    const { data: row } = await sb.from('rally_sessions').select('*, rally_speed_buckets(*)').eq('client_id', 't1').single()
    expect(row.track_path).toMatch(new RegExp(`^${user.id}/[0-9a-f-]{36}\\.json$`))
    expect(row.distance_m).toBe(61234)
    const total = row.rally_speed_buckets.reduce((s: number, x: { percent: number }) => s + Number(x.percent), 0)
    expect(Math.round(total * 10)).toBe(1000)
    expect(row.rally_speed_buckets.find((x: { bucket_index: number }) => x.bucket_index === 4).to_kmh).toBeNull()

    await b.engine.sync()
    const got = b.trips.get('t1')!
    expect(got.stats.track).toEqual(t.stats.track)
    expect(got.bins.at(-1)!.to).toBe(Infinity)
    expect(got.stats.profile!.map((p) => p.percent)).toEqual([33.3, 33.3, 33.3, 0, 0])
  })

  it('renombrar en B llega a A; borrar el recorrido elimina también su archivo', async () => {
    const t = b.trips.get('t1')!
    b.trips.set('t1', { ...t, name: 'Valencia por la nacional', updatedAt: Date.now() })
    await b.engine.enqueue('trip:t1', 'upsert')
    await b.engine.sync()
    await a.engine.sync()
    expect(a.trips.get('t1')!.name).toBe('Valencia por la nacional')

    const sb = await user.client()
    const { data: before } = await sb.from('rally_sessions').select('track_path').eq('client_id', 't1').single()
    a.trips.delete('t1')
    await a.engine.enqueue('trip:t1', 'delete')
    await a.engine.sync()
    const file = await sb.storage.from('tracks').download(before!.track_path)
    expect(file.error).not.toBeNull()
    await b.engine.sync()
    expect(b.trips.has('t1')).toBe(false)
  })

  it('ajustes: el cambio más reciente gana y los demás dispositivos lo aplican', async () => {
    a.prefs = { ...a.prefs, uiMode: 'dark' }
    a.prefsAt = Date.now()
    await a.engine.enqueue('settings', 'upsert', a.prefsAt)
    await a.engine.sync()
    await b.engine.sync()
    expect(b.prefs.uiMode).toBe('dark')
  })

  it('sin conexión: la cola se conserva y se sube al volver la red', async () => {
    const { createClient } = await import('@supabase/supabase-js')
    const offline = createClient('http://127.0.0.1:9', 'x', { auth: { persistSession: false } })
    const store = memoryStore()
    const dev = new FakeDevice(offline, user.id)
    dev.engine = new SyncEngine({ sb: offline, userId: user.id, store, local: dev, kinds: () => ({ favorites: true, rally: true, settings: true, profile: true }), deviceId: 'offline-device' })
    await dev.addFav({ id: 'f-offline', name: 'Sin red' })
    await expect(dev.engine.sync()).rejects.toThrow()
    expect(await dev.engine.pendingCount()).toBe(1)

    // Vuelve la red: mismo almacén (la cola sobrevivió), cliente conectado.
    const online = new SyncEngine({ sb: await user.client(), userId: user.id, store, local: dev, kinds: () => ({ favorites: true, rally: true, settings: true, profile: true }), deviceId: 'offline-device' })
    expect(await online.pendingCount()).toBe(1)
    await online.sync()
    expect(await online.pendingCount()).toBe(0)
  })
})

describe('Premium y servidor como autoridad', () => {
  it('sin Premium no se sube nada: el servidor lo rechaza y la cola se conserva', async () => {
    const free = await testUser('free')
    try {
      const dev = new FakeDevice(await free.client(), free.id)
      await dev.addFav({ id: 'f1', name: 'Gratis' })
      await expect(dev.engine.sync()).rejects.toBeInstanceOf(SyncStop)
      expect(await dev.engine.pendingCount()).toBe(1)
      const { count } = await adminClient().from('favorites').select('*', { count: 'exact', head: true }).eq('user_id', free.id)
      expect(count).toBe(0)
    } finally {
      await deleteUser(free.id)
    }
  })

  it('si Premium termina, la sincronización se pausa pero los datos de la nube siguen ahí', async () => {
    const u = await testUser('expira', { premium: true })
    try {
      const dev = new FakeDevice(await u.client(), u.id)
      await dev.addFav({ id: 'f1', name: 'Antes' })
      await dev.engine.sync()
      await setSubscription(u.id, 'canceled')
      await dev.addFav({ id: 'f2', name: 'Después' })
      const err = await dev.engine.sync().catch((e) => e)
      expect(err).toBeInstanceOf(SyncStop)
      expect((err as SyncStop).reason).toBe('no-entitlement')
      const { data } = await (await u.client()).from('favorites').select('client_id')
      expect(data!.map((r) => r.client_id)).toEqual(['f1'])
    } finally {
      await deleteUser(u.id)
    }
  })
})
