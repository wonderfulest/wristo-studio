import fs from 'node:fs'
import { expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { migrateLegacyDateProperties } from './datePropertyConfig'

vi.hoisted(() => {
  for (const key of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, key, {
    configurable: true, value: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() },
  })
})
vi.mock('@/api/wristo/fonts', () => ({ getFontBySlug: vi.fn(async () => ({ data: null })) }))

it('allows a repaired cross-language copy through save validation while rejecting its original', async () => {
  setActivePinia(createPinia())
  const { packageFonts } = await import('./packageAssetRegistry')
  packageFonts.set('noto-sans-sc-regular', { language: 'zh', type: 'text_font_zh' } as any)
  packageFonts.set('roboto-condensed-regular', { language: 'en', type: 'text_font' } as any)
  const { validateRuntimeConfigForExport } = await import('./exportService')
  const source = {
    localization: { appLanguage: 'eng' }, properties: {},
    elements: [{ id: 'weekday', eleType: 'date', formatter: 28, fontFamily: 'noto-sans-sc-regular' }],
  }
  expect(await validateRuntimeConfigForExport(source as any)).toBe(false)
  const repaired = { ...source, ...migrateLegacyDateProperties(source, 'eng') }
  expect(await validateRuntimeConfigForExport(repaired as any)).toBe(true)
  packageFonts.clear()
})

const fixture = process.env.WRISTO_DATE_REPAIR_FIXTURE
it.skipIf(!fixture)('validates the real design snapshot with verified font metadata', async () => {
  setActivePinia(createPinia())
  const record = JSON.parse(fs.readFileSync(`${fixture}/before.json`, 'utf8'))
  const config = typeof record.configJson === 'string' ? JSON.parse(record.configJson) : record.configJson
  const { packageFonts } = await import('./packageAssetRegistry')
  const fonts = JSON.parse(fs.readFileSync(`${fixture}/fonts.json`, 'utf8'))
  for (const [slug, font] of Object.entries(fonts)) packageFonts.set(slug, font as any)
  const { validateRuntimeConfigForExport } = await import('./exportService')
  expect(await validateRuntimeConfigForExport(config)).toBe(false)
  const repaired = { ...config, ...migrateLegacyDateProperties(config, 'eng') }
  expect(repaired.elements).toHaveLength(config.elements.length)
  expect(await validateRuntimeConfigForExport(repaired)).toBe(true)
  fs.writeFileSync(`${fixture}/repaired-config.json`, JSON.stringify(repaired, null, 2))
  packageFonts.clear()
})
