/**
 * Preparar la foto de perfil en el navegador (sin dependencias): se recorta un cuadrado
 * elegido por el usuario (zoom + desplazamiento) y se reduce a 256 × 256 antes de
 * guardarla, buscando una calidad que quepa en un tamaño razonable.
 */
export const AVATAR_SIZE = 256
/** Imágenes de entrada aceptadas. */
export const MAX_INPUT_BYTES = 25 * 1024 * 1024
export const MAX_INPUT_PIXELS = 60_000_000
/** Tamaño objetivo de la foto guardada. */
export const TARGET_BYTES = 120 * 1024
export const MAX_ZOOM = 4

export interface Crop {
  /** 1 = el cuadrado más grande que cabe; hasta MAX_ZOOM. */
  zoom: number
  /** Desplazamiento del centro, en fracción del margen disponible (-1 … 1). */
  x: number
  y: number
}

/** Zona de la imagen original (px) que se usa para el avatar. Siempre dentro de la imagen. */
export function cropRect(width: number, height: number, crop: Crop): { sx: number; sy: number; size: number } {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom))
  const size = Math.min(width, height) / zoom
  const clamp = (v: number) => Math.max(-1, Math.min(1, v))
  const sx = (width - size) / 2 + (clamp(crop.x) * (width - size)) / 2
  const sy = (height - size) / 2 + (clamp(crop.y) * (height - size)) / 2
  return { sx, sy, size }
}

/** Arrastrar la vista previa (px de pantalla) → nuevo desplazamiento del recorte. */
export function dragCrop(crop: Crop, dx: number, dy: number, previewSize: number, width: number, height: number): Crop {
  const { size } = cropRect(width, height, crop)
  // px de la vista previa → px de la imagen; y de ahí a fracción del margen.
  const scale = size / previewSize
  const fx = width - size > 0 ? (-dx * scale * 2) / (width - size) : 0
  const fy = height - size > 0 ? (-dy * scale * 2) / (height - size) : 0
  const clamp = (v: number) => Math.max(-1, Math.min(1, v))
  return { ...crop, x: clamp(crop.x + fx), y: clamp(crop.y + fy) }
}

export type InputCheck = { ok: true } | { ok: false; error: string }

export function checkInputFile(file: { type: string; size: number }): InputCheck {
  if (!file.type.startsWith('image/')) return { ok: false, error: 'Elige una imagen (JPG, PNG, WebP…).' }
  if (file.size > MAX_INPUT_BYTES) return { ok: false, error: 'La imagen es demasiado grande (máximo 25 MB).' }
  return { ok: true }
}

/** Decodifica la imagen elegida (con la orientación EXIF aplicada). */
export async function decodeImage(file: Blob): Promise<ImageBitmap> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  if (bmp.width * bmp.height > MAX_INPUT_PIXELS) {
    bmp.close()
    throw new Error('La imagen tiene demasiados píxeles.')
  }
  return bmp
}

/** Recorta, reduce y comprime (WebP o JPEG) hasta caber en TARGET_BYTES. */
export async function renderAvatar(img: CanvasImageSource & { width: number; height: number }, crop: Crop): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('El navegador no permite procesar imágenes.')
  const { sx, sy, size } = cropRect(img.width, img.height, crop)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
  for (const q of [0.9, 0.8, 0.7, 0.6]) {
    const blob = await toBlob(canvas, q)
    if (blob && blob.size <= TARGET_BYTES) return blob
  }
  const last = await toBlob(canvas, 0.5)
  if (!last) throw new Error('No se ha podido preparar la imagen.')
  return last
}

async function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  const webp = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality))
  if (webp && webp.type === 'image/webp') return webp
  return new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality))
}
