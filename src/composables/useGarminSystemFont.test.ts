// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useFontStore } from '@/stores/fontStore'
import { getSavedFontFamily } from '@/utils/systemFontElement'
import { packageFonts } from '@/engine/services/packageAssetRegistry'
import {
  applyCurrentElementBitmapFontPreview,
  applyCurrentElementPreviewFont,
  resolveCurrentElementPreviewFont,
} from './useGarminSystemFont'

describe('resolveCurrentElementPreviewFont', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    packageFonts.clear()
  })

  it.each(['12月30日', '周三', '冬月廿二'])('uses a selected Chinese font for %s', (text) => {
    const config = { fontFamily: 'west-cn', fontSize: 16 }
    const font = { slug: 'west-cn', type: 'text_font', language: 'zh' } as any
    packageFonts.set(font.slug, font)
    expect(resolveCurrentElementPreviewFont(config, text)).toMatchObject(config)
    packageFonts.clear()
    useFontStore().serverFonts.set(font.slug, font)
    expect(resolveCurrentElementPreviewFont(config, text)).toMatchObject(config)
  })

  it('keeps packaged icon previews when the catalog returns only the registered source font', () => {
    const slug = 'asset-imported-icon'
    packageFonts.set(slug, {
      slug, bitmapCanvasPreviewSize: 312,
      bitmapCanvasPreviewDescriptorUrl: 'https://assets.test/imported.fnt',
      bitmapCanvasPreviewAtlasUrl: 'https://assets.test/imported.png',
    } as any)
    // Recent/system font lists do not include preview files uploaded with the design.
    useFontStore().serverFonts.set(slug, { slug, ttfFile: { url: 'https://assets.test/icon.ttf' } } as any)
    expect(resolveCurrentElementPreviewFont({ fontFamily: slug, fontSize: 30 }, '0').bitmapPreviewAssets)
      .toMatchObject({ descriptorUrl: 'https://assets.test/imported.fnt', atlasUrl: 'https://assets.test/imported.png', sourceSize: 312 })
  })

  it('looks up a normalized recipe by the actual font slug and maps it with current size and fill', () => {
    useFontStore().serverFonts.set('design-outline', {
      slug: 'design-outline',
      bitmapRecipe: '{"schemaVersion":1,"rendererVersion":"1","fontWeight":700,"italicAngle":-12,"outlineWidthEm":0.04,"outlineMode":"fill-outline","lineJoin":"round","antialias":true}'
    } as any)

    const resolved = resolveCurrentElementPreviewFont(
        {
          fontFamily: 'design-outline',
          fontSize: 50,
          fill: '#19a974'
        },
        '12:48',
      )
    expect(resolved).toMatchObject({ fontFamily: 'design-outline', fontSize: 50 })
    expect(resolved.bitmapRecipePreview).toMatchObject({
      fill: '#19a974', stroke: '#19a974', strokeWidth: 2, fontWeight: 700, skewX: -12,
    })
    expect(Object.keys(resolved)).toEqual(['fontFamily', 'fontSize'])
    expect(resolved).not.toHaveProperty('fill')
    expect(resolved).not.toHaveProperty('stroke')
    expect(resolved).not.toHaveProperty('fontWeight')
  })

  it('returns only family and size for invalid or missing recipes', () => {
    useFontStore().serverFonts.set('plain-font', { slug: 'plain-font', bitmapRecipe: '{"invalid":true}' } as any)
    const resolved = resolveCurrentElementPreviewFont({ fontFamily: 'plain-font', fontSize: 30, fill: '#fff' }, 'ABC')
    expect(resolved).toEqual({ fontFamily: 'plain-font', fontSize: 30 })
    expect(resolved.bitmapRecipePreview).toBeUndefined()
  })

  it('looks up server font recipes with trimmed case-insensitive slugs', () => {
    useFontStore().serverFonts.set('case-font', {
      slug: 'Case-Font',
      bitmapRecipe: { schemaVersion: 1, rendererVersion: '1', fontWeight: 700, italicAngle: 0, outlineWidthEm: 0, outlineMode: 'fill', lineJoin: 'round', antialias: true },
    } as any)
    expect(resolveCurrentElementPreviewFont({ fontFamily: ' CASE-FONT ', fontSize: 20, fill: '#fff' }).bitmapRecipePreview?.fontWeight).toBe(700)
  })

  it('applies and removes recipe display props on radial child text without changing its business color', () => {
    useFontStore().serverFonts.set('radial-outline', {
      slug: 'radial-outline',
      bitmapRecipe: {
        schemaVersion: 1,
        rendererVersion: '1',
        fontWeight: 700,
        italicAngle: -12,
        outlineWidthEm: 0.04,
        outlineMode: 'outline-only',
        lineJoin: 'round',
        antialias: true
      }
    } as any)
    const child: any = {
      fill: '#f80',
      fontWeight: 400,
      skewX: 0,
      strokeWidth: 0,
      set(v: any) {
        Object.assign(this, v)
      }
    }
    const group: any = {
      fill: '#f80',
      fontFamily: 'radial-outline',
      fontSize: 25,
      _objects: [child],
      set(v: any) {
        Object.assign(this, v)
      }
    }

    applyCurrentElementPreviewFont(group, { fontFamily: 'radial-outline', fontSize: 25, fill: '#f80' }, 'Arc')
    expect(child).toMatchObject({ fill: 'rgba(0,0,0,0)', stroke: '#f80', strokeWidth: 1 })
    useFontStore().serverFonts.set('radial-outline', { slug: 'radial-outline', bitmapRecipe: null } as any)
    applyCurrentElementPreviewFont(group, { fontFamily: 'radial-outline', fontSize: 25, fill: '#0af' }, 'Arc')
    expect(child).toMatchObject({ fill: '#0af', fontWeight: 400, skewX: 0, strokeWidth: 0 })
  })

  it('invalidates dimensions and requests a render after applying preview props', () => {
    const requestRenderAll = vi.fn()
    const object: any = {
      fill: '#fff', fontFamily: 'plain-font', fontSize: 30,
      initDimensions: vi.fn(), setCoords: vi.fn(), canvas: { requestRenderAll },
      set(v: any) { Object.assign(this, v) },
    }
    applyCurrentElementPreviewFont(object, { fontFamily: 'plain-font', fontSize: 36, fill: '#fff' }, 'ABC')
    expect(object.initDimensions).toHaveBeenCalledOnce()
    expect(object.setCoords).toHaveBeenCalledOnce()
    expect(object.dirty).toBe(true)
    expect(requestRenderAll).toHaveBeenCalledOnce()
  })

  it('preserves the selected font slug when Chinese content uses the preview fallback', () => {
    const object: any = {
      fill: '#fff',
      fontFamily: 'old-font',
      fontSize: 24,
      initDimensions: vi.fn(),
      setCoords: vi.fn(),
      set(v: any) { Object.assign(this, v) },
    }

    applyCurrentElementPreviewFont(object, {
      fontFamily: 'noto-sans-sc-text-font-zh-new-recipe',
      fontSize: 24,
      fill: '#fff',
    }, '七月十一')

    expect(object.fontFamily).toBe('noto-sans-sc-regular')
    expect(getSavedFontFamily(object)).toBe('noto-sans-sc-text-font-zh-new-recipe')
  })

  it('uses the published BMFont renderer on canvas when preview assets are available', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    useFontStore().serverFonts.set('published-chinese', {
      slug: 'published-chinese',
      bitmapRecipe: {
        schemaVersion: 1,
        rendererVersion: '1',
        fontWeight: 900,
        italicAngle: -1,
        outlineWidthEm: 0,
        outlineMode: 'fill',
        lineJoin: 'round',
        antialias: true,
      },
      bitmapPreviewSize: 30,
      bitmapPreviewDescriptorUrl: 'https://cdn.example.com/published-chinese.fnt',
      bitmapPreviewAtlasUrl: 'https://cdn.example.com/published-chinese.png',
    } as any)
    const originalRender = vi.fn()
    const object: any = {
      text: '七月十',
      fill: '#fff',
      fontFamily: 'published-chinese',
      fontSize: 24,
      fontWeight: 400,
      skewX: 0,
      strokeWidth: 0,
      _renderText: originalRender,
      initDimensions: vi.fn(),
      setCoords: vi.fn(),
      set(props: Record<string, unknown>) {
        Object.assign(this, props)
      },
    }

    applyCurrentElementPreviewFont(object, {
      fontFamily: 'published-chinese',
      fontSize: 24,
      fill: '#fff',
    }, object.text)

    expect(object._renderText).not.toBe(originalRender)
    vi.unstubAllGlobals()
  })

  it('keeps icon glyphs bitmap-only when published preview assets are missing', () => {
    const originalRender = vi.fn()
    const object: any = {
      text: 'g', fill: '#fff', fontFamily: 'qiwei-two', fontSize: 30,
      _renderText: originalRender,
      initDimensions: vi.fn(), setCoords: vi.fn(),
      set(props: Record<string, unknown>) { Object.assign(this, props) },
    }

    applyCurrentElementBitmapFontPreview(object, {
      fontFamily: 'qiwei-two', fontSize: 30, fill: '#fff',
    }, object.text)
    object._renderText({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D)

    expect(originalRender).not.toHaveBeenCalled()
    expect(object.assetFontFamily).toBe('qiwei-two')
  })

  it('prefers the high-resolution canvas atlas and keeps the 30px preview as a legacy fallback', () => {
    useFontStore().serverFonts.set('published-sharp', {
      slug: 'published-sharp',
      bitmapPreviewSize: 30,
      bitmapPreviewDescriptorUrl: 'https://cdn.example.com/30/published-sharp.fnt',
      bitmapPreviewAtlasUrl: 'https://cdn.example.com/30/published-sharp.png',
      bitmapCanvasPreviewSize: 312,
      bitmapCanvasPreviewDescriptorUrl: 'https://cdn.example.com/312/published-sharp.fnt',
      bitmapCanvasPreviewAtlasUrl: 'https://cdn.example.com/312/published-sharp.png',
    } as any)

    const resolved = resolveCurrentElementPreviewFont({
      fontFamily: 'published-sharp',
      fontSize: 120,
      fill: '#fff',
    }, '12:48')

    expect(resolved.bitmapPreviewAssets).toEqual({
      descriptorUrl: 'https://cdn.example.com/312/published-sharp.fnt',
      atlasUrl: 'https://cdn.example.com/312/published-sharp.png',
      sourceSize: 312,
      color: '#fff',
      fallback: {
        descriptorUrl: 'https://cdn.example.com/30/published-sharp.fnt',
        atlasUrl: 'https://cdn.example.com/30/published-sharp.png',
        sourceSize: 30,
        color: '#fff',
      },
    })
  })
})
