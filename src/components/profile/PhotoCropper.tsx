import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, X, ZoomIn } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { AVATAR_SIZE, cropRect, dragCrop, MAX_ZOOM, renderAvatar, type Crop } from '@/features/profile/avatarImage'

const PREVIEW = 240

/**
 * Ajustar la foto al avatar circular: arrastrar para encuadrar y acercar con el control
 * (o la rueda). «Usar foto» la recorta y reduce a 256 × 256; «Cancelar» no cambia nada.
 */
export function PhotoCropper({ image, onCancel, onDone }: { image: ImageBitmap; onCancel: () => void; onDone: (blob: Blob) => Promise<void> }) {
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)

  // Vista previa: el mismo recorte que se guardará.
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const { sx, sy, size } = cropRect(image.width, image.height, crop)
    ctx.clearRect(0, 0, PREVIEW * 2, PREVIEW * 2)
    ctx.drawImage(image, sx, sy, size, size, 0, 0, PREVIEW * 2, PREVIEW * 2)
  }, [image, crop])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  // En el documento (no dentro del panel: su efecto de cristal confinaría el diálogo).
  return createPortal(
    <div className="fixed inset-0 z-[1300] grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-[2px]">
      <div role="dialog" aria-modal="true" aria-label="Ajustar la foto de perfil" className="glass-strong w-full max-w-sm rounded-3xl p-5 shadow-glass">
        <h2 className="mb-1 text-base font-semibold">Ajustar la foto</h2>
        <p className="mb-4 text-xs text-slate-600 dark:text-slate-400">Arrastra para encuadrar y acerca con el control. Se guardará a {AVATAR_SIZE} × {AVATAR_SIZE} píxeles.</p>
        <div className="flex justify-center">
          <canvas
            ref={canvas}
            width={PREVIEW * 2}
            height={PREVIEW * 2}
            style={{ width: PREVIEW, height: PREVIEW }}
            className="cursor-grab touch-none rounded-full bg-slate-200 shadow-inner ring-4 ring-accent/40 active:cursor-grabbing dark:bg-slate-800"
            aria-label="Vista previa del avatar"
            role="img"
            data-testid="crop-preview"
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!drag.current) return
              const dx = e.clientX - drag.current.x
              const dy = e.clientY - drag.current.y
              drag.current = { x: e.clientX, y: e.clientY }
              setCrop((c) => dragCrop(c, dx, dy, PREVIEW, image.width, image.height))
            }}
            onPointerUp={() => (drag.current = null)}
            onWheel={(e) => setCrop((c) => ({ ...c, zoom: Math.min(MAX_ZOOM, Math.max(1, c.zoom - e.deltaY * 0.002)) }))}
          />
        </div>
        <label className="mt-4 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <ZoomIn className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">Zoom</span>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={crop.zoom}
            onChange={(e) => setCrop((c) => ({ ...c, zoom: Number(e.target.value) }))}
            className="w-full accent-[var(--color-accent)]"
            aria-label="Zoom de la foto"
          />
        </label>
        {error && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" icon={<X className="h-4 w-4" />} onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            icon={<Check className="h-4 w-4" />}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                await onDone(await renderAvatar(image, crop))
              } catch (e) {
                setError((e as Error).message || 'No se ha podido guardar la foto.')
                setBusy(false)
              }
            }}
          >
            Usar foto
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
