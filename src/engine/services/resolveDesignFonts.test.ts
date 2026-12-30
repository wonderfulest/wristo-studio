import { expect, it, vi } from 'vitest'
import { getFontBySlug } from '@/api/wristo/fonts'
import { packageFonts } from './packageAssetRegistry'
import { discardEmbeddedFontBuildFiles } from './jsonProject'
import { resolveDesignFonts } from './resolveDesignFonts'

const register = vi.hoisted(() => vi.fn(font => font))
vi.mock('@/api/wristo/fonts', () => ({ getFontBySlug: vi.fn() }))
vi.mock('@/stores/fontStore', () => ({ useFontStore: () => ({ registerServerFont: register }) }))
vi.mock('./jsonProject', () => ({ discardEmbeddedFontBuildFiles: vi.fn() }))

it('retains embedded resources on reopen and refreshes only library fonts', async () => {
  const embedded = { slug: 'shared', fontScope: 'embedded' } as const
  packageFonts.set('shared', embedded as any)
  try {
    vi.mocked(getFontBySlug).mockResolvedValue({ data: { slug: 'catalog' } } as any)
    await resolveDesignFonts({ elements: [{ fontFamily: 'Shared', iconFont: 'catalog' }] })
    expect(getFontBySlug).toHaveBeenCalledTimes(1)
    expect(getFontBySlug).toHaveBeenCalledWith('catalog', { allowMissing: true })
    expect(register).toHaveBeenCalledWith(embedded)
    expect(packageFonts.get('shared')).toBe(embedded)
    expect(packageFonts.get('catalog')?.fontScope).toBe('public')
    expect(discardEmbeddedFontBuildFiles).toHaveBeenCalledTimes(1)
    expect(discardEmbeddedFontBuildFiles).toHaveBeenCalledWith('catalog')
  } finally {
    packageFonts.clear()
  }
})
