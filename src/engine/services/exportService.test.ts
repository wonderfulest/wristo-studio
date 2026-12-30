import { beforeEach, describe, expect, it, vi } from 'vitest'
import { validateDataGoalBindings } from './propertyBindingValidation'
import type { FabricElement } from '@/types/element'
import type { PropertiesMap } from '@/types/properties'
import { createPinia, setActivePinia } from 'pinia'

vi.hoisted(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn(), key: vi.fn(), length: 0 },
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn(), key: vi.fn(), length: 0 },
  })
})

const getAnalogAsset = vi.fn()

vi.mock('@/api/wristo/analogAsset', () => ({
  analogAssetApi: { get: getAnalogAsset },
}))

describe('validateDataGoalBindings', () => {
  it('rejects a data element bound to a missing data property', () => {
    const objects = [
      {
        eleType: 'data',
        dataProperty: 'data_6',
      } as FabricElement,
    ]
    const properties: PropertiesMap = {}

    const translate = (key: string, params?: Record<string, string | number>) => {
      if (key === 'export.validation.missingDataProperty') {
        return `Data element references missing data property (${params?.key})`
      }
      return key
    }

    expect(validateDataGoalBindings(objects, properties, translate)).toEqual([
      'Data element references missing data property (data_6)',
    ])
  })

  it('rejects rotating hands with missing, mismatched, or non-canonical Dial Properties', () => {
    const objects = [
      { id: 'missing', eleType: 'rotatingHand', dialProperty: '', progressMode: 'range' },
      { id: 'mismatch', eleType: 'rotatingHand', dialProperty: 'dial_goal_1', progressMode: 'range' },
      { id: 'invalid', eleType: 'rotatingHand', dialProperty: 'dial_range_1', progressMode: 'range' },
      { id: 'invalid-options', eleType: 'rotatingHand', dialProperty: 'dial_range_2', progressMode: 'range' },
    ] as unknown as FabricElement[]
    const properties = {
      dial_goal_1: {
        type: 'dial', title: 'Goal', dialMode: 'goal', value: 1,
        options: [{ value: 1, metricSymbol: ':GOAL_TYPE_STEPS', dialMode: 'goal' }],
      },
      dial_range_1: {
        type: 'dial', title: 'Range', dialMode: 'range', value: 2,
        options: [{ value: 2, dialMode: 'range' }],
      },
      dial_range_2: {
        type: 'dial', title: 'Range Options', dialMode: 'range', value: 3,
        options: [
          { value: 3, metricSymbol: ':FIELD_TYPE_BATTERY', dialMode: 'range', dialMin: 0, dialMax: 100 },
          { value: 4, metricSymbol: ':FIELD_TYPE_STRESS', dialMode: 'goal', dialMin: 0, dialMax: 100 },
        ],
      },
    } as unknown as PropertiesMap
    const translate = (key: string, params?: Record<string, string | number>) => `${key}:${params?.id}`

    expect(validateDataGoalBindings(objects, properties, translate)).toEqual([
      'export.validation.missingDialProperty:missing',
      'export.validation.dialModeMismatch:mismatch',
      'export.validation.invalidDialMetric:invalid',
      'export.validation.invalidDialMetric:invalid-options',
    ])
  })
})

