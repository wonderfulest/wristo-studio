import { beforeEach, describe, expect, it, vi } from 'vitest'

const { patchElement, upsertElement, requestRenderAll } = vi.hoisted(() => ({
  patchElement: vi.fn(),
  upsertElement: vi.fn(),
  requestRenderAll: vi.fn(),
}))

vi.mock('fabric', () => {
  class FabricObject {
    [key: string]: any
    constructor(options: Record<string, any> = {}) { Object.assign(this, options) }
    set(values: Record<string, any>) { Object.assign(this, values); return this }
    setCoords() {}
  }
  class Rect extends FabricObject {}
  class Polygon extends FabricObject {
    points: Array<{ x: number; y: number }>
    constructor(points: Array<{ x: number; y: number }>, options = {}) {
      super(options)
      this.points = points.map((point) => ({ ...point }))
    }
  }
  class Group extends FabricObject {
    objects: any[]
    listeners: Record<string, Array<() => void>> = {}
    on(name: string, handler: () => void) { (this.listeners[name] ??= []).push(handler) }
    fire(name: string) { this.listeners[name]?.forEach(handler => handler()) }
    failAfterObjectsChangeOnce = false
    constructor(objects: any[] = [], options = {}) { super(options); this.objects = [...objects] }
    getObjects() { return this.objects }
    add(child: any) { this.objects.push(child) }
    remove(child: any) { this.objects = this.objects.filter((item) => item !== child) }
    _onAfterObjectsChange() {
      if (this.failAfterObjectsChangeOnce) {
        this.failAfterObjectsChangeOnce = false
        throw new Error('layout failed')
      }
    }
  }
  return { Rect, Polygon, Group }
})

vi.mock('@/stores/canvasStore', () => ({
  useCanvasStore: () => ({ canvas: { requestRenderAll } }),
}))
vi.mock('@/stores/layerStore', () => ({ useLayerStore: () => ({ addLayer: vi.fn() }) }))
vi.mock('@/stores/elementDataStore', () => ({
  useElementDataStore: () => ({ patchElement, upsertElement }),
}))
vi.mock('@/utils/fabricProps', () => ({ registerFabricProps: vi.fn() }))
vi.mock('@/utils/controlManager', () => ({ applyControlsToObject: vi.fn() }))

import { Group, Rect, Polygon } from 'fabric'
import {
  previewGoalBarPolygon,
  restoreGoalBarPreview,
  restoreGoalBarRuntime,
  updateGoalBar,
} from './goalBar.renderer'

const polygonPoints = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 0.8, y: 1 },
  { x: 0.2, y: 1 },
]

function createRectangleGoalBar() {
  const background = new Rect({ id: 'goal_background', width: 200, height: 20 })
  const progress = new Rect({ id: 'goal_progress' })
  const config = {
    id: 'goal', eleType: 'goalBar', left: 10, top: 20, width: 200, height: 20,
    padding: 0, progress: 0.5, progressAlign: 'left', variant: 'continuous',
    segments: 10, gap: 2, shape: 'rectangle', polygonPoints: [], borderRadius: 5,
    color: '#0f0', bgColor: '#333', borderWidth: 0, borderColor: '#fff',
    colorProperty: 'Primary', bgColorProperty: 'Surface', borderColorProperty: 'Outline',
    goalProperty: '', gradientEnabled: false, gradientStartColor: '#0f0',
    gradientEndColor: '#0f0', originX: 'center', originY: 'center',
  }
  const group = new Group([background, progress], {
    id: 'goal', eleType: 'goalBar', left: 17, top: 29, shape: 'rectangle',
    polygonPoints: [], progress: 0.5, colorProperty: 'Primary',
    bgColorProperty: 'Surface', borderColorProperty: 'Outline',
  } as any) as any
  group.__element = { kind: 'widget', type: 'goalBar', config, children: { background, progress } }
  return { group, config }
}

