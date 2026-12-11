#!/usr/bin/env node
/**
 * Comprobación estática de la configuración de seguridad del frontend de Atlas (sin
 * dependencias). Falla (código 1) si el código de la app usa HTML o código dinámico (XSS)
 * o lee variables de entorno que no sean públicas.
 *   node scripts/security/check-config.mjs
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const errors = []
const ok = (cond, msg) => cond || errors.push(msg)

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
for (const f of walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('/tests/'))) {
  // Sin comentarios (la documentación puede nombrar lo que NO debe estar).
  const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  ok(!/import\.meta\.env\.(?!VITE_|DEV|PROD|BASE_URL|MODE)/.test(s), `${f}: variable de entorno no pública en el frontend`)
  ok(!/dangerouslySetInnerHTML|\beval\(|new Function\(/.test(s), `${f}: HTML o código dinámico (XSS)`)
}

if (errors.length) {
  console.error(`✗ ${errors.length} problema(s) de configuración de seguridad:`)
  for (const e of errors) console.error('  - ' + e)
  process.exit(1)
}
console.log('✓ Configuración de seguridad correcta.')
