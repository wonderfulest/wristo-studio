import type { GoalArcElementConfig } from '@/types/elements/goal'
import type { ExpressionTokenValues } from '@/engine/expression/types'
import { resolveArc } from '@/engine/expression/arcFormula'

export function drawFormulaArc(ctx: CanvasRenderingContext2D, ring: GoalArcElementConfig, values: ExpressionTokenValues) {
  const formula = ring.arcFormula
  if (!formula) return
  const result = resolveArc(formula, ring.radius, values)
  if (!result) return
  const { start, end, x, y } = result
  const rad = Math.PI / 180
  const dot = (dx: number, dy: number, radius: number, color: string) => {
    ctx.beginPath()
    ctx.arc(dx, dy, radius, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  ctx.save()
  if (start !== end) {
    ctx.beginPath()
    ctx.arc(0, 0, ring.radius, start * rad, end * rad, ring.counterClockwise)
    ctx.strokeStyle = ring.color
    ctx.lineWidth = ring.strokeWidth
    ctx.lineCap = 'butt'
    ctx.stroke()
  }
  for (let i = 0; i < Math.min(120, formula.ticks); i++) {
    const angle = (start + 360 * i / formula.ticks) * rad
    dot(ring.radius * Math.cos(angle), ring.radius * Math.sin(angle), 3, '#F5D58A')
  }
  dot(x, y, 4, ring.color)
  dot(x, y, 2, '#FFFFFF')
  ctx.restore()
}