describe('goal bar polygon preview', () => {
  beforeEach(() => {
    patchElement.mockClear()
    upsertElement.mockClear()
    requestRenderAll.mockClear()
  })

  it('rebuilds polygon visuals without mutating persistent or encoder-visible metadata', () => {
    const { group, config } = createRectangleGoalBar()
    const snapshot = structuredClone(config)
    const liveSnapshot = {
      left: group.left,
      top: group.top,
      shape: group.shape,
      polygonPoints: structuredClone(group.polygonPoints),
      progress: group.progress,
    }

    expect(previewGoalBarPolygon(group, polygonPoints)).toBe(true)

    expect(group.__element.config).toEqual(snapshot)
    expect({
      left: group.left,
      top: group.top,
      shape: group.shape,
      polygonPoints: group.polygonPoints,
      progress: group.progress,
    }).toEqual(liveSnapshot)
    expect(group.__element.children.background).toBeInstanceOf(Polygon)
    expect(group.getObjects().some((child: any) => child instanceof Polygon)).toBe(true)
    expect(patchElement).not.toHaveBeenCalled()
    expect(upsertElement).not.toHaveBeenCalled()
    expect(requestRenderAll).toHaveBeenCalledTimes(1)
  })

  it('restores visuals from persistent config without changing it', () => {
    const { group, config } = createRectangleGoalBar()
    const snapshot = structuredClone(config)
    previewGoalBarPolygon(group, polygonPoints)
    requestRenderAll.mockClear()

    restoreGoalBarPreview(group)

    expect(group.__element.config).toEqual(snapshot)
    expect(group.__element.children.background).toBeInstanceOf(Rect)
    expect(group.__element.children.background).not.toBeInstanceOf(Polygon)
    expect(group.shape).toBe('rectangle')
    expect(group.polygonPoints).toEqual([])
    expect(patchElement).not.toHaveBeenCalled()
    expect(upsertElement).not.toHaveBeenCalled()
    expect(requestRenderAll).toHaveBeenCalledTimes(1)
  })

  it('updates and restores real group child fills without persisting preview colors', () => {
    const { group, config } = createRectangleGoalBar()

    updateGoalBar(group, { color: '#abcdef', bgColor: '#123456' }, { persist: false })
    expect(group.__element.children.progress.fill).toBe('#abcdef')
    expect(group.__element.children.background.fill).toBe('#123456')
    expect(patchElement).not.toHaveBeenCalled()
    expect(upsertElement).not.toHaveBeenCalled()

    updateGoalBar(group, { color: config.color, bgColor: config.bgColor }, { persist: false })
    expect(group.__element.children.progress.fill).toBe(config.color)
    expect(group.__element.children.background.fill).toBe(config.bgColor)
    expect(patchElement).not.toHaveBeenCalled()
    expect(upsertElement).not.toHaveBeenCalled()
  })

  it('unlinks one persisted color binding without changing the others', () => {
    const { group } = createRectangleGoalBar()

    updateGoalBar(group, {
      color: '#abcdef',
      colorProperty: null,
    })

    expect(group.__element.config).toMatchObject({
      color: '#abcdef',
      colorProperty: null,
      bgColorProperty: 'Surface',
      borderColorProperty: 'Outline',
    })
  })

  it('preserves color bindings during non-persistent theme preview updates', () => {
    const { group, config } = createRectangleGoalBar()
    const snapshot = structuredClone(config)

    updateGoalBar(group, {
      color: '#111111',
      bgColor: '#222222',
      borderColor: '#333333',
    }, { persist: false })

    expect(group.__element.config).toEqual(snapshot)
    expect(group.colorProperty).toBe('Primary')
    expect(group.bgColorProperty).toBe('Surface')
    expect(group.borderColorProperty).toBe('Outline')
    expect(patchElement).not.toHaveBeenCalled()
    expect(upsertElement).not.toHaveBeenCalled()
  })

  it.each([
    [[{ x: 0, y: 0 }, { x: 1, y: 0 }]],
    [[{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }]],
  ])('rejects invalid points without changing visuals', (points) => {
    const { group } = createRectangleGoalBar()
    const originalChildren = group.getObjects().slice()
    expect(previewGoalBarPolygon(group, points as any)).toBe(false)
    expect(group.getObjects()).toEqual(originalChildren)
    expect(requestRenderAll).not.toHaveBeenCalled()
  })

  it('rejects non-goal-bar elements without changing visuals', () => {
    const group = new Group([], { id: 'other', eleType: 'text' } as any) as any
    group.__element = { config: { eleType: 'text' }, children: {} }
    expect(previewGoalBarPolygon(group, polygonPoints)).toBe(false)
    expect(group.getObjects()).toEqual([])
  })

  it('rolls back objects, children metadata, and live fields when preview layout throws', () => {
    const { group, config } = createRectangleGoalBar()
    const originalObjects = group.getObjects().slice()
    const originalChildren = group.__element.children
    const originalChildrenEntries = { ...originalChildren }
    const liveSnapshot = {
      left: group.left,
      top: group.top,
      shape: group.shape,
      polygonPoints: structuredClone(group.polygonPoints),
      progress: group.progress,
    }
    group.failAfterObjectsChangeOnce = true

    expect(previewGoalBarPolygon(group, polygonPoints)).toBe(false)

    expect(group.getObjects()).toEqual(originalObjects)
    expect(group.__element.children).toBe(originalChildren)
    expect(group.__element.children).toEqual(originalChildrenEntries)
    expect(group.__element.config).toBe(config)
    expect({
      left: group.left,
      top: group.top,
      shape: group.shape,
      polygonPoints: group.polygonPoints,
      progress: group.progress,
    }).toEqual(liveSnapshot)
    expect(requestRenderAll).not.toHaveBeenCalled()
    expect(patchElement).not.toHaveBeenCalled()
    expect(upsertElement).not.toHaveBeenCalled()
  })

  it('rejects goal-bar-shaped plain objects in both preview entry points', () => {
    const plainObject = {
      id: 'fake',
      eleType: 'goalBar',
      __element: { config: { eleType: 'goalBar' }, children: {} },
      getObjects: () => [],
      set: vi.fn(),
      setCoords: vi.fn(),
    } as any

    expect(previewGoalBarPolygon(plainObject, polygonPoints)).toBe(false)
    expect(() => restoreGoalBarPreview(plainObject)).not.toThrow()
    expect(plainObject.set).not.toHaveBeenCalled()
    expect(requestRenderAll).not.toHaveBeenCalled()
  })
})


