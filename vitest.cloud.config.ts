import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

/**
 * Pruebas de integración de Atlas Cloud contra la pila LOCAL de Supabase (base de datos,
 * Auth, Storage y Edge Functions reales). Sin cuentas reales ni pagos reales.
 *   npx supabase start
 *   npm run test:cloud
 */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/tests/cloud-integration/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
})
