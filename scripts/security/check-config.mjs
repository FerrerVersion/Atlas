#!/usr/bin/env node
/**
 * Comprobación estática de la configuración de seguridad de Atlas (sin dependencias).
 * Falla (código 1) si algo se ha relajado: Auth, migraciones (RLS, search_path, GRANT a
 * anon, buckets públicos), variables VITE_ y claves de servidor en el frontend.
 *   node scripts/security/check-config.mjs
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const errors = []
const ok = (cond, msg) => cond || errors.push(msg)

// --- Supabase Auth (config.jsonc) -------------------------------------------------
const raw = readFileSync('supabase/config.jsonc', 'utf8')
const config = JSON.parse(raw.replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'))
const a = config.auth
ok(a.enable_anonymous_sign_ins === false, 'auth: los inicios de sesión anónimos deben estar desactivados')
ok(a.minimum_password_length >= 10, 'auth: contraseña mínima de 10 caracteres')
ok(a.password_requirements && a.password_requirements !== '', 'auth: requisitos de contraseña')
ok(a.enable_refresh_token_rotation === true, 'auth: rotación de refresh tokens')
ok(a.jwt_expiry <= 3600, 'auth: los access tokens deben caducar en 1 h o menos')
ok(a.email.enable_confirmations === true, 'auth: confirmación de correo obligatoria')
ok(a.email.secure_password_change === true, 'auth: secure_password_change (H-1)')
ok(a.email.require_current_password === true, 'auth: require_current_password (H-1)')
ok(/^([6-9]\d|\d{3,})s$|^\d+m$/.test(a.email.max_frequency), 'auth: al menos 60 s entre correos (M-3)')
ok(a.mfa.totp.enroll_enabled && a.mfa.totp.verify_enabled, 'auth: MFA TOTP disponible (M-4)')
ok(a.hook?.password_verification_attempt?.enabled === true, 'auth: bloqueo por cuenta (hook, M-11)')
ok(config.functions?.['stripe-webhook']?.verify_jwt === false, 'functions: el webhook se autentica por firma (verify_jwt false)')

// --- Migraciones ------------------------------------------------------------------------
const dir = 'supabase/migrations'
const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => [f, readFileSync(join(dir, f), 'utf8')])
const all = sql.map(([, s]) => s).join('\n')
for (const [, t] of all.matchAll(/create table (public\.[a-z_]+)/g)) {
  ok(new RegExp(`alter table ${t.replace('.', '\\.')} enable row level security|'${t.split('.')[1]}'`).test(all) || /foreach t in array/.test(all), `RLS: ${t} sin «enable row level security»`)
}
for (const [f, s] of sql) {
  for (const m of s.matchAll(/create (or replace )?function ([\w.]+)\([^)]*\)[\s\S]*?\$\$/g)) {
    const head = m[0]
    if (/security definer/.test(head)) ok(/set search_path = ''/.test(head), `${f}: ${m[2]} es SECURITY DEFINER sin search_path vacío`)
  }
  ok(!/grant\s+(all|select|insert|update|delete)[^;]*\bto\s+anon\b/i.test(s), `${f}: GRANT de tablas a anon`)
  ok(!/\bpublic\s*,\s*true\b|'tracks',\s*'tracks',\s*true|'avatars',\s*'avatars',\s*true/.test(s), `${f}: bucket público`)
  ok(!/execute\s+format\([^)]*\|\|/i.test(s), `${f}: SQL dinámico con concatenación`)
}

// --- Frontend: nada secreto en VITE_ ni claves de servidor -----------------------------
const example = readFileSync('.env.example', 'utf8')
for (const [, k, v] of example.matchAll(/^(VITE_[A-Z_]+)=(.*)$/gm)) {
  ok(!/SECRET|SERVICE|PRIVATE|WEBHOOK|STRIPE_(SECRET|KEY)/.test(k), `.env.example: ${k} parece un secreto en VITE_`)
  ok(!/^(sk_|whsec_|sb_secret_|eyJ)/.test(v.trim()), `.env.example: ${k} tiene un valor real`)
}
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
for (const f of walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('/tests/'))) {
  // Sin comentarios (la documentación puede nombrar lo que NO debe estar).
  const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  ok(!/service_role|SERVICE_ROLE|STRIPE_SECRET|WEBHOOK_SECRET|import\.meta\.env\.(?!VITE_|DEV|PROD|BASE_URL|MODE)/.test(s), `${f}: referencia a un secreto de servidor en el frontend`)
  ok(!/dangerouslySetInnerHTML|\beval\(|new Function\(/.test(s), `${f}: HTML o código dinámico (XSS)`)
}

if (errors.length) {
  console.error(`✗ ${errors.length} problema(s) de configuración de seguridad:`)
  for (const e of errors) console.error('  - ' + e)
  process.exit(1)
}
console.log('✓ Configuración de seguridad correcta.')
