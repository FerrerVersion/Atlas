import { useState, type FormEvent, type ReactNode } from 'react'
import { KeyRound, LogOut, MailCheck, MonitorX, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Section, Segmented, Spinner } from '@/components/ui/Controls'
import {
  confirmMfaEnrollment,
  deleteAccount,
  disableMfa,
  requestPasswordReset,
  signIn,
  signOut,
  signOutEverywhere,
  signUp,
  startMfaEnrollment,
  updatePassword,
  verifyMfaCode,
} from '@/features/cloud/auth'
import { signOutAndWipe } from '@/features/cloud/privacy'
import { useAppStore } from '@/store/useAppStore'
import { useCloudStore } from '@/store/useCloudStore'

type Mode = 'signin' | 'signup' | 'reset'

const inputCls = 'focus-ring mt-1 h-11 w-full rounded-xl border border-slate-300/70 bg-white/80 px-3 text-sm dark:border-white/15 dark:bg-slate-900/60'

function Field({ id, label, children }: { id: string; label: string; children: (id: string) => ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </label>
      {children(id)}
    </div>
  )
}

/** Envía un formulario mostrando el error del servidor (ya en lenguaje claro). */
function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = (fn: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido completar la operación.')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

const ErrorText = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
      {text}
    </p>
  ) : null

export function AccountSection() {
  const user = useCloudStore((s) => s.user)
  const recovery = useCloudStore((s) => s.recovery)
  if (recovery && user) return <NewPassword />
  if (user?.mfa === 'pending') return <MfaChallenge />
  return user ? <SignedIn /> : <SignedOut />
}

function SignedOut() {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const { busy, error, setError, run } = useSubmit()
  const notify = useAppStore((s) => s.notify)

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-slate-900/5 p-5 text-center dark:bg-white/5" data-testid="cloud-mail-sent">
        <MailCheck className="h-7 w-7 text-accent" aria-hidden="true" />
        <p className="text-sm font-medium">Revisa tu correo</p>
        <p className="text-xs text-slate-600 dark:text-slate-400">{sent}</p>
        <Button size="sm" variant="ghost" onClick={() => (setSent(null), setMode('signin'))}>
          Volver
        </Button>
      </div>
    )
  }

  const submit = run(async () => {
    if (mode === 'signin') {
      await signIn(email, password)
      notify('Sesión iniciada', 'success')
    } else if (mode === 'signup') {
      const { needsConfirmation } = await signUp(email, password, accepted)
      if (needsConfirmation) setSent(`Si ${email.trim()} no tenía cuenta, te hemos enviado un enlace para confirmarla. Si ya la tenías, inicia sesión o recupera la contraseña.`)
    } else {
      await requestPasswordReset(email)
      setSent('Si existe una cuenta con ese correo, recibirás un enlace para elegir otra contraseña.')
    }
  })

  return (
    <Section title="Cuenta">
      <Segmented<Mode>
        label="Acción de cuenta"
        value={mode}
        onChange={(m) => (setMode(m), setError(null))}
        options={[
          { value: 'signin', label: 'Entrar' },
          { value: 'signup', label: 'Crear cuenta' },
        ]}
      />
      <form className="mt-3 space-y-3" onSubmit={submit} noValidate aria-label={mode === 'signup' ? 'Crear cuenta' : mode === 'reset' ? 'Recuperar contraseña' : 'Iniciar sesión'}>
        <Field id="cloud-email" label="Correo electrónico">
          {(id) => <input id={id} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />}
        </Field>
        {mode !== 'reset' && (
          <Field id="cloud-password" label="Contraseña">
            {(id) => (
              <input
                id={id}
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'signup' ? 10 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={mode === 'signup' ? 'cloud-password-hint' : undefined}
                className={inputCls}
              />
            )}
          </Field>
        )}
        {mode === 'signup' && (
          <>
            <p id="cloud-password-hint" className="text-xs text-slate-600 dark:text-slate-400">
              Mínimo 10 caracteres, con letras y números.
            </p>
            <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--ui-accent)]" />
              <span>
                Acepto que Atlas guarde mi correo para la cuenta. Mis recorridos, favoritos y ajustes solo se suben si activo la sincronización, y puedo exportarlos o borrarlos
                cuando quiera.
              </span>
            </label>
          </>
        )}
        <ErrorText text={error} />
        <Button type="submit" variant="primary" className="w-full" disabled={busy || (mode === 'signup' && !accepted)}>
          {busy ? <Spinner /> : mode === 'signin' ? 'Iniciar sesión' : mode === 'signup' ? 'Crear cuenta' : 'Enviar enlace'}
        </Button>
        <button
          type="button"
          className="focus-ring block w-full rounded text-center text-xs font-medium text-slate-600 hover:underline dark:text-slate-300"
          onClick={() => (setMode(mode === 'reset' ? 'signin' : 'reset'), setError(null))}
        >
          {mode === 'reset' ? 'Volver a iniciar sesión' : '¿Has olvidado la contraseña?'}
        </button>
      </form>
    </Section>
  )
}

