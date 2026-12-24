// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ objects: [] as any[], removeLayer: vi.fn(), removeElement: vi.fn() }))
vi.mock('fabric', () => ({ Image: { fromURL: async () => ({
  width: 112, height: 112,
  set(values: object) { Object.assign(this, values) },
  setCoords() {},
}) } }))
vi.mock('@/stores/canvasStore', () => ({ useCanvasStore: () => ({
  activeIds: [], setActiveIds: vi.fn(), canvas: {
    getObjects: () => state.objects,
    add: (object: any) => state.objects.push(object),
    remove: (object: any) => { state.objects = state.objects.filter(item => item !== object) },
    requestRenderAll() {}, discardActiveObject() {}, setActiveObject() {},
  },
}) }))
vi.mock('@/stores/layerStore', () => ({ useLayerStore: () => ({ addLayer() {}, removeLayer: state.removeLayer }) }))
vi.mock('@/stores/elementDataStore', () => ({ useElementDataStore: () => ({ upsertElement() {}, removeElement: state.removeElement }) }))
vi.mock('@/stores/designStore', () => ({ useDesignStore: () => ({ watchSize: 454, designSpec: { width: 454, centerX: 227, centerY: 227 } }) }))
vi.mock('@/stores/analogAssetStore', () => ({ useAnalogAssetStore: () => ({}) }))
vi.mock('@/api/wristo/analogAsset', () => ({ analogAssetApi: {} }))
vi.mock('@/engine/simulator/simulatedClock', () => ({ getSimulatedNow: () => new Date() }))

vi.mock('@/stores/properties', () => ({ usePropertiesStore: () => ({ secondTimeZone: {city: 0} }) }))
import { encodeHand, decodeHand } from './hand.encoder'
import { createHand, updateHand } from './hand.renderer'

afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); state.objects = [] })

it('keeps main and subdial hour hands rotating at independent pivots and replaces only the same ID', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 5, 3, 0, 0))
  const config = (id: string, x: number, y: number) => ({
    id, eleType: 'hourHand', imageUrl: 'hand.png', left: x, top: y,
    centerX: x, centerY: y, pivotOffsetX: 0, pivotOffsetY: 0,
    scalePercent: 112 / 454 * 100,
  }) as any
  const main = await createHand(config('main', 227, 227)) as any
  const sub = await createHand(config('sub', 107, 213)) as any
  expect(state.objects.map(item => item.id)).toEqual(['main', 'sub'])
  expect(state.removeElement).not.toHaveBeenCalled()
  vi.setSystemTime(new Date(2026, 11, 5, 6, 0, 0))
  vi.advanceTimersByTime(200)
  expect(main.angle).toBeCloseTo(180, 2)
  expect(sub.angle).toBeCloseTo(180, 2)
  expect(main.rotationCenter).toEqual({ x: 227, y: 227 })
  expect(sub.rotationCenter).toEqual({ x: 107, y: 213 })
  await createHand(config('sub', 107, 213))
  expect(state.objects.map(item => item.id)).toEqual(['main', 'sub'])
  expect(state.removeElement).toHaveBeenCalledWith('sub')
  expect(state.removeElement).not.toHaveBeenCalledWith('main')
})

it('preserves GMT mode zero and calibration, and hides only the fourth pointer', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T04:00Z'))
  const hand = await createHand({
    id: 'fourth', eleType: 'hourHand', imageUrl: 'arrow.png', centerX: 227, centerY: 227,
    timeSource: 'hour24', fourthMode: 0, fourthOffset: 120,
  } as any) as any
  expect(hand.angle).toBe(180)
  expect(decodeHand(encodeHand(hand))).toMatchObject({ fourthMode: 0, fourthOffset: 120 })
  await updateHand(hand, { fourthMode: 4 }, { persist: false })
  expect(hand.hidePointer).toBe(true)
  await updateHand(hand, { fourthMode: 0 }, { persist: false })
  expect(hand.hidePointer).toBe(false)
  expect(hand.angle).toBe(180)
})

it('creates a separate fourthHand with GMT as the default and keeps its ID and type', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T05:00Z'))
  const fourth = await createHand({
    id: 'pointer', eleType: 'fourthHand', imageUrl: 'arrow.png', centerX: 227, centerY: 227,
  } as any) as any
  expect(fourth.angle).toBe(75)
  expect(decodeHand(encodeHand(fourth))).toMatchObject({ id: 'pointer', eleType: 'fourthHand', fourthMode: 0 })
  await updateHand(fourth, { fourthMode: 5 }, { persist: false })
  expect(fourth.angle).toBe(0)
})