describe('visual theme export persistence', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    getAnalogAsset.mockReset()
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    })
    vi.stubGlobal('sessionStorage', {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    })
  })

  it('preserves empty sequence drafts but rejects build export', async () => {
    const { generateConfig, validateRuntimeConfigForExport } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    const { encodeImageSequence } = await import('@/elements/decoration/imageSequence/imageSequence.encoder')
    const { DEFAULT_SEQUENCE_PLAYBACK } = await import('@/elements/decoration/imageSequence/imageSequence.model')
    registerElement('imageSequence', { add: vi.fn() as any, encode: encodeImageSequence })
    const options = { canvas: { getObjects: () => [{ id: 'sequence', eleType: 'imageSequence', width: 100, height: 100, items: [], playback: DEFAULT_SEQUENCE_PLAYBACK }] } as any,
      properties: {}, designId: 'draft', watchFaceName: 'Draft', textCase: 0, bitmapMode: false }
    const draft = generateConfig(options)
    expect(draft?.elements[0]).toMatchObject({ eleType: 'imageSequence', items: [], playback: DEFAULT_SEQUENCE_PLAYBACK })
    expect(generateConfig({ ...options, validateBindings: true })).toBeNull()
    expect(await validateRuntimeConfigForExport(draft!)).toBe(false)
  })

  it('preserves an empty dynamic image draft but rejects it for export', async () => {
    const { generateConfig, validateRuntimeConfigForExport } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    const { encodeDynamicImage } = await import('@/elements/decoration/dynamicImage/dynamicImage.encoder')
    registerElement('dynamicImage', { add: vi.fn() as any, encode: encodeDynamicImage })
    const options = {
      canvas: { getObjects: () => [{ id: 'draft-group', eleType: 'dynamicImage', width: 100, height: 100, items: [] }] } as any,
      properties: {}, designId: 'draft', watchFaceName: 'Draft', textCase: 0, bitmapMode: false,
    }

    const draft = generateConfig(options)
    expect(draft?.elements).toEqual([expect.objectContaining({ id: 'draft-group', eleType: 'dynamicImage', items: [] })])
    expect(draft?.orderIds).toContain('draft-group')
    expect(generateConfig({ ...options, validateBindings: true })).toBeNull()
    expect(await validateRuntimeConfigForExport(draft!)).toBe(false)
  })

  it('exports validated horizontal layout groups at the top level', async () => {
    const { generateConfig } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    for (const eleType of ['data', 'unit']) {
      registerElement(eleType as any, {
        add: vi.fn() as any,
        encode: (element) => ({ ...(element as any) }),
      })
    }
    const elements = [
      { id: 'data-1', eleType: 'data', left: 10, top: 20 },
      { id: 'unit-1', eleType: 'unit', left: 30, top: 20 },
    ]
    const layoutGroups = [{
      id: 'row-1', name: 'Row', direction: 'horizontal' as const, left: 20, top: 20, originX: 'left' as const,
      members: [
        { elementId: 'data-1', gapBefore: 0, offsetY: 0 },
        { elementId: 'unit-1', gapBefore: 1, offsetY: 2 },
      ],
    }]

    const config = generateConfig({
      canvas: { getObjects: () => elements } as any,
      properties: {}, designId: 'design-1', watchFaceName: 'Layout', textCase: 0, bitmapMode: true,
      secondTimeZone: { city: 10, offsetMinutes: 0, label: 'NYC', format: 2 },
      layoutGroups,
    })
    expect(config?.secondTimeZone).toEqual({ city: 10, offsetMinutes: 0, label: 'NYC', format: 2 })

    expect(config?.layoutGroups).toEqual(layoutGroups)
    expect(config?.layoutGroups).not.toBe(layoutGroups)
  })

  it('ignores the temporary layout group selection proxy when exporting', async () => {
    const { generateConfig } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    for (const eleType of ['data', 'unit']) {
      registerElement(eleType as any, {
        add: vi.fn() as any,
        encode: (element) => ({ ...(element as any) }),
      })
    }
    const elements = [
      { id: 'data-1', eleType: 'data', left: 10, top: 20 },
      { id: 'unit-1', eleType: 'unit', left: 30, top: 20 },
      {
        id: 'layout-group:row-1',
        eleType: 'layoutGroupProxy',
        layoutGroupId: 'row-1',
        excludeFromExport: true,
        left: 20,
        top: 20,
      },
    ]

    const config = generateConfig({
      canvas: { getObjects: () => elements } as any,
      properties: {}, designId: 'design-1', watchFaceName: 'Layout', textCase: 0, bitmapMode: true,
      layoutGroups: [{
        id: 'row-1', name: 'Row', direction: 'horizontal', left: 20, top: 20, originX: 'left',
        members: [
          { elementId: 'data-1', gapBefore: 0, offsetY: 0 },
          { elementId: 'unit-1', gapBefore: 1, offsetY: 0 },
        ],
      }],
    })

    expect(config).not.toBeNull()
    expect(config?.elements.map((element) => element.id)).toEqual(['data-1', 'unit-1'])
    expect(config?.orderIds).toEqual(['data-1', 'unit-1'])
  })

  it('rejects layout groups with damaged member references', async () => {
    const { generateConfig } = await import('./exportService')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const config = generateConfig({
        canvas: { getObjects: () => [{ id: 'data-1', eleType: 'data', left: 10, top: 20 }] } as any,
        properties: {}, designId: 'design-1', watchFaceName: 'Layout', textCase: 0, bitmapMode: true,
        layoutGroups: [{
          id: 'row-1', name: 'Row', direction: 'horizontal', left: 20, top: 20, originX: 'left',
          members: [
            { elementId: 'data-1', gapBefore: 0, offsetY: 0 },
            { elementId: 'missing', gapBefore: 1, offsetY: 0 },
          ],
        }],
      } as any)

      expect(config).toBeNull()
    } finally {
      consoleError.mockRestore()
    }
  })

  it('rejects an invalid dynamic visibility expression before export', async () => {
    const { generateConfig } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    const eleType = 'invalid-visibility-export-test'
    registerElement(eleType as any, {
      add: vi.fn() as any,
      encode: (element) => ({ ...(element as any) }),
    })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const config = generateConfig({
        canvas: {
          getObjects: () => [{
            id: 'warning',
            eleType,
            left: 10,
            top: 20,
            visibility: {
              mode: 'expression',
              expression: {
                source: '(ds999) <= 20',
                ast: {},
                resultType: 'boolean',
                version: 1,
              },
              fallback: true,
            },
          }],
        } as any,
        properties: {},
        designId: 'design-1',
        watchFaceName: 'Invalid visibility',
        textCase: 0,
        bitmapMode: false,
      })

      expect(config).toBeNull()
    } finally {
      consoleError.mockRestore()
    }
  })

  it('exports only the normalized Connect IQ exclusion values', async () => {
    const { generateConfig } = await import('./exportService')
    const config = generateConfig({
      canvas: { getObjects: () => [{ id: 'global', eleType: 'global' }] } as any,
      properties: {},
      designId: 'design-1',
      watchFaceName: 'Exclusions',
      customizationDisabled: true,
      textCase: 0,
      bitmapMode: false,
      connectIqSettingsExcludedDataTypeValues: [31, '2', 31, null, true, 4.5],
    } as any)

    expect(config?.customizationDisabled).toBe(true)
    expect(config?.onDeviceSettingsEnabled).toBe(false)
    expect(config?.connectIqSettingsExcludedDataTypeValues).toEqual([2, 31])
    expect(config).not.toHaveProperty('connectIqSettingsDataTypeOptions')
    expect(config).not.toHaveProperty('connectIqSettingsDataTypeLabels')
  })

  it('exports data properties as symbol references with a deduplicated top-level map', async () => {
    const { generateConfig } = await import('./exportService')
    const steps = {
      valueCode: 1, metricSymbol: ':FIELD_TYPE_STEPS', category: 'field',
      settingsLabel: { eng: 'Steps', zhs: '步数' }, label: { eng: 'STEPS', zhs: '步数' },
      unitKey: 'none', iconUnicode: '0061', defaultValue: '0', isActive: 1,
      sortOrder: 1, dialMode: null, dialMin: null, dialMax: null, dialGoalSource: null,
    } as const
    const config = generateConfig({
      canvas: { getObjects: () => [{ id: 'global', eleType: 'global' }] } as any,
      properties: {
        data_1: { type: 'data', title: 'Primary', metricSymbols: [steps.metricSymbol], value: steps.metricSymbol },
      },
      dataOptions: { [steps.metricSymbol]: steps },
      catalogOptions: [steps],
      designId: 'design-1', watchFaceName: 'Normalized', textCase: 0, bitmapMode: true,
    } as any)

    expect(config?.properties.data_1).toEqual({
      type: 'data', title: 'Primary', metricSymbols: [steps.metricSymbol], value: steps.metricSymbol,
    })
    expect(config?.dataOptions).toEqual({ [steps.metricSymbol]: steps })
    expect(config?.properties.data_1).not.toHaveProperty('options')
  })

  it('rejects a data property whose selected symbol is outside its options', async () => {
    const { generateConfig } = await import('./exportService')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const config = generateConfig({
        canvas: { getObjects: () => [{ id: 'global', eleType: 'global' }] } as any,
        properties: {
          data_1: { type: 'data', title: 'Primary', metricSymbols: [':FIELD_TYPE_STEPS'], value: ':FIELD_TYPE_BATTERY' },
        },
        dataOptions: {}, catalogOptions: [],
        designId: 'design-1', watchFaceName: 'Invalid', textCase: 0, bitmapMode: true,
      } as any)

      expect(config).toBeNull()
    } finally {
      consoleError.mockRestore()
    }
  })

  it('drops deleted second hands from all six themes without changing editor state', async () => {
    const { generateConfig } = await import('./exportService')
    const themes = Array.from({ length: 6 }, (_, i) => ({
      id: String(i), name: String(i),
      assets: { secondHand: { assetId: null, imageUrl: `second-${i}.png` } },
    }))
    const config = generateConfig({
      canvas: { getObjects: () => [{ id: 'global', eleType: 'global' }] } as any,
      properties: {}, designId: 'design-1', watchFaceName: 'Ocean', textCase: 0,
      bitmapMode: false, baseElements: [],
      visualThemes: { version: 1, enabled: true, defaultThemeId: '0', selectionMode: 'user', themes },
    })
    expect(config?.visualThemes?.themes.map(theme => theme.assets)).toEqual(themes.map(() => ({})))
    expect(themes.every(theme => theme.assets.secondHand)).toBe(true)
  })

  it('copies visual themes into generated config without preview-only state', async () => {
    const { generateConfig } = await import('./exportService')
    const visualThemes = {
      version: 1 as const,
      enabled: true,
      defaultThemeId: 'classic',
      selectionMode: 'user' as const,
      themes: [{
        id: 'classic',
        name: 'Classic',
        assets: {
          hourHand: { assetId: 11, imageUrl: 'blob:hour' },
          minuteHand: { assetId: 12, imageUrl: 'blob:minute' },
        },
      }],
    }
    const canvas = {
      getObjects: () => [{
        id: 'global',
        eleType: 'global',
      }],
    }

    const config = generateConfig({
      canvas: canvas as any,
      properties: {},
      designId: 'design-1',
      watchFaceName: 'Theme',
      textCase: 0,
      bitmapMode: false,
      visualThemes,
    })

    expect(config?.visualThemes).toEqual(visualThemes)
    expect(config?.visualThemes).not.toBe(visualThemes)
    expect(JSON.stringify(config)).not.toContain('previewThemeId')
  })

  it('exports theme backgrounds when the base default background is filtered', async () => {
    const { generateConfig } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    const {
      DEFAULT_BACKGROUND_COLOR,
      DEFAULT_BACKGROUND_IMAGE_URL,
    } = await import('@/elements/decoration/background/background.constants')
    registerElement('background' as any, {
      add: vi.fn() as any,
      encode: (element) => ({ ...(element as any) }),
    })
    const background = {
      id: 'background-1',
      eleType: 'background',
      imageId: null,
      imageUrl: DEFAULT_BACKGROUND_IMAGE_URL,
      wristoImageId: null,
      wristoImageUrl: DEFAULT_BACKGROUND_IMAGE_URL,
      color: DEFAULT_BACKGROUND_COLOR,
    }
    const visualThemes = {
      version: 1 as const,
      enabled: true,
      defaultThemeId: 'default',
      selectionMode: 'user' as const,
      themes: [{
        id: 'default',
        name: 'Default',
        assets: {
          background: {
            assetId: 41,
            imageUrl: 'https://cdn.example/theme-background.png',
          },
        },
      }],
    }

    const config = generateConfig({
      canvas: { getObjects: () => [background] } as any,
      properties: {},
      designId: 'design-1',
      watchFaceName: 'Background Theme',
      textCase: 0,
      bitmapMode: false,
      visualThemes,
      baseElements: [background],
    })

    expect(config?.elements).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ eleType: 'background' }),
    ]))
    expect(config?.visualThemes?.themes[0].assets.background).toEqual({
      assetId: 41,
      imageUrl: 'https://cdn.example/theme-background.png',
    })
  })

  it('exports a solid-color background even when it uses the default transparent image', async () => {
    const { generateConfig } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    const { DEFAULT_BACKGROUND_IMAGE_URL } = await import('@/elements/decoration/background/background.constants')
    registerElement('background' as any, {
      add: vi.fn() as any,
      encode: (element) => ({
        id: (element as any).id,
        eleType: 'background',
        left: 227,
        top: 227,
        originX: 'center',
        originY: 'center',
        imageUrl: '',
        imageId: null,
        color: (element as any).color,
      }),
    })
    const background = {
      id: 'background-solid',
      eleType: 'background',
      wristoImageUrl: DEFAULT_BACKGROUND_IMAGE_URL,
      color: '#123456',
    }

    const config = generateConfig({
      canvas: { getObjects: () => [background] } as any,
      properties: {},
      designId: 'design-1',
      watchFaceName: 'Solid Background',
      textCase: 0,
      bitmapMode: false,
    })

    expect(config?.elements[0]).toEqual(expect.objectContaining({
      id: 'background-solid',
      eleType: 'background',
      left: 227,
      top: 227,
      originX: 'center',
      originY: 'center',
      imageUrl: '',
      imageId: null,
      color: '#123456',
    }))
  })

  it('exports persisted visual-theme base fields while the canvas is still previewing a theme', async () => {
    const { generateConfig } = await import('./exportService')
    const { registerElement } = await import('@/engine/registry/elementRegistry')
    for (const type of ['background', 'hourHand', 'rectangle', 'battery', 'label']) {
      registerElement(type as any, {
        add: vi.fn() as any,
        encode: (element) => ({ ...(element as any) }),
      })
    }
    const canvasElements = [
      {
        id: 'background',
        eleType: 'background',
        imageUrl: 'theme-bg.png',
        imageId: 102,
        color: '#eeeeee',
        colorProperty: 'Surface',
        left: 10,
        top: 10,
        width: 454,
        height: 454,
      },
      {
        id: 'hour',
        eleType: 'hourHand',
        imageUrl: 'theme-hour.svg',
        assetId: 202,
        left: 230,
        top: 227,
      },
      {
        id: 'rectangle',
        eleType: 'rectangle',
        fill: '#abcdef',
        fillProperty: 'Accent',
        stroke: '#fedcba',
        strokeProperty: 'Outline',
        left: 44,
        top: 55,
      },
      {
        id: 'battery',
        eleType: 'battery',
        bodyFill: '#999999',
        bodyFillProperty: 'Surface',
        headFill: '#888888',
        headFillProperty: 'Accent',
        left: 66,
        top: 77,
      },
      {
        id: 'label',
        eleType: 'label',
        fill: '#777777',
        left: 88,
        top: 99,
      },
    ]
    const baseElements = [
      {
        ...canvasElements[0],
        imageUrl: 'base-bg.png',
        imageId: 101,
        color: '#111111',
      },
      {
        ...canvasElements[1],
        imageUrl: 'base-hour.svg',
        assetId: 201,
        left: 227,
      },
      {
        ...canvasElements[2],
        fill: '#222222',
        stroke: '#333333',
        left: 22,
      },
      {
        ...canvasElements[3],
        bodyFill: '#444444',
        headFill: '#555555',
        left: 33,
      },
      {
        ...canvasElements[4],
        fill: '#666666',
        left: 44,
      },
    ]
    const visualThemes = {
      version: 1 as const,
      enabled: true,
      defaultThemeId: 'night',
      selectionMode: 'user' as const,
      themes: [{
        id: 'night',
        name: 'Night',
        assets: {
          background: { assetId: 102, imageUrl: 'theme-bg.png' },
          hourHand: { assetId: 202, imageUrl: 'theme-hour.svg' },
        },
      }],
    }

    const config = generateConfig({
      canvas: { getObjects: () => canvasElements } as any,
      baseElements: baseElements as any,
      properties: {
        Accent: { type: 'color', title: 'Accent', value: '#222222', themeMode: 'theme' },
        Outline: { type: 'color', title: 'Outline', value: '#333333', themeMode: 'theme' },
        Surface: { type: 'color', title: 'Surface', value: '#111111', themeMode: 'theme' },
      },
      designId: 'design-1',
      watchFaceName: 'Theme',
      textCase: 0,
      bitmapMode: false,
      visualThemes,
    })

    expect(config?.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'background', imageUrl: 'base-bg.png', imageId: 101, color: '#111111' }),
      expect.objectContaining({ id: 'hour', imageUrl: 'base-hour.svg', assetId: 201, left: 230 }),
      expect.objectContaining({ id: 'rectangle', fill: '#222222', stroke: '#333333', left: 44 }),
      expect.objectContaining({ id: 'battery', bodyFill: '#444444', headFill: '#555555', left: 66 }),
      expect.objectContaining({ id: 'label', fill: '#777777', left: 88 }),
    ]))
    expect(config?.visualThemes).toEqual(visualThemes)
  })

  it('keeps embedded local assets without querying the asset library', async () => {
    const { resolvePackageAssetUrls } = await import('./exportService')
    getAnalogAsset.mockRejectedValue(new Error('asset library unavailable'))
    const config = { elements: [{ id: 'h', eleType: 'hourHand', assetId: 12, imageUrl: 'blob:local' }],
      visualThemes: { themes: [{ assets: { minuteHand: { assetId: 13, imageUrl: 'bundle://assets/minute.svg' } } }] } }
    const result = await resolvePackageAssetUrls(config as any)
    expect(result?.elements[0]).toEqual(config.elements[0])
    expect(result?.visualThemes).toEqual(config.visualThemes)
  })

  it('preserves existing themed assets without library resolution', async () => {
    const { resolvePackageAssetUrls } = await import('./exportService')
    getAnalogAsset.mockImplementation(async (id: number) => ({
      data: { file: { url: `https://cdn.example/original-${id}.svg` } },
    }))
    const config = {
      version: '1',
      properties: {},
      designId: 'design-1',
      name: 'Theme',
      textCase: 0,
      bitmapMode: false,
      elements: [],
      orderIds: [],
      visualThemes: {
        version: 1,
        enabled: true,
        defaultThemeId: 'classic',
        selectionMode: 'user',
        themes: [{
          id: 'classic',
          name: 'Classic',
          assets: {
            background: { assetId: 99, imageUrl: 'https://cdn.example/background.png' },
            hourHand: { assetId: 11, imageUrl: 'blob:hour' },
            minuteHand: { assetId: 11, imageUrl: 'blob:hour-again' },
            secondHand: { assetId: 12, imageUrl: 'blob:second' },
            centerCap: { assetId: 13, imageUrl: 'blob:cap', targetSize: 32 },
          },
        }],
      },
    }

    const resolved = await resolvePackageAssetUrls(config as any)
    const assets = resolved!.visualThemes!.themes[0].assets

    expect(assets.background).toEqual({
      assetId: 99,
      imageUrl: 'https://cdn.example/background.png',
    })
    expect(assets.hourHand?.imageUrl).toBe('blob:hour')
    expect(assets.minuteHand?.imageUrl).toBe('blob:hour-again')
    expect(assets.secondHand?.imageUrl).toBe('blob:second')
    expect(assets.centerCap).toEqual({
      assetId: 13,
      imageUrl: 'blob:cap',
      targetSize: 32,
    })
    expect(getAnalogAsset).not.toHaveBeenCalled()
  })

  it('resolves visual themes when a legacy config omits elements', async () => {
    const { resolvePackageAssetUrls } = await import('./exportService')
    getAnalogAsset.mockResolvedValue({
      data: { file: { url: 'https://cdn.example/original-21.svg' } },
    })
    const config = {
      version: '1',
      properties: {},
      designId: 'design-1',
      name: 'Theme',
      textCase: 0,
      bitmapMode: false,
      orderIds: [],
      visualThemes: {
        version: 1,
        enabled: true,
        defaultThemeId: 'classic',
        selectionMode: 'user',
        themes: [{
          id: 'classic',
          name: 'Classic',
          assets: {
            hourHand: { assetId: 21 },
          },
        }],
      },
    }

    const resolved = await resolvePackageAssetUrls(config as any)

    expect(resolved?.elements).toEqual([])
    expect(resolved?.visualThemes?.themes[0].assets.hourHand?.imageUrl)
      .toBe('https://cdn.example/original-21.svg')
  })

  it('resolves rotating hand assets through the analog asset API', async () => {
    const { resolvePackageAssetUrls } = await import('./exportService')
    getAnalogAsset.mockResolvedValue({
      data: { file: { url: 'https://cdn.example/rotating-hand.svg' } },
    })

    const resolved = await resolvePackageAssetUrls({
      elements: [{ id: 'rh-1', eleType: 'rotatingHand', assetId: 31 }],
    } as any)

    expect(resolved?.elements[0]).toMatchObject({
      id: 'rh-1',
      eleType: 'rotatingHand',
      assetId: 31,
      imageUrl: 'https://cdn.example/rotating-hand.svg',
    })
  })

  it('replaces a stale AMOLED blob URL with the current pending asset before persistence', async () => {
    const { resolvePackageAssetUrls } = await import('./exportService')
    const { useAmoledIconAssetStore } = await import('@/stores/amoledIconAssetStore')
    const assetStore = useAmoledIconAssetStore()
    assetStore.upsertPending({
      fontSlug: 'wristo-icon',
      iconUnicode: '0063',
      file: new File(['battery'], '0063.png', { type: 'image/png' }),
    })
    const currentUrl = assetStore.getPending('wristo-icon', '0063')!.objectUrl

    const resolved = await resolvePackageAssetUrls({
      elements: [{
        id: 'battery-icon',
        eleType: 'icon',
        fontFamily: 'wristo-icon',
        iconDisplayType: 'amoled',
        amoledIconUnicode: '0063',
        amoledImageUrl: 'blob:https://studio.wristo.io/revoked-battery',
        imageUrl: 'blob:https://studio.wristo.io/revoked-battery',
      }],
    } as any)

    expect(resolved?.elements[0]).toMatchObject({
      amoledImageUrl: currentUrl,
      imageUrl: currentUrl,
    })
  })
})

