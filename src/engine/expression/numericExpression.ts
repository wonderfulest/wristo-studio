import { DEFAULT_EXPRESSION_TOKEN_CATALOG as catalog } from './tokenCatalog'
import { parseExpression } from './parser'

export function numericExpression(source: string) {
  const expr = parseExpression(source, catalog)
  if (expr.resultType !== 'number') throw new Error('Expected a numeric expression')
  return expr
}
