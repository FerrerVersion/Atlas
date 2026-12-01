import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy } from '../../../csp.config'
import { OVERPASS_ENDPOINTS } from '@/features/osm/overpassService'
import { TILE_PROVIDERS } from '@/features/map/tileProviders'

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(name + ' '))!.split(' ').slice(1)
const allowed = (sources: string[], url: string) => {
  const u = new URL(url.replace('{s}', 'a'))
  return sources.some((s) => s === u.origin || (s.startsWith('https://*.') && u.protocol === 'https:' && u.hostname.endsWith(s.slice('https://*'.length))))
}

describe('Política de seguridad de contenido (CSP)', () => {
  const csp = contentSecurityPolicy('https://abcd.supabase.co/')

  it('sin scripts en línea, eval, plugins ni marcos', () => {
    expect(directive(csp, 'script-src')).toEqual(["'self'"])
    expect(csp).not.toMatch(/unsafe-eval/)
    expect(directive(csp, 'object-src')).toEqual(["'none'"])
    expect(directive(csp, 'base-uri')).toEqual(["'self'"])
    expect(directive(csp, 'frame-src')).toEqual(["'none'"])
  })

  it('permite exactamente los servicios que Atlas usa (si se añade uno, esta prueba avisa)', () => {
    const connect = directive(csp, 'connect-src')
    for (const e of OVERPASS_ENDPOINTS) expect(allowed(connect, e), e).toBe(true)
    expect(allowed(connect, 'https://photon.komoot.io/api')).toBe(true)
    expect(allowed(connect, 'https://nominatim.openstreetmap.org/reverse')).toBe(true)
    expect(connect).toContain('https://abcd.supabase.co')
    const img = directive(csp, 'img-src')
    for (const p of Object.values(TILE_PROVIDERS)) expect(allowed(img, p.url), p.url).toBe(true)
  })

  it('no abre conexiones a cualquier sitio', () => {
    expect(allowed(directive(csp, 'connect-src'), 'https://evil.example/robar')).toBe(false)
    expect(directive(csp, 'connect-src').some((s) => s.includes('*'))).toBe(false)
  })

  it('sin URL de Supabase (o con una inválida), no se añade nada', () => {
    expect(contentSecurityPolicy('')).not.toMatch(/supabase/)
    expect(contentSecurityPolicy('javascript:alert(1)')).not.toMatch(/javascript/)
  })
})
