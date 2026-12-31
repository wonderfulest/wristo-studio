import { describe, expect, it } from 'vitest'
import { resolveTokenTemplate, validateTokenTemplate } from './textTemplateTokens'

describe('token text templates', () => {
  it('renders observation, hourly and daily values and rejects missing slots', () => {
    const template = '(w07) + " " + (wh10.3) + (wh10.3u) + " " + (wd00.1) + " " + (wd08.1) + (wd08.1u)'
    expect(validateTokenTemplate(template)).toEqual([])
    expect(resolveTokenTemplate(template)).toBe('13:45 25°C 06-19 35%')
    for (const code of ['wh10.0', 'wh10.25', 'wd04.7', 'wd16.1']) {
      expect(validateTokenTemplate(`(${code})`).length).toBeGreaterThan(0)
    }
  })

  it('formats the default second time zone as UTC', () => {
    expect(resolveTokenTemplate('(tm12)', new Date('2026-01-01T04:05:00Z'))).toBe('04:05')
  })

  it('renders the current five-day period and seasonal sign', () => {
    const template = '(cn2.5) + " · " + (cn2.6)'
    expect(validateTokenTemplate(template)).toEqual([])
    expect(resolveTokenTemplate(template, new Date(2026, 11, 7))).toBe('大雪初候 · 鹖鴠不鸣')
    expect(resolveTokenTemplate(template, new Date(2026, 11, 12))).toBe('大雪二候 · 虎始交')
  })

  it('pairs values with string unit tokens and rejects numeric unit formatting', () => {
    const template = '"TEMP " + (w10) + (w10u)'
    expect(validateTokenTemplate(template)).toEqual([])
    expect(resolveTokenTemplate(template)).toBe('TEMP 27°C')
    expect(resolveTokenTemplate(template, undefined, (code) => ({ w10: 81, w10u: '°F' } as Record<string, unknown>)[code])).toBe('TEMP 81°F')
    expect(resolveTokenTemplate('(ds8u).format("%s")')).toBe('m')
    expect(validateTokenTemplate('(w10u).format("%d")').length).toBeGreaterThan(0)
    expect(validateTokenTemplate('((w10u) * 2).format("%d")').length).toBeGreaterThan(0)
    expect(validateTokenTemplate('(w10.1u)').length).toBeGreaterThan(0)
  })

  it('validates unfinished expression syntax even without a complete token', () => {
    for (const source of ['(ai12', '"Steps', '“Steps” + (ai12)', '"Steps" +']) {
      expect(validateTokenTemplate(source).length).toBeGreaterThan(0)
    }
    expect(validateTokenTemplate('Activity')).toEqual([])
  })

  it('evaluates quoted text without tokens and keeps plain labels unchanged', () => {
    expect(resolveTokenTemplate('"Activity " + "steps"')).toBe('Activity steps')
    expect(resolveTokenTemplate('Activity steps')).toBe('Activity steps')
    expect(validateTokenTemplate('"(unknown) {{text}}"')).toEqual([])
    expect(resolveTokenTemplate('"(unknown) {{text}}"')).toBe('(unknown) {{text}}')
  })

  it('evaluates WFB-style string expressions with compact tokens', () => {
    const now = new Date(2025, 0, 29, 12)
    expect(resolveTokenTemplate('(cn1.4) + (cn1.6) + " " + (cn4.1)', now)).toBe('正月初一 蛇年')
    expect(resolveTokenTemplate('(tm1).format("%04d") + "/" + (tm2).format("%02d") + "/" + (tm3).format("%02d")', now)).toBe('2025/01/29')
  })

  it('falls back to the standard token value when a preview resolver has no override', () => {
    const now = new Date(2025, 0, 29, 12)
    expect(resolveTokenTemplate('(tm1) + "-" + (tm2).format("%02d")', now, () => undefined)).toBe('2025-01')
  })

  it('rejects unknown tokens, malformed expressions, and legacy braces', () => {
    expect(validateTokenTemplate('(cn9)')).toContain('Unknown token: cn9')
    expect(validateTokenTemplate('(cn1.4) +').some((error) => error.includes('Malformed dynamic string'))).toBe(true)
    expect(validateTokenTemplate('{{cn1.4}}').some((error) => error.includes('Malformed dynamic string'))).toBe(true)
    expect(validateTokenTemplate('(cn1.4).format("%02d")').some((error) => error.includes('numeric token'))).toBe(true)
  })

  it('enforces the Connect IQ settings limits', () => {
    expect(validateTokenTemplate('x'.repeat(129)).some((error) => error.includes('128 characters'))).toBe(true)
    expect(
      validateTokenTemplate('(tm1)+(tm2)+(tm3)+(tm4)+(tm5)+(tm6)+(tm8)+(tm9)+(tm10)')
        .some((error) => error.includes('8 tokens')),
    ).toBe(true)
  })

  it('formats numeric tokens with precision, width, and thousands separators', () => {
    const resolve = (code: string) => code === 'ai12' ? 12345 : 7.25

    expect(resolveTokenTemplate('(w03).format("%.1f")', undefined, resolve)).toBe('7.3')
    expect(resolveTokenTemplate('(w03).format("%06.1f")', undefined, resolve)).toBe('0007.3')
    expect(resolveTokenTemplate('(ai12).format("%,d")', undefined, resolve)).toBe('12,345')
    expect(resolveTokenTemplate('(ai12).format("%,.1f")', undefined, resolve)).toBe('12,345.0')
  })

  it('evaluates grouped numeric arithmetic before formatting', () => {
    const resolve = (code: string) => code === 'ds3.3' ? 725760 : undefined

    expect(
      resolveTokenTemplate('((ds3.3) / 86400).format("%.1f") + " days"', undefined, resolve),
    ).toBe('8.4 days')
    expect(validateTokenTemplate('((ds3.3) / 86400).format("%.1f") + " days"')).toEqual([])
  })

  it('returns an empty dynamic string for invalid numeric arithmetic', () => {
    expect(resolveTokenTemplate('((ds3.3) / 0).format("%.1f")', undefined, () => 725760)).toBe('')
    expect(resolveTokenTemplate('((ds3.3) / 86400).format("%.1f")', undefined, () => null)).toBe('')
  })
})
