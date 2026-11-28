import { useEffect, useId, useRef, useState } from 'react'
import { MapPin, Move, Star, Trash2, X } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { checkName, duplicateName, FAVORITE_NAME_MAX } from '@/features/favorites/favorites'
import { useAppStore } from '@/store/useAppStore'

/**
 * Guardar o editar un favorito: nombre propio obligatorio (validado), dirección y
 * coordenadas. Si ya existe otro con ese nombre se avisa y hay que confirmarlo (no se
 * sobrescribe nada). Al editar: cambiar la ubicación o eliminarlo.
 */
export function FavoriteDialog() {
  const draft = useAppStore((s) => s.favoriteDraft)
  if (!draft) return null
  // `key`: el formulario empieza de cero con cada lugar.
  return <FavoriteForm key={`${draft.mode}:${draft.id ?? `${draft.lat},${draft.lng}`}`} />
}

function FavoriteForm() {
  const draft = useAppStore((s) => s.favoriteDraft)!
  const favorites = useAppStore((s) => s.favorites)
  const [name, setName] = useState(draft.name)
  const [touched, setTouched] = useState(false)
  const [confirmDuplicate, setConfirmDuplicate] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const errorId = useId()
  const s = useAppStore.getState

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && s().closeFavoriteDialog()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [s])

  const check = checkName(name)
  const dup = check.ok ? duplicateName(favorites, check.name, draft.id) : undefined
  const showError = touched && !check.ok

  const save = () => {
    setTouched(true)
    if (!check.ok) return input.current?.focus()
    if (dup && !confirmDuplicate) return setConfirmDuplicate(true)
    if (draft.mode === 'edit' && draft.id) {
      s().updateFavorite(draft.id, { name: check.name })
      s().notify(`Favorito actualizado: ${check.name}`, 'success')
    } else {
      s().addFavorite({ name: check.name, lat: draft.lat, lng: draft.lng, address: draft.address, source: draft.source })
      s().notify(`Guardado en favoritos: ${check.name}`, 'success')
    }
    s().closeFavoriteDialog()
  }

  return (
    <div className="fixed inset-0 z-[1300] grid place-items-center bg-slate-950/40 p-4 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && s().closeFavoriteDialog()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass-strong w-full max-w-sm rounded-3xl p-5 shadow-glass"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="mb-4 flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-on-accent">
            <Star className="h-5 w-5" />
          </span>
          <h2 id={titleId} className="flex-1 text-base font-semibold">
            {draft.mode === 'edit' ? 'Editar favorito' : 'Guardar en favoritos'}
          </h2>
          <IconButton label="Cancelar" size="sm" type="button" onClick={() => s().closeFavoriteDialog()}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor={`${titleId}-name`}>
          Nombre del lugar
        </label>
        <div className="relative mt-1">
          <input
            ref={input}
            id={`${titleId}-name`}
            value={name}
            maxLength={FAVORITE_NAME_MAX}
            placeholder="Casa, Trabajo, Gimnasio…"
            autoComplete="off"
            aria-invalid={showError}
            aria-describedby={errorId}
            onChange={(e) => {
              setName(e.target.value)
              setConfirmDuplicate(false)
            }}
            onBlur={() => setTouched(true)}
            className="focus-ring h-11 w-full rounded-xl border border-slate-300/70 bg-white/80 px-3 pr-14 text-sm dark:border-white/15 dark:bg-slate-900/60"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-slate-500 tabular-nums" aria-hidden="true">
            {name.length}/{FAVORITE_NAME_MAX}
          </span>
        </div>
        <p id={errorId} className="mt-1 min-h-4 text-xs" role={showError || dup ? 'alert' : undefined}>
          {showError && !check.ok ? (
            <span className="text-rose-600 dark:text-rose-400">{check.error}</span>
          ) : dup ? (
            <span className="text-amber-700 dark:text-amber-400">
              Ya tienes un favorito llamado «{dup.name}».{confirmDuplicate ? ' Pulsa otra vez para guardarlo igualmente.' : ''}
            </span>
          ) : null}
        </p>

        <div className="mt-2 flex gap-2 rounded-xl bg-slate-900/5 p-3 text-xs dark:bg-white/5">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <div className="min-w-0">
            {draft.address && <p className="truncate text-slate-700 dark:text-slate-200">{draft.address}</p>}
            <p className="text-slate-500 tabular-nums" data-testid="favorite-coords">
              {draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}
            </p>
          </div>
        </div>

        {draft.mode === 'edit' && draft.id && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              icon={<Move className="h-3.5 w-3.5" />}
              onClick={() => {
                s().closeFavoriteDialog()
                s().setRelocatingFavorite(draft.id!)
              }}
            >
              Cambiar ubicación
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-rose-600 dark:text-rose-400"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => {
                if (!confirmDelete) return setConfirmDelete(true)
                s().removeFavorite(draft.id!)
                s().closeFavoriteDialog()
                s().notify('Favorito eliminado.', 'info')
              }}
            >
              {confirmDelete ? '¿Eliminar? Pulsa otra vez' : 'Eliminar'}
            </Button>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => s().closeFavoriteDialog()}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            {dup && confirmDuplicate ? 'Guardar igualmente' : 'Guardar'}
          </Button>
        </div>
      </form>
    </div>
  )
}
