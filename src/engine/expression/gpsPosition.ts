import { getActivePinia } from 'pinia'
import type { ElementConfigSnapshot } from '@/stores/elementDataStore'
import type { WorldMapElementConfig } from '@/types/elements/worldMap'

export const defaultGpsPosition = { previewLatitude: 31.2, previewLongitude: 121.5 }
type Position = Pick<WorldMapElementConfig, 'previewLatitude' | 'previewLongitude'>

export function formatGps(code: string, { previewLatitude: lat, previewLongitude: lon }: Position): string {
  if (lat == null || lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)
    || Math.abs(lat) > 90 || Math.abs(lon) > 180) return '--'
  const latitude = code.startsWith('gp1')
  const value = latitude ? lat : lon
  if (code.endsWith('.1')) {
    const scaled = Math.round(Math.abs(value) * 10000)
    return `${value < 0 && scaled ? '-' : ''}${(scaled / 10000).toFixed(4)}°`
  }
  const minutes = Math.round(Math.abs(value) * 60)
  const direction = latitude ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E')
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, '0')}′${direction}`
}

export function gpsPreview(code: string): string {
  // Read the active design lazily so templates also work outside the canvas editor.
  const elements: Record<string, ElementConfigSnapshot> = getActivePinia()?.state.value.elementData?.elementMap ?? {}
  const map = Object.values(elements).find(element => element.eleType === 'worldMap')
  return formatGps(code, map ? map.config as WorldMapElementConfig : defaultGpsPosition)
}
