import type { BaseElementConfig } from './base'

export type RotatingHandDialMode = 'goal' | 'range' | 'direction'
export type RotatingHandProgressMode = RotatingHandDialMode
export type RotatingHandOutOfRangeBehavior = 'clamp' | 'hide'

export interface RotatingHandElementConfig extends BaseElementConfig {
  handDrive?: HandDrive | null
  eleType: 'rotatingHand'
  calendarSource?: 'weekday' | 'date' | 'month' | ''
  dialProperty: string
  progressMode: RotatingHandProgressMode
  previewProgress: number
  previewBearing?: number
  northAngle?: number
  startAngle: number
  endAngle: number
  counterClockwise: boolean
  outOfRangeBehavior: RotatingHandOutOfRangeBehavior
  assetId: number | null
  imageUrl: string | null
  centerX: number
  centerY: number
  pivotOffsetX: number
  pivotOffsetY: number
  scalePercent: number
}

export type HandDrive =
  | { kind: 'ring'; ringId: string; angleOffset: number; radialOffset: number }
  | { kind: 'variable'; variable: import('@/engine/expression/types').TypedExpression; min: number; max: number }
