// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useVisualThemeStore } from './visualThemeStore'
import { useDesignStore } from './designStore'
import { useHistoryStore } from './historyStore'
import { usePropertiesStore } from './properties'
import { useElementDataStore } from './elementDataStore'
import { useLayoutGroupStore } from './layoutGroupStore'

const createCanvas = () => {
  let version = 0
  return {
    setVersion(nextVersion: number) {
      version = nextVersion
    },
    toJSON: () => ({
      objects: [{ id: `element-${version}`, eleType: 'data' }],
    }),
    getObjects: () => [],
    getActiveObjects: () => [],
    set: () => undefined,
    requestRenderAll: () => undefined,
    on: () => undefined,
    off: () => undefined,
  }
}

const baseStore = {
  canvas: null,
  generateConfig: () => ({ designId: 'design-a' }),
}

describe('history saveState result', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('groups rapid nudges by selection and keeps the final position for redo', async () => {
    const canvas = { ...createCanvas(), loadFromJSON: vi.fn(async (_json: string) => {}) }
    const history = useHistoryStore()
    history.attachCanvas(canvas as any, baseStore as any)
    history.saveInitial()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
    try {
      for (let step = 1; step <= 1000; step++) {
        canvas.setVersion(step)
        history.saveState('nudge:right', { nudgeKey: 'a' })
      }
      expect(history.timeline).toHaveLength(2)
      canvas.setVersion(1001)
      history.saveState('nudge:left', { nudgeKey: 'b' })
      clock.mockReturnValue(1500)
      canvas.setVersion(1002)
      history.saveState('nudge:left', { nudgeKey: 'b' })
      expect(history.timeline).toHaveLength(4)
    } finally {
      clock.mockRestore()
    }
    await history.jumpBack(0)
    await history.redo()
    expect(canvas.loadFromJSON.mock.calls.at(-1)?.[0]).toContain('element-1000')
  })

  it('keeps the latest ten states including the current one', async () => {
    const canvas = { ...createCanvas(), loadFromJSON: vi.fn(async (_json: string) => {}) }
    const history = useHistoryStore()
    history.attachCanvas(canvas as any, baseStore as any)
    history.saveInitial()
    for (let step = 1; step <= 25; step++) {
      canvas.setVersion(step)
      history.saveState('object:modified')
    }
    expect(history.timeline).toHaveLength(10)
    await history.jumpBack(0)
    expect(canvas.loadFromJSON.mock.calls[0][0]).toContain('element-16')
    expect(history.canUndo()).toBe(false)
    expect(history.canRedo()).toBe(true)
  })

  it('evicts large drag snapshots before reaching ten entries', () => {
    const history = useHistoryStore()
    const src = 'x'.repeat(4 * 1024 * 1024)
    let left = 0
    history.attachCanvas({ ...createCanvas(), toJSON: () => ({ objects: [{ left, src }] }) } as any, baseStore as any)
    history.saveInitial()
    for (left = 1; left <= 9; left++) history.saveState('object:modified')
    expect(history.timeline).toHaveLength(7)
    expect(history.canUndo()).toBe(true)
  })

  it('returns false without an attached canvas', () => {
    expect(useHistoryStore().saveState('missing-canvas')).toBe(false)
  })

  it('requires a save after import even when the current canvas equals the initial snapshot', () => {
    const history = useHistoryStore()
    history.attachCanvas(createCanvas() as any, baseStore as any)
    history.saveInitial()
    history.markImported()
    expect(history.hasUnsavedChanges()).toBe(true)
    history.saveInitial(true)
    expect(history.hasUnsavedChanges()).toBe(false)
    history.markImported()
    history.clear()
    expect(history.hasUnsavedChanges()).toBe(false)
  })

  it('returns true only for a new snapshot and false for a duplicate', () => {
    const canvas = createCanvas()
    const historyStore = useHistoryStore()
    historyStore.attachCanvas(canvas as any, baseStore as any)
    historyStore.saveInitial()

    canvas.setVersion(1)
    expect(historyStore.saveState('changed')).toBe(true)
    expect(historyStore.saveState('duplicate')).toBe(false)
  })

  it('returns false while recording is suspended or snapshot capture fails', async () => {
    const canvas = createCanvas()
    const historyStore = useHistoryStore()
    historyStore.attachCanvas(canvas as any, baseStore as any)
    historyStore.saveInitial()
    canvas.setVersion(1)

    await expect(
      historyStore.runWithoutRecording(() => historyStore.saveState('suspended')),
    ).resolves.toBe(false)

    historyStore.attachCanvas(
      {
        ...canvas,
        toJSON: () => {
          throw new Error('snapshot failed')
        },
      } as any,
      baseStore as any,
    )
    expect(historyStore.saveState('snapshot-failed')).toBe(false)
  })

  it('returns true when coalescing a config-only change', () => {
    const canvas = createCanvas()
    const historyStore = useHistoryStore()
    historyStore.attachCanvas(canvas as any, baseStore as any)
    historyStore.saveInitial()

    usePropertiesStore().addProperty({
      key: 'chart_1',
      type: 'chart',
      title: 'Chart 1',
      options: [],
    })

    expect(
      historyStore.saveState('coalesced', { coalesceIfSameFabric: true }),
    ).toBe(true)
  })

  it('captures top-level data options as property history state', () => {
    const canvas = createCanvas()
    const historyStore = useHistoryStore()
    historyStore.attachCanvas(canvas as any, baseStore as any)
    historyStore.saveInitial()

    usePropertiesStore().dataOptions = {
      ':FIELD_TYPE_STEPS': { metricSymbol: ':FIELD_TYPE_STEPS' } as any,
    }

    expect(historyStore.saveState('data-options', { coalesceIfSameFabric: true })).toBe(true)
  })

  it('keeps the selected font slug when a modified object renders the Chinese preview fallback', () => {
    const handlers = new Map<string, (event?: any) => void>()
    const canvas = {
      ...createCanvas(),
      on: (name: string, handler: (event?: any) => void) => handlers.set(name, handler),
      off: (name: string) => handlers.delete(name),
    }
    const elementDataStore = useElementDataStore()
    elementDataStore.upsertElement({
      id: 'date-1', eleType: 'date', left: 10, top: 20,
      fontFamily: 'old-font', fontSize: 24,
    } as any)
    const historyStore = useHistoryStore()
    historyStore.attachCanvas(canvas as any, baseStore as any)
    historyStore.registerCanvasEvents()

    handlers.get('object:modified')?.({
      target: {
        id: 'date-1', eleType: 'date', left: 10, top: 20,
        fontFamily: 'noto-sans-sc-regular', assetFontFamily: 'new-chinese-bitmap-font', fontSize: 24,
      },
    })

    expect(elementDataStore.getElementConfig('date-1')?.fontFamily).toBe('new-chinese-bitmap-font')
    historyStore.dispose()
  })

  it('exposes restore activity and rejects saves while a restore overlaps', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    let releaseRestore!: () => void
    const restoreGate = new Promise<void>((resolve) => {
      releaseRestore = resolve
    })
    const canvas = {
      ...createCanvas(),
      loadFromJSON: async () => {
        await restoreGate
        throw new Error('stop after overlap assertion')
      },
    }
    try {
      const historyStore = useHistoryStore()
      historyStore.attachCanvas(canvas as any, baseStore as any)
      historyStore.saveInitial()
      canvas.setVersion(1)
      expect(historyStore.saveState('changed')).toBe(true)

      const undo = historyStore.undo()
      expect(historyStore.isRestoring).toBe(true)
      expect(historyStore.saveState('overlap')).toBe(false)
      releaseRestore()
      await undo
      expect(historyStore.isRestoring).toBe(false)
    } finally {
      warn.mockRestore()
    }
  })

  it('restores the pre-mutation snapshot when an atomic mutation fails', async () => {
    const canvas = createCanvas()
    const loadFromJSON = vi.fn(async (json: string) => {
      const parsed = JSON.parse(json)
      const id = String(parsed.objects?.[0]?.id ?? '')
      canvas.setVersion(Number(id.replace('element-', '')) || 0)
    })
    const historyStore = useHistoryStore()
    historyStore.attachCanvas({ ...canvas, loadFromJSON } as any, baseStore as any)
    historyStore.saveInitial()

    await expect(historyStore.runAtomicMutation('time-hands:add', async () => {
      canvas.setVersion(1)
      throw new Error('minute hand failed')
    })).rejects.toThrow('minute hand failed')

    expect(loadFromJSON).toHaveBeenCalledTimes(1)
    expect(JSON.parse(loadFromJSON.mock.calls[0][0]).objects[0].id).toBe('element-0')
  })

  it('restores layout group relationships through undo and redo', async () => {
    const canvas = createCanvas()
    const historyStore = useHistoryStore()
    historyStore.attachCanvas({
      ...canvas,
      loadFromJSON: async () => undefined,
    } as any, baseStore as any)
    const elementDataStore = useElementDataStore()
    elementDataStore.upsertElement({ id: 'data-1', eleType: 'data', left: 10, top: 20 } as any)
    elementDataStore.upsertElement({ id: 'unit-1', eleType: 'unit', left: 30, top: 20 } as any)
    const layoutStore = useLayoutGroupStore()
    layoutStore.createGroup({
      id: 'row-1', name: 'Row', direction: 'horizontal', left: 20, top: 20, originX: 'left',
      members: [
        { elementId: 'data-1', gapBefore: 0, offsetY: 0 },
        { elementId: 'unit-1', gapBefore: 1, offsetY: 0 },
      ],
    })
    historyStore.saveInitial()

    layoutStore.reorderMembers('row-1', ['unit-1', 'data-1'])
    expect(historyStore.saveState('layout-group:reorder')).toBe(true)
    await historyStore.undo()
    expect(layoutStore.groups[0].members.map((member) => member.elementId)).toEqual(['data-1', 'unit-1'])

    await historyStore.redo()
    expect(layoutStore.groups[0].members.map((member) => member.elementId)).toEqual(['unit-1', 'data-1'])
  })
  it('keeps earlier versions across saves and redoes a jump in order', async () => {
    const history = useHistoryStore()
    const model = { ...baseStore, watchFaceName: 'A', setWatchFaceName(name: string) { this.watchFaceName = name } }
    history.attachCanvas({ ...createCanvas(), loadFromJSON: async () => undefined } as any, model as any)
    history.saveInitial()
    model.setWatchFaceName('B')
    history.saveState('rename')
    model.setWatchFaceName('C')
    history.saveInitial(true)
    expect(history.timeline.map(row => row.index)).toEqual([2,1,0])
    expect(await history.jumpBack(0)).toBe(true)
    expect(model.watchFaceName).toBe('A')
    await history.redo()
    expect(model.watchFaceName).toBe('B')
    await history.redo()
    expect(model.watchFaceName).toBe('C')
  })
  it('undoes and redoes a name-only edit when the canvas is unchanged', async () => {
    const history = useHistoryStore()
    const namedBase = { ...baseStore, watchFaceName: 'Before', setWatchFaceName(name: string) { this.watchFaceName = name } }
    history.attachCanvas({ ...createCanvas(), loadFromJSON: async () => undefined } as any, namedBase as any)
    history.saveInitial()
    namedBase.setWatchFaceName('童年阳光')
    expect(history.saveState('ai:adjust')).toBe(true)
    await history.undo(); expect(namedBase.watchFaceName).toBe('Before')
    await history.redo(); expect(namedBase.watchFaceName).toBe('童年阳光')
  })
  it('undoes and redoes property reordering without changing the canvas', async () => {
    const history = useHistoryStore()
    history.attachCanvas({ ...createCanvas(), loadFromJSON: async () => undefined } as any, baseStore as any)
    const properties = usePropertiesStore()
    properties.loadProperties({
      data_1: { type: 'data', title: 'First', value: ':STEPS' },
      color_1: { type: 'color', title: 'Color', value: '0xFFFFFF' },
      data_2: { type: 'data', title: 'Second', value: ':HR' },
    })
    history.saveInitial()
    properties.reorderProperties('data', ['data_2', 'data_1'])
    expect(history.saveState('properties:reorder-properties')).toBe(true)
    await history.undo()
    expect(Object.keys(properties.allProperties)).toEqual(['data_1', 'color_1', 'data_2'])
    await history.redo()
    expect(Object.keys(properties.allProperties)).toEqual(['data_2', 'color_1', 'data_1'])
  })

  it('restores second timezone settings through undo and redo', async () => {
    const history = useHistoryStore()
    history.attachCanvas({ ...createCanvas(), loadFromJSON: async () => undefined } as any, baseStore as any)
    const properties = usePropertiesStore()
    history.saveInitial()
    properties.secondTimeZone = { city: 17, offsetMinutes: 345, label: 'HOME', format: 2 }
    history.saveState('second-time-zone')
    await history.undo()
    expect(properties.secondTimeZone).toEqual({ city: 0, offsetMinutes: 0, label: '', format: 1 })
    await history.redo()
    expect(properties.secondTimeZone).toEqual({ city: 17, offsetMinutes: 345, label: 'HOME', format: 2 })
  })

})

