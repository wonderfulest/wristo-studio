import { expect, it, vi } from 'vitest'
import { createLineChart, updateLineChart } from './lineChart.renderer'
import { encodeLineChart } from './lineChart.encoder'

const canvas = {
  add: vi.fn(),
  discardActiveObject: vi.fn(),
  setActiveObject: vi.fn(),
  renderAll: vi.fn(),
  getObjects: () => [canvas.add.mock.calls.at(-1)?.[0]]
}
vi.mock('@/stores/canvasStore', () => ({ useCanvasStore: () => ({ canvas }) }))
vi.mock('@/stores/layerStore', () => ({ useLayerStore: () => ({ addLayer: vi.fn() }) }))
vi.mock('@/stores/elementDataStore', () => ({ useElementDataStore: vi.fn() }))
vi.mock('@/utils/controlManager', () => ({ applyControlsToObject: vi.fn() }))

it('keeps the seven-day plot inside the saved frame across reloads and updates', async () => {
  const frame = { left: 227, top: 363, width: 289, height: 37 }
  const first = await createLineChart({ ...frame, lineWidth: 2, showPoints: true, pointRadius: 2 } as any)
  const bounds = (g: any) => g.getObjects().map((o: any) => o.getBoundingRect())
  const next = await createLineChart(encodeLineChart(first))
  expect(bounds(next)).toEqual(bounds(first))
  for (const data of [undefined, [0, null, 100000, 1], [7]]) {
    if (data) updateLineChart(next, { __simData: data } as any)
    expect(encodeLineChart(next)).toMatchObject(frame)
    for (const box of bounds(next)) {
      expect(box.left).toBeGreaterThanOrEqual(82.5)
      expect(box.top).toBeGreaterThanOrEqual(344.5)
      expect(box.left + box.width).toBeLessThanOrEqual(371.5)
      expect(box.top + box.height).toBeLessThanOrEqual(381.5)
    }
  }
})

it('preserves the resized frame through repeated edits and reloads', async () => {
  let chart = await createLineChart({
    left: 227,
    top: 363,
    width: 289,
    height: 37,
    showPoints: true,
    pointRadius: 2
  } as any)
  chart.set({ scaleX: 0.5, scaleY: 0.5 })
  for (let i = 0; i < 5; i++) {
    const saved = encodeLineChart(chart)
    expect(saved).toMatchObject({ left: 227, top: 363, width: 145, height: 20 })
    chart = await createLineChart(saved)
    updateLineChart(chart, { pointRadius: 10, lineWidth: 10 })
    expect(chart.clipPath).toMatchObject({ width: 145, height: 20 })
    expect(chart.getBoundingRect()).toMatchObject({ left: 154.5, top: 353, width: 145, height: 20 })
  }
})

it('keeps one phosphor history and one latest marker through saves and missing samples', async () => {
  const chart = await createLineChart({ width: 292, height: 38, phosphor: true, pointRadius: 4, lineWidth: 2 } as any)
  expect(encodeLineChart(chart).phosphor).toBe(true)
  for (const [series, count] of [[[1,2,3,4,5,6,7],5], [[1,1,1,1,1,1,1],5], [[2,null,null,null,null,null,null],2], [Array(7).fill(null),1]] as const) {
    updateLineChart(chart, { __simData: series } as any)
    expect((chart as any).getObjects()).toHaveLength(count)
  }
})
