import { DEFAULT_EXPRESSION_TOKEN_CATALOG as catalog } from './tokenCatalog'
import { parseExpression } from './parser'
import { evaluateExpression } from './evaluator'
import type { ExpressionTokenValues, TypedExpression } from './types'

export type ArcFormula = Record<'start' | 'end', TypedExpression> & { ticks: number }

export function numericExpression(source: string) {
  const expr = parseExpression(source, catalog)
  if (expr.resultType !== 'number') throw new Error('Expected a numeric expression')
  return expr
}

export function parseArcFormula(source: Record<'start' | 'end', string>, ticks: number): ArcFormula {
  if (!Number.isInteger(ticks) || ticks < 0 || ticks > 120) throw new Error('Ticks must be 0–120')
  return { start: numericExpression(source.start), end: numericExpression(source.end), ticks }
}

export function resolveArc(formula: ArcFormula, _radius: number, values: ExpressionTokenValues) {
  const start = evaluateExpression(formula.start.ast, values) as number
  const end = evaluateExpression(formula.end.ast, values) as number
  return [start, end].every(Number.isFinite) ? { start, end } : null
}
