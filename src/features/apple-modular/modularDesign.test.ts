import { describe, it, expect } from 'vitest'
import { webcrypto } from 'node:crypto'
import { createDesign, decodeDesign, exportDesign, validateDesign } from './modularDesign'
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
describe('Modular portable designs', () => {
  it('round trips slots and preserves identity', () => {
    const d = createDesign()
    d.slots[1].text = '专注'
    d.slots[2].kind = 'progress'
    d.slots[2].progress = 0.73
    const next = decodeDesign(exportDesign(d))
    expect(next.slots).toEqual(d.slots)
    expect(next.id).toBe(d.id)
    expect(next.revision).not.toBe(d.revision)
  })
  it('rejects duplicate positions and unsupported versions', () => {
    const d = createDesign()
    d.slots[1].position = 'topLeft'
    expect(() => validateDesign(d)).toThrow()
    expect(() => decodeDesign(JSON.stringify({ ...createDesign(), version: 2 }))).toThrow()
  })
  it('rejects invalid content and oversized files', () => {
    for (const patch of [{ progress: NaN }, { progress: 1.1 }, { symbol: 'unknown' }, { color: 'url(https://example.org)' }, { text: '\n' }]) {
      const d = createDesign()
      Object.assign(d.slots[0], patch)
      expect(() => validateDesign(d)).toThrow()
    }
    expect(() => decodeDesign(' '.repeat(16385))).toThrow()
  })
})
