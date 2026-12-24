import type { Canvas } from 'fabric'
import type { RuntimeDesignConfig } from '@/types/app/config'
import type { AnyElementConfig } from '@/types/elements'
import type { HorizontalLayoutGroupConfig } from '@/types/layoutGroup'
import { normalizeFontSizeToOption } from '@/utils/fontSize'
import { fontSizes } from '@/config/elements/options/typography'

export const STANDARD_DESIGN_SIZE = 454

export interface DesignSize {
  width: number
  height: number
}

const X_FIELDS = new Set(['left', 'x', 'x1', 'x2', 'scrollAreaLeft', 'centerX', 'pivotOffsetX'])
const Y_FIELDS = new Set(['top', 'y', 'y1', 'y2', 'topBase', 'scrollAreaTop', 'centerY', 'pivotOffsetY'])
const WIDTH_FIELDS = new Set(['width', 'scrollAreaWidth', 'headWidth', 'barWidth'])
const HEIGHT_FIELDS = new Set(['height', 'headHeight'])
const SCALAR_FIELDS = new Set([
  'size',
  'iconSize',
  'fontSize',
  'fontGap',
  'letterSpacing',
  'radius',
  'bgRadius',
  'strokeWidth',
  'bgStrokeWidth',
  'borderRadius',
  'borderWidth',
  'padding',
  'gap',
  'separator',
  'lineWidth',
  'spacing',
  'pointRadius',
  'bodyStrokeWidth',
  'bodyRx',
  'bodyRy',
  'headRx',
  'headRy',
  'headGap',
  'segmentGap',
])
const UNIFORM_SIZE_ELEMENT_TYPES = new Set(['image'])
const HAND_ELEMENT_TYPES = new Set(['hourHand', 'fourthHand', 'minuteHand', 'secondHand', 'rotatingHand'])

function safeRatio(next: number, prev: number): number {
  if (!Number.isFinite(next) || !Number.isFinite(prev) || prev === 0) return 1
  return next / prev
}

function scaleNumeric(value: unknown, ratio: number): unknown {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value
  return value * ratio
}

function roundScaledNumber(value: unknown): unknown {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value
  return Number(value.toFixed(3))
}

function normalizeScaledFontSize(value: unknown): unknown {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value
  return normalizeFontSizeToOption(value)
}

function restoreFontSizeOptionFromStandard(value: unknown, ratio: number): unknown {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isFinite(ratio) || ratio <= 0) {
    return normalizeScaledFontSize(value)
  }

  const storedOption = normalizeFontSizeToOption(value)
  const scaledValue = value * ratio
  const reversibleOptions = fontSizes.filter((option) => {
    return normalizeFontSizeToOption(option / ratio) === storedOption
  })
  if (reversibleOptions.length === 0) return normalizeFontSizeToOption(scaledValue)

  return reversibleOptions.reduce((best, option) => {
    return Math.abs(option - scaledValue) < Math.abs(best - scaledValue) ? option : best
  }, reversibleOptions[0])
}

export function scaleElementConfig(
  config: AnyElementConfig,
  from: DesignSize,
  to: DesignSize,
): AnyElementConfig {
  const ratioX = safeRatio(to.width, from.width)
  const ratioY = safeRatio(to.height, from.height)
  const ratioScalar = Math.min(ratioX, ratioY)
  const next = { ...(config as unknown as Record<string, unknown>) }
  const shouldKeepUniformSize = UNIFORM_SIZE_ELEMENT_TYPES.has(String(next.eleType ?? ''))

  for (const key of Object.keys(next)) {
    if (X_FIELDS.has(key)) {
      next[key] = scaleNumeric(next[key], ratioX)
    } else if (Y_FIELDS.has(key)) {
      next[key] = scaleNumeric(next[key], ratioY)
    } else if (WIDTH_FIELDS.has(key)) {
      next[key] = scaleNumeric(next[key], shouldKeepUniformSize ? ratioScalar : ratioX)
    } else if (HEIGHT_FIELDS.has(key)) {
      next[key] = scaleNumeric(next[key], shouldKeepUniformSize ? ratioScalar : ratioY)
    } else if (SCALAR_FIELDS.has(key)) {
      next[key] = scaleNumeric(next[key], ratioScalar)
    }
  }

  for (const key of Object.keys(next)) {
    next[key] = roundScaledNumber(next[key])
  }
  if (HAND_ELEMENT_TYPES.has(String(next.eleType ?? ''))) {
    for (const key of ['left', 'top', 'centerX', 'centerY', 'pivotOffsetX', 'pivotOffsetY']) {
      if (typeof next[key] === 'number' && Number.isFinite(next[key])) {
        next[key] = Math.round(next[key])
      }
    }
    if (next.rotationCenter && typeof next.rotationCenter === 'object') {
      const rotationCenter = next.rotationCenter as Record<string, unknown>
      next.rotationCenter = {
        ...rotationCenter,
        x: Math.round(Number(next.centerX ?? 0) + Number(next.pivotOffsetX ?? 0)),
        y: Math.round(Number(next.centerY ?? 0) + Number(next.pivotOffsetY ?? 0)),
      }
    }
  }
  if ('fontSize' in next) {
    const scalingFromStandard =
      from.width === STANDARD_DESIGN_SIZE && from.height === STANDARD_DESIGN_SIZE
    next.fontSize = scalingFromStandard
      ? restoreFontSizeOptionFromStandard((config as any).fontSize, ratioScalar)
      : normalizeScaledFontSize(next.fontSize)
  }
  if ('iconSize' in next && 'fontSize' in next) {
    next.iconSize = next.fontSize
  }

  return next as unknown as AnyElementConfig
}