it('restores unused watchface icons through undo and redo', async () => {
  setActivePinia(createPinia())
  const canvas = { ...createCanvas(), loadFromJSON: async () => undefined }
  const history = useHistoryStore()
  history.attachCanvas(canvas as any, baseStore as any)
  history.saveInitial()
  const asset = { id: 'custom:1', kind: 'custom' as const, name: 'Smile', imageUrl: 'data:image/png;base64,test' }
  useDesignStore().upsertWatchfaceIcon(asset)
  expect(history.saveState('add-icon')).toBe(true)
  await history.undo()
  expect(useDesignStore().watchfaceIcons).toEqual([])
  await history.redo()
  expect(useDesignStore().watchfaceIcons).toEqual([asset])
})

it('restores theme frame overrides when undoing frame deletion', async () => {
  setActivePinia(createPinia())
  const canvas = { ...createCanvas(), loadFromJSON: async () => undefined }
  const history = useHistoryStore(), elements = useElementDataStore(), themes = useVisualThemeStore()
  history.attachCanvas(canvas as any, baseStore as any)
  elements.upsertElement({ id: 'animal', eleType: 'dynamicImage', items: [{ id: 'rest', imageUrl: 'base.png' }] } as any)
  themes.hydrate({ version: 1, enabled: true, selectionMode: 'user', defaultThemeId: 'blue', themes: [
    { id: 'blue', name: 'Blue', assets: {}, dynamicImages: { animal: { rest: { assetId: 3, imageUrl: 'blue.png' } } } },
  ] })
  history.saveInitial()
  elements.patchElement('animal', { items: [] } as any)
  expect(themes.themes[0].dynamicImages).toBeUndefined()
  expect(history.saveState('delete-frame')).toBe(true)
  await history.undo()
  expect(themes.themes[0].dynamicImages?.animal.rest.imageUrl).toBe('blue.png')
  await history.redo()
  expect(themes.themes[0].dynamicImages).toBeUndefined()
})
