import { describe, it, expect, vi } from 'vitest'
import { projectGlobe, sunlight } from './gpsGlobe'
import { startGps, stopGps, previewPosition, gpsStatus } from './globePreview'
import { encodeDynamicImage } from './dynamicImage.encoder'
describe('GPS globe', () => {
  it('uses all twelve sectors and wraps at the dateline', () => {
    const sectors = new Set<number>()
    for (let lat = -90; lat <= 90; lat += 5)
      for (let lon = -180; lon <= 180; lon += 5) {
        const { sector, x, y } = projectGlobe([lat, lon])
        sectors.add(sector)
        if (Math.hypot(x - 227, y - 227) > 182) throw Error('off globe')
      }
    expect(sectors.size).toBe(12)
    expect(projectGlobe([31.23, 121.47]).sector).toBe(8)
    expect(projectGlobe([-34, 151]).sector).toBe(3)
    expect(projectGlobe([0, -180]).x).toBeCloseTo(projectGlobe([0, 180]).x)
    expect(() => projectGlobe([NaN, 0])).toThrow()
  })
  it('uses UTC for light and shadow', () => {
    const t = Date.UTC(2027, 0, 1, 4) / 1000
    expect(sunlight([35, 120], t)[2]).toBeGreaterThan(0)
    expect(sunlight([35, 120], t + 43200)[2]).toBeLessThan(0)
  })
  it('does not save positions and ignores late GPS callbacks', () => {
    let update: any
    const clearWatch = vi.fn()
    vi.stubGlobal('navigator', {
      geolocation: {
        watchPosition: (fn: any) => {
          update = fn
          return 12
        },
        clearWatch
      }
    })
    try {
      startGps()
      update({ coords: { latitude: 31, longitude: 121 } })
      expect(previewPosition.value).toEqual([31, 121])
      const encoded = encodeDynamicImage({ gpsGlobe: true, position: previewPosition.value } as any)
      expect(encoded.gpsGlobe).toBe(true)
      expect(encoded).not.toHaveProperty('position')
      stopGps()
      update({ coords: { latitude: 0, longitude: 0 } })
      expect(clearWatch).toHaveBeenCalledWith(12)
      expect(previewPosition.value).toBeNull()
      expect(gpsStatus.value).toBe('off')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
