import { TimeFormatConstants as Time } from '@/config/elements/options/timeFormats'

export type DisplayStateMode = 'active' | 'ambient'

export type ElementDisplayStates = {
  active: boolean
  ambient: boolean
}

export const DISPLAY_STATE_MODES: DisplayStateMode[] = ['active', 'ambient']

export const DEFAULT_DISPLAY_STATES: ElementDisplayStates = {
  active: true,
  ambient: false,
}

type DisplayStateElement = { eleType?: unknown; formatter?: unknown }

const AMBIENT_TIME_FORMATS = new Set<number>([
  Time.HH_MM, Time.HH, Time.MM, Time.HH_COLON, Time.COLON_MM,
  Time.H10, Time.H, Time.M10, Time.M, Time.COLON,
])

export function defaultAmbientVisibility(element?: DisplayStateElement): boolean {
  if (['date', 'hourHand', 'minuteHand'].includes(String(element?.eleType))) return true
  return element?.eleType === 'time' && AMBIENT_TIME_FORMATS.has(Number(element.formatter ?? Time.HH_MM))
}

export function normalizeDisplayStates(value: unknown, element?: DisplayStateElement): ElementDisplayStates {
  const record = value && typeof value === 'object'
    ? value as Partial<Record<DisplayStateMode, unknown>>
    : {}

  return {
    active: typeof record.active === 'boolean' ? record.active : DEFAULT_DISPLAY_STATES.active,
    ambient: typeof record.ambient === 'boolean' ? record.ambient : defaultAmbientVisibility(element),
  }
}

export function getDisplayState(value: unknown, mode: DisplayStateMode): boolean {
  return normalizeDisplayStates(value)[mode]
}

export function setDisplayState(value: unknown, mode: DisplayStateMode, visible: boolean): ElementDisplayStates {
  return {
    ...normalizeDisplayStates(value),
    [mode]: visible,
  }
}

export function shouldShowInDisplayMode(element: DisplayStateElement & { visible?: boolean; displayStates?: unknown }, mode: DisplayStateMode): boolean {
  return element.visible !== false && normalizeDisplayStates(element.displayStates, element)[mode]
}
