import type { HandDrive } from '@/types/elements/rotatingHand'
import type { GoalArcElementConfig } from '@/types/elements/goal'
import type { ExpressionTokenValues } from '@/engine/expression/types'
import { evaluateExpression } from '@/engine/expression/evaluator'
import { getRotatedHandCenter } from '../common/hand.geometry'
import { resolveRotatingHandAngle, toRotatingHandRenderAngle, type RotatingHandAngleConfig } from './rotatingHand.math'

export function ringPose(drive: Extract<HandDrive, {kind:'ring'}>, ring: GoalArcElementConfig,
  progress = ring.progress) {
  const { startAngle, endAngle, counterClockwise } = ring
  const sign = counterClockwise ? -1 : 1
  const sweep = ((sign * (endAngle - startAngle) % 360 + 360) % 360 || 360) * sign
  const end = startAngle + sweep * Math.min(1, Math.max(0, progress ?? 0))
  if (!Number.isFinite(end)) return null
  const angle = toRotatingHandRenderAngle(end + drive.angleOffset)
  const radius = ring.radius + drive.radialOffset
  const geometry = { centerX: ring.left, centerY: ring.top - radius, pivotOffsetX: 0, pivotOffsetY: radius }
  return { angle, ...getRotatedHandCenter(geometry, angle) }
}

export function variableAngle(drive: Extract<HandDrive, {kind:'variable'}>, hand: RotatingHandAngleConfig, values: ExpressionTokenValues) {
  const value = evaluateExpression(drive.variable.ast, values)
  if (typeof value !== 'number' || !(drive.max > drive.min)) return null
  const result = resolveRotatingHandAngle((value - drive.min) / (drive.max - drive.min), hand)
  return result == null ? null : toRotatingHandRenderAngle(result)
}
