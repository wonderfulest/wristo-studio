import { getDesignSaveVersion, rememberDesignSaveVersion } from '@/engine/services/designSaveVersion'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
vi.hoisted(() => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: globalThis.localStorage })
})
const { getDesignByUid } = vi.hoisted(() => ({ getDesignByUid: vi.fn() }))
vi.mock('@/api/wristo/design', () => ({ designApi: { getDesignByUid } }))
vi.mock('@/engine/services/designAssetBundleService', () => ({
  restoreDesignAssetBundle: vi.fn(async (config: unknown) => config), clearRestoredDesignAssetUrls: vi.fn(), readWrtDesignPackage: vi.fn(), WrtDesignPackageError: class extends Error {},
}))
vi.mock('@/engine/managers/elementManager', () => ({ addElement: vi.fn(), syncElementInstancesFromCanvas: vi.fn() }))
vi.mock('@/engine/managers/layerManager', () => ({ syncLayersFromCanvas: vi.fn(), applyOrder: vi.fn() }))
vi.mock('@/engine/layout/studioLayoutController', () => ({ clearLayoutGroupProjections: vi.fn(), reflowAllLayoutGroups: vi.fn() }))
vi.mock('@/utils/errorMessage', () => ({ showErrorOnce: vi.fn() }))
import { useDesignStore } from '@/stores/designStore'
import { useBaseStore } from '@/stores/baseStore'
import { useHistoryStore } from '@/stores/historyStore'
import { usePropertiesStore } from '@/stores/properties'
import { packageFonts, packageArchiveExtras } from '@/engine/services/packageAssetRegistry'
import { useDesignLoader } from './useDesignLoader'

describe('switching to a different cloud project', () => {
  beforeEach(() => { setActivePinia(createPinia()); getDesignByUid.mockReset() })
  it('removes the previous design and its background and assets before loading an empty project', async () => {
    const global = { id: 'global', eleType: 'global' }
    const objects = [global, { id: 'old-background', eleType: 'background' }, { id: 'old-text', eleType: 'text' }]
    const canvas = {
      getObjects: () => [...objects], discardActiveObject: vi.fn(),
      remove: (object: typeof objects[number]) => { objects.splice(objects.indexOf(object), 1) },
      requestRenderAll: vi.fn(),
    }
    useBaseStore().canvas = canvas as any
    useDesignStore().upsertWatchfaceIcon({ id: 'custom:old', kind: 'custom', name: 'Old', imageUrl: 'data:image/png;base64,a' })
    const defaultTextCase = usePropertiesStore().textCase
    usePropertiesStore().textCase = 2
    packageFonts.set('old-font', { slug: 'old-font' } as any)
    packageArchiveExtras.files.set('old-preview.png', new Blob(['old']))
    packageArchiveExtras.productImages = [{ imageId: 1 } as any]
    const initial = vi.spyOn(useHistoryStore(), 'saveInitial').mockImplementation(() => {})
    getDesignByUid.mockResolvedValue({ code: 0, data: { name: 'Untitled', version: 21, configJson: {} } })
    const onLoaded = vi.fn()
    const loader = useDesignLoader({ canvasRef: { value: null } as any, waitCanvasReady: async () => {}, translate: key => key, redirectToDesigns: vi.fn(), onDesignLoaded: onLoaded })
    await loader.loadDesign('new-project')
    expect(objects).toEqual([global])
    expect(useDesignStore().watchfaceIcons).toEqual([])
    expect(packageFonts.size).toBe(0)
    expect(packageArchiveExtras.files.size).toBe(0)
    expect(packageArchiveExtras.productImages).toEqual([])
    expect(usePropertiesStore().textCase).toBe(defaultTextCase)
    expect(initial).toHaveBeenCalledOnce()
    expect(onLoaded).toHaveBeenCalledWith('new-project')
    expect(getDesignSaveVersion('new-project')).toBe(21)
  })
})

it.each([undefined, 0, 19, 21])('restores only the draft’s own baseline %s', async (version) => {
  setActivePinia(createPinia())
  useBaseStore().canvas = { getObjects: () => [], discardActiveObject: vi.fn(), requestRenderAll: vi.fn() } as any
  vi.spyOn(useHistoryStore(), 'saveInitial').mockImplementation(() => {})
  rememberDesignSaveVersion('draft-project', 18)
  getDesignByUid.mockResolvedValue({ code: 0, data: { name: 'Face', version: 21, configJson: {} } })
  const onLoaded = vi.fn()
  const loader = useDesignLoader({ canvasRef: { value: null } as any, waitCanvasReady: async () => {},
    translate: key => key, redirectToDesigns: vi.fn(), onDesignLoaded: onLoaded,
    resolveLoadedConfig: async (_, __, setDraftVersion) => {
      setDraftVersion(version)
      return { name: 'Old local draft' } as any
    } })
  await loader.loadDesign('draft-project')
  expect(onLoaded).toHaveBeenCalledWith('draft-project')
  expect(getDesignSaveVersion('draft-project')).toBe(version)
})

vi.mock('@/engine/registry/elementRegistry', () => ({
  decodeElementConfig: vi.fn((element) => {
    if (element.id === 'decode-error') throw new Error('Invalid element')
    if (element.eleType === 'unknown') return null
    return element
  }),
}))
vi.mock('element-plus', () => ({ ElMessage: vi.fn(), ElMessageBox: { alert: vi.fn(async () => {}) } }))
import { addElement } from '@/engine/managers/elementManager'
import { ElMessageBox } from 'element-plus'
import { useElementDataStore } from '@/stores/elementDataStore'

it('skips unrecognized and failed elements without blocking the remaining design', async () => {
  setActivePinia(createPinia())
  vi.mocked(addElement).mockReset().mockImplementation(async (_type, config) => {
    if (config.id === 'bad-metric') throw new Error('data type option 30: canonical definition is missing')
    return undefined as any
  })
  const loader = useDesignLoader({ canvasRef: { value: null } as any, waitCanvasReady: async () => {},
    translate: key => key, redirectToDesigns: vi.fn() })
  await expect(loader.loadElements([
    { id: 'bad-metric', eleType: 'data' },
    { id: 'decode-error', eleType: 'text' },
    { id: 'unknown', eleType: 'unknown' },
    { id: 'valid', eleType: 'text' },
  ] as any, 0)).resolves.toBe(true)
  expect(useElementDataStore().elements.map(element => element.id)).toEqual(['valid'])
  expect(addElement).toHaveBeenLastCalledWith('text', expect.objectContaining({ id: 'valid' }))
  expect(ElMessageBox.alert).not.toHaveBeenCalled()
})
