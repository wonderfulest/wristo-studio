import { fourthAngle } from './fourthHand'
import { usePropertiesStore } from '@/stores/properties'
import { getSimulatedDataByName } from '@/utils/dataSimulator'
import { Image as FabricImage } from 'fabric'
import { nanoid } from 'nanoid'
import type { ElementType, FabricElement } from '@/types/element'
import type { HandElementConfig } from '@/types/elements'
import { useCanvasStore } from '@/stores/canvasStore'
import { useLayerStore } from '@/stores/layerStore'
import { useDesignStore } from '@/stores/designStore'
import { useAnalogAssetStore } from '@/stores/analogAssetStore'
import { useElementDataStore } from '@/stores/elementDataStore'
import { analogAssetApi } from '@/api/wristo/analogAsset'
import { getSimulatedNow } from '@/engine/simulator/simulatedClock'
import type { ElementRenderContext } from '@/engine/runtime/elementRenderContext'
import type { ElementUpdateContext } from '@/engine/registry/elementRegistry'
import { assertElementRenderCurrent } from '@/engine/runtime/elementRenderContext'
import { getHandGeometry, getRotatedHandCenter } from './hand.geometry'
import { handCalibrationState } from './handCalibration'

function getAssetType(eleType: ElementType): 'hour' | 'minute' | 'second' {
  if (eleType === 'minuteHand') return 'minute'
  if (eleType === 'secondHand') return 'second'
  return 'hour'
}

function getRenderableAssetUrl(asset: { file?: { previewUrl?: string | null; url?: string | null } } | null | undefined): string | null {
  return asset?.file?.url || asset?.file?.previewUrl || null
}

function getHourHandAngle(time?: Date): number {
  const now = time || getSimulatedNow()
  const hours = now.getHours() % 12
  const minutes = now.getMinutes()
  const seconds = now.getSeconds()
  const ms = now.getMilliseconds()
  return (hours + minutes / 60 + seconds / 3600 + ms / 3_600_000) * 30
}

function getMinuteHandAngle(time?: Date): number {
  const now = time || getSimulatedNow()
  const minutes = now.getMinutes()
  const seconds = now.getSeconds()
  const ms = now.getMilliseconds()
  return (minutes + seconds / 60 + ms / 60000) * 6
}

function getSecondHandAngle(time?: Date): number {
  const now = time || getSimulatedNow()
  const seconds = now.getSeconds()
  const ms = now.getMilliseconds()
  return (seconds + ms / 1000) * 6
}

export function getAngleByType(eleType: ElementType, time = getSimulatedNow(), source?: HandElementConfig['timeSource']): number {
  if (eleType === 'hourHand' && source === 'dayOfMonth') return time.getDate() % 31 * 360 / 31
  if (eleType === 'hourHand' && source === 'hour24') return time.getHours() * 15
  if (eleType === 'minuteHand') return getMinuteHandAngle(time)
  if (eleType === 'secondHand') return getSecondHandAngle(time)
  return getHourHandAngle(time)
}

function liveAngle(hand: any, time: Date) {
  const mode = hand.fourthMode
  if (mode == null) return getAngleByType(hand.eleType, time, hand.timeSource)
  const value = mode === 2 || mode === 3 ? getSimulatedDataByName(mode === 2 ? 'battery' : 'steps', time).numeric : null
  // Studio simulates a 10,000 step target. Garmin reads the device goal.
  const angle = fourthAngle(mode, time, usePropertiesStore().secondTimeZone, mode === 3 && value != null ? value / 100 : value)
  if (hand.hidePointer !== (angle == null)) hand.dirty = true
  hand.hidePointer = angle == null
  return ((angle ?? 0) + (hand.fourthOffset ?? 0)) % 360
}

function enablePointerHiding(hand: any) {
  if (hand.pointerHidingEnabled) return
  const original = hand._render
  hand.pointerHidingEnabled = true
  hand._render = function (ctx: CanvasRenderingContext2D) {
    if (this.fourthMode == null || !this.hidePointer) original.call(this, ctx)
  }
}

function rotateHand(element: any, angle: number) {
  const position = getRotatedHandCenter(element, angle)
  element.set({ angle, ...position })
  element.setCoords()
}

