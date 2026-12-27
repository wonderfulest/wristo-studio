import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { pinPreviewMetric, clearPreviewPins, setDataSimulatorScenario } from '@/utils/dataSimulator'
import { parseExpression } from '@/engine/expression/parser'
import { DEFAULT_EXPRESSION_TOKEN_CATALOG } from '@/engine/expression/tokenCatalog'
import { useExpressionPreviewStore } from './expressionPreviewStore'
import { useLayerStore } from './layerStore'
import { resolveDynamicImageSelection } from '@/elements/decoration/dynamicImage/dynamicImage.selection'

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

describe('expression preview visibility', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('starts with catalog example values', () => {
    expect(useExpressionPreviewStore().tokenValues['system.battery.level']).toBe(76)
  })

  it.each([
    ['tm5', 7],
    ['w01', 2],
  ])('shows a dynamic resource using the default %s preview value', (code, value) => {
    const previewStore = useExpressionPreviewStore()
    const token = DEFAULT_EXPRESSION_TOKEN_CATALOG.getByCode(String(code))!
    const items = [{
      id: 'default-resource',
      imageUrl: '/preview.png',
      expression: parseExpression(`(${code}) == ${value}`, DEFAULT_EXPRESSION_TOKEN_CATALOG),
    }]

    expect(previewStore.tokenValues[token.id]).toBe(value)
    expect(resolveDynamicImageSelection({ items, tokenValues: previewStore.tokenValues }))
      .toMatchObject({ kind: 'item', index: 0 })

    previewStore.setTokenValue(token.id, 99)
    previewStore.resetExamples()
    expect(resolveDynamicImageSelection({ items, tokenValues: previewStore.tokenValues }))
      .toMatchObject({ kind: 'item', index: 0 })
  })

  it('recomputes layer visibility when a preview token changes', () => {
    const previewStore = useExpressionPreviewStore()
    const layerStore = useLayerStore()
    const set = vi.fn()
    layerStore.addLayer({
      id: 'warning',
      eleType: 'text',
      displayStates: { active: true, ambient: true },
      visibility: {
        mode: 'expression',
        expression: parseExpression('(ds3) <= 20', DEFAULT_EXPRESSION_TOKEN_CATALOG),
        fallback: true,
      },
      set,
    } as any)

    previewStore.setTokenValue('system.battery.level', 15)

    expect(layerStore.layers[0].visible).toBe(true)
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ visible: true }))
  })

  it('uses the latest element visibility after saving a new expression', () => {
    const previewStore = useExpressionPreviewStore()
    const layerStore = useLayerStore()
    const set = vi.fn()
    const weatherCodeVisibility = {
      mode: 'expression' as const,
      expression: parseExpression('(w01) == 0', DEFAULT_EXPRESSION_TOKEN_CATALOG),
      fallback: true,
    }
    layerStore.addLayer({
      id: 'weather-image',
      eleType: 'image',
      displayStates: { active: true, ambient: true },
      visibility: { mode: 'literal', value: true },
      set,
    } as any)
    layerStore.layers[0].element.visibility = weatherCodeVisibility

    previewStore.setTokenValue('weather.current.conditionCode', 1)

    expect(layerStore.layers[0].visible).toBe(false)
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ visible: false }))
  })

  it('alternates complementary layers on the same clock across midnight', () => {
    const preview = useExpressionPreviewStore()
    const layers = useLayerStore()
    for (const parity of [0, 1]) {
      layers.addLayer({
        id: 'icon-' + parity, eleType: 'icon', set: vi.fn(),
        displayStates: { active: true, ambient: true },
        visibility: { mode: 'expression', fallback: false,
          expression: parseExpression('(tm9) % 2 == ' + parity, DEFAULT_EXPRESSION_TOKEN_CATALOG) },
      } as any)
    }
    for (const seconds of [59, 60, 61]) {
      preview.syncFrame(new Date(2026, 11, 27, 23, 59, seconds), 'eng')
      expect(preview.tokenValues['time.second']).toBe(seconds % 60)
      expect(preview.tokenValues['time.secondFirstDigitNullable']).toBe(seconds === 59 ? 5 : null)
      expect(preview.tokenValues['time.minute']).toBe(seconds === 59 ? 59 : 0)
      for (const layer of layers.layers) expect(layer.visible).toBe(layer.id === 'icon-' + seconds % 2)
    }
  })

  it('uses shared metric pins, stages and missing values', () => {
    const preview = useExpressionPreviewStore()
    try {
      pinPreviewMetric('hr', 123)
      pinPreviewMetric('battery', 75)
      preview.syncFrame(new Date(), 'eng')
      expect(preview.tokenValues['sensor.heartRate']).toBe(123)
      expect(preview.tokenValues['system.battery.stage']).toBe(3)
      setDataSimulatorScenario('low-battery')
      preview.syncFrame(new Date(), 'eng')
      expect(preview.tokenValues['system.battery.level']).toBe(12)
      expect(preview.tokenValues['system.battery.stage']).toBe(0)
      setDataSimulatorScenario('missing-data')
      preview.syncFrame(new Date(), 'eng')
      expect(preview.tokenValues['sensor.heartRate']).toBeNull()
    } finally {
      clearPreviewPins()
      setDataSimulatorScenario('default')
    }
  })
})
