import { beforeEach, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
vi.mock('@/api/wristo/fonts', () => ({ getFontBySlug: vi.fn(), uploadFontFile: vi.fn() }))
import { getFontBySlug, uploadFontFile } from '@/api/wristo/fonts'
import { packageFonts, packageFontBuildFiles } from './packageAssetRegistry'
import { importPackageFonts } from './importPackageFonts'
const font = (slug: string, type = 'text_font') => ({ slug, type, language: 'en', ttfFile: { url: 'data:font/ttf;base64,AA==' } }) as any
beforeEach(() => { vi.resetAllMocks(); packageFonts.clear(); packageFontBuildFiles.clear() })
it('uploads all missing text and icon fonts and remaps nested references', async () => {
  packageFontBuildFiles.set('text', new Map([['36/text-g.fnt', new Blob(['page id=0 file="text-g_0.png"'])], ['36/text-g_0.png', new Blob(['pixels'])]]))
  packageFonts.set('text', font('text')); packageFonts.set('icons', font('icons', 'icon_font'))
  vi.mocked(getFontBySlug).mockResolvedValue({ data: null } as any)
  vi.mocked(uploadFontFile).mockResolvedValueOnce({ data: font('server-text') } as any).mockResolvedValueOnce({ data: font('server-icons') } as any)
  const config = { elements: [{ fontFamily: 'text', nested: { iconFont: 'icons', assetFontFamily: 'text' } }] }
  await importPackageFonts(config)
  expect(uploadFontFile).toHaveBeenCalledTimes(2)
  expect(vi.mocked(uploadFontFile).mock.calls[1][1]).toBe('icon_font')
  expect(config.elements[0]).toEqual({ fontFamily: 'server-text', nested: { iconFont: 'server-icons', assetFontFamily: 'server-text' } })
  expect(packageFonts.has('server-text')).toBe(true)
  expect(await packageFontBuildFiles.get('server-text')?.get('36/server-text-g.fnt')?.text()).toContain('server-text-g_0.png')
})
it('reuses existing fonts without uploading', async () => {
  packageFonts.set('text', font('text'))
  vi.mocked(getFontBySlug).mockResolvedValue({ data: font('text') } as any)
  await importPackageFonts({ fontFamily: 'text' })
  expect(uploadFontFile).not.toHaveBeenCalled()
})
it('uploads packaged fonts after an Axios HTTP 404', async () => {
  packageFonts.set('text', font('text'))
  const error = new AxiosError('Request failed with status code 404', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 404, data: { code: 'STUDIO_ASSET_ERROR', message: '素材不存在' },
  } as any)
  vi.mocked(getFontBySlug).mockRejectedValue(error)
  vi.mocked(uploadFontFile).mockResolvedValue({ data: font('registered-text') } as any)
  const config = { fontFamily: 'text' }
  await importPackageFonts(config)
  expect(getFontBySlug).toHaveBeenCalledWith('text', { allowMissing: true })
  expect(uploadFontFile).toHaveBeenCalledTimes(1)
  expect(config.fontFamily).toBe('registered-text')
})
it.each([403, 500])('does not upload fonts after HTTP %s', async status => {
  packageFonts.set('text', font('text'))
  const error = new AxiosError('request failed', 'ERR_BAD_REQUEST', undefined, undefined, { status } as any)
  vi.mocked(getFontBySlug).mockRejectedValue(error)
  await expect(importPackageFonts({ fontFamily: 'text' })).rejects.toBe(error)
  expect(uploadFontFile).not.toHaveBeenCalled()
})
it('does not treat network errors as missing fonts', async () => {
  packageFonts.set('text', font('text'))
  vi.mocked(getFontBySlug).mockRejectedValue(new Error('offline'))
  await expect(importPackageFonts({ fontFamily: 'text' })).rejects.toThrow('offline')
  expect(uploadFontFile).not.toHaveBeenCalled()
})
it('does not rewrite references after upload failure or cancellation', async () => {
  packageFonts.set('text', font('text'))
  vi.mocked(getFontBySlug).mockRejectedValue({ response: { status: 404 } })
  vi.mocked(uploadFontFile).mockRejectedValue(new Error('upload failed'))
  const config = { fontFamily: 'text' }
  await expect(importPackageFonts(config)).rejects.toThrow('upload failed')
  expect(config.fontFamily).toBe('text')
  await expect(importPackageFonts(config, () => false)).rejects.toThrow('cancelled')
})
it('rejects missing source bytes instead of silently importing an unregistered font', async () => {
  packageFonts.set('bitmap-only', { slug: 'bitmap-only' } as any)
  vi.mocked(getFontBySlug).mockResolvedValue({ data: null } as any)
  await expect(importPackageFonts({ fontFamily: 'bitmap-only' })).rejects.toThrow('Missing source file')
  expect(uploadFontFile).not.toHaveBeenCalled()
})
it.runIf(Boolean(process.env.WRISTO_IMPORT_TEST_WRT))('registers the supplied WRT source fonts with server-assigned slugs', async () => {
  const { readFileSync } = await import('node:fs')
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(readFileSync(process.env.WRISTO_IMPORT_TEST_WRT!))
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
  const design = JSON.parse(await zip.file('design.json')!.async('string'))
  for (const entry of manifest.fonts) {
    const bytes = await zip.file(entry.path)!.async('base64')
    packageFonts.set(entry.slug, { ...entry.metadata, ttfFile: { url: `data:font/ttf;base64,${bytes}` } })
  }
  vi.mocked(getFontBySlug).mockRejectedValue(new AxiosError('Not found', 'ERR_BAD_REQUEST', undefined, undefined, { status: 404 } as any))
  vi.mocked(uploadFontFile).mockImplementation(async (file, type) => ({ data: font(`registered-${file.name.replace(/\.ttf$/, '')}`, type) }) as any)
  await importPackageFonts(design)
  expect(uploadFontFile).toHaveBeenCalledTimes(manifest.fonts.length)
  for (const entry of manifest.fonts) expect(packageFonts.has(`registered-${entry.slug}`)).toBe(true)
})

