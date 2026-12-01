import { describe, expect, it } from 'vitest'
import { gpxFileName, tripToGpx } from '@/features/rally/gpx'
import { SPEED_BINS } from '@/features/rally/config'
import type { SavedTrip } from '@/features/rally/tripStore'

const trip: SavedTrip = {
  v: 1,
  id: 't1',
  name: 'Buñol <y> "Valencia" & vuelta',
  createdAt: 0,
  updatedAt: 0,
  bins: [...SPEED_BINS],
  destination: 'Valencia',
  stats: {
    startedAt: Date.parse('2026-11-29T08:00:00Z'), endedAt: Date.parse('2026-11-29T09:00:00Z'), duration: 3.6e6, movingMs: 0, stoppedMs: 0, gapMs: 0,
    distance: 40123, avgKmh: null, movingAvgKmh: null, maxKmh: null, profile: null, quality: 'good', limits: [], totalSamples: 0, validSamples: 0, start: null, end: null,
    track: [[39.4189, -0.7909, 0, 0], [39.42, -0.78, 0, 0], [39.45, -0.5, 1, 1], [39.47, -0.376, 1, 0]],
  },
}

describe('exportación GPX', () => {
  it('GPX 1.1 válido, con segmentos separados en los huecos del GPS', () => {
    const gpx = tripToGpx(trip)
    expect(gpx).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<gpx version="1.1" creator="Atlas" xmlns="http:\/\/www.topografix.com\/GPX\/1\/1"/)
    expect(gpx.match(/<trkseg>/g)).toHaveLength(2)
    expect(gpx.match(/<trkpt /g)).toHaveLength(4)
    expect(gpx).toContain('<trkpt lat="39.418900" lon="-0.790900"/>')
    expect(gpx).toContain('<time>2026-11-29T08:00:00.000Z</time>')
    const doc = new DOMParser().parseFromString(gpx, 'application/xml')
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0)
  })
  it('escapa el nombre (sin inyección de XML) y no inventa horas por punto', () => {
    const gpx = tripToGpx(trip)
    expect(gpx).toContain('<name>Buñol &lt;y&gt; &quot;Valencia&quot; &amp; vuelta</name>')
    expect(gpx).not.toMatch(/<trkpt[^>]*>\s*<time>/)
  })
  it('nombre de archivo seguro', () => {
    expect(gpxFileName(trip)).toBe('atlas-bunol-y-valencia-vuelta-2026-11-29.gpx')
  })
})
