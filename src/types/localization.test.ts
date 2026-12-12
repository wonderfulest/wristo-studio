import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDesignStore } from '@/stores/designStore'

describe('single application language persistence', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('persists independent English weather lengths and resets legacy designs', async () => {
    const { getSimulatedDataByTokenCode } = await import('@/utils/dataSimulator')
    const store = useDesignStore()
    for (const [length, display] of Object.entries({ short: 'Clr', medium: 'Clear', long: 'Clear Skies' })) {
      store.setWeatherDescriptionLength(length)
      expect(store.getLocalizationConfig()).toMatchObject({ weatherDescriptionLength: length, dataLabelLength: 'short' })
      expect(getSimulatedDataByTokenCode('w02')?.display).toBe(display)
      expect(getSimulatedDataByTokenCode('w02', 'zhs')?.display).toBe('局部多云')
    }
    store.setWeatherDescriptionLength(undefined)
    expect(store.getLocalizationConfig()).not.toHaveProperty('weatherDescriptionLength')
  })

  it('stores three-letter application languages and normalizes legacy two-letter values', () => {
    const store = useDesignStore()
    store.setAppLanguage('zhs')
    expect(store.getLocalizationConfig()).toEqual({
      appLanguage: 'zhs',
      dataLabelLength: 'short',
    })

    store.setAppLanguage('zh' as any)
    expect(store.getLocalizationConfig()).toEqual({ appLanguage: 'zhs', dataLabelLength: 'short' })

    store.setAppLanguage('en' as any)
    expect(store.getLocalizationConfig()).toEqual({ appLanguage: 'eng', dataLabelLength: 'short' })

    store.setAppLanguage('invalid' as any)
    expect(store.getLocalizationConfig()).toEqual({ appLanguage: 'eng', dataLabelLength: 'short' })
    store.setDataLabelLength('long')
    expect(store.getLocalizationConfig()).toEqual({ appLanguage: 'eng', dataLabelLength: 'long' })
  })
})
