import { expect, it, vi } from 'vitest'
import { createZoneMetric, encodeZoneMetricGroup, previewZoneMetric } from './zoneMetric.renderer'

vi.mock('@/stores/canvasStore', () => ({
  useCanvasStore: () => ({ canvas: { add: vi.fn(), setActiveObject: vi.fn(), renderAll: vi.fn() } })
}))
vi.mock('@/stores/layerStore', () => ({ useLayerStore: () => ({ addLayer: vi.fn(), previewMode: 'active' }) }))
vi.mock('@/stores/elementDataStore', () => ({ useElementDataStore: () => ({ upsertElement: vi.fn() }) }))

it.each(['ring', 'rectangle'])('previews the %s zone without changing its saved position, value or label', displayMode => {
  const element: any = createZoneMetric({ id: 'hr', left: 227, top: 260, value: 87, displayMode } as any)
  const original = encodeZoneMetricGroup(element)
  const fills = () => element.getObjects().map((child: any) => child.fill)
  expect(previewZoneMetric(element, 168)).toBe(true)
  expect(fills()[4]).toBe(element.zones[4].color)
  expect(previewZoneMetric(element, 170)).toBe(false)
  expect(previewZoneMetric(element, null)).toBe(true)
  expect(fills()).toEqual(Array(5).fill(element.inactiveColor))
  expect(encodeZoneMetricGroup(element)).toEqual(original)
})