function NewPassword() {
  const [password, setPassword] = useState('')
  const { busy, error, run } = useSubmit()
  const notify = useAppStore((s) => s.notify)
  return (
    <Section title="Elige una contraseña nueva">
      <form
        className="space-y-3"
        aria-label="Nueva contraseña"
        onSubmit={run(async () => {
          await updatePassword(password)
          notify('Contraseña cambiada', 'success')
        })}
      >
        <Field id="cloud-new-password" label="Contraseña nueva">
          {(id) => <input id={id} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />}
        </Field>
        <p className="text-xs text-slate-600 dark:text-slate-400">Mínimo 10 caracteres, con letras y números.</p>
        <ErrorText text={error} />
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>
          {busy ? <Spinner /> : 'Guardar contraseña'}
        </Button>
      </form>
    </Section>
  )
}

function SignedIn() {
  const user = useCloudStore((s) => s.user)!
  const notify = useAppStore((s) => s.notify)
  const { busy, error, run } = useSubmit()
  return (
    <Section title="Cuenta">
      <div className="flex items-center gap-3 rounded-2xl bg-slate-900/5 p-3 dark:bg-white/5" data-testid="cloud-account">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent/12 text-accent">
          <UserRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{user.email}</span>
          <span className="block text-xs text-slate-600 dark:text-slate-400">{user.confirmed ? 'Sesión iniciada en este dispositivo' : 'Correo sin confirmar'}</span>
        </span>
      </div>
      <ErrorText text={error} />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          icon={<LogOut className="h-3.5 w-3.5" />}
          disabled={busy}
          onClick={run(async () => {
            await signOut()
            notify('Sesión cerrada. Tus datos siguen en este dispositivo.', 'info')
          })}
        >
          Cerrar sesión
        </Button>
      </div>
      <SecurityOptions />
      <DeleteAccount />
    </Section>
  )
}

const codeInput = (id: string, value: string, onChange: (v: string) => void) => (
  <input
    id={id}
    value={value}
    onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
    inputMode="numeric"
    autoComplete="one-time-code"
    pattern="[0-9]{6}"
    maxLength={6}
    className={`${inputCls} tracking-[0.4em] tabular-nums`}
  />
)

/** Segundo paso del inicio de sesión cuando la cuenta tiene la verificación en dos pasos. */
function MfaChallenge() {
  const [code, setCode] = useState('')
  const { busy, error, run } = useSubmit()
  return (
    <Section title="Verificación en dos pasos">
      <form className="space-y-3" aria-label="Código de verificación" onSubmit={run(() => verifyMfaCode(code))}>
        <p className="text-sm text-slate-600 dark:text-slate-400">Escribe el código de 6 cifras que muestra tu app de autenticación.</p>
        <Field id="cloud-mfa-code" label="Código">
          {(id) => codeInput(id, code, setCode)}
        </Field>
        <ErrorText text={error} />
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => void signOut()}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" className="flex-1" disabled={busy || code.length !== 6}>
            {busy ? <Spinner /> : 'Verificar'}
          </Button>
        </div>
      </form>
    </Section>
  )
}

