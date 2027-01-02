import { createExpressionTokenCatalog, DEFAULT_EXPRESSION_TOKEN_CATALOG as catalog } from './tokenCatalog'
import { parseExpression } from './parser'
import { evaluateExpression } from './evaluator'
import type { ExpressionTokenValues, TypedExpression } from './types'

export type ArcFormula = Record<'start' | 'end' | 'x' | 'y', TypedExpression> & { ticks: number }
const localTokens = ['arcStart', 'arcEnd', 'arcRadius'].map(code => ({
  ...catalog.getByCode('tm9')!, id: 'arc.' + code, code, label: code, labelCn: code,
}))
const pointCatalog = createExpressionTokenCatalog([...catalog.definitions, ...localTokens])

export function parseArcFormula(source: Record<'start' | 'end' | 'x' | 'y', string>, ticks: number): ArcFormula {
  if (!Number.isInteger(ticks) || ticks < 0 || ticks > 120) throw new Error('Ticks must be 0–120')
  function numeric(text: string, point = false) {
    const expr = parseExpression(text, point ? pointCatalog : catalog)
    if (expr.resultType !== 'number') throw new Error('Expected a numeric expression')
    return expr
  }
  return { start: numeric(source.start), end: numeric(source.end), x: numeric(source.x, true), y: numeric(source.y, true), ticks }
}

export function resolveArc(formula: ArcFormula, radius: number, values: ExpressionTokenValues) {
  const start = evaluateExpression(formula.start.ast, values) as number
  const end = evaluateExpression(formula.end.ast, values) as number
  const scope = { ...values, 'arc.arcStart': start, 'arc.arcEnd': end, 'arc.arcRadius': radius }
  const x = evaluateExpression(formula.x.ast, scope) as number
  const y = evaluateExpression(formula.y.ast, scope) as number
  return [start, end, x, y].every(Number.isFinite) ? { start, end, x, y } : null
}
