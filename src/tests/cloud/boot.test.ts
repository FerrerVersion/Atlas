import { describe, expect, it } from 'vitest'
import { readAuthReturn } from '@/features/cloud/boot'
import { authMessage, checkCredentials } from '@/features/cloud/auth'

describe('vuelta de enlaces de la cuenta', () => {
  it('una visita normal no activa la nube', () => {
    expect(readAuthReturn('https://x.test/Atlas/')).toEqual({ openPanel: false, hasAuthParams: false, error: null, checkout: null })
  })
  it('confirmación de correo (PKCE): código en la URL y abre la cuenta', () => {
    const r = readAuthReturn('https://x.test/Atlas/?code=abc#cuenta')
    expect(r.hasAuthParams).toBe(true)
    expect(r.openPanel).toBe(true)
  })
  it('enlace caducado: mensaje claro, sin detalles técnicos', () => {
    const r = readAuthReturn('https://x.test/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
    expect(r.error).toBe('El enlace ha caducado o ya se usó. Pide uno nuevo.')
  })
  it('vuelta del pago: solo informa (el Premium lo concede el servidor)', () => {
    expect(readAuthReturn('https://x.test/?premium=checkout#premium').checkout).toBe('success')
    expect(readAuthReturn('https://x.test/?premium=cancelled#premium').checkout).toBe('cancel')
  })
})

describe('validación de credenciales en el cliente', () => {
  it('exige correo válido y contraseña de 10+ con letras y números', () => {
    expect(checkCredentials('no-es-correo', 'abcdefghij1')).toMatch(/correo/)
    expect(checkCredentials('a@b.es', 'corta1')).toMatch(/10 caracteres/)
    expect(checkCredentials('a@b.es', 'soloLetrasLargas')).toMatch(/10 caracteres/)
    expect(checkCredentials('a@b.es', 'clave2026segura')).toBeNull()
  })
  it('traduce los errores de Auth', () => {
    expect(authMessage(new Error('Invalid login credentials'))).toBe('Correo o contraseña incorrectos.')
    expect(authMessage(new Error('Email not confirmed'))).toMatch(/Confirma tu correo/)
    expect(authMessage(new Error('User already registered'))).toMatch(/Ya existe/)
    expect(authMessage(new Error('Failed to fetch'))).toMatch(/Sin conexión/)
  })
})