/** Seguridad de la cuenta: MFA, sesiones en otros dispositivos y dispositivos compartidos. */
function SecurityOptions() {
  const mfa = useCloudStore((s) => s.user?.mfa)
  const notify = useAppStore((s) => s.notify)
  const [enroll, setEnroll] = useState<{ factorId: string; qr: string; secret: string } | null>(null)
  const [code, setCode] = useState('')
  const [wipeAsk, setWipeAsk] = useState(false)
  const { busy, error, run } = useSubmit()
  return (
    <details className="rounded-2xl bg-slate-900/5 px-3 py-1 dark:bg-white/5" data-testid="cloud-security">
      <summary className="flex cursor-pointer items-center gap-2 py-2 text-sm font-medium">
        <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" /> Seguridad
      </summary>
      <div className="space-y-3 pb-3">
        <ErrorText text={error} />
        {/* Verificación en dos pasos (TOTP). */}
        {mfa === 'ok' ? (
          <div className="space-y-2">
            <p className="text-xs text-emerald-700 dark:text-emerald-300" data-testid="mfa-on">
              Verificación en dos pasos activada.
            </p>
            <Button size="sm" variant="ghost" disabled={busy} onClick={run(async () => (await disableMfa(), notify('Verificación en dos pasos desactivada.', 'info')))}>
              Desactivar verificación en dos pasos
            </Button>
          </div>
        ) : enroll ? (
          <form
            className="space-y-2"
            aria-label="Activar verificación en dos pasos"
            onSubmit={run(async () => {
              await confirmMfaEnrollment(enroll.factorId, code)
              setEnroll(null)
              setCode('')
              notify('Verificación en dos pasos activada.', 'success')
            })}
          >
            <p className="text-xs text-slate-600 dark:text-slate-400">Escanea el código con tu app de autenticación (Google Authenticator, 1Password, Authy…) o escribe la clave.</p>
            <img src={enroll.qr} alt="Código QR para la app de autenticación" className="mx-auto h-40 w-40 rounded-lg bg-white p-2" />
            <p className="text-center font-mono text-[11px] break-all text-slate-600 select-all dark:text-slate-300" data-testid="mfa-secret">
              {enroll.secret}
            </p>
            <Field id="cloud-mfa-enroll-code" label="Código de la app">
              {(id) => codeInput(id, code, setCode)}
            </Field>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEnroll(null)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={busy || code.length !== 6}>
                Activar
              </Button>
            </div>
          </form>
        ) : (
          <Button size="sm" icon={<KeyRound className="h-3.5 w-3.5" />} disabled={busy} onClick={run(async () => setEnroll(await startMfaEnrollment()))}>
            Activar verificación en dos pasos
          </Button>
        )}

        <Button
          size="sm"
          variant="ghost"
          icon={<MonitorX className="h-3.5 w-3.5" />}
          disabled={busy}
          onClick={run(async () => (await signOutEverywhere(), notify('Sesión cerrada en todos los dispositivos.', 'info')))}
        >
          Cerrar sesión en todos los dispositivos
        </Button>

        {wipeAsk ? (
          <div className="space-y-2 rounded-xl bg-rose-500/8 p-2" role="group" aria-label="Borrar datos de este dispositivo">
            <p className="text-xs text-rose-800 dark:text-rose-200">
              Se cerrará la sesión y se borrarán de ESTE dispositivo tus favoritos, recorridos, perfil, foto e historial de búsqueda. Lo que hay en la nube no se toca.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setWipeAsk(false)}>
                Cancelar
              </Button>
              <Button size="sm" variant="danger" disabled={busy} onClick={run(async () => (await signOutAndWipe(), notify('Sesión cerrada y datos borrados de este dispositivo.', 'info')))}>
                Cerrar sesión y borrar
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="ghost" icon={<LogOut className="h-3.5 w-3.5" />} onClick={() => setWipeAsk(true)}>
            Cerrar sesión y borrar los datos de este dispositivo
          </Button>
        )}
      </div>
    </details>
  )
}

function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [typed, setTyped] = useState('')
  const [code, setCode] = useState('')
  const hasMfa = useCloudStore((s) => s.user?.mfa !== 'none')
  const { busy, error, run } = useSubmit()
  const notify = useAppStore((s) => s.notify)
  if (!open) {
    return (
      <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>
        Eliminar cuenta
      </Button>
    )
  }
  return (
    <form
      className="space-y-3 rounded-2xl bg-rose-500/8 p-3"
      aria-label="Eliminar cuenta"
      onSubmit={run(async () => {
        await deleteAccount(password, code)
        notify('Cuenta eliminada. Los datos de este dispositivo siguen aquí.', 'info')
      })}
    >
      <p className="text-xs text-rose-800 dark:text-rose-200">
        Se borrarán para siempre tu cuenta y todo lo guardado en la nube (recorridos, favoritos, ajustes y archivos), y se cancelará Premium si lo tienes. Lo que hay en este
        dispositivo no se toca. No se puede deshacer.
      </p>
      <Field id="cloud-delete-password" label="Tu contraseña">
        {(id) => <input id={id} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />}
      </Field>
      {hasMfa && (
        <Field id="cloud-delete-code" label="Código de tu app de autenticación">
          {(id) => codeInput(id, code, setCode)}
        </Field>
      )}
      <Field id="cloud-delete-confirm" label="Escribe ELIMINAR para confirmar">
        {(id) => <input id={id} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={inputCls} />}
      </Field>
      <ErrorText text={error} />
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" variant="danger" disabled={busy || typed.trim() !== 'ELIMINAR' || !password || (hasMfa && code.length !== 6)}>
          {busy ? <Spinner /> : 'Eliminar para siempre'}
        </Button>
      </div>
    </form>
  )
}
