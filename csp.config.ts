/**
 * Política de seguridad de contenido (CSP) de Atlas. La usa vite.config.ts (se inyecta en
 * el HTML compilado) y la comprueban las pruebas (src/tests/security/csp.test.ts).
 */
const OVERPASS_HOSTS = ['https://overpass-api.de', 'https://overpass.private.coffee', 'https://maps.mail.ru']
export function contentSecurityPolicy(supabaseUrl?: string): string {
  let supabase = ''
  try {
    supabase = supabaseUrl ? new URL(supabaseUrl).origin : ''
  } catch {
    supabase = ''
  }
  return [
    "default-src 'self'",
    "script-src 'self'",
    // Estilos en línea: Leaflet y React los usan para posicionar; no ejecutan código.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://tile.openstreetmap.org https://server.arcgisonline.com https://*.tile.opentopomap.org",
    "font-src 'self' data:",
    ['connect-src', "'self'", 'blob:', ...OVERPASS_HOSTS, 'https://photon.komoot.io', 'https://nominatim.openstreetmap.org', supabase].filter(Boolean).join(' '),
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