it('does not overwrite an independent custom icon with a pending data-icon replacement', async () => {
  setActivePinia(createPinia())
  const { useAmoledIconAssetStore } = await import('@/stores/amoledIconAssetStore')
  const { resolvePackageAssetUrls } = await import('./exportService')
  useAmoledIconAssetStore().upsertPending({ fontSlug: 'wristo-icon', iconUnicode: '0063', file: new File(['replacement'], 'replacement.png', { type: 'image/png' }) })
  const resolved = await resolvePackageAssetUrls({ elements: [{ id: 'custom', eleType: 'icon', fontFamily: 'wristo-icon',
    customIconId: 'custom:smile', iconDisplayType: 'amoled', amoledIconUnicode: '0063', amoledImageUrl: '/smile.svg' }] } as any)
  expect((resolved!.elements[0] as any).amoledImageUrl).toBe('/smile.svg')
})

it('exports a library image as an AMOLED icon even when the layer still has the default MIP mode', async () => {
  setActivePinia(createPinia())
  const { generateConfig } = await import('./exportService')
  const { registerElement } = await import('@/engine/registry/elementRegistry')
  registerElement('icon', { add: vi.fn() as any, encode: (element: any) => ({ ...element }) })
  const image = { id: 'wristo-icon::0063', kind: 'override', name: 'Heart', fontSlug: 'wristo-icon', unicode: '0063', imageUrl: '/heart.png' } as const
  const config = generateConfig({
    canvas: { getObjects: () => [{ id: 'heart', eleType: 'icon', fontFamily: 'wristo-icon', fontSize: 30, iconDisplayType: 'mip', amoledIconUnicode: '0063' }] } as any,
    properties: {}, designId: 'test', watchFaceName: 'Test', textCase: 0, bitmapMode: false, watchfaceIcons: [image],
  })
  expect(config?.elements[0]).toMatchObject({ iconDisplayType: 'amoled', amoledImageUrl: '/heart.png', iconSize: 30 })
  expect(config?.watchfaceIcons).toEqual([image])
})
