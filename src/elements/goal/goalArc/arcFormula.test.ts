import { parseImagePosition, resolveImagePosition } from '@/engine/expression/imagePosition'
import { expect, it } from 'vitest'
import { parseArcFormula, resolveArc } from '@/engine/expression/arcFormula'

const source = { start: '270', end: '270 + (((tm6) + 1) % 2 * 60 + (tm8)) * 3' }

it('resolves both rings from a single frame across midnight and odd hours', () => {
  const outer = parseArcFormula(source, 8)
  const inner = parseArcFormula({ ...source, end: '270 + (tm9) * 6' }, 0)
  const tips = [outer, inner].map(({ end }, i) => parseImagePosition(
    `227 + ${i ? 130 : 155} * cos(radians(${end.source}))`,
    `227 + ${i ? 130 : 155} * sin(radians(${end.source}))`,
  ))
  for (let i = 0; i < 1440; i++) {
    const values = { 'time.hour24': Math.floor(i / 60), 'time.minute': i % 60, 'time.second': i % 60 }
    for (const [formula, radius, sweep] of [[outer, 155, ((i + 60) % 120) * 3], [inner, 130, i % 60 * 6]] as const) {
      const point = resolveArc(formula, radius, values)!
      expect(point.end - point.start).toBe(sweep)
      expect(point).not.toHaveProperty('x')
      const pos = resolveImagePosition(tips[radius === 155 ? 0 : 1], values)!
      expect(pos.left - 227).toBeCloseTo(radius * Math.sin(sweep * Math.PI / 180))
      expect(pos.top - 227).toBeCloseTo(-radius * Math.cos(sweep * Math.PI / 180))
    }
  }
})
it('rejects circular references and invalid trigonometric arguments', () => {
  for (const start of ['(arcEnd)', 'cos(true)', 'sin(1, 2)']) expect(() => parseArcFormula({ ...source, start }, 0)).toThrow()
})
