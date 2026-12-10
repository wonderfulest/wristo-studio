import type { GoalBarElementConfig } from '@/types/elements/goal'
import { normalizeGoalBarDirection, resolveGoalBarDirection } from './goalBar.direction'

/** Missing widths remain automatic so legacy designs still follow dimensions/padding. */
export function normalizeGoalBarStrokeWidth(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

export function resolveGoalBarThickness(config: Partial<GoalBarElementConfig>) {
  const vertical = resolveGoalBarDirection(normalizeGoalBarDirection(config.progressDirection)).axis === 'vertical'
  const crossSize = Math.max(0, Number(vertical ? config.width ?? 200 : config.height ?? 10))
  const inset = config.variant !== 'segmented' && config.shape !== 'customPolygon'
    ? Math.max(0, Number(config.padding ?? 0)) * 2 : 0
  return {
    max: crossSize,
    foreground: Math.min(crossSize, normalizeGoalBarStrokeWidth(config.strokeWidth) ?? Math.max(0, crossSize - inset)),
    background: Math.min(crossSize, normalizeGoalBarStrokeWidth(config.bgStrokeWidth) ?? crossSize),
  }
}

export function goalBarLayerSize(width: number, height: number, vertical: boolean, thickness: number) {
  return { width: vertical ? thickness : width, height: vertical ? height : thickness }
}
