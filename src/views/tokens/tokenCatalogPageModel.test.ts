import { describe, expect, it } from 'vitest'
import { createTokenCatalogPageModel } from './tokenCatalogPageModel'

describe('token catalog page model', () => {

  it('identifies tokens restricted to Chinese applications', () => {
    const model = createTokenCatalogPageModel()
    expect(model.isChineseOnly(model.filter({ category: 'all', query: 'cn3.4' })[0])).toBe(true)
    expect(model.isChineseOnly(model.filter({ category: 'all', query: 'tm1' })[0])).toBe(false)
  })

  it('provides a Chinese calendar category that filters every cn token', () => {
    const model = createTokenCatalogPageModel()
    const tokens = model.filter({ category: 'chinese-calendar', query: '' })

    const allChinese = model.filter({ category: 'all', query: '' }).filter(({ code }) => code.startsWith('cn'))
    expect(model.categories.find(({ value }) => value === 'chinese-calendar')?.count).toBe(allChinese.length)
    expect(tokens).toEqual(allChinese)
    expect(new Set(tokens.map(({ code }) => code)).size).toBe(tokens.length)
    expect(tokens.map(({ code }) => code)).toEqual(expect.arrayContaining(['cn1.1', 'cn3.4', 'cn5.5', 'cn5.6']))
  })

  it('combines category and multilingual search filters', () => {
    const model = createTokenCatalogPageModel()
    const temperatures = model.filter({ category: 'weather', query: '温度' }).map(({ code }) => code)
    expect(temperatures).toHaveLength(9 + 24 * 2 + 7 * 4)
    expect(temperatures).toEqual(expect.arrayContaining(['w03', 'w10.1', 'wh10.24', 'wd04.1', 'wd05.6u']))
    expect(model.filter({ category: 'all', query: 'wr.' })).toHaveLength(12)
  })

  it('formats a code for copying into an expression', () => {
    expect(createTokenCatalogPageModel().copyText('ds3')).toBe('(ds3)')
  })

  it('exposes the four stage ranges for body battery and stress', () => {
    const model = createTokenCatalogPageModel()

    expect(model.filter({ category: 'sensor', query: 'ds330.1' })[0]?.enumValues).toEqual([
      { value: 0, label: 'Exhausted (below 25)', labelCn: '疲惫（原值 < 25）' },
      { value: 1, label: 'Fair (25 to below 50)', labelCn: '一般（原值 >= 25 且 < 50）' },
      { value: 2, label: 'Good (50 to below 75)', labelCn: '良好（原值 >= 50 且 < 75）' },
      { value: 3, label: 'High (75 or above)', labelCn: '充沛（原值 >= 75）' },
    ])
    expect(model.filter({ category: 'sensor', query: 'ds331.1' })[0]?.enumValues).toEqual([
      { value: 0, label: 'Relaxed (below 25)', labelCn: '放松（原值 < 25）' },
      { value: 1, label: 'Normal (25 to below 50)', labelCn: '正常（原值 >= 25 且 < 50）' },
      { value: 2, label: 'Tense (50 to below 75)', labelCn: '紧张（原值 >= 50 且 < 75）' },
      { value: 3, label: 'High stress (75 or above)', labelCn: '高压（原值 >= 75）' },
    ])
  })

  it('exposes the four battery-stage ranges without replacing ds3', () => {
    const model = createTokenCatalogPageModel()

    expect(model.filter({ category: 'system', query: 'ds3' }).map(({ code }) => code))
      .toEqual(['ds3', 'ds3u', 'ds3.1', 'ds3.2', 'ds3.2u', 'ds3.3', 'ds3.3u', 'ds334'])
    expect(model.filter({ category: 'system', query: 'ds3.1' })[0]?.enumValues).toEqual([
      { value: 0, label: 'Low (below 25%)', labelCn: '电量不足（原值 < 25%）' },
      { value: 1, label: 'Fair (25% to below 50%)', labelCn: '电量一般（原值 >= 25% 且 < 50%）' },
      { value: 2, label: 'Good (50% to below 75%)', labelCn: '电量良好（原值 >= 50% 且 < 75%）' },
      { value: 3, label: 'Full (75% or above)', labelCn: '电量充足（原值 >= 75%）' },
    ])
  })

  it('exposes the three precipitation-stage ranges without replacing w08', () => {
    const model = createTokenCatalogPageModel()

    expect(model.filter({ category: 'weather', query: 'w08' }).map(({ code }) => code))
      .toEqual(['w08', 'w08u', 'w08.1', 'w08.2', 'w08.2u', 'w08.3', 'w08.3u'])
    expect(model.filter({ category: 'weather', query: 'w08.1' })[0]?.enumValues).toEqual([
      { value: 0, label: 'No rain (below 30%)', labelCn: '无雨（原值 < 30%）' },
      { value: 1, label: 'Rain possible (30% to below 70%)', labelCn: '可能下雨（原值 >= 30% 且 < 70%）' },
      { value: 2, label: 'Rain likely (70% or above)', labelCn: '大概率下雨（原值 >= 70%）' },
    ])
  })
})
