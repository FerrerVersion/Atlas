import type { SupabaseClient } from '@supabase/supabase-js'
import { cloudConfig } from './config'

/**
 * Cliente de Supabase, cargado bajo demanda (import dinámico): quien no usa la nube no
 * descarga supabase-js. La sesión se guarda en localStorage y se restaura al abrir la PWA.
 */
let client: Promise<SupabaseClient> | null = null

export function getSupabase(): Promise<SupabaseClient> {
  if (!cloudConfig.enabled) return Promise.reject(new Error('Atlas Cloud no está configurado en esta versión.'))
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(cloudConfig.url, cloudConfig.anonKey, {
      auth: {
        storageKey: cloudConfig.authStorageKey,
        persistSession: true,
        autoRefreshToken: true,
        // Enlaces de confirmación y de recuperación de contraseña vuelven a la app.
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    }),
  )
  return client
}

/** Solo para pruebas. */
export function setSupabaseForTests(c: SupabaseClient | null) {
  client = c ? Promise.resolve(c) : null
}

/** Llama a una Edge Function con la sesión actual (el servidor identifica al usuario por su token). */
export async function callFunction<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const sb = await getSupabase()
  const { data, error } = await sb.functions.invoke<T>(name, { body })
  if (error) {
    // Mensaje del servidor (ya pensado para el usuario) si lo hay.
    const ctx = (error as { context?: Response }).context
    let message = 'No se ha podido completar la operación. Inténtalo de nuevo.'
    try {
      const j = ctx ? await ctx.json() : null
      if (j?.message) message = j.message
    } catch {
      /* sin cuerpo */
    }
    throw new Error(message)
  }
  return data as T
}
