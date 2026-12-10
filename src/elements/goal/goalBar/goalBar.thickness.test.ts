import { describe, expect, it } from 'vitest'
import { resolveGoalBarThickness } from './goalBar.thickness'

describe('goal bar thickness compatibility', () => {
  it('keeps missing fields automatic with legacy padding', () => {
    expect(resolveGoalBarThickness({ width: 200, height: 20, padding: 2 })).toEqual({ max: 20, foreground: 16, background: 20 })
  })
  it.each([null, undefined, -1, NaN, Infinity, '8'])('ignores invalid width %s', (strokeWidth) => {
    expect(resolveGoalBarThickness({ height: 20, padding: 2, strokeWidth: strokeWidth as any }).foreground).toBe(16)
  })
  it('preserves zero and clamps each layer independently', () => {
    expect(resolveGoalBarThickness({ height: 20, strokeWidth: 100, bgStrokeWidth: 0 })).toEqual({ max: 20, foreground: 20, background: 0 })
  })
  it.each([{ variant: 'segmented' }, { shape: 'customPolygon' }] as const)('ignores padding for %o', (mode) => {
    expect(resolveGoalBarThickness({ height: 20, padding: 2, ...mode }).foreground).toBe(20)
  })
})
