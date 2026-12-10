import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import {
  canChooseDuplicateLanguage,
  getDuplicateSourceLanguage,
  withDuplicateLanguage,
} from './designDuplicateLanguage'

describe('design duplicate language', () => {
  it('normalizes the source application language from object or JSON config', () => {
    expect(getDuplicateSourceLanguage({ localization: { appLanguage: 'zhs' } })).toBe('zhs')
    expect(getDuplicateSourceLanguage('{"localization":{"appLanguage":"zh"}}')).toBe('zhs')
    expect(getDuplicateSourceLanguage(null)).toBe('eng')
  })

  it('changes only the application language on the copied config', () => {
    const source = {
      canvas: { width: 454 },
      localization: { appLanguage: 'eng' },
    }

    expect(withDuplicateLanguage(source, 'zhs')).toEqual({
      canvas: { width: 454 },
      localization: { appLanguage: 'zhs' },
    })
    expect(source.localization.appLanguage).toBe('eng')
  })

  it('changes the language when the copied config is a Vue reactive proxy', () => {
    const source = reactive({
      canvas: { width: 454 },
      localization: { appLanguage: 'eng' },
    })

    expect(withDuplicateLanguage(source, 'zhs')).toEqual({
      canvas: { width: 454 },
      localization: { appLanguage: 'zhs' },
    })
    expect(source.localization.appLanguage).toBe('eng')
  })

  it('offers a language choice only when duplicating an English application', () => {
    expect(canChooseDuplicateLanguage({ localization: { appLanguage: 'eng' } })).toBe(true)
    expect(canChooseDuplicateLanguage({ localization: { appLanguage: 'zhs' } })).toBe(false)
  })
})

it('converts Chinese date presets and their shared properties when copying to English', () => {
  const result = withDuplicateLanguage({
    localization: { appLanguage: 'zhs' },
    properties: { date_left: { type: 'date', title: 'Left', value: 28, options: [{ value: 28, label: '星期' }] } },
    elements: [{ id: 'weekday', eleType: 'date', dateProperty: 'date_left', formatter: 28, fontFamily: 'noto-sans-sc-regular' }],
  }, 'eng')
  expect(result.properties.date_left.value).toBe(29)
  expect(result.elements[0]).toMatchObject({ formatter: 29, fontFamily: 'roboto-condensed-regular' })
})