describe('goal bar independent thickness', () => {
  it.each(['leftToRight', 'rightToLeft', 'topToBottom', 'bottomToTop'])('centers continuous layers for %s', (progressDirection) => {
    const { group } = createRectangleGoalBar()
    const vertical = ['topToBottom', 'bottomToTop'].includes(progressDirection)
    updateGoalBar(group, { width: vertical ? 20 : 200, height: vertical ? 200 : 20,
      progressDirection: progressDirection as any, padding: 2, strokeWidth: 6, bgStrokeWidth: 12 } as any)
    const { background, progress } = group.__element.children
    expect(background[vertical ? 'width' : 'height']).toBe(12)
    expect(progress[vertical ? 'width' : 'height']).toBe(6)
    expect(progress[vertical ? 'left' : 'top']).toBe(-3)
    expect(progress[vertical ? 'height' : 'width']).toBe(98)
    expect(group.left).toBe(17)
    expect(group.top).toBe(29)
  })

  it('preserves legacy padding and dimensions', () => {
    const { group } = createRectangleGoalBar()
    updateGoalBar(group, { padding: 2 })
    expect(group.__element.children.background.height).toBe(20)
    expect(group.__element.children.progress.height).toBe(16)
  })

  it.each(['leftToRight', 'rightToLeft', 'topToBottom', 'bottomToTop'])('uses independent segment thickness for %s', (progressDirection) => {
    const { group } = createRectangleGoalBar()
    const vertical = ['topToBottom', 'bottomToTop'].includes(progressDirection)
    updateGoalBar(group, { variant: 'segmented', segments: 2, width: vertical ? 20 : 200,
      height: vertical ? 200 : 20, progressDirection: progressDirection as any,
      strokeWidth: 14, bgStrokeWidth: 6 } as any)
    const { segmentBg0, segmentActive0, segmentActive1 } = group.__element.children
    expect(segmentBg0[vertical ? 'width' : 'height']).toBe(6)
    expect((segmentActive0 ?? segmentActive1)[vertical ? 'width' : 'height']).toBe(14)
  })

  it('scales polygon layers across the direction while preserving their center', () => {
    const { group } = createRectangleGoalBar()
    updateGoalBar(group, { shape: 'customPolygon', polygonPoints, strokeWidth: 6, bgStrokeWidth: 12 } as any)
    const { background, progress } = group.__element.children
    expect(Math.max(...background.points.map((p: any) => p.y))).toBe(6)
    expect(Math.min(...background.points.map((p: any) => p.y))).toBe(-6)
    expect(Math.max(...progress.points.map((p: any) => p.y))).toBe(3)
  })
})


it('rehydrates an editable widget after a Fabric snapshot restore', () => {
  const { group } = createRectangleGoalBar()
  updateGoalBar(group, { strokeWidth: 6, bgStrokeWidth: 12 })
  const snapshot = JSON.parse(JSON.stringify(group.goalBarConfig))
  delete group.__element
  group.goalBarConfig = snapshot
  updateGoalBar(group, { strokeWidth: 8 })
  expect(group.__element.children.progress.height).toBe(8)
  expect(group.__element.children.background.height).toBe(12)
  expect(group.goalBarConfig.strokeWidth).toBe(8)
})


it('restores scaling behavior exactly once after a Fabric clone/history snapshot', () => {
  const { group } = createRectangleGoalBar()
  updateGoalBar(group, { strokeWidth: 6, bgStrokeWidth: 12 })
  delete group.__element
  restoreGoalBarRuntime(group)
  restoreGoalBarRuntime(group)
  expect(group.listeners.modified).toHaveLength(1)
  group.set({ scaleX: 1, scaleY: 2 })
  group.fire('modified')
  expect(group.goalBarConfig).toMatchObject({ height: 40, strokeWidth: 12, bgStrokeWidth: 24 })
  expect(group.scaleY).toBe(1)
})
