import { defineConfig, devices } from '@playwright/test'

/**
 * Pruebas de Atlas Cloud contra la pila LOCAL de Supabase (Auth, base de datos, Storage,
 * Edge Functions y Mailpit). Ninguna cuenta real ni pago real.
 *   npx supabase start
 *   npx playwright test -c playwright.cloud.config.ts
 * Usa el servidor de desarrollo (lee .env.development.local con la URL y la clave anon locales).
 */
export default defineConfig({
  testDir: './e2e/cloud',
  timeout: 90_000,
  workers: 1,
  // En CI, además, una anotación por prueba fallida (visible en GitHub sin iniciar sesión).
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
    permissions: ['geolocation'],
    geolocation: { latitude: 39.4189, longitude: -0.7909, accuracy: 20 },
  },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 } } }],
  webServer: {
    command: 'npx vite --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
