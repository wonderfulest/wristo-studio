// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  patchElement: vi.fn(),
  upsertElement: vi.fn(),
  addLayer: vi.fn(),
  releaseImage: null as null | (() => void),
  canvas: {
    remove: vi.fn(),
    add: vi.fn(),
    requestRenderAll: vi.fn(),
    discardActiveObject: vi.fn(),
    setActiveObject: vi.fn(),
  },
}))

vi.mock('fabric', () => ({ Image: {} }))
vi.mock('@/stores/canvasStore', () => ({ useCanvasStore: () => ({ canvas: mocks.canvas }) }))
vi.mock('@/stores/layerStore', () => ({ useLayerStore: () => ({ addLayer: mocks.addLayer }) }))
vi.mock('@/stores/designStore', () => ({
  useDesignStore: () => ({ watchSize: 454, designSpec: { centerX: 227, centerY: 227 } }),
}))
vi.mock('@/stores/analogAssetStore', () => ({ useAnalogAssetStore: () => ({}) }))
vi.mock('@/stores/elementDataStore', () => ({
  useElementDataStore: () => ({
    patchElement: mocks.patchElement,
    upsertElement: mocks.upsertElement,
  }),
}))
vi.mock('@/api/wristo/analogAsset', () => ({ analogAssetApi: {} }))
vi.mock('@/engine/simulator/simulatedClock', () => ({
  getSimulatedNow: () => new Date('2026-08-12T00:15:00.000Z'),
}))

import { updateHand } from './hand.renderer'
import { handCalibrationState } from './handCalibration'

describe('hand renderer preview persistence', () => {
  afterEach(() => {
    handCalibrationState.active = false
    handCalibrationState.selectedHandId = null
    vi.clearAllMocks()
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('keeps the calibrated hand pointing at 12 while settings update', async () => {
    const hand = {
      id: 'minute',
      eleType: 'minuteHand',
      width: 20,
      height: 100,
      centerX: 227,
      centerY: 227,
      pivotOffsetX: 0,
      pivotOffsetY: 0,
      angle: 90,
      set(values: Record<string, unknown>) { Object.assign(this, values) },
      setCoords: vi.fn(),
    } as any
    handCalibrationState.active = true
    handCalibrationState.selectedHandId = 'minute'

    await updateHand(hand, { pivotOffsetX: 8 })

    expect(hand.angle).toBe(0)
  })

  it('never writes elementDataStore while a deferred preview image resolves or restores', async () => {
    vi.useFakeTimers()
    const hand = {
      id: 'hour',
      eleType: 'hourHand',
      setSrc: vi.fn(() => new Promise<void>(resolve => { mocks.releaseImage = resolve })),
      width: 10,
      height: 100,
      imageUrl: 'base.svg',
      assetId: 1,
      left: 227,
      top: 227,
      angle: 0,
      set(values: Record<string, unknown>) { Object.assign(this, values) },
      setCoords: vi.fn(),
      rotate: vi.fn(),
    } as any

    const pending = updateHand(
      hand,
      { imageUrl: 'theme.svg', assetId: 2 },
      { persist: false },
    )
    expect(mocks.patchElement).not.toHaveBeenCalled()
    expect(mocks.upsertElement).not.toHaveBeenCalled()

    mocks.releaseImage?.()
    await pending
    expect(hand.imageUrl).toBe('theme.svg')
    expect(hand.assetId).toBe(2)
    expect(mocks.canvas.remove).not.toHaveBeenCalled()
    expect(mocks.addLayer).not.toHaveBeenCalled()
    expect(mocks.patchElement).not.toHaveBeenCalled()
    expect(mocks.upsertElement).not.toHaveBeenCalled()

    await updateHand(hand, { imageUrl: null, assetId: null }, { persist: false })
    expect(mocks.patchElement).not.toHaveBeenCalled()
    expect(mocks.upsertElement).not.toHaveBeenCalled()
  })

  it('applies geometry center, pivot offset, and scale updates to the rendered hand', async () => {
    vi.useFakeTimers()
    const hand = {
      id: 'minute',
      eleType: 'minuteHand',
      imageUrl: 'base.svg',
      assetId: 1,
      width: 20,
      height: 100,
      left: 227,
      top: 227,
      angle: 0,
      set(values: Record<string, unknown>) { Object.assign(this, values) },
      setCoords: vi.fn(),
    } as any

    await updateHand(hand, {
      centerX: 210,
      centerY: 220,
      pivotOffsetX: 10,
      pivotOffsetY: -20,
      scalePercent: 50,
    })

    expect(hand).toMatchObject({
      centerX: 210,
      centerY: 220,
      pivotOffsetX: 10,
      pivotOffsetY: -20,
      scalePercent: 50,
      scaleX: 2.27,
      scaleY: 2.27,
    })
    expect(mocks.patchElement).toHaveBeenCalledWith('minute', expect.objectContaining({
      centerX: 210,
      centerY: 220,
      pivotOffsetX: 10,
      pivotOffsetY: -20,
      scalePercent: 50,
    }))
  })
})

it('keeps calendar and 24-hour subdials independent of the main hour hand', async () => {
  const { getAngleByType } = await import('./hand.renderer')
  const late = new Date(2026, 11, 31, 23, 30)
  const midnight = new Date(2027, 0, 1)
  expect(getAngleByType('hourHand', late)).toBe(345)
  expect(getAngleByType('hourHand', late, 'dayOfMonth')).toBe(0)
  expect(getAngleByType('hourHand', late, 'hour24')).toBe(345)
  expect(getAngleByType('hourHand', midnight, 'dayOfMonth')).toBeCloseTo(360 / 31)
  expect(getAngleByType('hourHand', midnight, 'hour24')).toBe(0)
  expect(getAngleByType('hourHand', new Date(2027, 0, 1, 13), 'hour24')).toBe(195)
})
