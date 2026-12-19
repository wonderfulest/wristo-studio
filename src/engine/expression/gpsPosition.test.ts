import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { getSimulatedDataByTokenCode } from '@/utils/dataSimulator'
import { resolveTokenTemplate, validateTokenTemplate } from './textTemplateTokens'
import { formatGps } from './gpsPosition'

describe('GPS coordinate templates', () => {
  afterEach(() => { setActivePinia(undefined) })
  it('tracks map changes in both the editor and simulator', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    expect(resolveTokenTemplate('(gp1)')).toBe('31°12′N')
    pinia.state.value.elementData = { elementMap: {
      map: { eleType: 'worldMap', config: { previewLatitude: -33.8688, previewLongitude: -74.006 } },
    } }
    for (const [code, expected] of Object.entries({
      gp1: '33°52′S', gp2: '74°00′W', 'gp1.1': '-33.8688°', 'gp2.1': '-74.0060°',
    })) {
      expect(resolveTokenTemplate('(' + code + ')')).toBe(expected)
      expect(getSimulatedDataByTokenCode(code)?.display).toBe(expected)
      expect(validateTokenTemplate('(' + code + ').format("%d")')).not.toHaveLength(0)
    }
    pinia.state.value.elementData.elementMap.map.config.previewLatitude = null
    expect(resolveTokenTemplate('(gp2)')).toBe('--')
  })
  it('carries minutes and rejects invalid coordinate pairs', () => {
    const position = { previewLatitude: 89.9999, previewLongitude: -0.00001 }
    expect(formatGps('gp1', position)).toBe('90°00′N')
    expect(formatGps('gp2.1', position)).toBe('0.0000°')
    expect(formatGps('gp1', { ...position, previewLongitude: 181 })).toBe('--')
  })
})
