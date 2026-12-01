import type { SupabaseClient } from './deps.ts'

/**
 * Registro de eventos de seguridad (audit.security_events). Nunca guarda contraseñas,
 * tokens, secretos, correos ni IP completas. Nunca hace fallar la petición: si el
 * registro falla, se anota en los logs y se sigue.
 */
export type SecurityEvent =
  | 'rate_limited'
  | 'reauth_required'
  | 'mfa_required'
  | 'account_deleted'
  | 'webhook_invalid_signature'
  | 'webhook_owner_mismatch'
  | 'webhook_processing_failed'
  | 'reconcile_unauthorized'
  | 'checkout_started'
  | 'access_restored'

export async function logEvent(
  db: SupabaseClient,
  kind: SecurityEvent,
  severity: 'info' | 'warning' | 'critical',
  userId: string | null = null,
  details: Record<string, string | number | boolean | null> = {},
) {
  try {
    const { error } = await db.schema('audit').from('security_events').insert({ kind, severity, user_id: userId, source: 'edge', details })
    if (error) console.error('[atlas] audit', error.code ?? '')
  } catch {
    console.error('[atlas] audit unavailable')
  }
}

/** Red de origen sin identificar a la persona (IPv4 /24, IPv6 /48): para ver ataques distribuidos. */
export function networkOf(req: Request): string | null {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return ip.split('.').slice(0, 3).join('.') + '.0/24'
  if (ip.includes(':')) return ip.split(':').slice(0, 3).join(':') + '::/48'
  return null
}