function scaleImageObject(obj: any, from: DesignSize, to: DesignSize): void {
  const ratioX = safeRatio(to.width, from.width)
  const ratioY = safeRatio(to.height, from.height)
  const ratioScalar = Math.min(ratioX, ratioY)

  scaleObjectNumber(obj, 'left', ratioX)
  scaleObjectNumber(obj, 'top', ratioY)
  scaleObjectNumber(obj, 'scaleX', ratioScalar)
  scaleObjectNumber(obj, 'scaleY', ratioScalar)

  if (obj?.__element?.config) {
    obj.__element.config = scaleElementConfig(obj.__element.config, from, to)
  }
}

export function normalizeConfigToStandardSize(
  config: RuntimeDesignConfig,
  currentSize: DesignSize,
): RuntimeDesignConfig {
  if (
    currentSize.width === STANDARD_DESIGN_SIZE &&
    currentSize.height === STANDARD_DESIGN_SIZE
  ) {
    return config
  }

  return {
    ...config,
    elements: config.elements.map((element) =>
      scaleElementConfig(element, currentSize, {
        width: STANDARD_DESIGN_SIZE,
        height: STANDARD_DESIGN_SIZE,
      }),
    ),
    ...(config.layoutGroups
      ? {
          layoutGroups: config.layoutGroups.map((group) =>
            scaleLayoutGroupConfig(group, currentSize, {
              width: STANDARD_DESIGN_SIZE,
              height: STANDARD_DESIGN_SIZE,
            }),
          ),
        }
      : {}),
  }
}

export function scaleLayoutGroupConfig(
  group: HorizontalLayoutGroupConfig,
  from: DesignSize,
  to: DesignSize,
): HorizontalLayoutGroupConfig {
  const ratioX = safeRatio(to.width, from.width)
  const ratioY = safeRatio(to.height, from.height)
  return {
    ...group,
    left: Number((group.left * ratioX).toFixed(3)),
    top: Number((group.top * ratioY).toFixed(3)),
    members: group.members.map((member) => ({
      ...member,
      gapBefore: Number((member.gapBefore * ratioX).toFixed(3)),
      offsetY: Number((member.offsetY * ratioY).toFixed(3)),
    })),
  }
}

function scaleObjectNumber(obj: any, key: string, ratio: number): boolean {
  const value = obj?.[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) return false
  const nextValue = key === 'fontSize'
    ? normalizeScaledFontSize(value * ratio)
    : value * ratio
  obj.set?.(key, nextValue)
  return true
}

function scaleKnownObjectFields(obj: any, from: DesignSize, to: DesignSize): boolean {
  const ratioX = safeRatio(to.width, from.width)
  const ratioY = safeRatio(to.height, from.height)
  const ratioScalar = Math.min(ratioX, ratioY)
  let changed = false

  X_FIELDS.forEach((key) => { changed = scaleObjectNumber(obj, key, ratioX) || changed })
  Y_FIELDS.forEach((key) => { changed = scaleObjectNumber(obj, key, ratioY) || changed })
  WIDTH_FIELDS.forEach((key) => { changed = scaleObjectNumber(obj, key, ratioX) || changed })
  HEIGHT_FIELDS.forEach((key) => { changed = scaleObjectNumber(obj, key, ratioY) || changed })
  SCALAR_FIELDS.forEach((key) => { changed = scaleObjectNumber(obj, key, ratioScalar) || changed })

  if (obj?.__element?.config) {
    obj.__element.config = scaleElementConfig(obj.__element.config, from, to)
    changed = true
  }

  return changed
}

