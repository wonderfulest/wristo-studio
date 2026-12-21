import { describe, expect, it } from 'vitest'
import {
  formatChineseCulturalDate,
  getChineseFestival,
  getChineseLunarDate,
  getFourPillars,
  getNextSolarTerm,
  getSolarTerm,
} from './chineseCalendar'
import { DateFormatConstants } from '@/config/elements/options/dateFormats'

const localDate = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12)

describe('Chinese festival or solar-term formatter', () => {
  it('shows the nearest Gregorian festival or solar term, excluding lunar festivals', () => {
    expect(formatChineseCulturalDate(localDate(2026, 1, 1), 23, 'zh-CN')).toBe('元旦节')
    expect(formatChineseCulturalDate(localDate(2026, 9, 7), 23, 'zh-CN')).toBe('白露')
    expect(getChineseFestival(localDate(2025, 1, 29))).toBe('立春')
    expect(formatChineseCulturalDate(localDate(2025, 1, 29), 23, 'zh-CN')).toBe('立春')
  })

  it('projects the next event into the festival formatter', () => {
    expect(formatChineseCulturalDate(localDate(2026, 9, 6), 23, 'zh-CN')).toBe('白露')
  })

  it('preserves Gregorian-festival priority and existing English output', () => {
    // 2020-10-01 is both National Day and Mid-Autumn Festival.
    expect(getChineseFestival(localDate(2020, 10, 1))).toBe('国庆节')
    expect(formatChineseCulturalDate(localDate(2025, 12, 31), 23, 'en-US')).toBe('Dec 31')
  })
})

describe('Connect IQ festival parity', () => {
  it.each([
    [2026, 5, 11, '小满', '儿童节+21'],
    [2026, 11, 11, '小雪', '感恩节+15'],
    [2026, 11, 26, '感恩节', '感恩节'],
    [2026, 6, 21, '父亲节', '父亲节'],
    [2026, 5, 10, '母亲节', '母亲节'],
    [2026, 3, 30, '安全日', '安全日'],
    [2026, 3, 15, '消费日', '消费日'],
    [2026, 10, 31, '万圣夜', '万圣夜'],
    [2026, 12, 25, '圣诞节', '圣诞节'],
    [2026, 9, 21, '秋分', '国庆节+10'],
    [2026, 12, 31, '元旦节', '元旦节+1'],
    [2024, 2, 10, '情人节', '情人节+4'],
  ])('matches backend on %i-%i-%i', (year, month, day, nearest, next) => {
    const date = localDate(year as number, month as number, day as number)
    expect(formatChineseCulturalDate(date, 23)).toBe(nearest)
    expect(formatChineseCulturalDate(date, 48)).toBe(next)
  })
})

describe('Chinese calendar atomic values', () => {
  it('returns separate lunar year, month, day, and leap-month state', () => {
    expect(getChineseLunarDate(localDate(2025, 1, 29))).toMatchObject({
      year: 2025,
      month: 1,
      day: 1,
      isLeapMonth: false,
      yearName: '二〇二五年',
      monthName: '正月',
      dayName: '初一',
    })
  })

  it('returns no lunar value outside the supported range', () => {
    expect(getChineseLunarDate(localDate(1899, 12, 31))).toBeNull()
    expect(getChineseLunarDate(localDate(2100, 1, 1))).toBeNull()
  })

  it('calculates solar terms per year instead of using fixed dates', () => {
    expect(getSolarTerm(localDate(2026, 8, 7))).toBe('立秋')
    expect(getSolarTerm(localDate(2026, 8, 8))).toBe('')
    expect(getNextSolarTerm(localDate(2026, 8, 8))).toEqual({ name: '处暑', days: 15 })
  })

  it('uses lichun and solar-term boundaries for the four pillars', () => {
    expect(getFourPillars(localDate(2026, 2, 3))).toMatchObject({ year: '乙巳', month: '己丑' })
    expect(getFourPillars(localDate(2026, 2, 5))).toMatchObject({ year: '丙午', month: '庚寅' })
  })

  it('uses civil midnight for the day pillar and two-hour shichen for the hour pillar', () => {
    const late = new Date(2026, 7, 16, 23, 30)
    const midnight = new Date(2026, 7, 17, 0, 0)
    const oneAm = new Date(2026, 7, 17, 1, 0)
    const latePillars = getFourPillars(late)
    const midnightPillars = getFourPillars(midnight)
    const oneAmPillars = getFourPillars(oneAm)

    expect(latePillars.day).not.toBe(midnightPillars.day)
    expect(latePillars.hour.endsWith('子')).toBe(true)
    expect(midnightPillars.hour.endsWith('子')).toBe(true)
    expect(oneAmPillars.hour.endsWith('丑')).toBe(true)
  })
})

describe('expanded Chinese date formatters', () => {
  const date = localDate(2025, 1, 29)

  it('formats separate Gregorian and lunar values', () => {
    expect(formatChineseCulturalDate(date, DateFormatConstants.SOLAR_YEAR_LABEL)).toBe('2025年')
    expect(formatChineseCulturalDate(date, DateFormatConstants.SOLAR_MONTH_ZH)).toBe('一月')
    expect(formatChineseCulturalDate(date, DateFormatConstants.SOLAR_DAY_ZH)).toBe('二十九日')
    expect(formatChineseCulturalDate(date, DateFormatConstants.LUNAR_YEAR)).toBe('二〇二五年')
    expect(formatChineseCulturalDate(date, DateFormatConstants.LUNAR_MONTH)).toBe('正月')
    expect(formatChineseCulturalDate(date, DateFormatConstants.LUNAR_DAY)).toBe('初一')
  })

  it('formats festivals, solar terms, and four pillars independently', () => {
    expect(formatChineseCulturalDate(date, DateFormatConstants.FESTIVAL_OR_SOLAR_TERM)).toBe('立春')
    expect(formatChineseCulturalDate(localDate(2026, 8, 8), DateFormatConstants.NEXT_SOLAR_TERM)).toBe('处暑+15')
  })
})

describe('七十二候', () => {
  it('covers all 72 signs and rolls over at local midnight', () => {
    const sign = (date: Date) => formatChineseCulturalDate(date, DateFormatConstants.WU_HOU)
    const period = (date: Date) => formatChineseCulturalDate(date, DateFormatConstants.SOLAR_TERM_HOU)
    const days = Array.from({ length: 365 }, (_, i) => new Date(2026, 0, i + 1))
    expect(new Set(days.map(sign)).size).toBe(72)
    expect(new Set(days.map(period)).size).toBe(72)
    expect(sign(new Date(2026, 11, 11, 23, 59))).toBe('鹖鴠不鸣')
    expect(sign(new Date(2026, 11, 12))).toBe('虎始交')
    expect(period(new Date(2026, 11, 17))).toBe('大雪三候')
    expect(sign(new Date(2026, 11, 22))).toBe('蚯蚓结')
  })
})
