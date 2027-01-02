import { expect, it } from 'vitest'
import { parseArcFormula, resolveArc } from '@/engine/expression/arcFormula'

const source = { start: '270', end: '270 + (((tm6) + 1) % 2 * 60 + (tm8)) * 3',
  x: '(arcRadius) * cos(radians((arcEnd)))', y: '(arcRadius) * sin(radians((arcEnd)))' }

it('resolves both rings from a single frame across midnight and odd hours', () => {
  const outer = parseArcFormula(source, 8)
  const inner = parseArcFormula({ ...source, end: '270 + (tm9) * 6' }, 0)
  for (let i = 0; i < 1440; i++) {
    const values = { 'time.hour24': Math.floor(i / 60), 'time.minute': i % 60, 'time.second': i % 60 }
    for (const [formula, radius, sweep] of [[outer, 155, ((i + 60) % 120) * 3], [inner, 130, i % 60 * 6]] as const) {
      const point = resolveArc(formula, radius, values)!
      expect(point.end - point.start).toBe(sweep)
      expect(point.x).toBeCloseTo(radius * Math.sin(sweep * Math.PI / 180))
      expect(point.y).toBeCloseTo(-radius * Math.cos(sweep * Math.PI / 180))
    }
  }
})
it('rejects circular references and invalid trigonometric arguments', () => {
  for (const start of ['(arcEnd)', 'cos(true)', 'sin(1, 2)']) expect(() => parseArcFormula({ ...source, start }, 0)).toThrow()
})
