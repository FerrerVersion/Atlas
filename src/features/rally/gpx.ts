import type { SavedTrip } from './tripStore'

/**
 * Exportación GPX 1.1 de un recorrido guardado (se genera en el dispositivo, sin red).
 * El trazado guardado está simplificado y sin horas por punto: el GPX lo dice en la
 * descripción y no inventa tiempos. Cada hueco del GPS abre un segmento nuevo (<trkseg>).
 */
const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!)
const coord = (n: number) => n.toFixed(6)

export function tripToGpx(trip: SavedTrip): string {
  const segments: [number, number][][] = []
  for (const [lat, lng, , gap] of trip.stats.track) {
    if (!segments.length || gap === 1) segments.push([])
    segments.at(-1)!.push([lat, lng])
  }
  const km = (trip.stats.distance / 1000).toFixed(1)
  const desc = `${km} km · Exportado de Atlas (trazado simplificado, sin hora por punto)`
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Atlas" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">',
    '  <metadata>',
    `    <name>${esc(trip.name)}</name>`,
    `    <desc>${esc(desc)}</desc>`,
    `    <time>${new Date(trip.stats.startedAt).toISOString()}</time>`,
    '  </metadata>',
    '  <trk>',
    `    <name>${esc(trip.name)}</name>`,
    ...(trip.destination ? [`    <desc>${esc(`Destino: ${trip.destination}`)}</desc>`] : []),
    ...segments.flatMap((seg) => ['    <trkseg>', ...seg.map(([lat, lng]) => `      <trkpt lat="${coord(lat)}" lon="${coord(lng)}"/>`), '    </trkseg>']),
    '  </trk>',
    '</gpx>',
    '',
  ]
  return lines.join('\n')
}

/** Nombre de archivo seguro: «atlas-<nombre>-<fecha>.gpx». */
export function gpxFileName(trip: SavedTrip): string {
  const slug = trip.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'recorrido'
  return `atlas-${slug}-${new Date(trip.stats.startedAt).toISOString().slice(0, 10)}.gpx`
}

/** Descarga el GPX (acción del usuario: se genera aquí y se guarda en su dispositivo). */
export function downloadGpx(trip: SavedTrip) {
  const url = URL.createObjectURL(new Blob([tripToGpx(trip)], { type: 'application/gpx+xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = gpxFileName(trip)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
