import { TOriginX, TOriginY } from 'fabric'
import type { BaseElementConfig } from './base'
import type { GoalBarOrientation, GoalBarProgressDirection } from '@/elements/goal/goalBar/goalBar.direction'

export interface GoalElementConfig extends BaseElementConfig {
  eleType: 'goalBar' | 'goalArc'
  color: string
  bgColor: string
  progress: number
}

export interface GoalArcElementConfig extends GoalElementConfig {
  eleType: 'goalArc'
  arcFormula?: import('@/engine/expression/arcFormula').ArcFormula
  startAngle: number
  endAngle: number
  radius: number
  bgRadius: number
  strokeWidth: number
  bgStrokeWidth: number
  color: string
  bgColor: string
  counterClockwise: boolean
  goalProperty: string
  progress: number
  segmentMode?: boolean
  segments?: number
  gapAngle?: number
  endCap?: 'round' | 'butt'
  gradientEnabled?: boolean
  gradientStartColor?: string
  gradientEndColor?: string
}

export interface GoalBarElementConfig extends GoalElementConfig {
  eleType: 'goalBar'
  /** Independent transverse thickness; omitted/null keeps legacy automatic sizing. */
  strokeWidth?: number | null
  bgStrokeWidth?: number | null
  left: number
  top: number
  width: number
  height: number
  color: string
  bgColor: string
  colorProperty?: string | null
  bgColorProperty?: string | null
  variant?: 'continuous' | 'segmented'
  segments?: number
  gap?: number
  borderRadius: number
  progress: number
  padding: number
  originX: TOriginX 
  originY: TOriginY
  borderWidth: number
  borderColor: string
  borderColorProperty?: string | null
  goalProperty: string
  orientation: GoalBarOrientation
  progressDirection: GoalBarProgressDirection
  shape?: 'rectangle' | 'customPolygon'
  polygonPoints?: Array<{ x: number; y: number }>
  gradientEnabled?: boolean
  gradientStartColor?: string
  gradientEndColor?: string
}
