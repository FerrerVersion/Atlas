#!/usr/bin/env node
/**
 * Escáner de secretos de Atlas (sin dependencias). Revisa los archivos versionados (y los
 * nuevos no ignorados) y, con --history, todo el historial de git. Nunca imprime el
 * secreto completo. Sale con código 1 si encuentra algo.
 *   node scripts/security/scan-secrets.mjs [--history]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const PATTERNS = [
  ['Stripe secret key', /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/g],
  ['Stripe webhook secret', /\bwhsec_[A-Za-z0-9]{16,}/g],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{16,}/g],
  ['JWT (posible service_role)', /\beyJhbGciOi[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/g],
  ['Clave privada', /-----BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/g],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/g],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}/g],
  ['Contraseña en URL', /\b[a-z]+:\/\/[^\s:/@]+:[^\s@/]{6,}@[^\s]+/g],
]
// Valores públicos o de demostración que no son secretos (documentados).
const ALLOW = [
  /postgresql:\/\/postgres:postgres@127\.0\.0\.1/, // pila local de Supabase (solo en el historial de git)
]
const FORBIDDEN_FILES = /(^|\/)(\.env(\.[^/]*)?|.*\.pem|.*\.p12|.*\.jks|.*\.keystore|serviceAccount.*\.json|credentials\.json)$/
const ALLOWED_FILES = /(^|\/)\.env\.example$/

const mask = (s) => s.slice(0, 10) + '…' + `(${s.length} car.)`
const findings = []

function scan(text, where) {
  for (const [name, re] of PATTERNS) {
    for (const m of text.matchAll(re)) {
      if (ALLOW.some((a) => a.test(m[0]))) continue
      findings.push(`${where}: ${name}: ${mask(m[0])}`)
    }
  }
}

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z']).toString().split('\0').filter(Boolean)
for (const f of files) {
  if (FORBIDDEN_FILES.test(f) && !ALLOWED_FILES.test(f)) findings.push(`${f}: archivo que no debe estar en git`)
  let text = ''
  try {
    text = readFileSync(f, 'utf8')
  } catch {
    continue
  }
  if (text.includes('\0')) continue // binario
  scan(text, f)
}

if (process.argv.includes('--history')) {
  const log = execFileSync('git', ['log', '--all', '-p', '--no-color', '--no-ext-diff'], { maxBuffer: 1 << 30 }).toString()
  scan(log, 'historial de git')
  const names = execFileSync('git', ['log', '--all', '--name-only', '--pretty=format:']).toString().split('\n')
  for (const n of new Set(names)) if (n && FORBIDDEN_FILES.test(n) && !ALLOWED_FILES.test(n)) findings.push(`historial: ${n}: archivo sensible versionado alguna vez`)
}

if (findings.length) {
  console.error(`✗ ${findings.length} posible(s) secreto(s). Si es real: revócalo y rótalo YA (ver docs/security/ATLAS_INCIDENT_RESPONSE.md).`)
  for (const f of findings) console.error('  - ' + f)
  process.exit(1)
}
console.log(`✓ Sin secretos en ${files.length} archivos${process.argv.includes('--history') ? ' ni en el historial' : ''}.`)