it('normalizes legacy WRT icon metadata before registering the source font', async () => {
  packageFonts.set('super-icons', font('super-icons', 'icon'))
  vi.mocked(getFontBySlug).mockResolvedValue({ data: null } as any)
  vi.mocked(uploadFontFile).mockImplementation(async (_file, type) => {
    if (type !== 'icon_font') throw { code: 400, msg: '缺少请求参数: type' }
    return { data: font('super-icons', type) } as any
  })
  await importPackageFonts({ elements: [{ fontFamily: 'super-icons' }] })
  expect(vi.mocked(uploadFontFile).mock.calls[0][1]).toBe('icon_font')
  expect(packageFonts.get('super-icons')?.type).toBe('icon_font')
})

it('reuses a registered bitmap font and retains the packaged outline for re-export', async () => {
  const local = font('round-weather', 'weather_font')
  packageFonts.set(local.slug, local)
  const remote = {
    slug: local.slug, id: 1135, type: local.type, ttfFile: null,
    bitmapPreviewDescriptorUrl: 'https://example.org/weather.fnt',
    bitmapPreviewAtlasUrl: 'https://example.org/weather.png',
  }
  vi.mocked(getFontBySlug).mockResolvedValue({ data: remote } as any)
  await importPackageFonts({ elements: [{ eleType: 'weather', fontFamily: local.slug }] })
  expect(uploadFontFile).not.toHaveBeenCalled()
  expect(packageFonts.get(local.slug)).toMatchObject({ ...remote, ttfFile: local.ttfFile })
})

it('rejects incomplete server registrations even when the WRT has a local source', async () => {
  packageFonts.set('broken', font('broken'))
  vi.mocked(getFontBySlug).mockResolvedValue({ data: { slug: 'broken', bitmapPreviewDescriptorUrl: 'a.fnt' } } as any)
  await expect(importPackageFonts({})).rejects.toThrow('Font registration failed: broken')
})

it('keeps embedded fonts private and resolves public fonts by slug', async () => {
  const local = { ...font('shared'), fontScope: 'embedded' }
  packageFonts.set('shared', local)
  packageFonts.set('catalog', { ...font('catalog'), fontScope: 'public' })
  vi.mocked(getFontBySlug).mockResolvedValue({ data: { ...font('catalog'), id: 42 } } as any)
  await importPackageFonts({ fontFamily: 'shared', iconFont: 'catalog' })
  expect(getFontBySlug).toHaveBeenCalledTimes(1)
  expect(getFontBySlug).toHaveBeenCalledWith('catalog', { allowMissing: true })
  expect(packageFonts.get('shared')).toBe(local)
  expect(packageFonts.get('catalog')).toMatchObject({ id: 42, fontScope: 'public' })
  expect(uploadFontFile).not.toHaveBeenCalled()
})

it('keeps a missing public font as a bundled fallback without uploading', async () => {
  const fallback = { ...font('missing'), fontScope: 'public' }
  packageFonts.set('missing', fallback)
  vi.mocked(getFontBySlug).mockResolvedValue({ data: null } as any)
  await importPackageFonts({ fontFamily: 'missing' })
  expect(packageFonts.get('missing')).toBe(fallback)
  expect(uploadFontFile).not.toHaveBeenCalled()
})
