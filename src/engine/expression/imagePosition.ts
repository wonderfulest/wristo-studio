import { numericExpression } from './numericExpression'
import { evaluateExpression } from './evaluator'
import type { ExpressionTokenValues, TypedExpression } from './types'

export type ImagePosition = Record<'x' | 'y', TypedExpression>

export function parseImagePosition(x: string, y: string): ImagePosition {
  return { x: numericExpression(x), y: numericExpression(y) }
}

export function resolveImagePosition(position: ImagePosition, values: ExpressionTokenValues) {
  const left = evaluateExpression(position.x.ast, values)
  const top = evaluateExpression(position.y.ast, values)
  return typeof left === 'number' && typeof top === 'number' && Number.isFinite(left) && Number.isFinite(top)
    ? { left, top } : null
}