function applyHandGeometry(hand: any, input: Partial<HandElementConfig> = {}) {
  const iw = hand.width || 0
  const ih = hand.height || 0
  if (iw <= 0 || ih <= 0) return

  const designStore = useDesignStore()
  const scaleBase = designStore.watchSize || designStore.designSpec.width
  const centerX = input.centerX ?? hand.centerX ?? input.left ?? hand.left ?? designStore.designSpec.centerX
  const centerY = input.centerY ?? hand.centerY ?? input.top ?? hand.top ?? designStore.designSpec.centerY
  const legacyRotationCenter = input.rotationCenter ?? hand.rotationCenter
  const geometry = getHandGeometry({
    left: centerX,
    top: centerY,
    centerX,
    centerY,
    pivotOffsetX: input.pivotOffsetX ?? hand.pivotOffsetX ?? (
      legacyRotationCenter ? Number(legacyRotationCenter.x) - Number(centerX) : 0
    ),
    pivotOffsetY: input.pivotOffsetY ?? hand.pivotOffsetY ?? (
      legacyRotationCenter ? Number(legacyRotationCenter.y) - Number(centerY) : 0
    ),
    scalePercent: input.scalePercent ?? hand.scalePercent,
  }, scaleBase, iw, ih)

  hand.set({
    ...geometry,
    scaleX: geometry.imageScale,
    scaleY: geometry.imageScale,
    rotationCenter: { x: geometry.pivotX, y: geometry.pivotY },
  })
}

function removeExistingHandInstance(id: string | number) {
  const canvasStore = useCanvasStore()
  const layerStore = useLayerStore()
  const elementDataStore = useElementDataStore()
  const canvas = canvasStore.canvas
  if (!canvas) return

  // Main and subdial hands can share a type; only replace this instance.
  const instanceId = String(id)
  const staleHands = (canvas.getObjects?.() || []).filter((obj: any) => {
    return obj?.id != null && String(obj.id) === instanceId
  })

  staleHands.forEach((obj: any) => {
    const id = obj?.id == null ? null : String(obj.id)
    canvas.remove(obj)
    if (id) {
      layerStore.removeLayer(id)
      elementDataStore.removeElement(id)
    }
  })

  if (staleHands.length) {
    canvasStore.setActiveIds(canvasStore.activeIds.filter((id) => {
      return !staleHands.some((obj: any) => obj?.id != null && String(obj.id) === String(id))
    }))
  }
}

const timers: Partial<Record<ElementType, number | null>> = {
  hourHand: null,
  fourthHand: null,
  minuteHand: null,
  secondHand: null,
}

function ensureTimer(eleType: ElementType) {
  const canvasStore = useCanvasStore()
  const canvas = canvasStore.canvas
  if (!canvas) return

  if (timers[eleType]) return

  const update = () => {
    const objects = canvas.getObjects?.() || []
    const targetType = eleType
    const elements = objects.filter((obj: any) => obj.eleType === targetType)
    if (!elements.length) return

    const now = getSimulatedNow()
    elements.forEach((el: any) => {
      if (handCalibrationState.active && String(el.id) === handCalibrationState.selectedHandId) return
      rotateHand(el, liveAngle(el, now))
    })
    canvas.requestRenderAll?.()
  }

  update()
  timers[eleType] = window.setInterval(update, 200)
}

async function resolveImageUrl(config: HandElementConfig): Promise<{ url: string | null; assetId: number | null }> {
  let imageUrl = config.imageUrl
  let assetId = config.assetId ?? null

  if (assetId) {
    try {
      const res = await analogAssetApi.get(assetId)
      imageUrl = getRenderableAssetUrl(res.data) || imageUrl
    } catch (e) {
      console.error('Failed to fetch hand asset by id:', e)
      imageUrl = imageUrl || null
    }
  }

  if (!imageUrl) {
    const assetType = getAssetType(config.eleType as ElementType)
    const analogAssetStore = useAnalogAssetStore()
    await analogAssetStore.loadAssets(assetType)
    const firstAsset = analogAssetStore.assetsByType[assetType]?.[0]
    imageUrl = getRenderableAssetUrl(firstAsset)
    assetId = firstAsset?.id ?? assetId
  }

  return { url: imageUrl, assetId }
}

