import { env } from './env.ts'

/** CORS: solo los orígenes de Atlas (lista en ALLOWED_ORIGINS). */
export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const allowed = env.allowedOrigins()
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0] ?? 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
}

export function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders(req) } })
}

export const preflight = (req: Request) => (req.method === 'OPTIONS' ? new Response(null, { status: 204, headers: corsHeaders(req) }) : null)

/** Error para el cliente sin detalles internos. */
export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
  }
}

/** Cuerpo JSON pequeño y de tipo objeto (o error 400). */
export async function readJson(req: Request, maxBytes = 4096): Promise<Record<string, unknown>> {
  const text = await req.text()
  if (text.length > maxBytes) throw new HttpError(413, 'too_large', 'Petición demasiado grande.')
  if (!text) return {}
  try {
    const v = JSON.parse(text)
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error()
    return v as Record<string, unknown>
  } catch {
    throw new HttpError(400, 'bad_json', 'Petición no válida.')
  }
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const pre = preflight(req)
    if (pre) return pre
    if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' })
    try {
      return await fn(req)
    } catch (e) {
      if (e instanceof HttpError) return json(req, e.status, { error: e.code, message: e.message })
      // Registro para el operador (nunca se envía al cliente). Sin `details` ni `hint` de
      // PostgREST, que pueden llevar valores de las filas (L-5).
      const err = e as { message?: string; code?: string; status?: number }
      console.error('[atlas]', new URL(req.url).pathname, err?.code ?? '', String(err?.message ?? '').slice(0, 200), err?.status ?? '')
      return json(req, 500, { error: 'internal', message: 'Error interno. Inténtalo de nuevo.' })
    }
  }
}