function scaleBackgroundObject(obj: any, from: DesignSize, to: DesignSize): void {
  const ratioX = safeRatio(to.width, from.width)
  const ratioY = safeRatio(to.height, from.height)

  scaleObjectNumber(obj, 'left', ratioX)
  scaleObjectNumber(obj, 'top', ratioY)
  scaleObjectNumber(obj, 'scaleX', ratioX)
  scaleObjectNumber(obj, 'scaleY', ratioY)

  if (obj?.__element?.config) {
    obj.__element.config = scaleElementConfig(obj.__element.config, from, to)
  }
}

function scaleHandObject(obj: any, from: DesignSize, to: DesignSize): void {
  const ratioX = safeRatio(to.width, from.width)
  const ratioY = safeRatio(to.height, from.height)
  const ratioScalar = Math.min(ratioX, ratioY)
  const centerX = Math.round(Number(obj.centerX ?? obj.left ?? 0) * ratioX)
  const centerY = Math.round(Number(obj.centerY ?? obj.top ?? 0) * ratioY)
  const pivotOffsetX = Math.round(Number(obj.pivotOffsetX ?? 0) * ratioX)
  const pivotOffsetY = Math.round(Number(obj.pivotOffsetY ?? 0) * ratioY)
  const angle = Number(obj.angle ?? 0) * Math.PI / 180
  const pivotX = centerX + pivotOffsetX
  const pivotY = centerY + pivotOffsetY
  const dx = -pivotOffsetX
  const dy = -pivotOffsetY

  obj.set?.({
    centerX,
    centerY,
    pivotOffsetX,
    pivotOffsetY,
    left: Math.round(pivotX + dx * Math.cos(angle) - dy * Math.sin(angle)),
    top: Math.round(pivotY + dx * Math.sin(angle) + dy * Math.cos(angle)),
    scaleX: Number(obj.scaleX ?? 1) * ratioScalar,
    scaleY: Number(obj.scaleY ?? 1) * ratioScalar,
    rotationCenter: { x: pivotX, y: pivotY },
  })

  if (obj?.__element?.config) {
    obj.__element.config = scaleElementConfig(obj.__element.config, from, to)
  }
}

export function scaleFabricCanvasForDesignSize(
  canvas: Canvas | null,
  from: DesignSize,
  to: DesignSize,
): void {
  if (!canvas || (from.width === to.width && from.height === to.height)) return

  const ratioX = safeRatio(to.width, from.width)
  const ratioY = safeRatio(to.height, from.height)
  const objects = canvas.getObjects?.() ?? []

  for (const obj of objects as any[]) {
    if (!obj || obj.eleType === 'global') continue

    if (obj.eleType === 'background') {
      scaleBackgroundObject(obj, from, to)
      obj.setCoords?.()
      continue
    }

    if (obj.eleType === 'image') {
      scaleImageObject(obj, from, to)
      obj.setCoords?.()
      continue
    }

    if (HAND_ELEMENT_TYPES.has(String(obj.eleType ?? ''))) {
      scaleHandObject(obj, from, to)
      obj.setCoords?.()
      continue
    }

    if (obj.eleType === 'gridLines') {
      scaleKnownObjectFields(obj, from, to)
      obj.fire?.('modified')
      obj.setCoords?.()
      continue
    }

    let changed = scaleKnownObjectFields(obj, from, to)

    const children = typeof obj.getObjects === 'function' ? obj.getObjects() : []
    for (const child of children) {
      changed = scaleKnownObjectFields(child, from, to) || changed
      if (obj.eleType === 'battery' && child.clipPath) {
        const clip = child.clipPath
        clip.set({
          left: clip.left * ratioX,
          top: clip.top * ratioY,
          scaleX: clip.scaleX * ratioX,
          scaleY: clip.scaleY * ratioY,
        })
        child.set('dirty', true)
      }
    }

    if (!changed) {
      const nextScaleX = Number(obj.scaleX ?? 1) * ratioX
      const nextScaleY = Number(obj.scaleY ?? 1) * ratioY
      obj.set?.({
        scaleX: nextScaleX,
        scaleY: nextScaleY,
      })
    }

    obj.setCoords?.()
  }

  canvas.requestRenderAll?.()
}