export async function createHand(
  config: HandElementConfig,
  renderContext?: ElementRenderContext,
): Promise<FabricElement> {
  assertElementRenderCurrent(renderContext)
  const canvasStore = useCanvasStore()
  const layerStore = useLayerStore()
  const designStore = useDesignStore()

  const canvas = canvasStore.canvas
  if (!canvas) {
    throw new Error('Canvas not initialized, cannot add hand element')
  }

  const eleType = (config.eleType as ElementType) || 'hourHand'
  const id = config.id || nanoid()
  if (eleType === 'fourthHand') {
    config = { ...config, fourthMode: config.fourthMode ?? 0 }
    if (canvas.getObjects?.().some((item: any) => item.id !== id && item.eleType === 'fourthHand')) {
      const { useI18n } = await import('@/i18n')
      const { ElMessage } = await import('element-plus')
      const message = useI18n().t('hand.duplicateFourth')
      ElMessage.warning(message)
      throw new Error(message)
    }
  }

  const { url, assetId } = await resolveImageUrl({ ...config, eleType })
  assertElementRenderCurrent(renderContext)

  if (!url) {
    console.error('No active hand assets available for default hand:', eleType)
    throw new Error('No active hand assets available')
  }

  const img: any = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' } as any)
  assertElementRenderCurrent(renderContext)

  const commonOptions: any = {
    id,
    eleType,
    originX: 'center',
    originY: 'center',
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
    lockMovementX: true,
    lockMovementY: true,
    lockScalingX: true,
    lockScalingY: true,
    lockRotation: true,
    fourthMode: config.fourthMode,
    fourthOffset: config.fourthOffset,
    timeSource: config.timeSource,
    angle: getAngleByType(eleType, getSimulatedNow(), config.timeSource),
    left:
      config.left ??
      (eleType === 'hourHand'
        ? designStore.watchSize / 2
        : designStore.designSpec.centerX),
    top:
      config.top ??
      (eleType === 'hourHand'
        ? designStore.watchSize / 2
        : designStore.designSpec.centerY),
    imageUrl: url,
    assetId,
  }

  img.set(commonOptions)

  applyHandGeometry(img, config)
  if (config.fourthMode != null) enablePointerHiding(img)
  rotateHand(img, config.fourthMode == null ? commonOptions.angle : liveAngle(img, getSimulatedNow()))

  img.setCoords()
  assertElementRenderCurrent(renderContext)
  removeExistingHandInstance(id)
  canvas.add(img)
  layerStore.addLayer(img as any)
  useElementDataStore().upsertElement({
    ...config,
    id,
    eleType,
    left: img.left,
    top: img.top,
    originX: img.originX,
    originY: img.originY,
    angle: img.angle,
    imageUrl: url,
    assetId,
    centerX: img.centerX,
    centerY: img.centerY,
    pivotOffsetX: img.pivotOffsetX,
    pivotOffsetY: img.pivotOffsetY,
    scalePercent: img.scalePercent,
    rotationCenter: img.rotationCenter,
  } as HandElementConfig)
  canvas.requestRenderAll()
  canvas.discardActiveObject?.()
  canvas.setActiveObject?.(img)

  ensureTimer(eleType)

  return img as FabricElement
}

export async function updateHand(
  element: FabricElement,
  patch: Partial<HandElementConfig> = {},
  context: ElementUpdateContext = {},
): Promise<void> {
  const canvasStore = useCanvasStore()
  const canvas = canvasStore.canvas
  if (!canvas || !element) return

  const hand = element as any
  const eleType = (hand.eleType as ElementType) || 'hourHand'

  if (patch.imageUrl && patch.imageUrl !== hand.imageUrl) {
    // Keep the existing Fabric object, layer order, and calibration when changing assets.
    await hand.setSrc(patch.imageUrl, { crossOrigin: 'anonymous' })
    hand.imageUrl = patch.imageUrl
  }

  if (patch.assetId !== undefined) {
    hand.assetId = patch.assetId
  }

  if (patch.fourthOffset !== undefined) hand.fourthOffset = patch.fourthOffset
  if (patch.fourthMode !== undefined) {
    hand.fourthMode = patch.fourthMode
    if (hand.fourthMode != null) enablePointerHiding(hand)
    hand.dirty = true
  }
  applyHandGeometry(hand, patch)

  const isCalibratingThisHand = handCalibrationState.active
    && String(hand.id) === handCalibrationState.selectedHandId
  const newAngle = isCalibratingThisHand ? 0 : liveAngle(hand, getSimulatedNow())
  rotateHand(hand, newAngle)
  hand.setCoords()
  if (context.persist !== false && hand.id != null) {
    useElementDataStore().patchElement(String(hand.id), {
      left: hand.left,
      top: hand.top,
      originX: hand.originX,
      originY: hand.originY,
      angle: newAngle,
      ...(patch.fourthOffset !== undefined && { fourthOffset: patch.fourthOffset }),
      ...(patch.fourthMode !== undefined && { fourthMode: patch.fourthMode }),
      imageUrl: hand.imageUrl,
      assetId: hand.assetId,
      centerX: hand.centerX,
      centerY: hand.centerY,
      pivotOffsetX: hand.pivotOffsetX,
      pivotOffsetY: hand.pivotOffsetY,
      scalePercent: hand.scalePercent,
      rotationCenter: hand.rotationCenter,
    } as Partial<HandElementConfig>)
  }
  canvas.requestRenderAll?.()
  canvas.discardActiveObject?.()
  canvas.setActiveObject?.(hand)

  ensureTimer(eleType)
}
